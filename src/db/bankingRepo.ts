import { and, desc, eq, inArray } from 'drizzle-orm';
import { db } from './index.ts';
import {
  appointments,
  businessAccounts,
  businessApplications,
  businessTransactions,
  users,
} from './schema.ts';
import {
  ACCOUNT_OPEN_DATE_ISO,
  ACCOUNT_OPEN_DATE_LABEL,
  MERCURY_DEPOSIT_CENTS,
  MERCURY_DEPOSIT_DESCRIPTION,
  RESALE_LEDGER_MARKER,
  formatShortDateLabel,
  getCheckingLedgerThroughDate,
  isLegacySeededDescription,
  parseTxDateToIso,
} from '../data/reconciledLedgerData.ts';

const CHECKING_ACCOUNT_DETAILS = {
  accountCode: 'chk-5662',
  name: 'Initiate Business Checking',
  mask: '...5662',
  accountNumber: '1705875662',
  achRoutingNumber: '125008547',
  domesticWireRoutingNumber: '121000248',
  internationalSwiftCode: 'WFBIUS6S',
} as const;

const LEGACY_STARTER_ACCOUNT_CODES = ['sav-9104', 'cc-3318', 'loc-7702'];

export async function getOrCreateUser(uid: string, email: string, displayName?: string | null) {
  try {
    const result = await db
      .insert(users)
      .values({
        uid,
        email,
        displayName: displayName ?? null,
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: {
          email,
          displayName: displayName ?? null,
        },
      })
      .returning();

    return result[0];
  } catch (error) {
    console.error('Failed to upsert user record:', error);
    throw new Error('Unable to load your profile right now. Please try again.', { cause: error });
  }
}

export async function ensureStarterBusinessData(uid: string) {
  try {
    const targetLedger = getCheckingLedgerThroughDate(new Date());
    const targetBalanceCents = targetLedger.reduce((sum, entry) => sum + entry.amountCents, 0);

    const existing = await db
      .select()
      .from(businessAccounts)
      .where(eq(businessAccounts.userUid, uid));

    if (existing.length > 0) {
      const checking = existing.find((a) => a.accountType === 'checking');
      if (!checking) {
        return existing;
      }

      const hasLegacyAccounts = existing.some(
        (a) => a.accountType !== 'checking' || LEGACY_STARTER_ACCOUNT_CODES.includes(a.accountCode)
      );

      const allUserTx = await db
        .select()
        .from(businessTransactions)
        .where(eq(businessTransactions.userUid, uid));

      const hasPreOpenTx = allUserTx.some(
        (row) => parseTxDateToIso(row.txDate) < ACCOUNT_OPEN_DATE_ISO
      );
      const mercuryMatches = allUserTx.filter(
        (row) =>
          row.accountId === checking.id &&
          row.description === MERCURY_DEPOSIT_DESCRIPTION &&
          row.amountCents === MERCURY_DEPOSIT_CENTS
      );
      const hasLegacyResaleRows = allUserTx.some(
        (row) =>
          row.accountId === checking.id && isLegacySeededDescription(row.description)
      );
      const hasResaleMarker = allUserTx.some(
        (row) =>
          row.accountId === checking.id && row.description === RESALE_LEDGER_MARKER
      );

      const needsAccountInfoSync =
        checking.name !== CHECKING_ACCOUNT_DETAILS.name ||
        checking.accountCode !== CHECKING_ACCOUNT_DETAILS.accountCode ||
        checking.mask !== CHECKING_ACCOUNT_DETAILS.mask ||
        checking.accountNumber !== CHECKING_ACCOUNT_DETAILS.accountNumber ||
        checking.achRoutingNumber !== CHECKING_ACCOUNT_DETAILS.achRoutingNumber ||
        checking.domesticWireRoutingNumber !== CHECKING_ACCOUNT_DETAILS.domesticWireRoutingNumber ||
        checking.internationalSwiftCode !== CHECKING_ACCOUNT_DETAILS.internationalSwiftCode ||
        checking.detailLabel !== 'Account Opened' ||
        checking.detailValue !== ACCOUNT_OPEN_DATE_LABEL;

      const targetByDescription = new Map(targetLedger.map((e) => [e.description, e]));
      const existingCheckingDescriptions = new Set(
        allUserTx.filter((row) => row.accountId === checking.id).map((row) => row.description)
      );

      const hasOutdatedSeedEntry = allUserTx.some((row) => {
        if (row.accountId !== checking.id) return false;
        const match = targetByDescription.get(row.description);
        return match
          ? row.category !== match.category ||
              row.amountCents !== match.amountCents ||
              row.txDate !== match.txDate
          : false;
      });

      const hasMissingRunToDateEntries = targetLedger.some(
        (entry) => !existingCheckingDescriptions.has(entry.description)
      );

      const needsLedgerMigration =
        hasLegacyAccounts ||
        hasPreOpenTx ||
        hasLegacyResaleRows ||
        hasOutdatedSeedEntry ||
        hasMissingRunToDateEntries ||
        mercuryMatches.length !== 1 ||
        !hasResaleMarker;

      if (!needsAccountInfoSync && !needsLedgerMigration) {
        return existing;
      }

      return await db.transaction(async (tx) => {
        // 1. Remove any non-checking accounts (savings, credit cards, lines of credit) and their transactions
        const legacyAccountIds = existing
          .filter(
            (a) => a.accountType !== 'checking' || LEGACY_STARTER_ACCOUNT_CODES.includes(a.accountCode)
          )
          .map((a) => a.id);

        if (legacyAccountIds.length > 0) {
          await tx
            .delete(businessTransactions)
            .where(
              and(
                eq(businessTransactions.userUid, uid),
                inArray(businessTransactions.accountId, legacyAccountIds)
              )
            );

          await tx
            .delete(businessAccounts)
            .where(
              and(
                eq(businessAccounts.userUid, uid),
                inArray(businessAccounts.id, legacyAccountIds)
              )
            );
        }

        // 2. Remove any transactions dated before Dec 10, 2026 or prior replaced seed rows
        const currentTx = await tx
          .select()
          .from(businessTransactions)
          .where(
            and(
              eq(businessTransactions.userUid, uid),
              eq(businessTransactions.accountId, checking.id)
            )
          );

        const obsoleteIds = currentTx
          .filter(
            (row) =>
              parseTxDateToIso(row.txDate) < ACCOUNT_OPEN_DATE_ISO ||
              isLegacySeededDescription(row.description)
          )
          .map((row) => row.id);

        if (obsoleteIds.length > 0) {
          await tx
            .delete(businessTransactions)
            .where(
              and(
                eq(businessTransactions.userUid, uid),
                inArray(businessTransactions.id, obsoleteIds)
              )
            );
        }

        // 3. Deduplicate Mercury deposit if repeated, normalize categories, and seed any missing Dec 10-17 entries
        const remainingTx = currentTx.filter((row) => !obsoleteIds.includes(row.id));
        const existingMercury = remainingTx.filter(
          (row) => row.description === MERCURY_DEPOSIT_DESCRIPTION
        );

        if (existingMercury.length > 1) {
          const duplicateIds = existingMercury.slice(1).map((row) => row.id);
          await tx
            .delete(businessTransactions)
            .where(
              and(
                eq(businessTransactions.userUid, uid),
                inArray(businessTransactions.id, duplicateIds)
              )
            );
        }

        for (const row of remainingTx) {
          const match = targetByDescription.get(row.description);
          if (
            match &&
            (row.category !== match.category ||
              row.amountCents !== match.amountCents ||
              row.txDate !== match.txDate)
          ) {
            await tx
              .update(businessTransactions)
              .set({
                category: match.category,
                amountCents: match.amountCents,
                txDate: match.txDate,
              })
              .where(and(eq(businessTransactions.id, row.id), eq(businessTransactions.userUid, uid)));
          }
        }

        const existingDescriptions = new Set(remainingTx.map((row) => row.description));
        const missingLedgerEntries = targetLedger.filter(
          (entry) => !existingDescriptions.has(entry.description)
        );

        if (missingLedgerEntries.length > 0) {
          await tx.insert(businessTransactions).values(
            missingLedgerEntries.map((entry) => ({
              userUid: uid,
              accountId: checking.id,
              txDate: entry.txDate,
              description: entry.description,
              category: entry.category,
              amountCents: entry.amountCents,
              status: entry.status,
            }))
          );
        }

        // 4. Recompute exact balance from Dec 10, 2026 onward transactions
        const finalCheckingTx = await tx
          .select()
          .from(businessTransactions)
          .where(
            and(
              eq(businessTransactions.userUid, uid),
              eq(businessTransactions.accountId, checking.id)
            )
          );

        const recomputedBalanceCents = Math.max(
          0,
          finalCheckingTx.reduce((sum, row) => sum + row.amountCents, 0)
        );

        await tx
          .update(businessAccounts)
          .set({
            accountCode: CHECKING_ACCOUNT_DETAILS.accountCode,
            name: CHECKING_ACCOUNT_DETAILS.name,
            mask: CHECKING_ACCOUNT_DETAILS.mask,
            accountNumber: CHECKING_ACCOUNT_DETAILS.accountNumber,
            achRoutingNumber: CHECKING_ACCOUNT_DETAILS.achRoutingNumber,
            domesticWireRoutingNumber: CHECKING_ACCOUNT_DETAILS.domesticWireRoutingNumber,
            internationalSwiftCode: CHECKING_ACCOUNT_DETAILS.internationalSwiftCode,
            balanceCents: recomputedBalanceCents,
            availableCents: recomputedBalanceCents,
            detailLabel: 'Account Opened',
            detailValue: ACCOUNT_OPEN_DATE_LABEL,
          })
          .where(and(eq(businessAccounts.id, checking.id), eq(businessAccounts.userUid, uid)));

        return await tx
          .select()
          .from(businessAccounts)
          .where(eq(businessAccounts.userUid, uid));
      });
    }

    // Fresh sign-on: create single new Initiate Business Checking account opened Dec 10, 2026
    return await db.transaction(async (tx) => {
      const checkAgain = await tx
        .select()
        .from(businessAccounts)
        .where(eq(businessAccounts.userUid, uid));

      if (checkAgain.length > 0) {
        return checkAgain;
      }

      const [checkingAcc] = await tx
        .insert(businessAccounts)
        .values([
          {
            userUid: uid,
            accountCode: CHECKING_ACCOUNT_DETAILS.accountCode,
            name: CHECKING_ACCOUNT_DETAILS.name,
            mask: CHECKING_ACCOUNT_DETAILS.mask,
            accountNumber: CHECKING_ACCOUNT_DETAILS.accountNumber,
            achRoutingNumber: CHECKING_ACCOUNT_DETAILS.achRoutingNumber,
            domesticWireRoutingNumber: CHECKING_ACCOUNT_DETAILS.domesticWireRoutingNumber,
            internationalSwiftCode: CHECKING_ACCOUNT_DETAILS.internationalSwiftCode,
            accountType: 'checking',
            balanceCents: targetBalanceCents,
            availableCents: targetBalanceCents,
            detailLabel: 'Account Opened',
            detailValue: ACCOUNT_OPEN_DATE_LABEL,
          },
        ])
        .returning();

      await tx.insert(businessTransactions).values(
        targetLedger.map((entry) => ({
          userUid: uid,
          accountId: checkingAcc.id,
          txDate: entry.txDate,
          description: entry.description,
          category: entry.category,
          amountCents: entry.amountCents,
          status: entry.status,
        }))
      );

      return [checkingAcc];
    });
  } catch (error) {
    console.error('Failed to ensure business accounts:', error);
    throw new Error('Unable to load business accounts. Please try again later.', { cause: error });
  }
}

export async function getUserDashboardData(uid: string) {
  try {
    const accounts = await ensureStarterBusinessData(uid);
    const [txRows, appRows, apptRows] = await Promise.all([
      db
        .select()
        .from(businessTransactions)
        .where(eq(businessTransactions.userUid, uid))
        .orderBy(desc(businessTransactions.id))
        .limit(2000),
      db
        .select()
        .from(businessApplications)
        .where(eq(businessApplications.userUid, uid))
        .orderBy(desc(businessApplications.id))
        .limit(20),
      db
        .select()
        .from(appointments)
        .where(eq(appointments.userUid, uid))
        .orderBy(desc(appointments.id))
        .limit(20),
    ]);

    return {
      accounts,
      transactions: txRows,
      applications: appRows,
      appointments: apptRows,
    };
  } catch (error) {
    console.error('Failed to fetch dashboard data:', error);
    throw new Error('Unable to retrieve account data right now.', { cause: error });
  }
}

export async function executeZelleOperation(params: {
  uid: string;
  mode: 'send' | 'request';
  counterparty: string;
  amountCents: number;
  memo: string;
}) {
  try {
    return await db.transaction(async (tx) => {
      const [checking] = await tx
        .select()
        .from(businessAccounts)
        .where(
          and(
            eq(businessAccounts.userUid, params.uid),
            eq(businessAccounts.accountType, 'checking')
          )
        );

      if (!checking) {
        throw new Error('NO_CHECKING_ACCOUNT');
      }

      if (params.mode === 'send' && checking.balanceCents < params.amountCents) {
        throw new Error('INSUFFICIENT_FUNDS');
      }

      const deltaCents = params.mode === 'send' ? -params.amountCents : params.amountCents;

      const [updatedAccount] = await tx
        .update(businessAccounts)
        .set({
          balanceCents: checking.balanceCents + deltaCents,
          availableCents: checking.availableCents + deltaCents,
        })
        .where(and(eq(businessAccounts.id, checking.id), eq(businessAccounts.userUid, params.uid)))
        .returning();

      const formattedDate = formatShortDateLabel(new Date());

      const description =
        params.mode === 'send'
          ? `Zelle® Payment to ${params.counterparty}${params.memo ? ` – ${params.memo}` : ''}`
          : `Zelle® Received from ${params.counterparty}${params.memo ? ` – ${params.memo}` : ''}`;

      const [insertedTx] = await tx
        .insert(businessTransactions)
        .values({
          userUid: params.uid,
          accountId: checking.id,
          txDate: formattedDate,
          description,
          category: params.mode === 'send' ? 'Zelle® Sent' : 'Zelle® Received',
          amountCents: deltaCents,
          status: 'Posted',
        })
        .returning();

      return { account: updatedAccount, transaction: insertedTx };
    });
  } catch (error: unknown) {
    if (error instanceof Error && (error.message === 'INSUFFICIENT_FUNDS' || error.message === 'NO_CHECKING_ACCOUNT')) {
      throw error;
    }
    console.error('Zelle transaction failed:', error);
    throw new Error('Unable to complete Zelle® transfer right now.', { cause: error });
  }
}

export async function executeInternalTransfer(params: {
  uid: string;
  fromAccountId: number;
  toAccountId: number;
  amountCents: number;
}) {
  try {
    return await db.transaction(async (tx) => {
      const [fromAcc] = await tx
        .select()
        .from(businessAccounts)
        .where(
          and(
            eq(businessAccounts.id, params.fromAccountId),
            eq(businessAccounts.userUid, params.uid)
          )
        );

      const [toAcc] = await tx
        .select()
        .from(businessAccounts)
        .where(
          and(
            eq(businessAccounts.id, params.toAccountId),
            eq(businessAccounts.userUid, params.uid)
          )
        );

      if (!fromAcc || !toAcc) {
        throw new Error('ACCOUNT_NOT_FOUND');
      }

      if (fromAcc.balanceCents < params.amountCents) {
        throw new Error('INSUFFICIENT_FUNDS');
      }

      const [updatedFrom] = await tx
        .update(businessAccounts)
        .set({
          balanceCents: fromAcc.balanceCents - params.amountCents,
          availableCents: fromAcc.availableCents - params.amountCents,
        })
        .where(and(eq(businessAccounts.id, fromAcc.id), eq(businessAccounts.userUid, params.uid)))
        .returning();

      const [updatedTo] = await tx
        .update(businessAccounts)
        .set({
          balanceCents: toAcc.balanceCents + params.amountCents,
          availableCents: toAcc.availableCents + params.amountCents,
        })
        .where(and(eq(businessAccounts.id, toAcc.id), eq(businessAccounts.userUid, params.uid)))
        .returning();

      const formattedDate = formatShortDateLabel(new Date());

      const [insertedTx] = await tx
        .insert(businessTransactions)
        .values({
          userUid: params.uid,
          accountId: fromAcc.id,
          txDate: formattedDate,
          description: `Online Transfer: ${fromAcc.name} → ${toAcc.name}`,
          category: 'Internal Transfer',
          amountCents: -params.amountCents,
          status: 'Posted',
        })
        .returning();

      return { fromAccount: updatedFrom, toAccount: updatedTo, transaction: insertedTx };
    });
  } catch (error: unknown) {
    if (error instanceof Error && (error.message === 'INSUFFICIENT_FUNDS' || error.message === 'ACCOUNT_NOT_FOUND')) {
      throw error;
    }
    console.error('Internal transfer failed:', error);
    throw new Error('Unable to complete transfer right now.', { cause: error });
  }
}

export async function createBusinessApplication(params: {
  uid: string;
  productType: string;
  businessName: string;
  entityType: string;
  contactEmail: string;
  offerCode?: string;
  detailsJson?: string;
}) {
  try {
    const referenceCode = `WF-BIZ-2026-${Math.floor(10000 + Math.random() * 90000)}`;
    const [row] = await db
      .insert(businessApplications)
      .values({
        userUid: params.uid,
        productType: params.productType,
        businessName: params.businessName,
        entityType: params.entityType,
        contactEmail: params.contactEmail,
        offerCode: params.offerCode ?? null,
        detailsJson: params.detailsJson ?? null,
        referenceCode,
      })
      .returning();
    return row;
  } catch (error) {
    console.error('Failed to save business application:', error);
    throw new Error('Unable to save your application right now.', { cause: error });
  }
}

export async function createAppointmentRecord(params: {
  uid: string;
  contactName: string;
  businessName: string;
  contactEmail: string;
  topic: string;
  meetingMode: string;
  preferredDate: string;
  preferredTime: string;
}) {
  try {
    const [row] = await db
      .insert(appointments)
      .values({
        userUid: params.uid,
        contactName: params.contactName,
        businessName: params.businessName,
        contactEmail: params.contactEmail,
        topic: params.topic,
        meetingMode: params.meetingMode,
        preferredDate: params.preferredDate,
        preferredTime: params.preferredTime,
      })
      .returning();
    return row;
  } catch (error) {
    console.error('Failed to save appointment:', error);
    throw new Error('Unable to schedule your appointment right now.', { cause: error });
  }
}

export async function deleteAppointmentRecord(uid: string, appointmentId: number) {
  try {
    const deleted = await db
      .delete(appointments)
      .where(and(eq(appointments.id, appointmentId), eq(appointments.userUid, uid)))
      .returning();
    return deleted[0] ?? null;
  } catch (error) {
    console.error('Failed to delete appointment:', error);
    throw new Error('Unable to cancel appointment right now.', { cause: error });
  }
}

export async function executeCardPayment(params: {
  uid: string;
  fromAccountId: number;
  cardAccountId: number;
  amountCents: number;
}) {
  try {
    return await db.transaction(async (tx) => {
      const [fromAcc] = await tx
        .select()
        .from(businessAccounts)
        .where(
          and(
            eq(businessAccounts.id, params.fromAccountId),
            eq(businessAccounts.userUid, params.uid)
          )
        );

      const [cardAcc] = await tx
        .select()
        .from(businessAccounts)
        .where(
          and(
            eq(businessAccounts.id, params.cardAccountId),
            eq(businessAccounts.userUid, params.uid),
            eq(businessAccounts.accountType, 'credit')
          )
        );

      if (!fromAcc || !cardAcc) {
        throw new Error('ACCOUNT_NOT_FOUND');
      }

      if (fromAcc.accountType !== 'checking' && fromAcc.accountType !== 'savings') {
        throw new Error('INVALID_SOURCE_ACCOUNT');
      }

      if (fromAcc.balanceCents < params.amountCents) {
        throw new Error('INSUFFICIENT_FUNDS');
      }

      if (params.amountCents > cardAcc.balanceCents) {
        throw new Error('EXCEEDS_CARD_BALANCE');
      }

      const [updatedFrom] = await tx
        .update(businessAccounts)
        .set({
          balanceCents: fromAcc.balanceCents - params.amountCents,
          availableCents: fromAcc.availableCents - params.amountCents,
        })
        .where(and(eq(businessAccounts.id, fromAcc.id), eq(businessAccounts.userUid, params.uid)))
        .returning();

      const [updatedCard] = await tx
        .update(businessAccounts)
        .set({
          balanceCents: cardAcc.balanceCents - params.amountCents,
          availableCents: cardAcc.availableCents + params.amountCents,
        })
        .where(and(eq(businessAccounts.id, cardAcc.id), eq(businessAccounts.userUid, params.uid)))
        .returning();

      const formattedDate = formatShortDateLabel(new Date());

      const [insertedTx] = await tx
        .insert(businessTransactions)
        .values({
          userUid: params.uid,
          accountId: fromAcc.id,
          txDate: formattedDate,
          description: `Online Payment to ${cardAcc.name} (${cardAcc.mask})`,
          category: 'Credit Card Payment',
          amountCents: -params.amountCents,
          status: 'Posted',
        })
        .returning();

      return { fromAccount: updatedFrom, cardAccount: updatedCard, transaction: insertedTx };
    });
  } catch (error: unknown) {
    if (
      error instanceof Error &&
      ['INSUFFICIENT_FUNDS', 'ACCOUNT_NOT_FOUND', 'INVALID_SOURCE_ACCOUNT', 'EXCEEDS_CARD_BALANCE'].includes(
        error.message
      )
    ) {
      throw error;
    }
    console.error('Card payment failed:', error);
    throw new Error('Unable to submit card payment right now.', { cause: error });
  }
}

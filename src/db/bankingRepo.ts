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
  LEGACY_STARTER_CHECKING_DESCRIPTIONS,
  RECONCILED_CHECKING_BALANCE_CENTS,
  RECONCILED_CHECKING_LEDGER,
  RECONCILED_LEDGER_MARKER,
} from '../data/reconciledLedgerData.ts';

const LEGACY_STARTER_CHECKING_BALANCE_CENTS = 4862045;

async function insertReconciledLedgerBatched(
  tx: Parameters<Parameters<typeof db.transaction>[0]>[0],
  uid: string,
  checkingAccountId: number
) {
  const BATCH_SIZE = 100;
  for (let i = 0; i < RECONCILED_CHECKING_LEDGER.length; i += BATCH_SIZE) {
    const chunk = RECONCILED_CHECKING_LEDGER.slice(i, i + BATCH_SIZE).map((entry) => ({
      userUid: uid,
      accountId: checkingAccountId,
      txDate: entry.txDate,
      description: entry.description,
      category: entry.category,
      amountCents: entry.amountCents,
      status: entry.status,
    }));
    await tx.insert(businessTransactions).values(chunk);
  }
}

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

const CHECKING_ACCOUNT_DETAILS = {
  accountCode: 'chk-2946',
  mask: '...2946',
  accountNumber: '6567962946',
  achRoutingNumber: '125008547',
  domesticWireRoutingNumber: '121000248',
  internationalSwiftCode: 'WFBIUS6S',
} as const;

const SAVINGS_ROUTING_DETAILS = {
  achRoutingNumber: '125008547',
  domesticWireRoutingNumber: '121000248',
  internationalSwiftCode: 'WFBIUS6S',
} as const;

export async function ensureStarterBusinessData(uid: string) {
  try {
    const existing = await db
      .select()
      .from(businessAccounts)
      .where(eq(businessAccounts.userUid, uid));

    if (existing.length > 0) {
      const checking = existing.find((a) => a.accountType === 'checking');
      const savings = existing.find((a) => a.accountType === 'savings');
      if (!checking) {
        return existing;
      }

      const needsAccountInfoSync =
        checking.accountNumber !== CHECKING_ACCOUNT_DETAILS.accountNumber ||
        checking.achRoutingNumber !== CHECKING_ACCOUNT_DETAILS.achRoutingNumber ||
        checking.domesticWireRoutingNumber !== CHECKING_ACCOUNT_DETAILS.domesticWireRoutingNumber ||
        checking.internationalSwiftCode !== CHECKING_ACCOUNT_DETAILS.internationalSwiftCode ||
        checking.mask !== CHECKING_ACCOUNT_DETAILS.mask ||
        (savings ? savings.achRoutingNumber !== SAVINGS_ROUTING_DETAILS.achRoutingNumber : false);

      // Check if the reconciled 2024–2026 ledger has already been synced
      const markerRows = await db
        .select({ id: businessTransactions.id })
        .from(businessTransactions)
        .where(
          and(
            eq(businessTransactions.userUid, uid),
            eq(businessTransactions.accountId, checking.id),
            eq(businessTransactions.description, RECONCILED_LEDGER_MARKER)
          )
        )
        .limit(1);

      if (markerRows.length > 0 && !needsAccountInfoSync) {
        return existing;
      }

      // Migrate existing user's checking account to the reconciled ledger and/or account routing metadata atomically
      return await db.transaction(async (tx) => {
        const recheck = await tx
          .select({ id: businessTransactions.id })
          .from(businessTransactions)
          .where(
            and(
              eq(businessTransactions.userUid, uid),
              eq(businessTransactions.accountId, checking.id),
              eq(businessTransactions.description, RECONCILED_LEDGER_MARKER)
            )
          )
          .limit(1);

        const [freshChecking] = await tx
          .select()
          .from(businessAccounts)
          .where(and(eq(businessAccounts.id, checking.id), eq(businessAccounts.userUid, uid)));

        if (freshChecking) {
          if (recheck.length === 0) {
            // Remove only the 4 legacy placeholder checking rows, preserving any user-initiated transfers/Zelle activity
            await tx
              .delete(businessTransactions)
              .where(
                and(
                  eq(businessTransactions.userUid, uid),
                  eq(businessTransactions.accountId, freshChecking.id),
                  inArray(businessTransactions.description, LEGACY_STARTER_CHECKING_DESCRIPTIONS)
                )
              );

            await insertReconciledLedgerBatched(tx, uid, freshChecking.id);

            const priorUserDelta = freshChecking.balanceCents - LEGACY_STARTER_CHECKING_BALANCE_CENTS;
            const reconciledBalance = Math.max(0, RECONCILED_CHECKING_BALANCE_CENTS + priorUserDelta);

            await tx
              .update(businessAccounts)
              .set({
                accountCode: CHECKING_ACCOUNT_DETAILS.accountCode,
                mask: CHECKING_ACCOUNT_DETAILS.mask,
                accountNumber: CHECKING_ACCOUNT_DETAILS.accountNumber,
                achRoutingNumber: CHECKING_ACCOUNT_DETAILS.achRoutingNumber,
                domesticWireRoutingNumber: CHECKING_ACCOUNT_DETAILS.domesticWireRoutingNumber,
                internationalSwiftCode: CHECKING_ACCOUNT_DETAILS.internationalSwiftCode,
                balanceCents: reconciledBalance,
                availableCents: reconciledBalance,
                detailLabel: 'Reconciled Ledger',
                detailValue: 'A1 Retail · Jan 2024 – Dec 2026',
              })
              .where(and(eq(businessAccounts.id, freshChecking.id), eq(businessAccounts.userUid, uid)));
          } else {
            await tx
              .update(businessAccounts)
              .set({
                accountCode: CHECKING_ACCOUNT_DETAILS.accountCode,
                mask: CHECKING_ACCOUNT_DETAILS.mask,
                accountNumber: CHECKING_ACCOUNT_DETAILS.accountNumber,
                achRoutingNumber: CHECKING_ACCOUNT_DETAILS.achRoutingNumber,
                domesticWireRoutingNumber: CHECKING_ACCOUNT_DETAILS.domesticWireRoutingNumber,
                internationalSwiftCode: CHECKING_ACCOUNT_DETAILS.internationalSwiftCode,
              })
              .where(and(eq(businessAccounts.id, freshChecking.id), eq(businessAccounts.userUid, uid)));
          }
        }

        if (savings) {
          await tx
            .update(businessAccounts)
            .set({
              achRoutingNumber: SAVINGS_ROUTING_DETAILS.achRoutingNumber,
              domesticWireRoutingNumber: SAVINGS_ROUTING_DETAILS.domesticWireRoutingNumber,
              internationalSwiftCode: SAVINGS_ROUTING_DETAILS.internationalSwiftCode,
            })
            .where(and(eq(businessAccounts.id, savings.id), eq(businessAccounts.userUid, uid)));
        }

        return await tx
          .select()
          .from(businessAccounts)
          .where(eq(businessAccounts.userUid, uid));
      });
    }

    return await db.transaction(async (tx) => {
      const checkAgain = await tx
        .select()
        .from(businessAccounts)
        .where(eq(businessAccounts.userUid, uid));

      if (checkAgain.length > 0) {
        return checkAgain;
      }

      const insertedAccounts = await tx
        .insert(businessAccounts)
        .values([
          {
            userUid: uid,
            accountCode: CHECKING_ACCOUNT_DETAILS.accountCode,
            name: 'Navigate Business Checking',
            mask: CHECKING_ACCOUNT_DETAILS.mask,
            accountNumber: CHECKING_ACCOUNT_DETAILS.accountNumber,
            achRoutingNumber: CHECKING_ACCOUNT_DETAILS.achRoutingNumber,
            domesticWireRoutingNumber: CHECKING_ACCOUNT_DETAILS.domesticWireRoutingNumber,
            internationalSwiftCode: CHECKING_ACCOUNT_DETAILS.internationalSwiftCode,
            accountType: 'checking',
            balanceCents: RECONCILED_CHECKING_BALANCE_CENTS,
            availableCents: RECONCILED_CHECKING_BALANCE_CENTS,
            detailLabel: 'Reconciled Ledger',
            detailValue: 'A1 Retail · Jan 2024 – Dec 2026',
          },
          {
            userUid: uid,
            accountCode: 'sav-9104',
            name: 'Business Market Rate Savings',
            mask: '...9104',
            accountNumber: null,
            achRoutingNumber: SAVINGS_ROUTING_DETAILS.achRoutingNumber,
            domesticWireRoutingNumber: SAVINGS_ROUTING_DETAILS.domesticWireRoutingNumber,
            internationalSwiftCode: SAVINGS_ROUTING_DETAILS.internationalSwiftCode,
            accountType: 'savings',
            balanceCents: 12450000,
            availableCents: 12450000,
            detailLabel: 'Relationship Rate',
            detailValue: '2.50% APY',
          },
          {
            userUid: uid,
            accountCode: 'cc-3318',
            name: 'Signify Business Cash® Card',
            mask: '...3318',
            accountNumber: null,
            achRoutingNumber: null,
            domesticWireRoutingNumber: null,
            internationalSwiftCode: null,
            accountType: 'credit',
            balanceCents: 341280,
            availableCents: 2158720,
            detailLabel: 'Cash Rewards',
            detailValue: '$842.50 redeemable (2% unlimited)',
          },
          {
            userUid: uid,
            accountCode: 'loc-7702',
            name: 'BusinessLine® Line of Credit',
            mask: '...7702',
            accountNumber: null,
            achRoutingNumber: null,
            domesticWireRoutingNumber: null,
            internationalSwiftCode: null,
            accountType: 'loc',
            balanceCents: 0,
            availableCents: 5000000,
            detailLabel: 'Credit Limit',
            detailValue: '$50,000 available',
          },
        ])
        .returning();

      const chk = insertedAccounts.find((a) => a.accountCode === CHECKING_ACCOUNT_DETAILS.accountCode)!;
      const sav = insertedAccounts.find((a) => a.accountCode === 'sav-9104')!;
      const cc = insertedAccounts.find((a) => a.accountCode === 'cc-3318')!;

      // Insert full reconciled Jan 2024 – Dec 2026 operating transactions for Checking
      await insertReconciledLedgerBatched(tx, uid, chk.id);

      // Keep starter transactions for Savings and Business Credit Card
      await tx.insert(businessTransactions).values([
        {
          userUid: uid,
          accountId: sav.id,
          txDate: 'Nov 30, 2026',
          description: 'Monthly Interest Paid',
          category: 'Interest',
          amountCents: 25642,
          status: 'Posted',
        },
        {
          userUid: uid,
          accountId: cc.id,
          txDate: 'Dec 01, 2026',
          description: 'Uline Shipping Supplies',
          category: 'Office & Supplies (2% back)',
          amountCents: -68450,
          status: 'Posted',
        },
      ]);

      return insertedAccounts;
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

      const formattedDate = new Date().toLocaleDateString('en-US', {
        month: 'short',
        day: '2-digit',
        year: 'numeric',
      });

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

      const formattedDate = new Date().toLocaleDateString('en-US', {
        month: 'short',
        day: '2-digit',
        year: 'numeric',
      });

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

      const formattedDate = new Date().toLocaleDateString('en-US', {
        month: 'short',
        day: '2-digit',
        year: 'numeric',
      });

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

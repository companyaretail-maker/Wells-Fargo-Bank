import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import {
  AlignmentType,
  BorderStyle,
  Document,
  Footer,
  ImageRun,
  Packer,
  PageBreak,
  PageNumber,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from 'docx';
import {
  ACCOUNT_OPEN_DAY,
  ACCOUNT_OPEN_MONTH_KEY,
  FULL_MONTH_NAMES,
  MERCURY_DEPOSIT_DESCRIPTION,
  SHORT_MONTH_NAMES,
  extractCheckNumber,
  formatLongDateLabel,
  getCurrentMonthKey,
  getMonthKeyFromTxDate,
  getStatementMonthOptions,
  parseTxDateToIso,
} from '../data/reconciledLedgerData';
import type { SqlBusinessAccount, SqlBusinessTransaction } from './api';

export interface StatementTransactionRow {
  id: number;
  txDate: string;
  shortSlashDate: string;
  isoDate: string;
  monthKey: string;
  checkNumber: string;
  description: string;
  category: string;
  status: string;
  amountCents: number;
  runningBalanceCents: number;
}

export interface StatementDailyBalanceRow {
  isoDate: string;
  shortSlashDate: string;
  monthKey: string;
  endingBalanceCents: number;
  depositsCents: number;
  withdrawalsCents: number;
  txCount: number;
}

export interface StatementMonthlyRollupRow {
  monthKey: string;
  monthLabel: string;
  beginningBalanceCents: number;
  depositsCents: number;
  withdrawalsCents: number;
  netChangeCents: number;
  endingBalanceCents: number;
  txCount: number;
  verificationCode: string;
  dailyBalances: StatementDailyBalanceRow[];
}

export interface StatementCategorySummaryRow {
  category: string;
  txCount: number;
  totalCents: number;
}

export interface StatementModel {
  businessName: string;
  businessLegalLine: string;
  businessStreetLine: string;
  businessLocationLine: string;
  accountHolder: string;
  accountName: string;
  accountMask: string;
  accountNumberDisplay: string;
  achRoutingDisplay: string;
  domesticWireRoutingDisplay: string;
  accountTypeLabel: string;
  startMonthKey: string;
  endMonthKey: string;
  periodLabel: string;
  startShortSlash: string;
  endShortSlash: string;
  periodShortSlug: string;
  generatedDateLabel: string;
  referenceId: string;
  verificationBarcodeValue: string;
  beginningBalanceCents: number;
  totalDepositsCents: number;
  totalWithdrawalsCents: number;
  netChangeCents: number;
  endingBalanceCents: number;
  averageLedgerBalanceCents: number;
  depositCount: number;
  withdrawalCount: number;
  rows: StatementTransactionRow[];
  dailyBalances: StatementDailyBalanceRow[];
  monthlyRollup: StatementMonthlyRollupRow[];
  categorySummary: StatementCategorySummaryRow[];
}

export const BUSINESS_STREET_ADDRESS = '909 1ST AVE STE 100';
export const BUSINESS_CITY_STATE_ZIP = 'SEATTLE, WA 98104-1066';

const CODE39_PATTERNS: Record<string, string> = {
  '0': '000110100',
  '1': '100100001',
  '2': '001100001',
  '3': '101100000',
  '4': '000110001',
  '5': '100110000',
  '6': '001110000',
  '7': '000100101',
  '8': '100100100',
  '9': '001100100',
  A: '100001001',
  B: '001001001',
  C: '101001000',
  D: '000011001',
  E: '100011000',
  F: '001011000',
  G: '000001101',
  H: '100001100',
  I: '001001100',
  J: '000011100',
  K: '100000011',
  L: '001000011',
  M: '101000010',
  N: '000010011',
  O: '100010010',
  P: '001010010',
  Q: '000000111',
  R: '100000110',
  S: '001000110',
  T: '000010110',
  U: '110000001',
  V: '011000001',
  W: '111000000',
  X: '010010001',
  Y: '110010000',
  Z: '011010000',
  '-': '010000101',
  '.': '110000100',
  ' ': '011000100',
  $: '010101000',
  '/': '010100010',
  '+': '010001010',
  '%': '000101010',
  '*': '010010100',
};

export function encodeCode39Bars(rawValue: string): {
  bars: { x: number; w: number }[];
  totalWidth: number;
  normalized: string;
} {
  const normalized = rawValue
    .toUpperCase()
    .split('')
    .filter((ch) => ch !== '*' && Boolean(CODE39_PATTERNS[ch]))
    .join('');
  const wrapped = `*${normalized || 'WF-STMT'}*`;
  const narrow = 1;
  const wide = 2.6;
  const bars: { x: number; w: number }[] = [];
  let cursor = 0;

  for (let c = 0; c < wrapped.length; c++) {
    const pattern = CODE39_PATTERNS[wrapped[c]];
    if (!pattern) continue;
    for (let i = 0; i < pattern.length; i++) {
      const width = pattern[i] === '1' ? wide : narrow;
      if (i % 2 === 0) {
        bars.push({ x: cursor, w: width });
      }
      cursor += width;
    }
    if (c < wrapped.length - 1) {
      cursor += narrow;
    }
  }

  return { bars, totalWidth: cursor, normalized };
}

function computeVerificationCode(prefix: string, seed: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < seed.length; i++) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  const token = (hash >>> 0).toString(36).toUpperCase().padStart(6, '0').slice(-6);
  return `${prefix}-${token}`;
}

function buildDailyBalancesForRows(rows: StatementTransactionRow[]): StatementDailyBalanceRow[] {
  const map = new Map<string, StatementDailyBalanceRow>();
  for (const row of rows) {
    const existing = map.get(row.isoDate);
    if (!existing) {
      map.set(row.isoDate, {
        isoDate: row.isoDate,
        shortSlashDate: row.shortSlashDate,
        monthKey: row.monthKey,
        endingBalanceCents: row.runningBalanceCents,
        depositsCents: row.amountCents >= 0 ? row.amountCents : 0,
        withdrawalsCents: row.amountCents < 0 ? Math.abs(row.amountCents) : 0,
        txCount: 1,
      });
    } else {
      existing.endingBalanceCents = row.runningBalanceCents;
      if (row.amountCents >= 0) existing.depositsCents += row.amountCents;
      else existing.withdrawalsCents += Math.abs(row.amountCents);
      existing.txCount += 1;
    }
  }
  return Array.from(map.values()).sort((a, b) => a.isoDate.localeCompare(b.isoDate));
}

function drawPdfCode39Barcode(
  doc: jsPDF,
  code: string,
  x: number,
  y: number,
  width: number,
  height: number,
  label?: string
) {
  const { bars, totalWidth } = encodeCode39Bars(code);
  const scaleX = width / Math.max(1, totalWidth);
  doc.setFillColor(255, 255, 255);
  doc.rect(x - 2, y - 2, width + 4, height + (label ? 12 : 4), 'F');
  doc.setFillColor(0, 0, 0);
  for (const bar of bars) {
    doc.rect(x + bar.x * scaleX, y, Math.max(0.5, bar.w * scaleX), height, 'F');
  }
  if (label) {
    doc.setFont('courier', 'bold');
    doc.setFontSize(6.5);
    doc.setTextColor(30, 30, 30);
    doc.text(label, x + width / 2, y + height + 7.5, { align: 'center' });
  }
}

function renderBarcodePngBytes(code: string, widthPx = 420, heightPx = 68): Uint8Array | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = widthPx;
  canvas.height = heightPx;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, widthPx, heightPx);

  const quietZone = 14;
  const drawW = widthPx - quietZone * 2;
  const barTop = 4;
  const barHeight = heightPx - 22;
  const { bars, totalWidth, normalized } = encodeCode39Bars(code);
  const scaleX = drawW / Math.max(1, totalWidth);

  ctx.fillStyle = '#000000';
  for (const bar of bars) {
    const bx = Math.round(quietZone + bar.x * scaleX);
    const bw = Math.max(1, Math.round(bar.w * scaleX));
    ctx.fillRect(bx, barTop, bw, barHeight);
  }

  ctx.fillStyle = '#141414';
  ctx.font = 'bold 12px "Courier New", Courier, monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillText(normalized, widthPx / 2, barTop + barHeight + 3);

  const dataUrl = canvas.toDataURL('image/png');
  const base64 = dataUrl.split(',')[1];
  if (!base64) return null;
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function getDaysInMonth(year: number, month: number): number {
  return new Date(year, month, 0).getDate();
}

function parseMonthKey(monthKey: string): { year: number; month: number } | null {
  const match = monthKey.match(/^(\d{4})-(\d{2})$/);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  if (month < 1 || month > 12) return null;
  return { year, month };
}

function toShortSlashDate(isoDate: string): string {
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  return `${Number(parts[1])}/${Number(parts[2])}`;
}

export function formatCurrencyCents(cents: number, showSign = false): string {
  const absFormatted = (Math.abs(cents) / 100).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  if (cents < 0) return `-$${absFormatted}`;
  if (showSign && cents > 0) return `+$${absFormatted}`;
  return `$${absFormatted}`;
}

export function formatPlainNumberCents(cents: number): string {
  const absFormatted = (Math.abs(cents) / 100).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return cents < 0 ? `-${absFormatted}` : absFormatted;
}

export function formatStatementPeriodRange(
  startMonthKey: string,
  endMonthKey: string,
  referenceDate: Date = new Date()
): string {
  const startParts = parseMonthKey(startMonthKey);
  const endParts = parseMonthKey(endMonthKey);
  if (!startParts || !endParts) {
    return `${startMonthKey} – ${endMonthKey}`;
  }

  const startDay = startMonthKey === ACCOUNT_OPEN_MONTH_KEY ? ACCOUNT_OPEN_DAY : 1;
  const currentMonthKey = getCurrentMonthKey(referenceDate);
  const isLiveCurrentMonth = endMonthKey === currentMonthKey;

  let endDay = getDaysInMonth(endParts.year, endParts.month);
  if (isLiveCurrentMonth) {
    const todayDay = referenceDate.getDate();
    endDay = endMonthKey === ACCOUNT_OPEN_MONTH_KEY ? Math.max(ACCOUNT_OPEN_DAY, todayDay) : todayDay;
  }

  const startMonthName = FULL_MONTH_NAMES[startParts.month - 1];
  const endMonthName = FULL_MONTH_NAMES[endParts.month - 1];
  return `${startMonthName} ${startDay}, ${startParts.year} - ${endMonthName} ${endDay}, ${endParts.year}`;
}

function getStartEndSlashDates(
  startMonthKey: string,
  endMonthKey: string,
  referenceDate: Date
): { startShortSlash: string; endShortSlash: string } {
  const startParts = parseMonthKey(startMonthKey);
  const endParts = parseMonthKey(endMonthKey);
  if (!startParts || !endParts) {
    return { startShortSlash: startMonthKey, endShortSlash: endMonthKey };
  }
  const startDay = startMonthKey === ACCOUNT_OPEN_MONTH_KEY ? ACCOUNT_OPEN_DAY : 1;
  const currentMonthKey = getCurrentMonthKey(referenceDate);
  let endDay = getDaysInMonth(endParts.year, endParts.month);
  if (endMonthKey === currentMonthKey) {
    const todayDay = referenceDate.getDate();
    endDay = endMonthKey === ACCOUNT_OPEN_MONTH_KEY ? Math.max(ACCOUNT_OPEN_DAY, todayDay) : todayDay;
  }
  return {
    startShortSlash: `${startParts.month}/${startDay}`,
    endShortSlash: `${endParts.month}/${endDay}`,
  };
}

export function buildStatementModel(params: {
  accounts: SqlBusinessAccount[];
  selectedAccountId: number | 'all';
  transactions: SqlBusinessTransaction[];
  startMonthKey: string;
  endMonthKey: string;
  accountHolder: string;
  referenceDate?: Date;
}): StatementModel {
  const { accounts, selectedAccountId, transactions, accountHolder } = params;
  const now = params.referenceDate ?? new Date();
  const dynamicMonths = getStatementMonthOptions(now);

  const clampedStart =
    params.startMonthKey < ACCOUNT_OPEN_MONTH_KEY ? ACCOUNT_OPEN_MONTH_KEY : params.startMonthKey;
  const startMonthKey = clampedStart <= params.endMonthKey ? clampedStart : params.endMonthKey;
  const endMonthKey = clampedStart <= params.endMonthKey ? params.endMonthKey : clampedStart;

  const targetAccount =
    selectedAccountId === 'all'
      ? accounts.find((a) => a.accountType === 'checking') ?? accounts[0] ?? null
      : accounts.find((a) => a.id === selectedAccountId) ?? null;

  const scopedAccounts = targetAccount
    ? [targetAccount]
    : accounts.filter((a) => a.accountType === 'checking' || a.accountType === 'savings');
  const scopedAccountIds = new Set(scopedAccounts.map((a) => a.id));

  const scopedTx = transactions
    .filter((tx) => (targetAccount ? tx.accountId === targetAccount.id : scopedAccountIds.has(tx.accountId)))
    .map((tx) => ({
      ...tx,
      isoDate: parseTxDateToIso(tx.txDate),
      monthKey: getMonthKeyFromTxDate(tx.txDate),
    }))
    .sort((a, b) => {
      if (a.isoDate !== b.isoDate) return a.isoDate.localeCompare(b.isoDate);
      if (a.description === MERCURY_DEPOSIT_DESCRIPTION && b.description !== MERCURY_DEPOSIT_DESCRIPTION) {
        return -1;
      }
      if (b.description === MERCURY_DEPOSIT_DESCRIPTION && a.description !== MERCURY_DEPOSIT_DESCRIPTION) {
        return 1;
      }
      return a.id - b.id;
    });

  const currentTotalBalanceCents = scopedAccounts.reduce((sum, a) => sum + a.balanceCents, 0);
  const allRecordedTxSumCents = scopedTx.reduce((sum, tx) => sum + tx.amountCents, 0);
  const epochOpeningBalanceCents = currentTotalBalanceCents - allRecordedTxSumCents;

  let runningCents = epochOpeningBalanceCents;
  for (const tx of scopedTx) {
    if (tx.monthKey < startMonthKey) {
      runningCents += tx.amountCents;
    }
  }
  const beginningBalanceCents = runningCents;

  const inRangeTx = scopedTx.filter(
    (tx) => tx.monthKey >= startMonthKey && tx.monthKey <= endMonthKey
  );

  let totalDepositsCents = 0;
  let totalWithdrawalsCents = 0;
  let depositCount = 0;
  let withdrawalCount = 0;

  const rows: StatementTransactionRow[] = [];
  const categoryMap = new Map<string, { txCount: number; totalCents: number }>();

  for (const tx of inRangeTx) {
    runningCents += tx.amountCents;
    if (tx.amountCents >= 0) {
      totalDepositsCents += tx.amountCents;
      depositCount += 1;
    } else {
      totalWithdrawalsCents += Math.abs(tx.amountCents);
      withdrawalCount += 1;
    }

    rows.push({
      id: tx.id,
      txDate: tx.txDate,
      shortSlashDate: toShortSlashDate(tx.isoDate),
      isoDate: tx.isoDate,
      monthKey: tx.monthKey,
      checkNumber: extractCheckNumber(tx.description),
      description: tx.description,
      category: tx.category,
      status: tx.status,
      amountCents: tx.amountCents,
      runningBalanceCents: runningCents,
    });

    const prevCat = categoryMap.get(tx.category) ?? { txCount: 0, totalCents: 0 };
    categoryMap.set(tx.category, {
      txCount: prevCat.txCount + 1,
      totalCents: prevCat.totalCents + tx.amountCents,
    });
  }

  const netChangeCents = totalDepositsCents - totalWithdrawalsCents;
  const endingBalanceCents = beginningBalanceCents + netChangeCents;

  const averageLedgerBalanceCents =
    rows.length > 0
      ? Math.round(
          rows.reduce((sum, row) => sum + row.runningBalanceCents, 0) / rows.length
        )
      : endingBalanceCents;

  const monthOptionsInRange = dynamicMonths.filter(
    (m) => m.monthKey >= startMonthKey && m.monthKey <= endMonthKey
  );

  const dailyBalances = buildDailyBalancesForRows(rows);

  let monthlyCursorBalance = beginningBalanceCents;
  const monthlyRollup: StatementMonthlyRollupRow[] = monthOptionsInRange.map((m) => {
    const monthRows = rows.filter((r) => r.monthKey === m.monthKey);
    const mDeposits = monthRows
      .filter((r) => r.amountCents >= 0)
      .reduce((s, r) => s + r.amountCents, 0);
    const mWithdrawals = monthRows
      .filter((r) => r.amountCents < 0)
      .reduce((s, r) => s + Math.abs(r.amountCents), 0);
    const mNet = mDeposits - mWithdrawals;
    const mBegin = monthlyCursorBalance;
    const mEnd = mBegin + mNet;
    monthlyCursorBalance = mEnd;
    const monthKeyCompact = m.monthKey.replace('-', '');
    const verificationCode = computeVerificationCode(
      `WF-${monthKeyCompact}`,
      `${m.monthKey}|${monthRows.length}|${mBegin}|${mDeposits}|${mWithdrawals}|${mEnd}|${BUSINESS_STREET_ADDRESS}`
    );

    return {
      monthKey: m.monthKey,
      monthLabel: m.shortLabel || `${SHORT_MONTH_NAMES[m.month - 1]} ${m.year}`,
      beginningBalanceCents: mBegin,
      depositsCents: mDeposits,
      withdrawalsCents: mWithdrawals,
      netChangeCents: mNet,
      endingBalanceCents: mEnd,
      txCount: monthRows.length,
      verificationCode,
      dailyBalances: buildDailyBalancesForRows(monthRows),
    };
  });

  const categorySummary: StatementCategorySummaryRow[] = Array.from(categoryMap.entries())
    .map(([category, stats]) => ({
      category,
      txCount: stats.txCount,
      totalCents: stats.totalCents,
    }))
    .sort((a, b) => Math.abs(b.totalCents) - Math.abs(a.totalCents));

  const periodLabel = formatStatementPeriodRange(startMonthKey, endMonthKey, now);
  const { startShortSlash, endShortSlash } = getStartEndSlashDates(startMonthKey, endMonthKey, now);
  const periodShortSlug =
    startMonthKey === endMonthKey ? startMonthKey : `${startMonthKey}_to_${endMonthKey}`;

  const accountTypeLabel = targetAccount
    ? targetAccount.accountType === 'checking'
      ? 'Business Checking'
      : targetAccount.accountType === 'savings'
      ? 'Business Savings'
      : 'Business Account'
    : 'Business Checking';

  const verificationBarcodeValue =
    monthlyRollup.length === 1
      ? monthlyRollup[0].verificationCode
      : computeVerificationCode(
          `WF-${startMonthKey.replace('-', '').slice(2)}${endMonthKey.replace('-', '').slice(4)}`,
          `${startMonthKey}|${endMonthKey}|${rows.length}|${beginningBalanceCents}|${endingBalanceCents}|${BUSINESS_STREET_ADDRESS}`
        );

  return {
    businessName: 'A1 RETAIL COMPANY LLC',
    businessLegalLine: 'A1 RETAIL SNEAKER COMPANY',
    businessStreetLine: BUSINESS_STREET_ADDRESS,
    businessLocationLine: BUSINESS_CITY_STATE_ZIP,
    accountHolder,
    accountName: targetAccount ? targetAccount.name : 'Initiate Business Checking',
    accountMask: targetAccount ? targetAccount.mask : 'Checking',
    accountNumberDisplay:
      targetAccount?.accountNumber || targetAccount?.mask || 'Business Checking',
    achRoutingDisplay: targetAccount?.achRoutingNumber || 'On file',
    domesticWireRoutingDisplay: targetAccount?.domesticWireRoutingNumber || 'On file',
    accountTypeLabel,
    startMonthKey,
    endMonthKey,
    periodLabel,
    startShortSlash,
    endShortSlash,
    periodShortSlug,
    generatedDateLabel: formatLongDateLabel(now),
    referenceId: verificationBarcodeValue,
    verificationBarcodeValue,
    beginningBalanceCents,
    totalDepositsCents,
    totalWithdrawalsCents,
    netChangeCents,
    endingBalanceCents,
    averageLedgerBalanceCents,
    depositCount,
    withdrawalCount,
    rows,
    dailyBalances,
    monthlyRollup,
    categorySummary,
  };
}

function triggerBlobDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

function drawWellsFargoStatementHeader(
  doc: jsPDF,
  model: StatementModel,
  pageNum: number,
  totalPages: number,
  margin: number,
  pageWidth: number
) {
  // Title on left matching clean white Wells Fargo statement layout
  doc.setTextColor(0, 0, 0);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(19.5);
  doc.text(`Wells Fargo ${model.accountName}`, margin, 48);

  // Subtitle row: Account number: XXXXX ■ Period ■ Page X of Y
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.2);
  let xCursor = margin;
  const subY = 66;
  doc.text('Account number: ', xCursor, subY);
  xCursor += doc.getTextWidth('Account number: ');

  doc.setFont('helvetica', 'bold');
  doc.text(model.accountNumberDisplay, xCursor, subY);
  xCursor += doc.getTextWidth(model.accountNumberDisplay) + 6;

  doc.setFillColor(0, 0, 0);
  doc.rect(xCursor, subY - 5.5, 4.5, 4.5, 'F');
  xCursor += 11;

  doc.setFont('helvetica', 'normal');
  doc.text(model.periodLabel, xCursor, subY);
  xCursor += doc.getTextWidth(model.periodLabel) + 6;

  doc.rect(xCursor, subY - 5.5, 4.5, 4.5, 'F');
  xCursor += 11;

  doc.text(`Page ${pageNum} of ${totalPages}`, xCursor, subY);

  // Top-right Square Red Wells Fargo Badge with Gold Serif Wordmark
  const badgeSize = 48;
  const badgeX = pageWidth - margin - badgeSize;
  const badgeY = 26;
  doc.setFillColor(215, 30, 40); // #D71E28
  doc.rect(badgeX, badgeY, badgeSize, badgeSize, 'F');

  // Thin vertical hairline beside square badge
  doc.setDrawColor(40, 40, 40);
  doc.setLineWidth(0.5);
  doc.line(badgeX + badgeSize + 2.5, badgeY, badgeX + badgeSize + 2.5, badgeY + badgeSize);

  doc.setTextColor(255, 205, 65); // #FFCD41 gold serif wordmark
  doc.setFont('times', 'bold');
  doc.setFontSize(10.5);
  doc.text('WELLS', badgeX + badgeSize / 2, badgeY + 22, { align: 'center' });
  doc.text('FARGO', badgeX + badgeSize / 2, badgeY + 34, { align: 'center' });
}

export function exportStatementPdf(model: StatementModel) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'letter' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 42;
  const colGap = 24;
  const leftColW = 300;
  const rightColX = margin + leftColW + colGap;
  const rightColW = pageWidth - margin - rightColX;

  // PAGE 1: Cover Summary Page matching Wells Fargo Business Checking PDF layout
  // 1. Business Entity & Address (Left) + Questions? Block with thick left vertical bar (Right)
  const upperY = 148;
  doc.setTextColor(0, 0, 0);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.text(model.businessName, margin, upperY);
  doc.text(model.businessLegalLine, margin, upperY + 13);
  doc.text(model.businessStreetLine, margin, upperY + 26);
  doc.text(model.businessLocationLine, margin, upperY + 39);

  // Bold vertical black rule on left of Questions? block
  const qBarX = rightColX - 8;
  doc.setDrawColor(0, 0, 0);
  doc.setLineWidth(2.2);
  doc.line(qBarX, upperY - 12, qBarX, upperY + 110);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.text('Questions?', rightColX, upperY - 1);

  doc.setFont('helvetica', 'oblique');
  doc.setFontSize(8.2);
  doc.text('Available by phone 24 hours a day, 7 days a week:', rightColX, upperY + 14);
  doc.text('Telecommunications Relay Services calls accepted', rightColX, upperY + 25);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text('1-800-CALL-WELLS', rightColX, upperY + 41);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.text('(1-800-225-5935)', rightColX + 102, upperY + 41);

  doc.setFont('helvetica', 'oblique');
  doc.setFontSize(8.2);
  doc.text('TTY:', rightColX, upperY + 56);
  doc.setFont('helvetica', 'normal');
  doc.text('1-800-877-4833', rightColX + 26, upperY + 56);

  doc.setFont('helvetica', 'oblique');
  doc.text('En español:', rightColX, upperY + 68);
  doc.setFont('helvetica', 'normal');
  doc.text('1-877-337-7454', rightColX + 54, upperY + 68);

  doc.setFont('helvetica', 'oblique');
  doc.text('Online:', rightColX, upperY + 81);
  doc.setFont('helvetica', 'normal');
  doc.text('wellsfargo.com/biz', rightColX + 34, upperY + 81);

  doc.setFont('helvetica', 'oblique');
  doc.text('Write:', rightColX, upperY + 95);
  doc.setFont('helvetica', 'normal');
  doc.text('Wells Fargo Bank, N.A.', rightColX + 30, upperY + 95);
  doc.text('P.O. Box 6995', rightColX + 30, upperY + 106);
  doc.text('Portland, OR 97228-6995', rightColX + 30, upperY + 117);

  // 2. Middle Two-Column Section: Business Banking Overview (Left) + Account Options (Right)
  const midY = 304;
  doc.setLineWidth(2.5);
  doc.line(margin, midY, margin + leftColW, midY);
  doc.line(rightColX, midY, pageWidth - margin, midY);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text('Your Business and Wells Fargo', margin, midY + 15);
  doc.text('Account Options', rightColX, midY + 15);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  const leftBodyLines = doc.splitTextToSize(
    'Building a strong banking foundation helps your business manage inventory purchases, marketplace payouts, and cash reserves efficiently. Explore business resources and cash management tools online at wellsfargo.com/biz.',
    leftColW - 8
  );
  doc.text(leftBodyLines, margin, midY + 30);

  doc.setFont('helvetica', 'oblique');
  doc.setFontSize(8.2);
  const optHelpLines = doc.splitTextToSize(
    'A check mark in the box indicates active account services for A1 Retail Company LLC. Visit wellsfargo.com/biz or call customer care to update options.',
    rightColW
  );
  doc.text(optHelpLines, rightColX, midY + 29);

  const optionsList: { label: string; checked: boolean }[] = [
    { label: 'Business Online Banking', checked: true },
    { label: 'Online Statements', checked: true },
    { label: 'Business Bill Pay', checked: true },
    { label: 'Business Spending Report', checked: true },
    { label: 'Overdraft Protection', checked: false },
  ];

  let optRowY = midY + 68;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.8);
  optionsList.forEach((opt) => {
    doc.text(opt.label, rightColX, optRowY);
    const boxSize = 8.5;
    const boxX = pageWidth - margin - boxSize;
    const boxY = optRowY - 7.5;
    doc.setLineWidth(0.7);
    doc.rect(boxX, boxY, boxSize, boxSize);
    if (opt.checked) {
      doc.setLineWidth(1.2);
      doc.line(boxX + 1.8, boxY + 4.4, boxX + 3.8, boxY + 6.7);
      doc.line(boxX + 3.8, boxY + 6.7, boxX + 7.2, boxY + 2.0);
    }
    optRowY += 15;
  });

  // 3. Full-Width Horizontal Notice Strip
  const stripY = 472;
  doc.setLineWidth(1.4);
  doc.line(margin, stripY, pageWidth - margin, stripY);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.4);
  doc.text(
    'Statement Period Summary — Online Retail Footwear, Apparel & Accessories Account',
    margin,
    stripY + 16
  );
  const stripLines = doc.splitTextToSize(
    'All electronic settlements, supplier purchases, and carrier disbursements are itemized in chronological order starting on page 2. Please review your statement promptly and report any discrepancies.',
    pageWidth - margin * 2
  );
  doc.text(stripLines, margin, stripY + 32);

  // 4. Lower Split: Activity summary (Left) + Account & Routing Block (Right)
  const actY = 560;
  doc.setLineWidth(2.4);
  doc.line(margin, actY, margin + 272, actY);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('Activity summary', margin, actY + 14);

  const actLeftX = margin + 26;
  const actRightX = margin + 272;
  let rowY = actY + 29;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text(`Beginning balance on ${model.startShortSlash}`, actLeftX, rowY);
  doc.text(formatCurrencyCents(model.beginningBalanceCents), actRightX, rowY, { align: 'right' });

  rowY += 14;
  doc.text('Deposits/Credits', actLeftX, rowY);
  doc.text(formatPlainNumberCents(model.totalDepositsCents), actRightX, rowY, { align: 'right' });

  rowY += 14;
  doc.text('Withdrawals/Debits', actLeftX, rowY);
  doc.text(`- ${formatPlainNumberCents(model.totalWithdrawalsCents)}`, actRightX, rowY, {
    align: 'right',
  });

  rowY += 5;
  doc.setLineWidth(2.4);
  doc.line(actLeftX, rowY, actRightX, rowY);

  rowY += 13;
  doc.setFont('helvetica', 'bold');
  doc.text(`Ending balance on ${model.endShortSlash}`, actLeftX, rowY);
  doc.text(formatPlainNumberCents(model.endingBalanceCents), actRightX, rowY, { align: 'right' });

  rowY += 20;
  doc.setFont('helvetica', 'normal');
  doc.text('Average ledger balance this period', actLeftX, rowY);
  doc.text(formatCurrencyCents(model.averageLedgerBalanceCents), actRightX, rowY, {
    align: 'right',
  });

  // Right Block: Account number & Routing numbers preceded by thick vertical bar
  const acctBarX = rightColX - 8;
  doc.setLineWidth(2.2);
  doc.line(acctBarX, actY, acctBarX, actY + 96);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.text(`Account number:  ${model.accountNumberDisplay}`, rightColX, actY + 12);
  doc.text(model.businessName, rightColX, actY + 24);

  doc.setFont('helvetica', 'oblique');
  doc.text('Washington account terms and conditions apply', rightColX, actY + 35);

  doc.setFont('helvetica', 'normal');
  doc.text('For Direct Deposit use', rightColX, actY + 52);
  doc.text(`Routing Number (RTN): ${model.achRoutingDisplay}`, rightColX, actY + 62);

  doc.text('For Wire Transfers use', rightColX, actY + 78);
  doc.text(`Routing Number (RTN): ${model.domesticWireRoutingDisplay}`, rightColX, actY + 88);

  // Page 1 Statement Verification Barcode Strip
  const verY = 678;
  doc.setDrawColor(190, 190, 190);
  doc.setLineWidth(0.7);
  doc.line(margin, verY, pageWidth - margin, verY);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(0, 0, 0);
  doc.text('Statement Verification Code', margin, verY + 15);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(65, 65, 65);
  doc.text(`Ref: ${model.verificationBarcodeValue}`, margin, verY + 26);
  doc.text(`${model.businessStreetLine}, ${model.businessLocationLine}`, margin, verY + 37);
  doc.text(`Period: ${model.periodLabel}`, margin, verY + 48);

  drawPdfCode39Barcode(
    doc,
    model.verificationBarcodeValue,
    pageWidth - margin - 210,
    verY + 8,
    208,
    28,
    model.verificationBarcodeValue
  );

  // PAGE 2+: Transaction History Table in Wells Fargo Business Statement layout
  doc.addPage();
  doc.setLineWidth(2.4);
  doc.setDrawColor(0, 0, 0);
  doc.line(margin, 94, pageWidth - margin, 94);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11.5);
  doc.setTextColor(0, 0, 0);
  doc.text('Transaction history', margin, 110);

  autoTable(doc, {
    startY: 120,
    margin: { top: 96, left: margin, right: margin, bottom: 44 },
    head: [
      [
        'Date',
        'Check\nNumber',
        'Description',
        'Deposits/\nCredits',
        'Withdrawals/\nDebits',
        'Ending daily\nbalance',
      ],
    ],
    body:
      model.rows.length > 0
        ? model.rows.map((row) => [
            row.shortSlashDate,
            row.checkNumber,
            row.description,
            row.amountCents >= 0 ? formatPlainNumberCents(row.amountCents) : '',
            row.amountCents < 0 ? formatPlainNumberCents(Math.abs(row.amountCents)) : '',
            formatPlainNumberCents(row.runningBalanceCents),
          ])
        : [
            [
              model.startShortSlash,
              '',
              'No posted transactions in this period.',
              '',
              '',
              formatPlainNumberCents(model.endingBalanceCents),
            ],
          ],
    foot: [
      [
        '',
        '',
        'Totals',
        formatPlainNumberCents(model.totalDepositsCents),
        formatPlainNumberCents(model.totalWithdrawalsCents),
        formatPlainNumberCents(model.endingBalanceCents),
      ],
    ],
    theme: 'plain',
    styles: {
      font: 'helvetica',
      fontSize: 8,
      cellPadding: { top: 4.5, right: 4, bottom: 4.5, left: 4 },
      textColor: [0, 0, 0],
      overflow: 'linebreak',
    },
    headStyles: {
      fontStyle: 'bold',
      fontSize: 8,
      textColor: [0, 0, 0],
      fillColor: [255, 255, 255],
      lineWidth: { top: 1.2, bottom: 1.2 },
      lineColor: [0, 0, 0],
    },
    footStyles: {
      fontStyle: 'bold',
      fontSize: 8.2,
      textColor: [0, 0, 0],
      fillColor: [248, 248, 248],
      lineWidth: { top: 1.2, bottom: 1.2 },
      lineColor: [0, 0, 0],
    },
    alternateRowStyles: {
      fillColor: [248, 248, 248],
    },
    columnStyles: {
      0: { cellWidth: 42 },
      1: { cellWidth: 42, halign: 'center' },
      2: { cellWidth: 234 },
      3: { halign: 'right', cellWidth: 70 },
      4: { halign: 'right', cellWidth: 70 },
      5: { halign: 'right', cellWidth: 70, fontStyle: 'bold' },
    },
  });

  // DEDICATED SECTION: Daily Balance Summary & Verification Barcode for Each Month
  doc.addPage();
  let dbY = 100;
  doc.setLineWidth(2.4);
  doc.setDrawColor(0, 0, 0);
  doc.line(margin, dbY - 6, pageWidth - margin, dbY - 6);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11.5);
  doc.setTextColor(0, 0, 0);
  doc.text('Daily balances & monthly verification', margin, dbY + 10);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.8);
  doc.setTextColor(70, 70, 70);
  doc.text(
    `${model.businessName} · ${model.businessStreetLine}, ${model.businessLocationLine}`,
    margin,
    dbY + 22
  );
  dbY += 36;

  const contentW = pageWidth - margin * 2;
  const pairCols = 3;
  const pairW = contentW / pairCols;
  const rowH = 13.5;

  for (const month of model.monthlyRollup) {
    const dbRows = month.dailyBalances;
    const gridRows = Math.max(1, Math.ceil(dbRows.length / pairCols));
    const blockH = 54 + 16 + gridRows * rowH + 18;

    if (dbY + blockH > pageHeight - 40) {
      doc.addPage();
      dbY = 100;
    }

    // Month header container
    doc.setFillColor(246, 245, 244);
    doc.setDrawColor(210, 206, 203);
    doc.setLineWidth(0.6);
    doc.rect(margin, dbY, contentW, 48, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.8);
    doc.setTextColor(0, 0, 0);
    doc.text(month.monthLabel, margin + 8, dbY + 15);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.6);
    doc.setTextColor(55, 55, 55);
    doc.text(
      `Beginning: ${formatCurrencyCents(month.beginningBalanceCents)}   Deposits: +${formatCurrencyCents(month.depositsCents)}   Withdrawals: -${formatCurrencyCents(month.withdrawalsCents)}`,
      margin + 8,
      dbY + 28
    );
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(0, 0, 0);
    doc.text(
      `Ending Balance: ${formatCurrencyCents(month.endingBalanceCents)}   ·   ${month.txCount} ${month.txCount === 1 ? 'item' : 'items'}`,
      margin + 8,
      dbY + 40
    );

    // Monthly Code 39 verification barcode on right side of month banner
    drawPdfCode39Barcode(
      doc,
      month.verificationCode,
      pageWidth - margin - 178,
      dbY + 5,
      170,
      26,
      month.verificationCode
    );

    dbY += 50;

    // 3-column Daily Balances header bar
    doc.setDrawColor(0, 0, 0);
    doc.setLineWidth(1);
    doc.line(margin, dbY, pageWidth - margin, dbY);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(0, 0, 0);
    for (let c = 0; c < pairCols; c++) {
      const cx = margin + c * pairW;
      doc.text('Date', cx + 6, dbY + 11);
      doc.text('Ending daily balance', cx + pairW - 8, dbY + 11, { align: 'right' });
    }
    dbY += 15;
    doc.setLineWidth(0.7);
    doc.line(margin, dbY, pageWidth - margin, dbY);

    // Daily Balance rows
    if (dbRows.length === 0) {
      doc.setFont('helvetica', 'italic');
      doc.setFontSize(7.5);
      doc.setTextColor(90, 90, 90);
      doc.text('No posted daily balance changes in this month.', margin + 6, dbY + 10);
      dbY += rowH;
    } else {
      for (let r = 0; r < gridRows; r++) {
        if (r % 2 === 1) {
          doc.setFillColor(248, 248, 248);
          doc.rect(margin, dbY, contentW, rowH, 'F');
        }
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(7.6);
        doc.setTextColor(20, 20, 20);
        for (let c = 0; c < pairCols; c++) {
          const item = dbRows[c * gridRows + r];
          const cx = margin + c * pairW;
          if (c > 0) {
            doc.setDrawColor(225, 222, 219);
            doc.setLineWidth(0.4);
            doc.line(cx, dbY, cx, dbY + rowH);
          }
          if (item) {
            doc.text(item.shortSlashDate, cx + 6, dbY + 9.5);
            doc.setFont('helvetica', 'bold');
            doc.text(formatPlainNumberCents(item.endingBalanceCents), cx + pairW - 8, dbY + 9.5, {
              align: 'right',
            });
            doc.setFont('helvetica', 'normal');
          }
        }
        dbY += rowH;
      }
    }

    doc.setDrawColor(0, 0, 0);
    doc.setLineWidth(0.9);
    doc.line(margin, dbY, pageWidth - margin, dbY);
    dbY += 18;
  }

  // Stamp repeating crisp Wells Fargo header + Page X of Y across all pages
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    drawWellsFargoStatementHeader(doc, model, p, totalPages, margin, pageWidth);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(80, 80, 80);
    doc.text(
      `© 2026 Wells Fargo Bank, N.A. Member FDIC · ${model.businessName} · ${model.referenceId}`,
      margin,
      pageHeight - 20
    );
  }

  const filename = `WellsFargo-Business-Statement-${model.periodShortSlug}.pdf`;
  doc.save(filename);
}

function makeDocxCell(
  text: string,
  options: {
    bold?: boolean;
    italic?: boolean;
    color?: string;
    fill?: string;
    align?: (typeof AlignmentType)[keyof typeof AlignmentType];
    fontSize?: number;
    widthPct?: number;
    font?: string;
  } = {}
): TableCell {
  return new TableCell({
    width: options.widthPct
      ? { size: options.widthPct, type: WidthType.PERCENTAGE }
      : undefined,
    shading: options.fill
      ? { type: ShadingType.CLEAR, color: 'auto', fill: options.fill }
      : undefined,
    margins: { top: 60, bottom: 60, left: 80, right: 80 },
    children: [
      new Paragraph({
        alignment: options.align ?? AlignmentType.LEFT,
        children: [
          new TextRun({
            text,
            bold: options.bold ?? false,
            italics: options.italic ?? false,
            color: options.color ?? '000000',
            size: options.fontSize ?? 17,
            font: options.font ?? 'Arial',
          }),
        ],
      }),
    ],
  });
}

export async function exportStatementDocx(model: StatementModel) {
  const noBorders = {
    top: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
    bottom: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
    left: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
    right: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
    insideHorizontal: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
    insideVertical: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
  };

  // Top Header Table: Left Title + Subtitle | Right Red Square WELLS FARGO Badge
  const headerTable = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    borders: noBorders,
    rows: [
      new TableRow({
        children: [
          new TableCell({
            width: { size: 84, type: WidthType.PERCENTAGE },
            margins: { top: 40, bottom: 60, left: 0, right: 120 },
            children: [
              new Paragraph({
                children: [
                  new TextRun({
                    text: `Wells Fargo ${model.accountName}`,
                    bold: true,
                    color: '000000',
                    size: 36,
                    font: 'Arial',
                  }),
                ],
              }),
              new Paragraph({
                spacing: { before: 60 },
                children: [
                  new TextRun({
                    text: 'Account number: ',
                    size: 18,
                    font: 'Arial',
                  }),
                  new TextRun({
                    text: model.accountNumberDisplay,
                    bold: true,
                    size: 18,
                    font: 'Arial',
                  }),
                  new TextRun({
                    text: `  ■  ${model.periodLabel}  ■  Page `,
                    size: 18,
                    font: 'Arial',
                  }),
                  new TextRun({
                    children: [PageNumber.CURRENT],
                    size: 18,
                    font: 'Arial',
                  }),
                  new TextRun({
                    text: ' of ',
                    size: 18,
                    font: 'Arial',
                  }),
                  new TextRun({
                    children: [PageNumber.TOTAL_PAGES],
                    size: 18,
                    font: 'Arial',
                  }),
                ],
              }),
            ],
          }),
          new TableCell({
            width: { size: 16, type: WidthType.PERCENTAGE },
            shading: { type: ShadingType.CLEAR, color: 'auto', fill: 'D71E28' },
            margins: { top: 140, bottom: 140, left: 80, right: 80 },
            children: [
              new Paragraph({
                alignment: AlignmentType.CENTER,
                children: [
                  new TextRun({
                    text: 'WELLS',
                    bold: true,
                    color: 'FFCD41',
                    size: 20,
                    font: 'Georgia',
                  }),
                ],
              }),
              new Paragraph({
                alignment: AlignmentType.CENTER,
                children: [
                  new TextRun({
                    text: 'FARGO',
                    bold: true,
                    color: 'FFCD41',
                    size: 20,
                    font: 'Georgia',
                  }),
                ],
              }),
            ],
          }),
        ],
      }),
    ],
  });

  // Upper Block: Business Address Left | Vertical-Bordered Questions? Right
  const upperBlockTable = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    borders: noBorders,
    rows: [
      new TableRow({
        children: [
          new TableCell({
            width: { size: 58, type: WidthType.PERCENTAGE },
            margins: { top: 120, bottom: 80, left: 0, right: 160 },
            children: [
              new Paragraph({
                children: [
                  new TextRun({ text: model.businessName, size: 19, font: 'Arial' }),
                ],
              }),
              new Paragraph({
                children: [
                  new TextRun({ text: model.businessLegalLine, size: 19, font: 'Arial' }),
                ],
              }),
              new Paragraph({
                children: [
                  new TextRun({ text: model.businessStreetLine, size: 19, font: 'Arial' }),
                ],
              }),
              new Paragraph({
                children: [
                  new TextRun({ text: model.businessLocationLine, size: 19, font: 'Arial' }),
                ],
              }),
            ],
          }),
          new TableCell({
            width: { size: 42, type: WidthType.PERCENTAGE },
            borders: {
              ...noBorders,
              left: { style: BorderStyle.SINGLE, size: 18, color: '000000' },
            },
            margins: { top: 40, bottom: 40, left: 140, right: 0 },
            children: [
              new Paragraph({
                children: [
                  new TextRun({ text: 'Questions?', bold: true, size: 20, font: 'Arial' }),
                ],
              }),
              new Paragraph({
                spacing: { before: 40 },
                children: [
                  new TextRun({
                    text: 'Available by phone 24 hours a day, 7 days a week:',
                    italics: true,
                    size: 16,
                    font: 'Arial',
                  }),
                ],
              }),
              new Paragraph({
                spacing: { before: 40 },
                children: [
                  new TextRun({ text: '1-800-CALL-WELLS ', bold: true, size: 18, font: 'Arial' }),
                  new TextRun({ text: '(1-800-225-5935)', size: 16, font: 'Arial' }),
                ],
              }),
              new Paragraph({
                spacing: { before: 40 },
                children: [
                  new TextRun({ text: 'TTY: ', italics: true, size: 16, font: 'Arial' }),
                  new TextRun({ text: '1-800-877-4833', size: 16, font: 'Arial' }),
                ],
              }),
              new Paragraph({
                children: [
                  new TextRun({ text: 'Online: ', italics: true, size: 16, font: 'Arial' }),
                  new TextRun({ text: 'wellsfargo.com/biz', size: 16, font: 'Arial' }),
                ],
              }),
              new Paragraph({
                children: [
                  new TextRun({ text: 'Write: ', italics: true, size: 16, font: 'Arial' }),
                  new TextRun({
                    text: 'Wells Fargo Bank, N.A., P.O. Box 6995, Portland, OR 97228-6995',
                    size: 16,
                    font: 'Arial',
                  }),
                ],
              }),
            ],
          }),
        ],
      }),
    ],
  });

  // Middle Section: Business Overview Left | Account Options Right
  const midSectionTable = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    borders: noBorders,
    rows: [
      new TableRow({
        children: [
          new TableCell({
            width: { size: 54, type: WidthType.PERCENTAGE },
            borders: {
              ...noBorders,
              top: { style: BorderStyle.SINGLE, size: 18, color: '000000' },
            },
            margins: { top: 80, bottom: 100, left: 0, right: 200 },
            children: [
              new Paragraph({
                children: [
                  new TextRun({
                    text: 'Your Business and Wells Fargo',
                    bold: true,
                    size: 22,
                    font: 'Arial',
                  }),
                ],
              }),
              new Paragraph({
                spacing: { before: 80 },
                children: [
                  new TextRun({
                    text: 'Building a strong banking foundation helps your business manage sneaker, apparel, and accessory inventory alongside online payouts efficiently. Access planning tools at wellsfargo.com/biz.',
                    size: 17,
                    font: 'Arial',
                  }),
                ],
              }),
            ],
          }),
          new TableCell({
            width: { size: 46, type: WidthType.PERCENTAGE },
            borders: {
              ...noBorders,
              top: { style: BorderStyle.SINGLE, size: 18, color: '000000' },
            },
            margins: { top: 80, bottom: 100, left: 100, right: 0 },
            children: [
              new Paragraph({
                children: [
                  new TextRun({
                    text: 'Account Options',
                    bold: true,
                    size: 22,
                    font: 'Arial',
                  }),
                ],
              }),
              new Paragraph({
                spacing: { before: 60 },
                children: [
                  new TextRun({
                    text: 'Active business account services for A1 Retail Company LLC:',
                    italics: true,
                    size: 16,
                    font: 'Arial',
                  }),
                ],
              }),
              ...[
                'Business Online Banking  [✓]',
                'Online Statements  [✓]',
                'Business Bill Pay  [✓]',
                'Business Spending Report  [✓]',
                'Overdraft Protection  [ ]',
              ].map(
                (line) =>
                  new Paragraph({
                    spacing: { before: 40 },
                    children: [new TextRun({ text: line, size: 17, font: 'Arial' })],
                  })
              ),
            ],
          }),
        ],
      }),
    ],
  });

  // Lower Section: Activity Summary Left | Account & Routing Right
  const activitySectionTable = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    borders: noBorders,
    rows: [
      new TableRow({
        children: [
          new TableCell({
            width: { size: 54, type: WidthType.PERCENTAGE },
            borders: {
              ...noBorders,
              top: { style: BorderStyle.SINGLE, size: 18, color: '000000' },
            },
            margins: { top: 80, bottom: 80, left: 0, right: 200 },
            children: [
              new Paragraph({
                children: [
                  new TextRun({
                    text: 'Activity summary',
                    bold: true,
                    size: 21,
                    font: 'Arial',
                  }),
                ],
              }),
              new Paragraph({
                spacing: { before: 80 },
                children: [
                  new TextRun({
                    text: `Beginning balance on ${model.startShortSlash}:   `,
                    size: 18,
                    font: 'Arial',
                  }),
                  new TextRun({
                    text: formatCurrencyCents(model.beginningBalanceCents),
                    bold: true,
                    size: 18,
                    font: 'Arial',
                  }),
                ],
              }),
              new Paragraph({
                spacing: { before: 40 },
                children: [
                  new TextRun({ text: 'Deposits/Credits:   ', size: 18, font: 'Arial' }),
                  new TextRun({
                    text: formatPlainNumberCents(model.totalDepositsCents),
                    size: 18,
                    font: 'Arial',
                  }),
                ],
              }),
              new Paragraph({
                spacing: { before: 40 },
                children: [
                  new TextRun({ text: 'Withdrawals/Debits:   ', size: 18, font: 'Arial' }),
                  new TextRun({
                    text: `- ${formatPlainNumberCents(model.totalWithdrawalsCents)}`,
                    size: 18,
                    font: 'Arial',
                  }),
                ],
              }),
              new Paragraph({
                spacing: { before: 80 },
                children: [
                  new TextRun({
                    text: `Ending balance on ${model.endShortSlash}:   `,
                    bold: true,
                    size: 18,
                    font: 'Arial',
                  }),
                  new TextRun({
                    text: formatPlainNumberCents(model.endingBalanceCents),
                    bold: true,
                    size: 18,
                    font: 'Arial',
                  }),
                ],
              }),
              new Paragraph({
                spacing: { before: 60 },
                children: [
                  new TextRun({
                    text: `Average ledger balance this period:   ${formatCurrencyCents(
                      model.averageLedgerBalanceCents
                    )}`,
                    size: 17,
                    font: 'Arial',
                  }),
                ],
              }),
            ],
          }),
          new TableCell({
            width: { size: 46, type: WidthType.PERCENTAGE },
            borders: {
              ...noBorders,
              left: { style: BorderStyle.SINGLE, size: 18, color: '000000' },
            },
            margins: { top: 60, bottom: 60, left: 140, right: 0 },
            children: [
              new Paragraph({
                children: [
                  new TextRun({
                    text: `Account number: ${model.accountNumberDisplay}`,
                    size: 17,
                    font: 'Arial',
                  }),
                ],
              }),
              new Paragraph({
                children: [new TextRun({ text: model.businessName, size: 17, font: 'Arial' })],
              }),
              new Paragraph({
                children: [
                  new TextRun({
                    text: 'Washington account terms and conditions apply',
                    italics: true,
                    size: 16,
                    font: 'Arial',
                  }),
                ],
              }),
              new Paragraph({
                spacing: { before: 80 },
                children: [
                  new TextRun({ text: 'For Direct Deposit use', size: 16, font: 'Arial' }),
                ],
              }),
              new Paragraph({
                children: [
                  new TextRun({
                    text: `Routing Number (RTN): ${model.achRoutingDisplay}`,
                    size: 16,
                    font: 'Arial',
                  }),
                ],
              }),
              new Paragraph({
                spacing: { before: 80 },
                children: [
                  new TextRun({ text: 'For Wire Transfers use', size: 16, font: 'Arial' }),
                ],
              }),
              new Paragraph({
                children: [
                  new TextRun({
                    text: `Routing Number (RTN): ${model.domesticWireRoutingDisplay}`,
                    size: 16,
                    font: 'Arial',
                  }),
                ],
              }),
            ],
          }),
        ],
      }),
    ],
  });

  const txTable = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    borders: {
      top: { style: BorderStyle.SINGLE, size: 12, color: '000000' },
      bottom: { style: BorderStyle.SINGLE, size: 12, color: '000000' },
      left: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
      right: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
      insideHorizontal: { style: BorderStyle.SINGLE, size: 4, color: 'E5E5E5' },
      insideVertical: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
    },
    rows: [
      new TableRow({
        tableHeader: true,
        children: [
          makeDocxCell('Date', { bold: true, widthPct: 10 }),
          makeDocxCell('Check No.', { bold: true, widthPct: 10, align: AlignmentType.CENTER }),
          makeDocxCell('Description', { bold: true, widthPct: 44 }),
          makeDocxCell('Deposits/Credits', { bold: true, widthPct: 12, align: AlignmentType.RIGHT }),
          makeDocxCell('Withdrawals/Debits', {
            bold: true,
            widthPct: 12,
            align: AlignmentType.RIGHT,
          }),
          makeDocxCell('Ending balance', { bold: true, widthPct: 12, align: AlignmentType.RIGHT }),
        ],
      }),
      ...(model.rows.length > 0
        ? model.rows.map(
            (row, idx) =>
              new TableRow({
                children: [
                  makeDocxCell(row.shortSlashDate, {
                    fill: idx % 2 === 1 ? 'F8F8F8' : undefined,
                    fontSize: 15,
                  }),
                  makeDocxCell(row.checkNumber, {
                    fill: idx % 2 === 1 ? 'F8F8F8' : undefined,
                    align: AlignmentType.CENTER,
                    fontSize: 15,
                  }),
                  makeDocxCell(row.description, {
                    fill: idx % 2 === 1 ? 'F8F8F8' : undefined,
                    fontSize: 15,
                  }),
                  makeDocxCell(
                    row.amountCents >= 0 ? formatPlainNumberCents(row.amountCents) : '',
                    {
                      fill: idx % 2 === 1 ? 'F8F8F8' : undefined,
                      align: AlignmentType.RIGHT,
                      fontSize: 15,
                    }
                  ),
                  makeDocxCell(
                    row.amountCents < 0 ? formatPlainNumberCents(Math.abs(row.amountCents)) : '',
                    {
                      fill: idx % 2 === 1 ? 'F8F8F8' : undefined,
                      align: AlignmentType.RIGHT,
                      fontSize: 15,
                    }
                  ),
                  makeDocxCell(formatPlainNumberCents(row.runningBalanceCents), {
                    bold: true,
                    fill: idx % 2 === 1 ? 'F8F8F8' : undefined,
                    align: AlignmentType.RIGHT,
                    fontSize: 15,
                  }),
                ],
              })
          )
        : [
            new TableRow({
              children: [
                makeDocxCell(model.startShortSlash, { fontSize: 15 }),
                makeDocxCell('', { fontSize: 15 }),
                makeDocxCell('No posted transactions in this period.', { fontSize: 15 }),
                makeDocxCell('', { fontSize: 15 }),
                makeDocxCell('', { fontSize: 15 }),
                makeDocxCell(formatPlainNumberCents(model.endingBalanceCents), {
                  bold: true,
                  align: AlignmentType.RIGHT,
                  fontSize: 15,
                }),
              ],
            }),
          ]),
      new TableRow({
        children: [
          makeDocxCell('', { bold: true, fill: 'F2F2F2', fontSize: 16 }),
          makeDocxCell('', { bold: true, fill: 'F2F2F2', fontSize: 16 }),
          makeDocxCell('Totals', { bold: true, fill: 'F2F2F2', fontSize: 16 }),
          makeDocxCell(formatPlainNumberCents(model.totalDepositsCents), {
            bold: true,
            fill: 'F2F2F2',
            align: AlignmentType.RIGHT,
            fontSize: 16,
          }),
          makeDocxCell(formatPlainNumberCents(model.totalWithdrawalsCents), {
            bold: true,
            fill: 'F2F2F2',
            align: AlignmentType.RIGHT,
            fontSize: 16,
          }),
          makeDocxCell(formatPlainNumberCents(model.endingBalanceCents), {
            bold: true,
            fill: 'F2F2F2',
            align: AlignmentType.RIGHT,
            fontSize: 16,
          }),
        ],
      }),
    ],
  });

  const page1BarcodePng = renderBarcodePngBytes(model.verificationBarcodeValue, 420, 66);
  const page1VerificationTable = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    borders: {
      ...noBorders,
      top: { style: BorderStyle.SINGLE, size: 6, color: 'BBBBBB' },
    },
    rows: [
      new TableRow({
        children: [
          new TableCell({
            width: { size: 54, type: WidthType.PERCENTAGE },
            margins: { top: 80, bottom: 40, left: 0, right: 120 },
            children: [
              new Paragraph({
                children: [
                  new TextRun({
                    text: 'Statement Verification Code',
                    bold: true,
                    size: 16,
                    font: 'Arial',
                  }),
                ],
              }),
              new Paragraph({
                spacing: { before: 30 },
                children: [
                  new TextRun({
                    text: `Ref: ${model.verificationBarcodeValue}`,
                    size: 15,
                    color: '333333',
                    font: 'Courier New',
                  }),
                ],
              }),
              new Paragraph({
                spacing: { before: 20 },
                children: [
                  new TextRun({
                    text: `${model.businessStreetLine}, ${model.businessLocationLine}`,
                    size: 14,
                    color: '555555',
                    font: 'Arial',
                  }),
                ],
              }),
            ],
          }),
          new TableCell({
            width: { size: 46, type: WidthType.PERCENTAGE },
            margins: { top: 70, bottom: 40, left: 40, right: 0 },
            children: [
              new Paragraph({
                alignment: AlignmentType.RIGHT,
                children: page1BarcodePng
                  ? [
                      new ImageRun({
                        type: 'png',
                        data: page1BarcodePng,
                        transformation: { width: 210, height: 34 },
                      }),
                    ]
                  : [
                      new TextRun({
                        text: model.verificationBarcodeValue,
                        bold: true,
                        size: 16,
                        font: 'Courier New',
                      }),
                    ],
              }),
            ],
          }),
        ],
      }),
    ],
  });

  const monthlyDailyBalanceElements: (Paragraph | Table)[] = [
    new Paragraph({ children: [new PageBreak()] }),
    headerTable,
    new Paragraph({
      spacing: { before: 160, after: 40 },
      children: [
        new TextRun({
          text: 'Daily balances & monthly verification',
          bold: true,
          size: 23,
          color: '000000',
          font: 'Arial',
        }),
      ],
    }),
    new Paragraph({
      spacing: { after: 120 },
      children: [
        new TextRun({
          text: `${model.businessName} · ${model.businessStreetLine}, ${model.businessLocationLine}`,
          size: 16,
          color: '555555',
          font: 'Arial',
        }),
      ],
    }),
  ];

  for (const month of model.monthlyRollup) {
    const monthBarcodePng = renderBarcodePngBytes(month.verificationCode, 380, 62);
    monthlyDailyBalanceElements.push(
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        borders: {
          top: { style: BorderStyle.SINGLE, size: 8, color: 'D2CECB' },
          bottom: { style: BorderStyle.SINGLE, size: 8, color: 'D2CECB' },
          left: { style: BorderStyle.SINGLE, size: 8, color: 'D2CECB' },
          right: { style: BorderStyle.SINGLE, size: 8, color: 'D2CECB' },
          insideHorizontal: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
          insideVertical: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
        },
        rows: [
          new TableRow({
            children: [
              new TableCell({
                width: { size: 58, type: WidthType.PERCENTAGE },
                shading: { type: ShadingType.CLEAR, color: 'auto', fill: 'F6F5F4' },
                margins: { top: 70, bottom: 70, left: 100, right: 80 },
                children: [
                  new Paragraph({
                    children: [
                      new TextRun({
                        text: month.monthLabel,
                        bold: true,
                        size: 19,
                        font: 'Arial',
                      }),
                    ],
                  }),
                  new Paragraph({
                    spacing: { before: 30 },
                    children: [
                      new TextRun({
                        text: `Beg: ${formatCurrencyCents(month.beginningBalanceCents)}  ·  Dep: +${formatCurrencyCents(month.depositsCents)}  ·  Wdr: -${formatCurrencyCents(month.withdrawalsCents)}`,
                        size: 14,
                        color: '444444',
                        font: 'Arial',
                      }),
                    ],
                  }),
                  new Paragraph({
                    spacing: { before: 20 },
                    children: [
                      new TextRun({
                        text: `Ending Balance: ${formatCurrencyCents(month.endingBalanceCents)}  ·  ${month.txCount} ${month.txCount === 1 ? 'item' : 'items'}`,
                        bold: true,
                        size: 15,
                        font: 'Arial',
                      }),
                    ],
                  }),
                ],
              }),
              new TableCell({
                width: { size: 42, type: WidthType.PERCENTAGE },
                shading: { type: ShadingType.CLEAR, color: 'auto', fill: 'F6F5F4' },
                margins: { top: 60, bottom: 50, left: 60, right: 80 },
                children: [
                  new Paragraph({
                    alignment: AlignmentType.RIGHT,
                    children: monthBarcodePng
                      ? [
                          new ImageRun({
                            type: 'png',
                            data: monthBarcodePng,
                            transformation: { width: 185, height: 32 },
                          }),
                        ]
                      : [
                          new TextRun({
                            text: month.verificationCode,
                            bold: true,
                            size: 15,
                            font: 'Courier New',
                          }),
                        ],
                  }),
                ],
              }),
            ],
          }),
        ],
      })
    );

    const dbRows = month.dailyBalances;
    const pairCols = 3;
    const gridRowCount = Math.max(1, Math.ceil(dbRows.length / pairCols));
    const gridRows: TableRow[] = [
      new TableRow({
        tableHeader: true,
        children: [
          makeDocxCell('Date', { bold: true, widthPct: 11, fontSize: 15 }),
          makeDocxCell('Ending bal.', {
            bold: true,
            widthPct: 22,
            align: AlignmentType.RIGHT,
            fontSize: 15,
          }),
          makeDocxCell('Date', { bold: true, widthPct: 11, fontSize: 15 }),
          makeDocxCell('Ending bal.', {
            bold: true,
            widthPct: 22,
            align: AlignmentType.RIGHT,
            fontSize: 15,
          }),
          makeDocxCell('Date', { bold: true, widthPct: 11, fontSize: 15 }),
          makeDocxCell('Ending bal.', {
            bold: true,
            widthPct: 23,
            align: AlignmentType.RIGHT,
            fontSize: 15,
          }),
        ],
      }),
    ];

    if (dbRows.length === 0) {
      gridRows.push(
        new TableRow({
          children: [
            makeDocxCell('', { fontSize: 14 }),
            makeDocxCell('No daily changes', { fontSize: 14, italic: true }),
            makeDocxCell('', { fontSize: 14 }),
            makeDocxCell('', { fontSize: 14 }),
            makeDocxCell('', { fontSize: 14 }),
            makeDocxCell('', { fontSize: 14 }),
          ],
        })
      );
    } else {
      for (let r = 0; r < gridRowCount; r++) {
        const fill = r % 2 === 1 ? 'F8F8F8' : undefined;
        const cells: TableCell[] = [];
        for (let c = 0; c < pairCols; c++) {
          const item = dbRows[c * gridRowCount + r];
          cells.push(makeDocxCell(item ? item.shortSlashDate : '', { fill, fontSize: 14 }));
          cells.push(
            makeDocxCell(item ? formatPlainNumberCents(item.endingBalanceCents) : '', {
              fill,
              bold: Boolean(item),
              align: AlignmentType.RIGHT,
              fontSize: 14,
            })
          );
        }
        gridRows.push(new TableRow({ children: cells }));
      }
    }

    monthlyDailyBalanceElements.push(
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        borders: {
          top: { style: BorderStyle.SINGLE, size: 10, color: '000000' },
          bottom: { style: BorderStyle.SINGLE, size: 10, color: '000000' },
          left: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
          right: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
          insideHorizontal: { style: BorderStyle.SINGLE, size: 4, color: 'E5E5E5' },
          insideVertical: { style: BorderStyle.SINGLE, size: 4, color: 'E5E5E5' },
        },
        rows: gridRows,
      }),
      new Paragraph({ spacing: { before: 120, after: 40 }, children: [] })
    );
  }

  const doc = new Document({
    creator: 'Wells Fargo Business Online',
    title: `Wells Fargo ${model.accountName} Statement — ${model.periodLabel}`,
    description: `Account statement for ${model.businessName} (${model.accountMask})`,
    sections: [
      {
        properties: {
          page: {
            margin: {
              top: 720,
              right: 720,
              bottom: 720,
              left: 720,
            },
          },
        },
        footers: {
          default: new Footer({
            children: [
              new Paragraph({
                alignment: AlignmentType.RIGHT,
                children: [
                  new TextRun({
                    text: `© 2026 Wells Fargo Bank, N.A. Member FDIC · ${model.businessName} · Page `,
                    size: 15,
                    color: '555555',
                    font: 'Arial',
                  }),
                  new TextRun({
                    children: [PageNumber.CURRENT],
                    size: 15,
                    color: '555555',
                    font: 'Arial',
                  }),
                  new TextRun({
                    text: ' of ',
                    size: 15,
                    color: '555555',
                    font: 'Arial',
                  }),
                  new TextRun({
                    children: [PageNumber.TOTAL_PAGES],
                    size: 15,
                    color: '555555',
                    font: 'Arial',
                  }),
                ],
              }),
            ],
          }),
        },
        children: [
          headerTable,
          new Paragraph({ spacing: { before: 140, after: 80 }, children: [] }),
          upperBlockTable,
          new Paragraph({ spacing: { before: 180, after: 80 }, children: [] }),
          midSectionTable,
          new Paragraph({ spacing: { before: 160, after: 80 }, children: [] }),
          activitySectionTable,
          new Paragraph({ spacing: { before: 180, after: 60 }, children: [] }),
          page1VerificationTable,
          new Paragraph({ children: [new PageBreak()] }),
          headerTable,
          new Paragraph({
            spacing: { before: 180, after: 100 },
            children: [
              new TextRun({
                text: 'Transaction history',
                bold: true,
                size: 23,
                color: '000000',
                font: 'Arial',
              }),
            ],
          }),
          txTable,
          ...monthlyDailyBalanceElements,
        ],
      },
    ],
  });

  const blob = await Packer.toBlob(doc);
  const filename = `WellsFargo-Business-Statement-${model.periodShortSlug}.docx`;
  triggerBlobDownload(blob, filename);
}

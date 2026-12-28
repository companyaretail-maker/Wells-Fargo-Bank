import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import {
  AlignmentType,
  BorderStyle,
  Document,
  Header,
  ImageRun,
  Packer,
  PageBreak,
  PageNumber,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableLayoutType,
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

export interface StatementAccountOption {
  label: string;
  checked: boolean;
}

export interface StatementBrandingOverrides {
  businessName: string;
  businessStreetLine: string;
  businessLocationLine: string;
  yourBusinessCopy: string;
  accountOptionsHelpCopy: string;
  accountOptions: StatementAccountOption[];
  noticeStripTitle: string;
  noticeStripBody: string;
  periodLabel?: string;
}

export interface StatementModel {
  businessName: string;
  businessStreetLine: string;
  businessLocationLine: string;
  yourBusinessCopy: string;
  accountOptionsHelpCopy: string;
  accountOptions: StatementAccountOption[];
  noticeStripTitle: string;
  noticeStripBody: string;
  accountHolder: string;
  accountName: string;
  accountMask: string;
  accountNumberDisplay: string;
  achRoutingDisplay: string;
  domesticWireRoutingDisplay: string;
  accountTypeLabel: string;
  startMonthKey: string;
  endMonthKey: string;
  customStartIso?: string;
  customEndIso?: string;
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

const YOUR_BUSINESS_COPY =
  'Building a strong banking foundation helps your business manage inventory purchases, marketplace payouts, and cash reserves efficiently. Explore business resources and cash management tools online at wellsfargo.com/biz.';

const ACCOUNT_OPTIONS_HELP_COPY =
  'A check mark in the box indicates active account services for A1 Retail Company LLC. Visit wellsfargo.com/biz or call customer care to update options.';

const ACCOUNT_OPTIONS: StatementAccountOption[] = [
  { label: 'Business Online Banking', checked: true },
  { label: 'Online Statements', checked: true },
  { label: 'Business Bill Pay', checked: true },
  { label: 'Business Spending Report', checked: true },
  { label: 'Overdraft Protection', checked: false },
];

const NOTICE_STRIP_TITLE =
  'Statement Period Summary — Online Retail Footwear, Apparel & Accessories Account';
const NOTICE_STRIP_BODY =
  'All electronic settlements, supplier purchases, and carrier disbursements are itemized in chronological order starting on page 2. Please review your statement promptly and report any discrepancies.';

export const DEFAULT_STATEMENT_BRANDING: StatementBrandingOverrides = {
  businessName: 'A1 RETAIL COMPANY LLC',
  businessStreetLine: BUSINESS_STREET_ADDRESS,
  businessLocationLine: BUSINESS_CITY_STATE_ZIP,
  yourBusinessCopy: YOUR_BUSINESS_COPY,
  accountOptionsHelpCopy: ACCOUNT_OPTIONS_HELP_COPY,
  accountOptions: ACCOUNT_OPTIONS,
  noticeStripTitle: NOTICE_STRIP_TITLE,
  noticeStripBody: NOTICE_STRIP_BODY,
};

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
  const { bars, totalWidth, normalized } = encodeCode39Bars(code);
  const quietPad = 7;
  const innerW = Math.max(20, width - quietPad * 2);
  const scaleX = innerW / Math.max(1, totalWidth);
  const boxH = height + (label ? 13 : 4);

  // Clean white quiet-zone container with crisp hairline border
  doc.setFillColor(255, 255, 255);
  doc.setDrawColor(195, 192, 189);
  doc.setLineWidth(0.45);
  doc.rect(x, y, width, boxH, 'FD');

  // Exact vector Code 39 bars (no minimum width inflation so bar ratios stay exact)
  doc.setFillColor(0, 0, 0);
  const barStartX = x + quietPad;
  const barY = y + 2;
  for (const bar of bars) {
    doc.rect(barStartX + bar.x * scaleX, barY, bar.w * scaleX, height, 'F');
  }

  if (label) {
    doc.setFont('courier', 'bold');
    doc.setFontSize(7.2);
    doc.setTextColor(12, 12, 12);
    doc.text(normalized || label, x + width / 2, barY + height + 8.5, {
      align: 'center',
      charSpace: 0.35,
    });
  }
}

function renderBarcodePngBytes(
  code: string,
  widthPx = 1680,
  heightPx = 272
): Uint8Array | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = widthPx;
  canvas.height = heightPx;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, widthPx, heightPx);

  // Crisp subtle quiet-zone frame
  const borderW = Math.max(2, Math.round(heightPx * 0.01));
  ctx.strokeStyle = '#C8C4C0';
  ctx.lineWidth = borderW;
  ctx.strokeRect(borderW / 2, borderW / 2, widthPx - borderW, heightPx - borderW);

  const quietZone = Math.round(widthPx * 0.045);
  const availW = widthPx - quietZone * 2;
  const { bars, totalWidth, normalized } = encodeCode39Bars(code);

  // Snap to integer module width when possible for zero sub-pixel blur
  const rawScale = availW / Math.max(1, totalWidth);
  const scaleX = rawScale;
  const drawW = totalWidth * scaleX;
  const startX = (widthPx - drawW) / 2;

  const barTop = Math.round(heightPx * 0.075);
  const labelReserve = Math.round(heightPx * 0.25);
  const barHeight = heightPx - barTop - labelReserve;

  ctx.fillStyle = '#000000';
  for (const bar of bars) {
    const x0 = Math.round(startX + bar.x * scaleX);
    const x1 = Math.round(startX + (bar.x + bar.w) * scaleX);
    ctx.fillRect(x0, barTop, Math.max(1, x1 - x0), barHeight);
  }

  // High-resolution crisp label beneath bars
  const fontPx = Math.max(24, Math.round(heightPx * 0.175));
  ctx.imageSmoothingEnabled = true;
  ctx.fillStyle = '#0D0D0D';
  ctx.font = `bold ${fontPx}px "Courier New", Courier, monospace`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(normalized || code, widthPx / 2, barTop + barHeight + labelReserve * 0.52);

  const dataUrl = canvas.toDataURL('image/png', 1.0);
  const base64 = dataUrl.split(',')[1];
  if (!base64) return null;
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function renderWellsFargoBadgePngBytes(sizePx = 480): Uint8Array | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = sizePx;
  canvas.height = sizePx;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#D71E28';
  ctx.fillRect(0, 0, sizePx, sizePx);

  // Subtle crisp bottom gold bar matching Wells Fargo identity
  const goldBarH = Math.round(sizePx * 0.065);
  ctx.fillStyle = '#FFCD41';
  ctx.fillRect(0, sizePx - goldBarH, sizePx, goldBarH);

  // Crisp gold serif wordmark
  ctx.fillStyle = '#FFCD41';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const fontPx = Math.round(sizePx * 0.215);
  ctx.font = `bold ${fontPx}px Georgia, "Times New Roman", serif`;
  ctx.fillText('WELLS', sizePx / 2, sizePx * 0.37);
  ctx.fillText('FARGO', sizePx / 2, sizePx * 0.61);

  const dataUrl = canvas.toDataURL('image/png', 1.0);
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

function formatLongDateFromIso(isoDate: string): string {
  const parts = isoDate.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return isoDate;
  return `${FULL_MONTH_NAMES[parts[1] - 1]} ${parts[2]}, ${parts[0]}`;
}

export function buildStatementModel(params: {
  accounts: SqlBusinessAccount[];
  selectedAccountId: number | 'all';
  transactions: SqlBusinessTransaction[];
  startMonthKey: string;
  endMonthKey: string;
  startDateIso?: string;
  endDateIso?: string;
  accountHolder: string;
  referenceDate?: Date;
  overrides?: Partial<StatementBrandingOverrides>;
}): StatementModel {
  const { accounts, selectedAccountId, transactions, accountHolder, overrides } = params;
  const now = params.referenceDate ?? new Date();
  const dynamicMonths = getStatementMonthOptions(now);

  const hasCustomDates =
    Boolean(params.startDateIso && /^\d{4}-\d{2}-\d{2}$/.test(params.startDateIso)) &&
    Boolean(params.endDateIso && /^\d{4}-\d{2}-\d{2}$/.test(params.endDateIso));

  const customStartIso = hasCustomDates
    ? params.startDateIso! <= params.endDateIso!
      ? params.startDateIso!
      : params.endDateIso!
    : undefined;
  const customEndIso = hasCustomDates
    ? params.startDateIso! <= params.endDateIso!
      ? params.endDateIso!
      : params.startDateIso!
    : undefined;

  const rawStartMonth = customStartIso ? customStartIso.slice(0, 7) : params.startMonthKey;
  const rawEndMonth = customEndIso ? customEndIso.slice(0, 7) : params.endMonthKey;

  const clampedStart =
    !customStartIso && rawStartMonth < ACCOUNT_OPEN_MONTH_KEY
      ? ACCOUNT_OPEN_MONTH_KEY
      : rawStartMonth;
  const startMonthKey = clampedStart <= rawEndMonth ? clampedStart : rawEndMonth;
  const endMonthKey = clampedStart <= rawEndMonth ? rawEndMonth : clampedStart;

  const businessName = (overrides?.businessName ?? DEFAULT_STATEMENT_BRANDING.businessName).trim() || DEFAULT_STATEMENT_BRANDING.businessName;
  const businessStreetLine = (overrides?.businessStreetLine ?? DEFAULT_STATEMENT_BRANDING.businessStreetLine).trim() || DEFAULT_STATEMENT_BRANDING.businessStreetLine;
  const businessLocationLine = (overrides?.businessLocationLine ?? DEFAULT_STATEMENT_BRANDING.businessLocationLine).trim() || DEFAULT_STATEMENT_BRANDING.businessLocationLine;
  const yourBusinessCopy = overrides?.yourBusinessCopy ?? DEFAULT_STATEMENT_BRANDING.yourBusinessCopy;
  const accountOptionsHelpCopy = overrides?.accountOptionsHelpCopy ?? DEFAULT_STATEMENT_BRANDING.accountOptionsHelpCopy;
  const accountOptions = overrides?.accountOptions ?? DEFAULT_STATEMENT_BRANDING.accountOptions;
  const noticeStripTitle = overrides?.noticeStripTitle ?? DEFAULT_STATEMENT_BRANDING.noticeStripTitle;
  const noticeStripBody = overrides?.noticeStripBody ?? DEFAULT_STATEMENT_BRANDING.noticeStripBody;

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
    const isBefore = customStartIso
      ? tx.isoDate < customStartIso
      : tx.monthKey < startMonthKey;
    if (isBefore) {
      runningCents += tx.amountCents;
    }
  }
  const beginningBalanceCents = runningCents;

  const inRangeTx = scopedTx.filter((tx) =>
    customStartIso && customEndIso
      ? tx.isoDate >= customStartIso && tx.isoDate <= customEndIso
      : tx.monthKey >= startMonthKey && tx.monthKey <= endMonthKey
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

  const monthKeysInRange = new Set<string>(
    dynamicMonths
      .filter((m) => m.monthKey >= startMonthKey && m.monthKey <= endMonthKey)
      .map((m) => m.monthKey)
  );
  for (const r of rows) monthKeysInRange.add(r.monthKey);
  const monthOptionsInRange = Array.from(monthKeysInRange)
    .sort()
    .map((mk) => {
      const existing = dynamicMonths.find((d) => d.monthKey === mk);
      if (existing) return existing;
      const parts = parseMonthKey(mk);
      const y = parts?.year ?? 2026;
      const m = parts?.month ?? 1;
      return {
        monthKey: mk,
        label: `${FULL_MONTH_NAMES[m - 1]} ${y}`,
        shortLabel: `${SHORT_MONTH_NAMES[m - 1]} ${y}`,
        year: y,
        month: m,
      };
    });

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
      `${m.monthKey}|${monthRows.length}|${mBegin}|${mDeposits}|${mWithdrawals}|${mEnd}|${businessStreetLine}`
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

  const computedPeriodLabel =
    customStartIso && customEndIso
      ? `${formatLongDateFromIso(customStartIso)} - ${formatLongDateFromIso(customEndIso)}`
      : formatStatementPeriodRange(startMonthKey, endMonthKey, now);
  const periodLabel = overrides?.periodLabel?.trim() || computedPeriodLabel;

  const { startShortSlash, endShortSlash } =
    customStartIso && customEndIso
      ? {
          startShortSlash: toShortSlashDate(customStartIso),
          endShortSlash: toShortSlashDate(customEndIso),
        }
      : getStartEndSlashDates(startMonthKey, endMonthKey, now);

  const periodShortSlug =
    customStartIso && customEndIso
      ? `${customStartIso}_to_${customEndIso}`
      : startMonthKey === endMonthKey
      ? startMonthKey
      : `${startMonthKey}_to_${endMonthKey}`;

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
          `${startMonthKey}|${endMonthKey}|${rows.length}|${beginningBalanceCents}|${endingBalanceCents}|${businessStreetLine}`
        );

  return {
    businessName,
    businessStreetLine,
    businessLocationLine,
    yourBusinessCopy,
    accountOptionsHelpCopy,
    accountOptions,
    noticeStripTitle,
    noticeStripBody,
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
    customStartIso,
    customEndIso,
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
  // Title on Page 1 matching reference Wells Fargo statement layout; Pages 2+ show clean subtitle row only
  doc.setTextColor(0, 0, 0);
  const subY = pageNum === 1 ? 66 : 46;
  if (pageNum === 1) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(19.5);
    doc.text(`Wells Fargo ${model.accountName}`, margin, 48);
  }

  // Subtitle row: Account number: XXXXX ■ Period ■ Page X of Y
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.2);
  let xCursor = margin;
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

  // Top-right Square Red Wells Fargo Badge with crisp Gold Serif Wordmark
  const badgeSize = 48;
  const badgeX = pageWidth - margin - badgeSize;
  const badgeY = 26;
  doc.setFillColor(215, 30, 40); // #D71E28
  doc.rect(badgeX, badgeY, badgeSize, badgeSize, 'F');
  doc.setFillColor(255, 205, 65); // #FFCD41 gold bottom bar
  doc.rect(badgeX, badgeY + badgeSize - 3.0, badgeSize, 3.0, 'F');

  doc.setTextColor(255, 205, 65); // #FFCD41 gold serif wordmark
  doc.setFont('times', 'bold');
  doc.setFontSize(10.8);
  doc.text('WELLS', badgeX + badgeSize / 2, badgeY + 20.5, { align: 'center' });
  doc.text('FARGO', badgeX + badgeSize / 2, badgeY + 33, { align: 'center' });
}

function renderImportantInfoBadgePngBytes(sizePx = 192): Uint8Array | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = sizePx;
  canvas.height = sizePx;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#FFE438';
  ctx.fillRect(0, 0, sizePx, sizePx);

  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = Math.round(sizePx * 0.14);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(sizePx * 0.22, sizePx * 0.56);
  ctx.lineTo(sizePx * 0.42, sizePx * 0.77);
  ctx.lineTo(sizePx * 0.80, sizePx * 0.26);
  ctx.stroke();

  const dataUrl = canvas.toDataURL('image/png', 1.0);
  const base64 = dataUrl.split(',')[1];
  if (!base64) return null;
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function renderCheckboxPngBytes(checked: boolean, sizePx = 144): Uint8Array | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = sizePx;
  canvas.height = sizePx;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, sizePx, sizePx);

  const strokeW = Math.max(8, Math.round(sizePx * 0.085));
  const half = strokeW / 2;
  ctx.strokeStyle = '#000000';
  ctx.lineWidth = strokeW;
  ctx.strokeRect(half, half, sizePx - strokeW, sizePx - strokeW);

  if (checked) {
    ctx.strokeStyle = '#000000';
    ctx.lineWidth = Math.max(12, Math.round(sizePx * 0.125));
    ctx.lineCap = 'butt';
    ctx.lineJoin = 'miter';
    ctx.beginPath();
    ctx.moveTo(sizePx * 0.21, sizePx * 0.52);
    ctx.lineTo(sizePx * 0.43, sizePx * 0.77);
    ctx.lineTo(sizePx * 0.83, sizePx * 0.24);
    ctx.stroke();
  }

  const dataUrl = canvas.toDataURL('image/png', 1.0);
  const base64 = dataUrl.split(',')[1];
  if (!base64) return null;
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export function computeFeeSummaryRows(model: StatementModel) {
  const isSingleMonth = model.startMonthKey === model.endMonthKey;
  const monthCount = Math.max(1, isSingleMonth ? 1 : model.monthlyRollup.length);
  const cashIncluded = 5000 * monthCount;
  const cashDepositedCents = model.rows.reduce((sum, r) => {
    if (r.amountCents > 0 && /ATM\s+(Cash\s+)?Deposit/i.test(r.description)) {
      return sum + r.amountCents;
    }
    return sum;
  }, 0);
  const cashDepositedDollars = Math.round(cashDepositedCents / 100);
  const cashExcess = Math.max(0, cashDepositedDollars - cashIncluded);
  const cashExcessCharge = Math.round(cashExcess * 0.003 * 100) / 100;

  const txIncluded = 100 * monthCount;
  const txUsed = model.rows.length;
  const txExcess = Math.max(0, txUsed - txIncluded);
  const txExcessCharge = txExcess * 0.5;
  const totalCharge = cashExcessCharge + txExcessCharge;
  return {
    rows: [
      {
        desc: 'Cash Deposited ($)',
        unitsUsed: cashDepositedDollars.toLocaleString('en-US'),
        unitsIncluded: cashIncluded.toLocaleString('en-US'),
        excessUnits: cashExcess.toLocaleString('en-US'),
        ratePerExcess: '0.0030',
        totalCharge: cashExcessCharge.toFixed(2),
      },
      {
        desc: 'Transactions',
        unitsUsed: txUsed.toLocaleString('en-US'),
        unitsIncluded: txIncluded.toLocaleString('en-US'),
        excessUnits: txExcess.toLocaleString('en-US'),
        ratePerExcess: '0.50',
        totalCharge: txExcessCharge.toFixed(2),
      },
    ],
    totalChargesFormatted: `$${totalCharge.toFixed(2)}`,
  };
}

interface StatementDisclosureSection {
  title: string;
  body: string;
}

interface StatementDisclosuresData {
  heading: string;
  periodSummaryLine: string;
  feeStatusLabel: string;
  feeStatusDetail: string;
  txAllowanceLabel: string;
  txAllowanceDetail: string;
  minDailyBalanceCents: number;
  sections: StatementDisclosureSection[];
  reconciliationItems: { label: string; value: string; bold?: boolean }[];
}

export function getMonthSpecificBusinessNote(endMonthKey: string, hasCheckDeposit: boolean): string {
  const monthNum = endMonthKey.split('-')[1] || '';
  switch (monthNum) {
    case '01':
      return 'January Notice: Annual business privacy notice and current fee schedule apply for the new calendar year. Please verify authorized signers and retain monthly statements for prior-year Form 1099-K and Schedule C/LLC tax preparation.';
    case '02':
      return 'February Notice: Review business mailing address and electronic delivery preferences before March tax filing milestones. Prior-year e-commerce payout totals should be reconciled against processor 1099-K summaries.';
    case '03':
      return 'March Notice: End-of-Q1 reconciliation period. Business entities with quarterly reporting should confirm all ACH deposits, supplier debits, and shipping expenses posted on or before March 31.';
    case '04':
      return 'April Notice: Q1 federal estimated tax payments are generally due April 15. Electronic tax payments initiated after daily cutoff times post on the next business day.';
    case '05':
      return 'May Notice: Conduct a mid-year review of linked third-party merchant processors, recurring ACH debit authorizations, and business online banking user permissions.';
    case '06':
      return 'June Notice: Q2 federal estimated tax payments are generally due June 15. Confirm your account qualifies for automatic monthly service fee waivers under your average ledger or minimum daily balance.';
    case '07':
      return 'July Notice: Mid-year account security notice — review transaction alerts, multi-factor authentication settings, and daily Zelle® or wire transfer limits in Business Online Banking.';
    case '08':
      return 'August Notice: During elevated back-to-school settlement periods, batch payouts from marketplace platforms and card processors may settle across consecutive business days depending on network cutoffs.';
    case '09':
      return 'September Notice: Q3 federal estimated tax payments are generally due September 15. Inspect all posted merchant settlements and inventory disbursements within 30 days of statement issuance.';
    case '10':
      return 'October Notice: Ahead of Q4 peak retail volume, note that Initiate Business Checking includes $5,000 in cash deposits per fee period; higher cash deposits may incur standard processing fees unless covered by electronic settlements.';
    case '11':
      return 'November Notice: Holiday bank observance days (Veterans Day and Thanksgiving Day) shift ACH settlement and wire transfer posting to the next business day. Plan supplier payments and payroll transfers accordingly.';
    case '12':
      return `December Year-End Notice: Retain this statement for annual business tax reporting and marketplace 1099-K reconciliation.${
        hasCheckDeposit
          ? ' Large check deposits credited during December remain subject to Regulation CC verification and Washington commercial account terms.'
          : ''
      } Federal bank holidays (Christmas Day and New Year’s Day) affect ACH and wire cutoff schedules.`;
    default:
      return 'Monthly Account Notice: Please retain this statement for business recordkeeping, tax preparation, and annual financial reconciliation.';
  }
}

export function buildStatementDisclosures(model: StatementModel): StatementDisclosuresData {
  const minDailyBalanceCents =
    model.dailyBalances.length > 0
      ? Math.min(...model.dailyBalances.map((d) => d.endingBalanceCents))
      : model.endingBalanceCents;

  const isSingleMonth = model.startMonthKey === model.endMonthKey;
  const txLimit = isSingleMonth ? 100 : 100 * Math.max(1, model.monthlyRollup.length);
  const feeWaived =
    minDailyBalanceCents >= 50000 || model.averageLedgerBalanceCents >= 100000;

  const depositedCheckNumbers = Array.from(
    new Set(
      model.rows
        .filter((r) => r.checkNumber.length > 0 && r.amountCents > 0)
        .map((r) => r.checkNumber)
    )
  );
  const hasChecks = depositedCheckNumbers.length > 0;

  const channelList: string[] = [];
  const hasText = (re: RegExp) => model.rows.some((r) => re.test(r.description) || re.test(r.category));
  if (hasText(/a1sneakersco\.onhercules\.app/i)) channelList.push('a1sneakersco.onhercules.app');
  if (hasText(/Shopify/i)) channelList.push('Shopify Payments');
  if (hasText(/Square/i)) channelList.push('Square');
  if (hasText(/Amazon/i)) channelList.push('Amazon Storefront');
  if (hasText(/eBay/i)) channelList.push('eBay');
  if (hasText(/StockX/i)) channelList.push('StockX');
  if (hasText(/GOAT/i)) channelList.push('GOAT');

  const channelsPhrase =
    channelList.length > 0
      ? channelList.join(', ')
      : 'electronic merchant processors and online storefronts';

  const checkDisclosureBody = hasChecks
    ? `This statement period includes deposited check item(s): Check #${depositedCheckNumbers.join(
        ', #'
      )}. Under Regulation CC and the Commercial Account Agreement, check deposits are provisionally credited pending final collection. Individual checks exceeding $5,525 in a single business day may be subject to an extended or exception hold for verification, during which funds above the initial release threshold may be temporarily unavailable. Returned unpaid items may be charged back to the account.`
    : 'Funds from electronic direct deposits and ACH settlements are generally available on the business day received. Check deposits (when made) are subject to our Funds Availability Policy under Regulation CC; large checks exceeding $5,525 or newly deposited items may experience extended holds pending final collection from the paying bank.';

  const sections: StatementDisclosureSection[] = [
    {
      title: '1. Monthly Service Fee, Waiver & Transaction Allowance (Initiate Business Checking)',
      body: `The standard monthly service fee for Wells Fargo Initiate Business Checking is $10.00 per fee period and is waived when maintaining at least a $500 minimum daily balance or a $1,000 average ledger balance. For ${model.periodLabel}, your minimum daily balance was ${formatCurrencyCents(
        minDailyBalanceCents
      )} and average ledger balance was ${formatCurrencyCents(
        model.averageLedgerBalanceCents
      )}. Fee status: ${
        feeWaived ? 'WAIVED ($0.00 assessed)' : '$10.00 standard fee review'
      }. Included transactions: ${model.rows.length} of ${txLimit} posted item(s) used (up to 100 transactions per monthly fee period included; $0.50 per additional item). Up to $5,000 in cash deposits per monthly fee period are included at no charge.`,
    },
    {
      title: '2. Funds Availability, Check Deposits & Large-Item Holds',
      body: checkDisclosureBody,
    },
    {
      title: '3. Electronic Settlements, ACH Transfers & E-Commerce Activity',
      body: `Settlement deposits and payouts observed during ${model.periodLabel} include activity from: ${channelsPhrase}. ACH credits and debits are governed by Nacha Operating Rules and the Wells Fargo Business Online Agreement. Overdraft Protection is currently not linked to this account; transactions presented against insufficient available funds may be returned unpaid or incur applicable non-sufficient funds handling under your account terms.`,
    },
    {
      title: '4. Prompt Statement Review, Error Resolution & Unauthorized Item Reporting',
      body: `Please examine this statement promptly upon receipt. Under the Business Account Agreement, you must notify Wells Fargo Bank, N.A. within 30 days after the statement date (${model.endShortSlash}) of any suspected unauthorized signatures, altered checks, duplicate postings, or missing credits, and immediately upon discovering any suspected unauthorized electronic transfer or online banking access. Failure to report errors timely may limit available recovery rights for business accounts.`,
    },
    {
      title: '5. Period-Specific Business Account & Compliance Disclosure',
      body: getMonthSpecificBusinessNote(model.endMonthKey, hasChecks),
    },
    {
      title: '6. FDIC Deposit Insurance, Privacy & Washington State Governing Terms',
      body: `Deposit accounts are offered by Wells Fargo Bank, N.A., Member FDIC, and insured up to the standard maximum deposit insurance amount of $250,000 per depositor, per insured bank, for each account ownership category. This account for ${model.businessName} (${model.businessStreetLine}, ${model.businessLocationLine}) is governed by Washington State law and applicable federal banking regulations. Account terms, fee schedules, and the Privacy Notice are available at wellsfargo.com/biz or any Wells Fargo branch.`,
    },
  ];

  return {
    heading: `Disclosures & Important Account Information — ${model.periodLabel}`,
    periodSummaryLine: `${model.accountName} (${model.accountMask})  ·  ${model.businessName}  ·  ${model.businessStreetLine}, ${model.businessLocationLine}`,
    feeStatusLabel: feeWaived ? 'Monthly Fee: $0.00 (Waived)' : 'Monthly Fee: Review ($10.00 std.)',
    feeStatusDetail: `Min. Daily Bal: ${formatCurrencyCents(minDailyBalanceCents)}  |  Avg. Ledger: ${formatCurrencyCents(model.averageLedgerBalanceCents)}`,
    txAllowanceLabel: `Transactions: ${model.rows.length} / ${txLimit} Included`,
    txAllowanceDetail: `${model.depositCount} Deposits/Credits  |  ${model.withdrawalCount} Withdrawals/Debits`,
    minDailyBalanceCents,
    sections,
    reconciliationItems: [
      { label: 'Ending Balance Shown on Statement', value: formatCurrencyCents(model.endingBalanceCents), bold: true },
      { label: 'Plus: Deposits Not Yet Credited on Statement', value: '+ $____________________' },
      { label: 'Minus: Outstanding Checks / Pending Debits', value: '- $____________________' },
      { label: 'Adjusted Statement Balance (Should Match Ledger)', value: '= $____________________', bold: true },
    ],
  };
}

export function exportStatementPdf(model: StatementModel) {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'pt',
    format: 'letter',
    precision: 16,
    compress: false,
    putOnlyUsedFonts: true,
  });
  doc.setProperties({
    title: `Wells Fargo ${model.accountName} Statement — ${model.periodLabel}`,
    subject: `Business Checking Statement for ${model.businessName} (${model.accountMask})`,
    author: 'Wells Fargo Business Online',
    creator: 'Wells Fargo Business Online',
  });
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
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.8);
  doc.text(model.businessName, margin, upperY);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.3);
  doc.text(model.businessStreetLine, margin, upperY + 13.5);
  doc.text(model.businessLocationLine, margin, upperY + 27);

  // Bold vertical black rule on left of Questions? block
  const qBarX = rightColX - 8;
  doc.setDrawColor(0, 0, 0);
  doc.setLineWidth(2.2);
  doc.line(qBarX, upperY - 12, qBarX, upperY + 110);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.text('Questions?', rightColX, upperY - 1);

  doc.setFont('helvetica', 'italic');
  doc.setFontSize(8.5);
  doc.setTextColor(20, 20, 20);
  doc.text('Available by phone 24 hours a day, 7 days a week:', rightColX, upperY + 14);
  doc.text('Telecommunications Relay Services calls accepted', rightColX, upperY + 25.5);

  doc.setTextColor(0, 0, 0);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.2);
  doc.text('1-800-CALL-WELLS', rightColX, upperY + 41.5);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.6);
  doc.text('(1-800-225-5935)', rightColX + 104, upperY + 41.5);

  doc.setFont('helvetica', 'italic');
  doc.setFontSize(8.4);
  doc.text('TTY:', rightColX, upperY + 56.5);
  doc.setFont('helvetica', 'normal');
  doc.text('1-800-877-4833', rightColX + 26, upperY + 56.5);

  doc.setFont('helvetica', 'italic');
  doc.text('En español:', rightColX, upperY + 69);
  doc.setFont('helvetica', 'normal');
  doc.text('1-877-337-7454', rightColX + 54, upperY + 69);

  doc.setFont('helvetica', 'italic');
  doc.text('Online:', rightColX, upperY + 82);
  doc.setFont('helvetica', 'normal');
  doc.text('wellsfargo.com/biz', rightColX + 34, upperY + 82);

  doc.setFont('helvetica', 'italic');
  doc.text('Write:', rightColX, upperY + 96);
  doc.setFont('helvetica', 'normal');
  doc.text('Wells Fargo Bank, N.A.', rightColX + 30, upperY + 96);
  doc.text('P.O. Box 6995', rightColX + 30, upperY + 107.5);
  doc.text('Portland, OR 97228-6995', rightColX + 30, upperY + 119);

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
  doc.setFontSize(8.9);
  doc.setTextColor(18, 18, 18);
  const leftBodyLines = doc.splitTextToSize(model.yourBusinessCopy, leftColW - 8);
  doc.text(leftBodyLines, margin, midY + 30, { lineHeightFactor: 1.28 });

  doc.setFont('helvetica', 'italic');
  doc.setFontSize(8.5);
  const optHelpLines = doc.splitTextToSize(model.accountOptionsHelpCopy, rightColW);
  doc.text(optHelpLines, rightColX, midY + 29, { lineHeightFactor: 1.26 });

  let optRowY = midY + 69;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.0);
  doc.setTextColor(0, 0, 0);
  model.accountOptions.forEach((opt) => {
    doc.text(opt.label, rightColX, optRowY);
    const boxSize = 9.0;
    const boxX = pageWidth - margin - boxSize;
    const boxY = optRowY - 7.8;
    doc.setDrawColor(0, 0, 0);
    doc.setLineWidth(0.8);
    doc.rect(boxX, boxY, boxSize, boxSize);
    if (opt.checked) {
      doc.setLineWidth(1.3);
      doc.line(boxX + 1.8, boxY + 4.7, boxX + 3.9, boxY + 7.1);
      doc.line(boxX + 3.9, boxY + 7.1, boxX + 7.5, boxY + 2.1);
    }
    optRowY += 15.5;
  });

  // 3. Full-Width Horizontal Notice Strip
  const stripY = 472;
  doc.setLineWidth(1.4);
  doc.line(margin, stripY, pageWidth - margin, stripY);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.8);
  doc.setTextColor(0, 0, 0);
  doc.text(model.noticeStripTitle, margin, stripY + 16);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(22, 22, 22);
  const stripLines = doc.splitTextToSize(model.noticeStripBody, pageWidth - margin * 2);
  doc.text(stripLines, margin, stripY + 32, { lineHeightFactor: 1.28 });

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

  doc.setFont('helvetica', 'italic');
  doc.text('Washington account terms and conditions apply', rightColX, actY + 35);

  doc.setFont('helvetica', 'normal');
  doc.text('For Direct Deposit use', rightColX, actY + 52);
  doc.text(`Routing Number (RTN): ${model.achRoutingDisplay}`, rightColX, actY + 62);

  doc.text('For Wire Transfers use', rightColX, actY + 78);
  doc.text(`Routing Number (RTN): ${model.domesticWireRoutingDisplay}`, rightColX, actY + 88);

  // Page 1 Statement Verification Barcode Strip
  const verY = 678;
  doc.setDrawColor(140, 140, 140);
  doc.setLineWidth(0.65);
  doc.line(margin, verY, pageWidth - margin, verY);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.6);
  doc.setTextColor(0, 0, 0);
  doc.text('Statement Verification Code', margin, verY + 16);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.0);
  doc.setTextColor(26, 26, 26);
  doc.text(`Ref: ${model.verificationBarcodeValue}`, margin, verY + 28);
  doc.text(`${model.businessStreetLine}, ${model.businessLocationLine}`, margin, verY + 39.5);
  doc.text(`Period: ${model.periodLabel}`, margin, verY + 51);

  drawPdfCode39Barcode(
    doc,
    model.verificationBarcodeValue,
    pageWidth - margin - 224,
    verY + 8,
    224,
    30,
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
      fontSize: 8.3,
      cellPadding: { top: 4.8, right: 4, bottom: 4.8, left: 4 },
      textColor: [10, 10, 10],
      lineColor: [215, 212, 210],
      lineWidth: { bottom: 0.35 },
      overflow: 'linebreak',
    },
    headStyles: {
      fontStyle: 'bold',
      fontSize: 8.2,
      textColor: [0, 0, 0],
      fillColor: [255, 255, 255],
      lineWidth: { top: 1.3, bottom: 1.3 },
      lineColor: [0, 0, 0],
    },
    footStyles: {
      fontStyle: 'bold',
      fontSize: 8.5,
      textColor: [0, 0, 0],
      fillColor: [246, 246, 247],
      lineWidth: { top: 1.3, bottom: 1.3 },
      lineColor: [0, 0, 0],
    },
    alternateRowStyles: {
      fillColor: [247, 247, 248],
    },
    columnStyles: {
      0: { cellWidth: 44, halign: 'left' },
      1: { cellWidth: 42, halign: 'center' },
      2: { cellWidth: 226, halign: 'left' },
      3: { cellWidth: 72, halign: 'right' },
      4: { cellWidth: 72, halign: 'right' },
      5: { cellWidth: 72, halign: 'right', fontStyle: 'bold' },
    },
    tableWidth: pageWidth - margin * 2,
    didParseCell: (hookData) => {
      const col = hookData.column.index;
      if (col === 1) {
        hookData.cell.styles.halign = 'center';
      } else if (col === 3 || col === 4 || col === 5) {
        hookData.cell.styles.halign = 'right';
      } else {
        hookData.cell.styles.halign = 'left';
      }
      if (hookData.section === 'head') {
        hookData.cell.styles.valign = 'bottom';
      }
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
  doc.setFontSize(8.2);
  doc.setTextColor(32, 32, 32);
  doc.text(
    `${model.businessName} · ${model.businessStreetLine}, ${model.businessLocationLine}`,
    margin,
    dbY + 23
  );
  dbY += 36;

  const contentW = pageWidth - margin * 2;
  const pairCols = 3;
  const pairW = contentW / pairCols;
  const rowH = 14.8;

  for (const month of model.monthlyRollup) {
    const dbRows = month.dailyBalances;
    const gridRows = Math.max(1, Math.ceil(dbRows.length / pairCols));
    const blockH = 56 + 17 + gridRows * rowH + 18;

    if (dbY + blockH > pageHeight - 44) {
      doc.addPage();
      dbY = 100;
    }

    // Month header container
    doc.setFillColor(247, 246, 245);
    doc.setDrawColor(195, 191, 188);
    doc.setLineWidth(0.55);
    doc.rect(margin, dbY, contentW, 52, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.2);
    doc.setTextColor(0, 0, 0);
    doc.text(month.monthLabel, margin + 9, dbY + 15.5);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.0);
    doc.setTextColor(26, 26, 26);
    doc.text(
      `Beginning: ${formatCurrencyCents(month.beginningBalanceCents)}   Deposits: +${formatCurrencyCents(month.depositsCents)}   Withdrawals: -${formatCurrencyCents(month.withdrawalsCents)}`,
      margin + 9,
      dbY + 29.5
    );
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(0, 0, 0);
    doc.text(
      `Ending Balance: ${formatCurrencyCents(month.endingBalanceCents)}   ·   ${month.txCount} ${month.txCount === 1 ? 'item' : 'items'}`,
      margin + 9,
      dbY + 42.5
    );

    // Keep verification barcode strictly on Page 1; show reference code text only here
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.2);
    doc.setTextColor(72, 68, 66);
    doc.text('MONTHLY VERIFICATION REF', pageWidth - margin - 10, dbY + 20, {
      align: 'right',
    });
    doc.setFont('courier', 'bold');
    doc.setFontSize(8.4);
    doc.setTextColor(0, 0, 0);
    doc.text(month.verificationCode, pageWidth - margin - 10, dbY + 33, {
      align: 'right',
    });

    dbY += 54;

    // 3-column Daily Balances header bar
    doc.setDrawColor(0, 0, 0);
    doc.setLineWidth(1.0);
    doc.line(margin, dbY, pageWidth - margin, dbY);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.0);
    doc.setTextColor(0, 0, 0);
    for (let c = 0; c < pairCols; c++) {
      const cx = margin + c * pairW;
      doc.text('Date', cx + 7, dbY + 11.5);
      doc.text('Ending daily balance', cx + pairW - 9, dbY + 11.5, { align: 'right' });
    }
    dbY += 16;
    doc.setLineWidth(0.75);
    doc.line(margin, dbY, pageWidth - margin, dbY);

    // Daily Balance rows
    if (dbRows.length === 0) {
      doc.setFont('helvetica', 'italic');
      doc.setFontSize(8.0);
      doc.setTextColor(45, 45, 45);
      doc.text('No posted daily balance changes in this month.', margin + 7, dbY + 10.5);
      dbY += rowH;
    } else {
      for (let r = 0; r < gridRows; r++) {
        if (r % 2 === 1) {
          doc.setFillColor(247, 247, 248);
          doc.rect(margin, dbY, contentW, rowH, 'F');
        }
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8.0);
        doc.setTextColor(12, 12, 12);
        for (let c = 0; c < pairCols; c++) {
          const item = dbRows[c * gridRows + r];
          const cx = margin + c * pairW;
          if (c > 0) {
            doc.setDrawColor(215, 212, 210);
            doc.setLineWidth(0.4);
            doc.line(cx, dbY, cx, dbY + rowH);
          }
          if (item) {
            doc.text(item.shortSlashDate, cx + 7, dbY + 10.5);
            doc.setFont('helvetica', 'bold');
            doc.text(formatPlainNumberCents(item.endingBalanceCents), cx + pairW - 9, dbY + 10.5, {
              align: 'right',
            });
            doc.setFont('helvetica', 'normal');
          }
        }
        dbY += rowH;
      }
    }

    doc.setDrawColor(0, 0, 0);
    doc.setLineWidth(0.95);
    doc.line(margin, dbY, pageWidth - margin, dbY);
    dbY += 18;
  }

  // REFERENCE-STYLE PAGE 3: Account transaction fees summary + IMPORTANT ACCOUNT INFORMATION
  const disclosures = buildStatementDisclosures(model);
  const feeSummary = computeFeeSummaryRows(model);
  const checkNumsInPeriod = Array.from(
    new Set(
      model.rows
        .filter((r) => r.checkNumber.length > 0 && r.amountCents > 0)
        .map((r) => r.checkNumber)
    )
  );
  const hasChecksInPeriod = checkNumsInPeriod.length > 0;
  const monthSpecificNote = getMonthSpecificBusinessNote(model.endMonthKey, hasChecksInPeriod);

  doc.addPage();
  let p3Y = 104;

  doc.setDrawColor(0, 0, 0);
  doc.setLineWidth(2.2);
  doc.line(margin, p3Y, pageWidth - margin, p3Y);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11.2);
  doc.setTextColor(0, 0, 0);
  doc.text('Account transaction fees summary', margin, p3Y + 14);
  p3Y += 26;

  autoTable(doc, {
    startY: p3Y,
    margin: { left: margin, right: margin },
    head: [
      [
        'Service charge description',
        'Units used',
        'Units\nincluded',
        'Excess\nunits',
        'Service charge per\nexcess units ($)',
        'Total service\ncharge ($)',
      ],
    ],
    body: feeSummary.rows.map((r) => [
      r.desc,
      r.unitsUsed,
      r.unitsIncluded,
      r.excessUnits,
      r.ratePerExcess,
      r.totalCharge,
    ]),
    foot: [['Total service charges', '', '', '', '', feeSummary.totalChargesFormatted]],
    theme: 'plain',
    styles: {
      font: 'helvetica',
      fontSize: 8.2,
      textColor: [0, 0, 0],
      cellPadding: { top: 3.5, right: 4, bottom: 3.5, left: 4 },
      lineColor: [0, 0, 0],
      lineWidth: { bottom: 0.4 },
    },
    headStyles: {
      fontStyle: 'italic',
      fontSize: 8.1,
      textColor: [0, 0, 0],
      valign: 'bottom',
      lineWidth: { bottom: 0.9 },
      lineColor: [0, 0, 0],
    },
    footStyles: {
      fontStyle: 'bold',
      fontSize: 8.4,
      textColor: [0, 0, 0],
      lineWidth: { top: 1.0 },
      lineColor: [0, 0, 0],
    },
    columnStyles: {
      0: { cellWidth: 184, halign: 'left' },
      1: { cellWidth: 64, halign: 'right' },
      2: { cellWidth: 62, halign: 'right' },
      3: { cellWidth: 56, halign: 'right' },
      4: { cellWidth: 88, halign: 'right' },
      5: { cellWidth: 74, halign: 'right' },
    },
    tableWidth: pageWidth - margin * 2,
    didParseCell: (hookData) => {
      hookData.cell.styles.halign = hookData.column.index === 0 ? 'left' : 'right';
      if (hookData.section === 'head') {
        hookData.cell.styles.valign = 'bottom';
      }
    },
  });

  const lastTableY = (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable
    ?.finalY;
  p3Y = (lastTableY ?? p3Y + 76) + 34;

  // Yellow square checkmark icon + IMPORTANT ACCOUNT INFORMATION heading
  const iconSize = 23;
  doc.setFillColor(255, 228, 56);
  doc.rect(margin, p3Y, iconSize, iconSize, 'F');
  doc.setDrawColor(255, 255, 255);
  doc.setLineWidth(3.0);
  doc.setLineCap('round');
  doc.setLineJoin('round');
  doc.line(margin + 5.2, p3Y + 13.0, margin + 9.8, p3Y + 17.8);
  doc.line(margin + 9.8, p3Y + 17.8, margin + 18.2, p3Y + 5.8);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(17.5);
  doc.setTextColor(0, 0, 0);
  doc.text('IMPORTANT ACCOUNT INFORMATION', margin + iconSize + 10, p3Y + 17.5);
  doc.setLineCap('butt');
  doc.setLineJoin('miter');

  p3Y += iconSize + 8;
  doc.setDrawColor(160, 160, 160);
  doc.setLineWidth(0.5);
  doc.line(margin, p3Y, pageWidth - margin, p3Y);
  p3Y += 18;

  const p3Paragraphs: { text: string; bold?: boolean; gap?: number }[] = [
    {
      text: 'Periodically, it is necessary to update selected sections of the disclosures you received when you opened your account. These updates provide you with the most up to date account information and are very important; so please review this information carefully and feel free to contact us with any questions or concerns.',
      gap: 11,
    },
    {
      text: 'We updated the Business Account Agreement ("Agreement"). In the section titled "Available balance, posting order, and overdrafts," the following question about our standard overdraft coverage was added:',
      gap: 12,
    },
    {
      text: "What is Wells Fargo's standard overdraft coverage?",
      bold: true,
      gap: 2,
    },
    {
      text: 'Our standard overdraft coverage is when, at our discretion, we pay checks or automatic payments (such as ACH payments) into overdraft rather than returning them unpaid. You can request to remove our standard overdraft coverage from your account by speaking to a banker.',
      gap: 11,
    },
    {
      text: 'Important: If you remove our standard overdraft coverage from your account, the following will apply if you do not have enough money in your account or accounts linked for Overdraft Protection to cover a transaction:',
      gap: 4,
    },
    {
      text: '- We will return your checks and automatic payments (such as ACH payments) and assess a non-sufficient funds/NSF returned item fee and you could be assessed additional fees by merchants.',
      gap: 2,
    },
    {
      text: '- We will not authorize transactions such as ATM withdrawals or everyday debit card purchases into overdraft.',
      gap: 2,
    },
    {
      text: '- We will not authorize certain transactions (such as cashed checks, recurring debit card transactions, or Bill Pay transactions) into overdraft. However, if these transactions are authorized when your account has enough money but are later presented for payment when your account does not have enough money, we will pay the transaction into overdraft and charge an overdraft fee.',
      gap: 11,
    },
    {
      text: 'All other aspects of the Agreement remain the same. If there is a conflict between the language above and the Agreement, this language will control.',
      gap: 10,
    },
    {
      text: 'If you remove our standard overdraft coverage and your account is enrolled in Debit Card Overdraft Service, Debit Card Overdraft Service will be removed and we will not authorize transactions such as ATM withdrawals or everyday debit card purchases into overdraft.',
      gap: 10,
    },
    {
      text: 'To learn more about tools that Wells Fargo offers to help you avoid overdraft and/or returned item fees, visit wellsfargo.com/biz/checking/quickstart/overdraft-protection, speak with a local banker or call the phone number on the top of your statement. Thank you for being a Wells Fargo customer. As a valued Wells Fargo customer we hope you find this information helpful.',
      gap: 13,
    },
    {
      text: `${model.periodLabel} — Account & Monthly Fee Notice (${model.accountName} ${model.accountMask})`,
      bold: true,
      gap: 3,
    },
    {
      text: `${disclosures.feeStatusLabel} (${disclosures.feeStatusDetail}). ${disclosures.txAllowanceLabel} (${disclosures.txAllowanceDetail}). ${monthSpecificNote}`,
      gap: hasChecksInPeriod ? 8 : 0,
    },
  ];

  if (hasChecksInPeriod) {
    p3Paragraphs.push({
      text: `Deposited Check Availability Notice: This statement includes Check #${checkNumsInPeriod.join(
        ', #'
      )}. Under Regulation CC and Washington commercial account terms, individual checks exceeding $5,525 may be subject to extended verification holds prior to final collection.`,
      gap: 0,
    });
  }

  for (const para of p3Paragraphs) {
    doc.setFont('helvetica', para.bold ? 'bold' : 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(0, 0, 0);
    const lines = doc.splitTextToSize(para.text, contentW);
    if (p3Y + lines.length * 10.6 < pageHeight - 48) {
      doc.text(lines, margin, p3Y, { lineHeightFactor: 1.25 });
      p3Y += lines.length * 10.6 + (para.gap ?? 8);
    }
  }

  // Subtle sheet reference at bottom left matching reference statement styling
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6.6);
  doc.setTextColor(45, 45, 45);
  doc.text(`Ref = ${model.referenceId}`, margin + 12, pageHeight - 42);
  doc.text(`${model.businessStreetLine}, ${model.businessLocationLine}`, margin + 12, pageHeight - 34);

  // REFERENCE-STYLE PAGE 4: General statement policies + Account Balance Calculation Worksheet + Outstanding Items Grid
  doc.addPage();
  let p4Y = 104;

  doc.setDrawColor(0, 0, 0);
  doc.setLineWidth(2.2);
  doc.line(margin, p4Y, pageWidth - margin, p4Y);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(0, 0, 0);
  doc.text('General statement policies for Wells Fargo Bank', margin, p4Y + 13);

  const policyTopY = p4Y + 28;
  const polColW = (contentW - 22) / 2;
  const polRightX = margin + polColW + 22;

  doc.setFillColor(0, 0, 0);
  doc.rect(margin, policyTopY - 5.2, 4.2, 4.2, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.0);
  doc.text('Notice:', margin + 8, policyTopY);
  doc.setFont('helvetica', 'normal');
  const polLeftText =
    '                Wells Fargo Bank, N.A. may furnish information about accounts belonging to individuals, including sole proprietorships, to consumer reporting agencies. If this applies to you, you have the right to dispute the accuracy of information that we have reported by writing to us at: Overdraft Collections and Recovery, P.O. Box 5058, Portland, OR 97208-5058.';
  const polLeftLines = doc.splitTextToSize(polLeftText, polColW - 2);
  doc.text(polLeftLines, margin + 8, policyTopY, { lineHeightFactor: 1.24 });

  const polRightText =
    'You must describe the specific information that is inaccurate or in dispute and the basis for any dispute with supporting documentation. In the case of information that relates to an identity theft, you will need to provide us with an identity theft report. Review this statement within 30 days of the statement date; Washington State account terms apply.';
  const polRightLines = doc.splitTextToSize(polRightText, polColW);
  doc.text(polRightLines, polRightX, policyTopY, { lineHeightFactor: 1.24 });

  const wsTopY = Math.max(
    policyTopY + polLeftLines.length * 10.0,
    policyTopY + polRightLines.length * 10.0
  ) + 18;

  // Left Column: Account Balance Calculation Worksheet
  const wsLeftW = 248;
  const wsRightX = margin + wsLeftW + 18;
  const wsRightW = pageWidth - margin - wsRightX;

  doc.setDrawColor(0, 0, 0);
  doc.setLineWidth(1.6);
  doc.line(margin, wsTopY, margin + wsLeftW, wsTopY);

  let wy = wsTopY + 13;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(0, 0, 0);
  doc.text('Account Balance Calculation Worksheet', margin, wy);
  wy += 14;

  const instructions = [
    ['1.', 'Use the following worksheet to calculate your overall account balance.'],
    [
      '2.',
      'Go through your register and mark each check, withdrawal, ATM transaction, payment, deposit or other credit listed on your statement. Be sure that your register shows any interest paid into your account and any service charges, automatic payments or ATM transactions withdrawn from your account during this statement period.',
    ],
    [
      '3.',
      'Use the chart to the right to list any deposits, transfers to your account, outstanding checks, ATM withdrawals, ATM payments or any other withdrawals (including any from previous months) which are listed in your register but not shown on your statement.',
    ],
  ];

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.6);
  for (const [num, copy] of instructions) {
    doc.text(num, margin + 2, wy);
    const wrapped = doc.splitTextToSize(copy, wsLeftW - 14);
    doc.text(wrapped, margin + 14, wy, { lineHeightFactor: 1.22 });
    wy += wrapped.length * 9.3 + 5;
  }

  wy += 8;
  const lineRight = margin + wsLeftW;
  const dollarX = lineRight - 72;

  const drawWorksheetLine = (x1: number, x2: number, y: number, lw = 0.7) => {
    doc.setDrawColor(0, 0, 0);
    doc.setLineWidth(lw);
    doc.line(x1, y, x2, y);
  };

  // ENTER A
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.0);
  doc.text('ENTER', margin, wy);
  wy += 12;
  doc.text('A.', margin, wy);
  doc.setFont('helvetica', 'normal');
  doc.text('The ending balance', margin + 14, wy);
  wy += 10.5;
  doc.text('shown on your statement . . . . . . . . . . .', margin + 14, wy);
  doc.text('$', dollarX, wy);
  drawWorksheetLine(dollarX + 8, lineRight, wy + 1.5);
  wy += 22;

  // ADD B
  doc.setFont('helvetica', 'bold');
  doc.text('ADD', margin, wy);
  wy += 12;
  doc.text('B.', margin, wy);
  doc.setFont('helvetica', 'normal');
  doc.text('Any deposits listed in your', margin + 14, wy);
  doc.text('$', dollarX, wy);
  drawWorksheetLine(dollarX + 8, lineRight, wy + 1.5);
  wy += 11.5;
  doc.text('register or transfers into', margin + 14, wy);
  doc.text('$', dollarX, wy);
  drawWorksheetLine(dollarX + 8, lineRight, wy + 1.5);
  wy += 11.5;
  doc.text('your account which are not', margin + 14, wy);
  doc.text('$', dollarX, wy);
  drawWorksheetLine(dollarX + 8, lineRight, wy + 1.5);
  wy += 11.5;
  doc.text('shown on your statement.', margin + 14, wy);
  doc.text('+  $', dollarX - 8, wy);
  drawWorksheetLine(dollarX + 8, lineRight, wy + 1.5);
  wy += 16;
  doc.text('. . . . . . . . . . . . . . . . . . . . . . . .', margin + 14, wy);
  doc.setFont('helvetica', 'bold');
  doc.text('TOTAL', dollarX - 28, wy);
  doc.setFont('helvetica', 'normal');
  doc.text('$', dollarX, wy);
  drawWorksheetLine(dollarX + 8, lineRight, wy + 1.5);
  wy += 22;

  // SUBTOTAL
  doc.setFont('helvetica', 'bold');
  doc.text('CALCULATE THE SUBTOTAL', margin, wy);
  wy += 10.5;
  doc.setFont('helvetica', 'normal');
  doc.text('(Add Parts A and B)', margin + 14, wy);
  wy += 15;
  doc.text('. . . . . . . . . . . . . . . . . . . . . . . .', margin + 14, wy);
  doc.setFont('helvetica', 'bold');
  doc.text('TOTAL', dollarX - 28, wy);
  doc.setFont('helvetica', 'normal');
  doc.text('$', dollarX, wy);
  drawWorksheetLine(dollarX + 8, lineRight, wy + 1.5);
  wy += 22;

  // SUBTRACT C
  doc.setFont('helvetica', 'bold');
  doc.text('SUBTRACT', margin, wy);
  wy += 12;
  doc.text('C.', margin, wy);
  doc.setFont('helvetica', 'normal');
  doc.text('The total outstanding checks and', margin + 14, wy);
  wy += 10.5;
  doc.text('withdrawals from the chart to the right .', margin + 14, wy);
  doc.text('-  $', dollarX - 8, wy);
  drawWorksheetLine(dollarX + 8, lineRight, wy + 1.5);
  wy += 22;

  // ENDING BALANCE BOX
  doc.setFont('helvetica', 'bold');
  doc.text('CALCULATE THE ENDING BALANCE', margin, wy);
  wy += 10.5;
  doc.text('(Part A + Part B - Part C)', margin + 14, wy);
  wy += 10.5;
  doc.setFont('helvetica', 'normal');
  doc.text('This amount should be the same', margin + 14, wy);
  doc.setDrawColor(0, 0, 0);
  doc.setLineWidth(1.6);
  doc.rect(dollarX - 2, wy - 4, lineRight - dollarX + 2, 22);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.text('$', dollarX + 3, wy + 11);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.6);
  doc.text('as the current balance shown in', margin + 14, wy + 10.5);
  doc.text('your check register', margin + 14, wy + 20.5);

  // Right Column: Blank Number | Items Outstanding | Amount Grid
  const colNumW = 46;
  const colAmtW = 54;
  const colItemW = wsRightW - colNumW - colAmtW;
  const gridRowH = 16.5;
  const gridRowCount = 24;

  doc.setDrawColor(0, 0, 0);
  doc.setLineWidth(1.2);
  doc.line(wsRightX, wsTopY, wsRightX + wsRightW, wsTopY);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.9);
  doc.setTextColor(0, 0, 0);
  doc.text('Number', wsRightX + colNumW / 2, wsTopY + 11, { align: 'center' });
  doc.text('Items Outstanding', wsRightX + colNumW + colItemW / 2, wsTopY + 11, {
    align: 'center',
  });
  doc.text('Amount', wsRightX + colNumW + colItemW + colAmtW / 2, wsTopY + 11, {
    align: 'center',
  });

  const gridTopY = wsTopY + 16;
  const gridTotalH = gridRowCount * gridRowH;
  doc.setLineWidth(0.75);
  doc.rect(wsRightX, gridTopY, wsRightW, gridTotalH);

  // Vertical column dividers
  doc.setLineWidth(0.55);
  doc.line(wsRightX + colNumW, gridTopY, wsRightX + colNumW, gridTopY + gridTotalH);
  doc.line(
    wsRightX + colNumW + colItemW,
    gridTopY,
    wsRightX + colNumW + colItemW,
    gridTopY + gridTotalH
  );

  // Horizontal row lines
  for (let r = 1; r < gridRowCount; r++) {
    const ry = gridTopY + r * gridRowH;
    doc.line(wsRightX, ry, wsRightX + wsRightW, ry);
  }

  // Bottom Total amount box
  const totalBoxY = gridTopY + gridTotalH;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.0);
  doc.text('Total amount  $', wsRightX + colNumW + colItemW - 4, totalBoxY + 12.5, {
    align: 'right',
  });
  doc.setLineWidth(0.8);
  doc.rect(wsRightX + colNumW + colItemW, totalBoxY, colAmtW, 18);

  // Subtle bottom copyright line matching reference page 4
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6.9);
  doc.setTextColor(35, 35, 35);
  doc.text(
    `©2026 Wells Fargo Bank, N.A. All rights reserved. Member FDIC. · ${model.businessName}`,
    margin,
    pageHeight - 40
  );

  // Stamp repeating Wells Fargo header (with Page X of Y strictly in the top header only) across all pages
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    drawWellsFargoStatementHeader(doc, model, p, totalPages, margin, pageWidth);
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
    widthDxa?: number;
    font?: string;
    noWrap?: boolean;
  } = {}
): TableCell {
  return new TableCell({
    width: options.widthDxa
      ? { size: options.widthDxa, type: WidthType.DXA }
      : options.widthPct
        ? { size: options.widthPct, type: WidthType.PERCENTAGE }
        : undefined,
    shading: options.fill
      ? { type: ShadingType.CLEAR, color: 'auto', fill: options.fill }
      : undefined,
    margins: { top: 60, bottom: 60, left: 72, right: 72 },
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

  const badgePngForDocx = renderWellsFargoBadgePngBytes(480);
  const buildBadgeCell = () =>
    new TableCell({
      width: { size: 16, type: WidthType.PERCENTAGE },
      margins: { top: 20, bottom: 20, left: 0, right: 0 },
      children: badgePngForDocx
        ? [
            new Paragraph({
              alignment: AlignmentType.RIGHT,
              children: [
                new ImageRun({
                  type: 'png',
                  data: badgePngForDocx,
                  transformation: { width: 58, height: 58 },
                }),
              ],
            }),
          ]
        : [
            new Paragraph({
              alignment: AlignmentType.CENTER,
              children: [
                new TextRun({
                  text: 'WELLS FARGO',
                  bold: true,
                  color: 'D71E28',
                  size: 20,
                  font: 'Georgia',
                }),
              ],
            }),
          ],
    });

  const buildSubtitleParagraph = (spacingBefore = 60) =>
    new Paragraph({
      spacing: { before: spacingBefore },
      children: [
        new TextRun({ text: 'Account number: ', size: 18, font: 'Arial' }),
        new TextRun({ text: model.accountNumberDisplay, bold: true, size: 18, font: 'Arial' }),
        new TextRun({ text: `  ■  ${model.periodLabel}  ■  Page `, size: 18, font: 'Arial' }),
        new TextRun({ children: [PageNumber.CURRENT], size: 18, font: 'Arial' }),
        new TextRun({ text: ' of ', size: 18, font: 'Arial' }),
        new TextRun({ children: [PageNumber.TOTAL_PAGES], size: 18, font: 'Arial' }),
      ],
    });

  // Top Header Table (Page 1): Full Title + Subtitle | Right Red Square WELLS FARGO Badge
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
              buildSubtitleParagraph(60),
            ],
          }),
          buildBadgeCell(),
        ],
      }),
    ],
  });

  // Compact Continuation Header Table (Pages 2+): Subtitle Row ONLY matching reference PDF
  const subHeaderTable = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    borders: noBorders,
    rows: [
      new TableRow({
        children: [
          new TableCell({
            width: { size: 84, type: WidthType.PERCENTAGE },
            margins: { top: 120, bottom: 40, left: 0, right: 120 },
            children: [buildSubtitleParagraph(0)],
          }),
          buildBadgeCell(),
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
                  new TextRun({ text: 'En español: ', italics: true, size: 16, font: 'Arial' }),
                  new TextRun({ text: '1-877-337-7454', size: 16, font: 'Arial' }),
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
                    text: 'Wells Fargo Bank, N.A.',
                    size: 16,
                    font: 'Arial',
                  }),
                ],
              }),
              new Paragraph({
                indent: { left: 420 },
                children: [
                  new TextRun({
                    text: 'P.O. Box 6995',
                    size: 16,
                    font: 'Arial',
                  }),
                ],
              }),
              new Paragraph({
                indent: { left: 420 },
                children: [
                  new TextRun({
                    text: 'Portland, OR 97228-6995',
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
                    text: model.yourBusinessCopy,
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
                spacing: { before: 60, after: 80 },
                children: [
                  new TextRun({
                    text: model.accountOptionsHelpCopy,
                    italics: true,
                    size: 16,
                    font: 'Arial',
                  }),
                ],
              }),
              (() => {
                const checkedBoxPng = renderCheckboxPngBytes(true, 144);
                const uncheckedBoxPng = renderCheckboxPngBytes(false, 144);
                return new Table({
                  width: { size: 100, type: WidthType.PERCENTAGE },
                  borders: noBorders,
                  rows: model.accountOptions.map((opt) => {
                    const boxData = opt.checked ? checkedBoxPng : uncheckedBoxPng;
                    return new TableRow({
                      children: [
                        new TableCell({
                          width: { size: 86, type: WidthType.PERCENTAGE },
                          margins: { top: 28, bottom: 28, left: 0, right: 40 },
                          children: [
                            new Paragraph({
                              children: [
                                new TextRun({ text: opt.label, size: 17, font: 'Arial' }),
                              ],
                            }),
                          ],
                        }),
                        new TableCell({
                          width: { size: 14, type: WidthType.PERCENTAGE },
                          margins: { top: 24, bottom: 24, left: 0, right: 0 },
                          children: [
                            new Paragraph({
                              alignment: AlignmentType.RIGHT,
                              children: boxData
                                ? [
                                    new ImageRun({
                                      type: 'png',
                                      data: boxData,
                                      transformation: { width: 11, height: 11 },
                                    }),
                                  ]
                                : [
                                    new TextRun({
                                      text: opt.checked ? '☑' : '☐',
                                      size: 20,
                                      font: 'Arial',
                                    }),
                                  ],
                            }),
                          ],
                        }),
                      ],
                    });
                  }),
                });
              })(),
            ],
          }),
        ],
      }),
    ],
  });

  // Full-Width Horizontal Notice Strip matching PDF Page 1
  const noticeStripTable = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    borders: {
      ...noBorders,
      top: { style: BorderStyle.SINGLE, size: 12, color: '000000' },
    },
    rows: [
      new TableRow({
        children: [
          new TableCell({
            width: { size: 100, type: WidthType.PERCENTAGE },
            margins: { top: 80, bottom: 60, left: 0, right: 0 },
            children: [
              new Paragraph({
                children: [
                  new TextRun({
                    text: model.noticeStripTitle,
                    bold: true,
                    size: 17,
                    font: 'Arial',
                  }),
                ],
              }),
              new Paragraph({
                spacing: { before: 40 },
                children: [
                  new TextRun({
                    text: model.noticeStripBody,
                    size: 16,
                    color: '161616',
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
                spacing: { after: 60 },
                children: [
                  new TextRun({
                    text: 'Activity summary',
                    bold: true,
                    size: 21,
                    font: 'Arial',
                  }),
                ],
              }),
              new Table({
                width: { size: 100, type: WidthType.PERCENTAGE },
                borders: noBorders,
                rows: [
                  new TableRow({
                    children: [
                      new TableCell({
                        width: { size: 68, type: WidthType.PERCENTAGE },
                        margins: { top: 20, bottom: 20, left: 260, right: 40 },
                        children: [
                          new Paragraph({
                            children: [
                              new TextRun({
                                text: `Beginning balance on ${model.startShortSlash}`,
                                size: 17,
                                font: 'Arial',
                              }),
                            ],
                          }),
                        ],
                      }),
                      new TableCell({
                        width: { size: 32, type: WidthType.PERCENTAGE },
                        margins: { top: 20, bottom: 20, left: 0, right: 0 },
                        children: [
                          new Paragraph({
                            alignment: AlignmentType.RIGHT,
                            children: [
                              new TextRun({
                                text: formatCurrencyCents(model.beginningBalanceCents),
                                size: 17,
                                font: 'Arial',
                              }),
                            ],
                          }),
                        ],
                      }),
                    ],
                  }),
                  new TableRow({
                    children: [
                      new TableCell({
                        width: { size: 68, type: WidthType.PERCENTAGE },
                        margins: { top: 20, bottom: 20, left: 260, right: 40 },
                        children: [
                          new Paragraph({
                            children: [
                              new TextRun({ text: 'Deposits/Credits', size: 17, font: 'Arial' }),
                            ],
                          }),
                        ],
                      }),
                      new TableCell({
                        width: { size: 32, type: WidthType.PERCENTAGE },
                        margins: { top: 20, bottom: 20, left: 0, right: 0 },
                        children: [
                          new Paragraph({
                            alignment: AlignmentType.RIGHT,
                            children: [
                              new TextRun({
                                text: formatPlainNumberCents(model.totalDepositsCents),
                                size: 17,
                                font: 'Arial',
                              }),
                            ],
                          }),
                        ],
                      }),
                    ],
                  }),
                  new TableRow({
                    children: [
                      new TableCell({
                        width: { size: 68, type: WidthType.PERCENTAGE },
                        borders: {
                          ...noBorders,
                          bottom: { style: BorderStyle.SINGLE, size: 18, color: '000000' },
                        },
                        margins: { top: 20, bottom: 40, left: 260, right: 40 },
                        children: [
                          new Paragraph({
                            children: [
                              new TextRun({ text: 'Withdrawals/Debits', size: 17, font: 'Arial' }),
                            ],
                          }),
                        ],
                      }),
                      new TableCell({
                        width: { size: 32, type: WidthType.PERCENTAGE },
                        borders: {
                          ...noBorders,
                          bottom: { style: BorderStyle.SINGLE, size: 18, color: '000000' },
                        },
                        margins: { top: 20, bottom: 40, left: 0, right: 0 },
                        children: [
                          new Paragraph({
                            alignment: AlignmentType.RIGHT,
                            children: [
                              new TextRun({
                                text: `- ${formatPlainNumberCents(model.totalWithdrawalsCents)}`,
                                size: 17,
                                font: 'Arial',
                              }),
                            ],
                          }),
                        ],
                      }),
                    ],
                  }),
                  new TableRow({
                    children: [
                      new TableCell({
                        width: { size: 68, type: WidthType.PERCENTAGE },
                        margins: { top: 45, bottom: 45, left: 260, right: 40 },
                        children: [
                          new Paragraph({
                            children: [
                              new TextRun({
                                text: `Ending balance on ${model.endShortSlash}`,
                                bold: true,
                                size: 17,
                                font: 'Arial',
                              }),
                            ],
                          }),
                        ],
                      }),
                      new TableCell({
                        width: { size: 32, type: WidthType.PERCENTAGE },
                        margins: { top: 45, bottom: 45, left: 0, right: 0 },
                        children: [
                          new Paragraph({
                            alignment: AlignmentType.RIGHT,
                            children: [
                              new TextRun({
                                text: formatPlainNumberCents(model.endingBalanceCents),
                                bold: true,
                                size: 17,
                                font: 'Arial',
                              }),
                            ],
                          }),
                        ],
                      }),
                    ],
                  }),
                  new TableRow({
                    children: [
                      new TableCell({
                        width: { size: 68, type: WidthType.PERCENTAGE },
                        margins: { top: 40, bottom: 20, left: 260, right: 40 },
                        children: [
                          new Paragraph({
                            children: [
                              new TextRun({
                                text: 'Average ledger balance this period',
                                size: 17,
                                font: 'Arial',
                              }),
                            ],
                          }),
                        ],
                      }),
                      new TableCell({
                        width: { size: 32, type: WidthType.PERCENTAGE },
                        margins: { top: 40, bottom: 20, left: 0, right: 0 },
                        children: [
                          new Paragraph({
                            alignment: AlignmentType.RIGHT,
                            children: [
                              new TextRun({
                                text: formatCurrencyCents(model.averageLedgerBalanceCents),
                                size: 17,
                                font: 'Arial',
                              }),
                            ],
                          }),
                        ],
                      }),
                    ],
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
                    text: `Account number:  ${model.accountNumberDisplay}`,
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

  // Exact US Letter printable width with 720 DXA (0.5") left/right margins = 10,800 DXA
  const txColWidths = [972, 972, 4644, 1404, 1404, 1404] as const;

  const txTable = new Table({
    width: { size: 10800, type: WidthType.DXA },
    layout: TableLayoutType.FIXED,
    columnWidths: [...txColWidths],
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
          makeDocxCell('Date', { bold: true, widthDxa: txColWidths[0], align: AlignmentType.LEFT }),
          makeDocxCell('Check Number', { bold: true, widthDxa: txColWidths[1], align: AlignmentType.CENTER }),
          makeDocxCell('Description', { bold: true, widthDxa: txColWidths[2], align: AlignmentType.LEFT }),
          makeDocxCell('Deposits/Credits', { bold: true, widthDxa: txColWidths[3], align: AlignmentType.RIGHT }),
          makeDocxCell('Withdrawals/Debits', { bold: true, widthDxa: txColWidths[4], align: AlignmentType.RIGHT }),
          makeDocxCell('Ending daily balance', { bold: true, widthDxa: txColWidths[5], align: AlignmentType.RIGHT }),
        ],
      }),
      ...(model.rows.length > 0
        ? model.rows.map(
            (row, idx) =>
              new TableRow({
                children: [
                  makeDocxCell(row.shortSlashDate, {
                    widthDxa: txColWidths[0],
                    fill: idx % 2 === 1 ? 'F7F7F8' : undefined,
                    align: AlignmentType.LEFT,
                    fontSize: 16,
                  }),
                  makeDocxCell(row.checkNumber, {
                    widthDxa: txColWidths[1],
                    fill: idx % 2 === 1 ? 'F7F7F8' : undefined,
                    align: AlignmentType.CENTER,
                    fontSize: 16,
                  }),
                  makeDocxCell(row.description, {
                    widthDxa: txColWidths[2],
                    fill: idx % 2 === 1 ? 'F7F7F8' : undefined,
                    align: AlignmentType.LEFT,
                    fontSize: 16,
                  }),
                  makeDocxCell(
                    row.amountCents >= 0 ? formatPlainNumberCents(row.amountCents) : '',
                    {
                      widthDxa: txColWidths[3],
                      fill: idx % 2 === 1 ? 'F7F7F8' : undefined,
                      align: AlignmentType.RIGHT,
                      fontSize: 16,
                    }
                  ),
                  makeDocxCell(
                    row.amountCents < 0 ? formatPlainNumberCents(Math.abs(row.amountCents)) : '',
                    {
                      widthDxa: txColWidths[4],
                      fill: idx % 2 === 1 ? 'F7F7F8' : undefined,
                      align: AlignmentType.RIGHT,
                      fontSize: 16,
                    }
                  ),
                  makeDocxCell(formatPlainNumberCents(row.runningBalanceCents), {
                    widthDxa: txColWidths[5],
                    bold: true,
                    fill: idx % 2 === 1 ? 'F7F7F8' : undefined,
                    align: AlignmentType.RIGHT,
                    fontSize: 16,
                  }),
                ],
              })
          )
        : [
            new TableRow({
              children: [
                makeDocxCell(model.startShortSlash, { widthDxa: txColWidths[0], fontSize: 16 }),
                makeDocxCell('', { widthDxa: txColWidths[1], fontSize: 16 }),
                makeDocxCell('No posted transactions in this period.', { widthDxa: txColWidths[2], fontSize: 16 }),
                makeDocxCell('', { widthDxa: txColWidths[3], fontSize: 16 }),
                makeDocxCell('', { widthDxa: txColWidths[4], fontSize: 16 }),
                makeDocxCell(formatPlainNumberCents(model.endingBalanceCents), {
                  widthDxa: txColWidths[5],
                  bold: true,
                  align: AlignmentType.RIGHT,
                  fontSize: 16,
                }),
              ],
            }),
          ]),
      new TableRow({
        children: [
          makeDocxCell('', { widthDxa: txColWidths[0], bold: true, fill: 'F2F2F2', fontSize: 16 }),
          makeDocxCell('', { widthDxa: txColWidths[1], bold: true, fill: 'F2F2F2', fontSize: 16 }),
          makeDocxCell('Totals', { widthDxa: txColWidths[2], bold: true, fill: 'F2F2F2', fontSize: 16 }),
          makeDocxCell(formatPlainNumberCents(model.totalDepositsCents), {
            widthDxa: txColWidths[3],
            bold: true,
            fill: 'F2F2F2',
            align: AlignmentType.RIGHT,
            fontSize: 16,
          }),
          makeDocxCell(formatPlainNumberCents(model.totalWithdrawalsCents), {
            widthDxa: txColWidths[4],
            bold: true,
            fill: 'F2F2F2',
            align: AlignmentType.RIGHT,
            fontSize: 16,
          }),
          makeDocxCell(formatPlainNumberCents(model.endingBalanceCents), {
            widthDxa: txColWidths[5],
            bold: true,
            fill: 'F2F2F2',
            align: AlignmentType.RIGHT,
            fontSize: 16,
          }),
        ],
      }),
    ],
  });

  const page1BarcodePng = renderBarcodePngBytes(model.verificationBarcodeValue, 1680, 272);
  const page1VerificationTable = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    borders: {
      ...noBorders,
      top: { style: BorderStyle.SINGLE, size: 6, color: '888888' },
    },
    rows: [
      new TableRow({
        children: [
          new TableCell({
            width: { size: 52, type: WidthType.PERCENTAGE },
            margins: { top: 80, bottom: 40, left: 0, right: 120 },
            children: [
              new Paragraph({
                children: [
                  new TextRun({
                    text: 'Statement Verification Code',
                    bold: true,
                    size: 17,
                    color: '000000',
                    font: 'Arial',
                  }),
                ],
              }),
              new Paragraph({
                spacing: { before: 30 },
                children: [
                  new TextRun({
                    text: `Ref: ${model.verificationBarcodeValue}`,
                    size: 16,
                    color: '1A1A1A',
                    font: 'Courier New',
                  }),
                ],
              }),
              new Paragraph({
                spacing: { before: 20 },
                children: [
                  new TextRun({
                    text: `${model.businessStreetLine}, ${model.businessLocationLine}`,
                    size: 16,
                    color: '262626',
                    font: 'Arial',
                  }),
                ],
              }),
              new Paragraph({
                spacing: { before: 20 },
                children: [
                  new TextRun({
                    text: `Period: ${model.periodLabel}`,
                    size: 16,
                    color: '262626',
                    font: 'Arial',
                  }),
                ],
              }),
            ],
          }),
          new TableCell({
            width: { size: 48, type: WidthType.PERCENTAGE },
            margins: { top: 70, bottom: 40, left: 40, right: 0 },
            children: [
              new Paragraph({
                alignment: AlignmentType.RIGHT,
                children: page1BarcodePng
                  ? [
                      new ImageRun({
                        type: 'png',
                        data: page1BarcodePng,
                        transformation: { width: 224, height: 36 },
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
    new Paragraph({
      spacing: { before: 60, after: 40 },
      border: {
        top: { style: BorderStyle.SINGLE, size: 18, color: '000000', space: 4 },
      },
      children: [
        new TextRun({
          text: 'Daily balances & monthly verification',
          bold: true,
          size: 24,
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
          size: 17,
          color: '262626',
          font: 'Arial',
        }),
      ],
    }),
  ];

  for (const month of model.monthlyRollup) {
    monthlyDailyBalanceElements.push(
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        borders: {
          top: { style: BorderStyle.SINGLE, size: 8, color: 'BDB9B6' },
          bottom: { style: BorderStyle.SINGLE, size: 8, color: 'BDB9B6' },
          left: { style: BorderStyle.SINGLE, size: 8, color: 'BDB9B6' },
          right: { style: BorderStyle.SINGLE, size: 8, color: 'BDB9B6' },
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
                        size: 20,
                        color: '000000',
                        font: 'Arial',
                      }),
                    ],
                  }),
                  new Paragraph({
                    spacing: { before: 30 },
                    children: [
                      new TextRun({
                        text: `Beginning: ${formatCurrencyCents(month.beginningBalanceCents)}   Deposits: +${formatCurrencyCents(month.depositsCents)}   Withdrawals: -${formatCurrencyCents(month.withdrawalsCents)}`,
                        size: 16,
                        color: '1F1F1F',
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
                        size: 16,
                        color: '000000',
                        font: 'Arial',
                      }),
                    ],
                  }),
                ],
              }),
              new TableCell({
                width: { size: 42, type: WidthType.PERCENTAGE },
                shading: { type: ShadingType.CLEAR, color: 'auto', fill: 'F6F5F4' },
                margins: { top: 80, bottom: 50, left: 60, right: 100 },
                children: [
                  new Paragraph({
                    alignment: AlignmentType.RIGHT,
                    spacing: { after: 20 },
                    children: [
                      new TextRun({
                        text: 'MONTHLY VERIFICATION REF',
                        bold: true,
                        size: 14,
                        color: '484442',
                        font: 'Arial',
                      }),
                    ],
                  }),
                  new Paragraph({
                    alignment: AlignmentType.RIGHT,
                    children: [
                      new TextRun({
                        text: month.verificationCode,
                        bold: true,
                        size: 17,
                        color: '000000',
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
          makeDocxCell('Date', { bold: true, widthPct: 11, fontSize: 16 }),
          makeDocxCell('Ending daily balance', {
            bold: true,
            widthPct: 22,
            align: AlignmentType.RIGHT,
            fontSize: 16,
          }),
          makeDocxCell('Date', { bold: true, widthPct: 11, fontSize: 16 }),
          makeDocxCell('Ending daily balance', {
            bold: true,
            widthPct: 22,
            align: AlignmentType.RIGHT,
            fontSize: 16,
          }),
          makeDocxCell('Date', { bold: true, widthPct: 11, fontSize: 16 }),
          makeDocxCell('Ending daily balance', {
            bold: true,
            widthPct: 23,
            align: AlignmentType.RIGHT,
            fontSize: 16,
          }),
        ],
      }),
    ];

    if (dbRows.length === 0) {
      gridRows.push(
        new TableRow({
          children: [
            makeDocxCell('', { fontSize: 16 }),
            makeDocxCell('No daily changes', { fontSize: 16, italic: true, color: '2B2B2B' }),
            makeDocxCell('', { fontSize: 16 }),
            makeDocxCell('', { fontSize: 16 }),
            makeDocxCell('', { fontSize: 16 }),
            makeDocxCell('', { fontSize: 16 }),
          ],
        })
      );
    } else {
      for (let r = 0; r < gridRowCount; r++) {
        const fill = r % 2 === 1 ? 'F7F7F8' : undefined;
        const cells: TableCell[] = [];
        for (let c = 0; c < pairCols; c++) {
          const item = dbRows[c * gridRowCount + r];
          cells.push(makeDocxCell(item ? item.shortSlashDate : '', { fill, fontSize: 16, color: '111111' }));
          cells.push(
            makeDocxCell(item ? formatPlainNumberCents(item.endingBalanceCents) : '', {
              fill,
              bold: Boolean(item),
              color: '000000',
              align: AlignmentType.RIGHT,
              fontSize: 16,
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
          titlePage: true,
          page: {
            margin: {
              top: 1260,
              header: 420,
              right: 720,
              bottom: 640,
              left: 720,
            },
          },
        },
        headers: {
          first: new Header({ children: [headerTable] }),
          default: new Header({ children: [subHeaderTable] }),
        },
        children: [
          new Paragraph({ spacing: { before: 120, after: 60 }, children: [] }),
          upperBlockTable,
          new Paragraph({ spacing: { before: 180, after: 80 }, children: [] }),
          midSectionTable,
          new Paragraph({ spacing: { before: 140, after: 40 }, children: [] }),
          noticeStripTable,
          new Paragraph({ spacing: { before: 140, after: 40 }, children: [] }),
          activitySectionTable,
          new Paragraph({ spacing: { before: 180, after: 60 }, children: [] }),
          page1VerificationTable,
          new Paragraph({ children: [new PageBreak()] }),
          new Paragraph({
            spacing: { before: 60, after: 100 },
            border: {
              top: { style: BorderStyle.SINGLE, size: 18, color: '000000', space: 4 },
            },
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
          // REFERENCE-STYLE PAGE 3: Account transaction fees summary + IMPORTANT ACCOUNT INFORMATION
          new Paragraph({ children: [new PageBreak()] }),
          ...(() => {
            const disclosures = buildStatementDisclosures(model);
            const feeSummary = computeFeeSummaryRows(model);
            const infoIconPng = renderImportantInfoBadgePngBytes(192);
            const checkNumsInPeriod = Array.from(
              new Set(
                model.rows
                  .filter((r) => r.checkNumber.length > 0 && r.amountCents > 0)
                  .map((r) => r.checkNumber)
              )
            );
            const hasChecksInPeriod = checkNumsInPeriod.length > 0;
            const monthNote = getMonthSpecificBusinessNote(model.endMonthKey, hasChecksInPeriod);

            const p3Items: (Paragraph | Table)[] = [
              new Paragraph({
                spacing: { before: 180, after: 80 },
                border: {
                  top: { style: BorderStyle.SINGLE, size: 18, color: '000000', space: 4 },
                },
                children: [
                  new TextRun({
                    text: 'Account transaction fees summary',
                    bold: true,
                    size: 22,
                    color: '000000',
                    font: 'Arial',
                  }),
                ],
              }),
              new Table({
                width: { size: 100, type: WidthType.PERCENTAGE },
                borders: {
                  top: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
                  bottom: { style: BorderStyle.SINGLE, size: 10, color: '000000' },
                  left: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
                  right: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
                  insideHorizontal: { style: BorderStyle.SINGLE, size: 4, color: '000000' },
                  insideVertical: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
                },
                rows: [
                  new TableRow({
                    children: [
                      makeDocxCell('Service charge description', { italic: true, widthPct: 36, fontSize: 16 }),
                      makeDocxCell('Units used', { italic: true, widthPct: 12, align: AlignmentType.RIGHT, fontSize: 16 }),
                      makeDocxCell('Units included', { italic: true, widthPct: 12, align: AlignmentType.RIGHT, fontSize: 16 }),
                      makeDocxCell('Excess units', { italic: true, widthPct: 11, align: AlignmentType.RIGHT, fontSize: 16 }),
                      makeDocxCell('Service charge per excess units ($)', { italic: true, widthPct: 16, align: AlignmentType.RIGHT, fontSize: 16 }),
                      makeDocxCell('Total service charge ($)', { italic: true, widthPct: 13, align: AlignmentType.RIGHT, fontSize: 16 }),
                    ],
                  }),
                  ...feeSummary.rows.map(
                    (fr) =>
                      new TableRow({
                        children: [
                          makeDocxCell(fr.desc, { fontSize: 16 }),
                          makeDocxCell(fr.unitsUsed, { align: AlignmentType.RIGHT, fontSize: 16 }),
                          makeDocxCell(fr.unitsIncluded, { align: AlignmentType.RIGHT, fontSize: 16 }),
                          makeDocxCell(fr.excessUnits, { align: AlignmentType.RIGHT, fontSize: 16 }),
                          makeDocxCell(fr.ratePerExcess, { align: AlignmentType.RIGHT, fontSize: 16 }),
                          makeDocxCell(fr.totalCharge, { align: AlignmentType.RIGHT, fontSize: 16 }),
                        ],
                      })
                  ),
                  new TableRow({
                    children: [
                      makeDocxCell('Total service charges', { bold: true, fontSize: 17 }),
                      makeDocxCell('', { fontSize: 16 }),
                      makeDocxCell('', { fontSize: 16 }),
                      makeDocxCell('', { fontSize: 16 }),
                      makeDocxCell('', { fontSize: 16 }),
                      makeDocxCell(feeSummary.totalChargesFormatted, {
                        bold: true,
                        align: AlignmentType.RIGHT,
                        fontSize: 17,
                      }),
                    ],
                  }),
                ],
              }),
              new Paragraph({ spacing: { before: 240, after: 40 }, children: [] }),
              new Table({
                width: { size: 100, type: WidthType.PERCENTAGE },
                borders: {
                  ...noBorders,
                  bottom: { style: BorderStyle.SINGLE, size: 6, color: 'A0A0A0' },
                },
                rows: [
                  new TableRow({
                    children: [
                      new TableCell({
                        width: { size: 8, type: WidthType.PERCENTAGE },
                        margins: { top: 40, bottom: 80, left: 0, right: 80 },
                        children: [
                          new Paragraph({
                            children: infoIconPng
                              ? [
                                  new ImageRun({
                                    type: 'png',
                                    data: infoIconPng,
                                    transformation: { width: 26, height: 26 },
                                  }),
                                ]
                              : [
                                  new TextRun({
                                    text: '✓',
                                    bold: true,
                                    color: 'FFE438',
                                    size: 28,
                                    font: 'Arial',
                                  }),
                                ],
                          }),
                        ],
                      }),
                      new TableCell({
                        width: { size: 92, type: WidthType.PERCENTAGE },
                        margins: { top: 80, bottom: 80, left: 60, right: 0 },
                        children: [
                          new Paragraph({
                            children: [
                              new TextRun({
                                text: 'IMPORTANT ACCOUNT INFORMATION',
                                color: '000000',
                                size: 32,
                                font: 'Arial',
                              }),
                            ],
                          }),
                        ],
                      }),
                    ],
                  }),
                ],
              }),
              new Paragraph({ spacing: { before: 120, after: 60 }, children: [new TextRun({ text: 'Periodically, it is necessary to update selected sections of the disclosures you received when you opened your account. These updates provide you with the most up to date account information and are very important; so please review this information carefully and feel free to contact us with any questions or concerns.', size: 17, font: 'Arial' })] }),
              new Paragraph({ spacing: { after: 80 }, children: [new TextRun({ text: 'We updated the Business Account Agreement ("Agreement"). In the section titled "Available balance, posting order, and overdrafts," the following question about our standard overdraft coverage was added:', size: 17, font: 'Arial' })] }),
              new Paragraph({ spacing: { before: 60, after: 20 }, children: [new TextRun({ text: "What is Wells Fargo's standard overdraft coverage?", bold: true, size: 17, font: 'Arial' })] }),
              new Paragraph({ spacing: { after: 80 }, children: [new TextRun({ text: 'Our standard overdraft coverage is when, at our discretion, we pay checks or automatic payments (such as ACH payments) into overdraft rather than returning them unpaid. You can request to remove our standard overdraft coverage from your account by speaking to a banker.', size: 17, font: 'Arial' })] }),
              new Paragraph({ spacing: { after: 40 }, children: [new TextRun({ text: 'Important: If you remove our standard overdraft coverage from your account, the following will apply if you do not have enough money in your account or accounts linked for Overdraft Protection to cover a transaction:', size: 17, font: 'Arial' })] }),
              new Paragraph({ spacing: { after: 20 }, children: [new TextRun({ text: '- We will return your checks and automatic payments (such as ACH payments) and assess a non-sufficient funds/NSF returned item fee and you could be assessed additional fees by merchants.', size: 17, font: 'Arial' })] }),
              new Paragraph({ spacing: { after: 20 }, children: [new TextRun({ text: '- We will not authorize transactions such as ATM withdrawals or everyday debit card purchases into overdraft.', size: 17, font: 'Arial' })] }),
              new Paragraph({ spacing: { after: 80 }, children: [new TextRun({ text: '- We will not authorize certain transactions (such as cashed checks, recurring debit card transactions, or Bill Pay transactions) into overdraft. However, if these transactions are authorized when your account has enough money but are later presented for payment when your account does not have enough money, we will pay the transaction into overdraft and charge an overdraft fee.', size: 17, font: 'Arial' })] }),
              new Paragraph({ spacing: { after: 80 }, children: [new TextRun({ text: 'All other aspects of the Agreement remain the same. If there is a conflict between the language above and the Agreement, this language will control.', size: 17, font: 'Arial' })] }),
              new Paragraph({ spacing: { after: 80 }, children: [new TextRun({ text: 'If you remove our standard overdraft coverage and your account is enrolled in Debit Card Overdraft Service, Debit Card Overdraft Service will be removed and we will not authorize transactions such as ATM withdrawals or everyday debit card purchases into overdraft.', size: 17, font: 'Arial' })] }),
              new Paragraph({ spacing: { after: 100 }, children: [new TextRun({ text: 'To learn more about tools that Wells Fargo offers to help you avoid overdraft and/or returned item fees, visit wellsfargo.com/biz/checking/quickstart/overdraft-protection, speak with a local banker or call the phone number on the top of your statement. Thank you for being a Wells Fargo customer. As a valued Wells Fargo customer we hope you find this information helpful.', size: 17, font: 'Arial' })] }),
              new Paragraph({ spacing: { before: 40, after: 20 }, children: [new TextRun({ text: `${model.periodLabel} — Account & Monthly Fee Notice (${model.accountName} ${model.accountMask})`, bold: true, size: 17, font: 'Arial' })] }),
              new Paragraph({ spacing: { after: 60 }, children: [new TextRun({ text: `${disclosures.feeStatusLabel} (${disclosures.feeStatusDetail}). ${disclosures.txAllowanceLabel} (${disclosures.txAllowanceDetail}). ${monthNote}`, size: 16, font: 'Arial' })] }),
            ];

            if (hasChecksInPeriod) {
              p3Items.push(
                new Paragraph({
                  spacing: { after: 40 },
                  children: [
                    new TextRun({
                      text: `Deposited Check Availability Notice: This statement includes Check #${checkNumsInPeriod.join(
                        ', #'
                      )}. Under Regulation CC and Washington commercial account terms, individual checks exceeding $5,525 may be subject to extended verification holds prior to final collection.`,
                      size: 16,
                      font: 'Arial',
                    }),
                  ],
                })
              );
            }
            p3Items.push(
              new Paragraph({
                spacing: { before: 220, after: 0 },
                indent: { left: 160 },
                children: [
                  new TextRun({
                    text: `Ref = ${model.referenceId}`,
                    size: 13,
                    color: '2D2D2D',
                    font: 'Arial',
                  }),
                ],
              }),
              new Paragraph({
                indent: { left: 160 },
                children: [
                  new TextRun({
                    text: `${model.businessStreetLine}, ${model.businessLocationLine}`,
                    size: 13,
                    color: '2D2D2D',
                    font: 'Arial',
                  }),
                ],
              })
            );
            return p3Items;
          })(),
          // REFERENCE-STYLE PAGE 4: General statement policies + Account Balance Calculation Worksheet + Outstanding Items Grid
          new Paragraph({ children: [new PageBreak()] }),
          new Paragraph({
            spacing: { before: 60, after: 60 },
            border: {
              top: { style: BorderStyle.SINGLE, size: 18, color: '000000', space: 4 },
            },
            children: [
              new TextRun({
                text: 'General statement policies for Wells Fargo Bank',
                bold: true,
                size: 21,
                color: '000000',
                font: 'Arial',
              }),
            ],
          }),
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            borders: noBorders,
            rows: [
              new TableRow({
                children: [
                  new TableCell({
                    width: { size: 50, type: WidthType.PERCENTAGE },
                    margins: { top: 40, bottom: 80, left: 0, right: 160 },
                    children: [
                      new Paragraph({
                        children: [
                          new TextRun({ text: '■ Notice: ', bold: true, size: 16, font: 'Arial' }),
                          new TextRun({
                            text: 'Wells Fargo Bank, N.A. may furnish information about accounts belonging to individuals, including sole proprietorships, to consumer reporting agencies. If this applies to you, you have the right to dispute the accuracy of information that we have reported by writing to us at: Overdraft Collections and Recovery, P.O. Box 5058, Portland, OR 97208-5058.',
                            size: 16,
                            font: 'Arial',
                          }),
                        ],
                      }),
                    ],
                  }),
                  new TableCell({
                    width: { size: 50, type: WidthType.PERCENTAGE },
                    margins: { top: 40, bottom: 80, left: 160, right: 0 },
                    children: [
                      new Paragraph({
                        children: [
                          new TextRun({
                            text: 'You must describe the specific information that is inaccurate or in dispute and the basis for any dispute with supporting documentation. In the case of information that relates to an identity theft, you will need to provide us with an identity theft report. Review this statement within 30 days of the statement date; Washington State account terms apply.',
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
          }),
          new Paragraph({ spacing: { before: 120, after: 40 }, children: [] }),
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            borders: noBorders,
            rows: [
              new TableRow({
                children: [
                  new TableCell({
                    width: { size: 48, type: WidthType.PERCENTAGE },
                    borders: {
                      ...noBorders,
                      top: { style: BorderStyle.SINGLE, size: 14, color: '000000' },
                    },
                    margins: { top: 80, bottom: 40, left: 0, right: 160 },
                    children: [
                      new Paragraph({ spacing: { after: 80 }, children: [new TextRun({ text: 'Account Balance Calculation Worksheet', bold: true, size: 19, font: 'Arial' })] }),
                      new Paragraph({ spacing: { after: 40 }, children: [new TextRun({ text: '1. Use the following worksheet to calculate your overall account balance.', size: 15, font: 'Arial' })] }),
                      new Paragraph({ spacing: { after: 40 }, children: [new TextRun({ text: '2. Go through your register and mark each check, withdrawal, ATM transaction, payment, deposit or other credit listed on your statement. Be sure that your register shows any interest paid into your account and any service charges, automatic payments or ATM transactions withdrawn from your account during this statement period.', size: 15, font: 'Arial' })] }),
                      new Paragraph({ spacing: { after: 100 }, children: [new TextRun({ text: '3. Use the chart to the right to list any deposits, transfers to your account, outstanding checks, ATM withdrawals, ATM payments or any other withdrawals (including any from previous months) which are listed in your register but not shown on your statement.', size: 15, font: 'Arial' })] }),
                      new Paragraph({ spacing: { after: 30 }, children: [new TextRun({ text: 'ENTER', bold: true, size: 16, font: 'Arial' })] }),
                      new Paragraph({ spacing: { after: 100 }, children: [new TextRun({ text: 'A. The ending balance shown on your statement . . . . $ _________________', size: 16, font: 'Arial' })] }),
                      new Paragraph({ spacing: { after: 30 }, children: [new TextRun({ text: 'ADD', bold: true, size: 16, font: 'Arial' })] }),
                      new Paragraph({ spacing: { after: 40 }, children: [new TextRun({ text: 'B. Any deposits listed in your register or transfers into your account which are not shown on your statement.', size: 16, font: 'Arial' })] }),
                      new Paragraph({ spacing: { after: 40 }, children: [new TextRun({ text: '$ ___________________', size: 16, font: 'Courier New' })] }),
                      new Paragraph({ spacing: { after: 40 }, children: [new TextRun({ text: '$ ___________________', size: 16, font: 'Courier New' })] }),
                      new Paragraph({ spacing: { after: 40 }, children: [new TextRun({ text: '+ $ _________________', size: 16, font: 'Courier New' })] }),
                      new Paragraph({ spacing: { after: 100 }, children: [new TextRun({ text: 'TOTAL  $ ____________', bold: true, size: 16, font: 'Courier New' })] }),
                      new Paragraph({ spacing: { after: 30 }, children: [new TextRun({ text: 'CALCULATE THE SUBTOTAL (Add Parts A and B)', bold: true, size: 16, font: 'Arial' })] }),
                      new Paragraph({ spacing: { after: 100 }, children: [new TextRun({ text: 'TOTAL  $ ____________', bold: true, size: 16, font: 'Courier New' })] }),
                      new Paragraph({ spacing: { after: 30 }, children: [new TextRun({ text: 'SUBTRACT', bold: true, size: 16, font: 'Arial' })] }),
                      new Paragraph({ spacing: { after: 100 }, children: [new TextRun({ text: 'C. The total outstanding checks and withdrawals from the chart to the right  - $ __________', size: 16, font: 'Arial' })] }),
                      new Paragraph({ spacing: { after: 30 }, children: [new TextRun({ text: 'CALCULATE THE ENDING BALANCE (Part A + Part B - Part C)', bold: true, size: 16, font: 'Arial' })] }),
                      new Paragraph({
                        border: {
                          top: { style: BorderStyle.SINGLE, size: 12, color: '000000', space: 4 },
                          bottom: { style: BorderStyle.SINGLE, size: 12, color: '000000', space: 4 },
                          left: { style: BorderStyle.SINGLE, size: 12, color: '000000', space: 6 },
                          right: { style: BorderStyle.SINGLE, size: 12, color: '000000', space: 6 },
                        },
                        children: [
                          new TextRun({
                            text: '$                              ',
                            bold: true,
                            size: 17,
                            font: 'Arial',
                          }),
                        ],
                      }),
                      new Paragraph({
                        spacing: { before: 20 },
                        children: [
                          new TextRun({
                            text: 'This amount should be the same as the current balance shown in your check register.',
                            size: 14,
                            color: '262626',
                            font: 'Arial',
                          }),
                        ],
                      }),
                    ],
                  }),
                  new TableCell({
                    width: { size: 52, type: WidthType.PERCENTAGE },
                    borders: {
                      ...noBorders,
                      top: { style: BorderStyle.SINGLE, size: 12, color: '000000' },
                    },
                    margins: { top: 40, bottom: 0, left: 100, right: 0 },
                    children: [
                      new Table({
                        width: { size: 100, type: WidthType.PERCENTAGE },
                        borders: {
                          top: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
                          bottom: { style: BorderStyle.SINGLE, size: 8, color: '000000' },
                          left: { style: BorderStyle.SINGLE, size: 6, color: '000000' },
                          right: { style: BorderStyle.SINGLE, size: 6, color: '000000' },
                          insideHorizontal: { style: BorderStyle.SINGLE, size: 4, color: '000000' },
                          insideVertical: { style: BorderStyle.SINGLE, size: 4, color: '000000' },
                        },
                        rows: [
                          new TableRow({
                            children: [
                              makeDocxCell('Number', { bold: true, align: AlignmentType.CENTER, widthPct: 20, fontSize: 16 }),
                              makeDocxCell('Items Outstanding', { bold: true, align: AlignmentType.CENTER, widthPct: 56, fontSize: 16 }),
                              makeDocxCell('Amount', { bold: true, align: AlignmentType.CENTER, widthPct: 24, fontSize: 16 }),
                            ],
                          }),
                          ...Array.from({ length: 24 }, () =>
                            new TableRow({
                              children: [
                                new TableCell({
                                  margins: { top: 28, bottom: 28, left: 40, right: 40 },
                                  children: [new Paragraph({ children: [new TextRun({ text: ' ', size: 12, font: 'Arial' })] })],
                                }),
                                new TableCell({
                                  margins: { top: 28, bottom: 28, left: 40, right: 40 },
                                  children: [new Paragraph({ children: [new TextRun({ text: ' ', size: 12, font: 'Arial' })] })],
                                }),
                                new TableCell({
                                  margins: { top: 28, bottom: 28, left: 40, right: 40 },
                                  children: [new Paragraph({ children: [new TextRun({ text: ' ', size: 12, font: 'Arial' })] })],
                                }),
                              ],
                            })
                          ),
                          new TableRow({
                            children: [
                              makeDocxCell('', { fontSize: 15 }),
                              makeDocxCell('Total amount  $', { bold: true, align: AlignmentType.RIGHT, fontSize: 16 }),
                              makeDocxCell(' ', { fontSize: 15 }),
                            ],
                          }),
                        ],
                      }),
                    ],
                  }),
                ],
              }),
            ],
          }),
          new Paragraph({
            spacing: { before: 160 },
            children: [
              new TextRun({
                text: `©2026 Wells Fargo Bank, N.A. All rights reserved. Member FDIC. · ${model.businessName}`,
                size: 14,
                color: '262626',
                font: 'Arial',
              }),
            ],
          }),
        ],
      },
    ],
  });

  const blob = await Packer.toBlob(doc);
  const filename = `WellsFargo-Business-Statement-${model.periodShortSlug}.docx`;
  triggerBlobDownload(blob, filename);
}

function csvCell(value: string | number): string {
  const s = String(value);
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

function csvMoney(cents: number): string {
  return (cents / 100).toFixed(2);
}

function triggerCsvDownload(rows: (string | number)[][], filename: string) {
  const csv = rows.map((row) => row.map(csvCell).join(',')).join('\r\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  triggerBlobDownload(blob, filename);
}

export function buildProfitLossCsvRows(model: StatementModel): (string | number)[][] {
  const revenueByCat = new Map<string, { count: number; cents: number }>();
  const expenseByCat = new Map<string, { count: number; cents: number }>();

  for (const r of model.rows) {
    if (r.amountCents >= 0) {
      const prev = revenueByCat.get(r.category) ?? { count: 0, cents: 0 };
      revenueByCat.set(r.category, { count: prev.count + 1, cents: prev.cents + r.amountCents });
    } else {
      const prev = expenseByCat.get(r.category) ?? { count: 0, cents: 0 };
      expenseByCat.set(r.category, {
        count: prev.count + 1,
        cents: prev.cents + Math.abs(r.amountCents),
      });
    }
  }

  const totalRev = model.totalDepositsCents;
  const totalExp = model.totalWithdrawalsCents;
  const netIncome = totalRev - totalExp;
  const marginPct = totalRev > 0 ? ((netIncome / totalRev) * 100).toFixed(2) + '%' : '0.00%';

  const out: (string | number)[][] = [
    ['PROFIT AND LOSS STATEMENT (INCOME STATEMENT)'],
    ['Business Name', model.businessName],
    ['Business Address', `${model.businessStreetLine}, ${model.businessLocationLine}`],
    ['Account', `${model.accountName} (${model.accountMask})`],
    ['Statement Period', model.periodLabel],
    ['Verification Reference', model.referenceId],
    ['Generated On', model.generatedDateLabel],
    [],
    ['Section', 'Category', 'Transactions', 'Amount (USD)', '% of Revenue'],
  ];

  const sortedRev = Array.from(revenueByCat.entries()).sort((a, b) => b[1].cents - a[1].cents);
  for (const [cat, stat] of sortedRev) {
    const pct = totalRev > 0 ? ((stat.cents / totalRev) * 100).toFixed(2) + '%' : '0.00%';
    out.push(['Revenue / Income', cat, stat.count, csvMoney(stat.cents), pct]);
  }
  out.push(['Summary', 'Total Revenue / Deposits', model.depositCount, csvMoney(totalRev), '100.00%']);
  out.push([]);

  const sortedExp = Array.from(expenseByCat.entries()).sort((a, b) => b[1].cents - a[1].cents);
  for (const [cat, stat] of sortedExp) {
    const pct = totalRev > 0 ? ((stat.cents / totalRev) * 100).toFixed(2) + '%' : '0.00%';
    out.push(['Expense / Disbursement', cat, stat.count, csvMoney(stat.cents), pct]);
  }
  out.push([
    'Summary',
    'Total Expenses / Withdrawals',
    model.withdrawalCount,
    csvMoney(totalExp),
    totalRev > 0 ? ((totalExp / totalRev) * 100).toFixed(2) + '%' : '0.00%',
  ]);
  out.push([]);
  out.push(['Result', 'Net Income / (Net Loss)', model.rows.length, csvMoney(netIncome), marginPct]);
  out.push([]);
  out.push(['MONTHLY BREAKDOWN']);
  out.push(['Month', 'Transactions', 'Revenue (USD)', 'Expenses (USD)', 'Net Income (USD)', 'Net Margin']);

  for (const m of model.monthlyRollup) {
    const mMargin =
      m.depositsCents > 0 ? ((m.netChangeCents / m.depositsCents) * 100).toFixed(2) + '%' : '0.00%';
    out.push([
      m.monthLabel,
      m.txCount,
      csvMoney(m.depositsCents),
      csvMoney(m.withdrawalsCents),
      csvMoney(m.netChangeCents),
      mMargin,
    ]);
  }

  return out;
}

export function exportProfitLossCsv(model: StatementModel) {
  const filename = `WellsFargo-Profit-and-Loss-${model.periodShortSlug}.csv`;
  triggerCsvDownload(buildProfitLossCsvRows(model), filename);
}

export function buildBalanceSheetCsvRows(model: StatementModel): (string | number)[][] {
  const minDailyBal =
    model.dailyBalances.length > 0
      ? Math.min(...model.dailyBalances.map((d) => d.endingBalanceCents))
      : model.endingBalanceCents;
  const maxDailyBal =
    model.dailyBalances.length > 0
      ? Math.max(...model.dailyBalances.map((d) => d.endingBalanceCents))
      : model.endingBalanceCents;

  const out: (string | number)[][] = [
    ['BALANCE SHEET STATEMENT'],
    ['Business Name', model.businessName],
    ['Business Address', `${model.businessStreetLine}, ${model.businessLocationLine}`],
    ['Account', `${model.accountName} (${model.accountMask})`],
    ['Statement Period', model.periodLabel],
    ['As Of Date', model.endShortSlash],
    ['Verification Reference', model.referenceId],
    ['Generated On', model.generatedDateLabel],
    [],
    ['Section', 'Line Item', 'Amount (USD)', 'Notes'],
    ['Assets', `Cash & Cash Equivalents — ${model.accountName} (${model.accountMask})`, csvMoney(model.endingBalanceCents), 'Checking balance as of period end'],
    ['Assets', 'Total Current Assets', csvMoney(model.endingBalanceCents), ''],
    ['Assets', 'TOTAL ASSETS', csvMoney(model.endingBalanceCents), ''],
    [],
    ['Liabilities', 'Business Credit Cards', '0.00', 'None active'],
    ['Liabilities', 'Loans & Lines of Credit', '0.00', 'None active'],
    ['Liabilities', 'Total Liabilities', '0.00', ''],
    [],
    ['Owner\'s Equity', 'Beginning Equity / Opening Cash Capital', csvMoney(model.beginningBalanceCents), `Balance on ${model.startShortSlash}`],
    ['Owner\'s Equity', 'Period Net Income / Retained Earnings', csvMoney(model.netChangeCents), 'Deposits less withdrawals for period'],
    ['Owner\'s Equity', 'TOTAL OWNER\'S EQUITY', csvMoney(model.endingBalanceCents), ''],
    ['Check', 'TOTAL LIABILITIES & EQUITY', csvMoney(model.endingBalanceCents), 'Matches Total Assets'],
    [],
    ['SUPPLEMENTAL CASH & ACCOUNT ACTIVITY SUMMARY'],
    ['Metric', 'Value (USD)', 'Details'],
    ['Beginning Cash Balance', csvMoney(model.beginningBalanceCents), model.startShortSlash],
    ['Total Deposits / Credits', csvMoney(model.totalDepositsCents), `${model.depositCount} deposits`],
    ['Total Withdrawals / Debits', csvMoney(model.totalWithdrawalsCents), `${model.withdrawalCount} withdrawals`],
    ['Net Cash Change', csvMoney(model.netChangeCents), ''],
    ['Ending Cash Balance', csvMoney(model.endingBalanceCents), model.endShortSlash],
    ['Average Ledger Balance', csvMoney(model.averageLedgerBalanceCents), ''],
    ['Minimum Daily Balance', csvMoney(minDailyBal), ''],
    ['Maximum Daily Balance', csvMoney(maxDailyBal), ''],
    [],
    ['MONTHLY BALANCE SHEET ROLLUP'],
    ['Month', 'Beginning Cash (USD)', 'Deposits (USD)', 'Withdrawals (USD)', 'Net Change (USD)', 'Ending Cash (USD)', 'Verification Code'],
  ];

  for (const m of model.monthlyRollup) {
    out.push([
      m.monthLabel,
      csvMoney(m.beginningBalanceCents),
      csvMoney(m.depositsCents),
      csvMoney(m.withdrawalsCents),
      csvMoney(m.netChangeCents),
      csvMoney(m.endingBalanceCents),
      m.verificationCode,
    ]);
  }

  return out;
}

export function exportBalanceSheetCsv(model: StatementModel) {
  const filename = `WellsFargo-Balance-Sheet-${model.periodShortSlug}.csv`;
  triggerCsvDownload(buildBalanceSheetCsvRows(model), filename);
}


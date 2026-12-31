import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import {
  AlignmentType,
  BorderStyle,
  Document,
  Header,
  Packer,
  PageNumber,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableLayoutType,
  TableRow,
  TextRun,
  VerticalAlign,
  WidthType,
} from 'docx';
import {
  FULL_MONTH_NAMES,
  SHORT_MONTH_NAMES,
  parseTxDateToIso,
} from '../data/reconciledLedgerData.ts';
import type { SqlBusinessTransaction } from './api.ts';

export interface InternalMtdLedgerRow {
  id: number;
  isoDate: string;
  txDate: string;
  shortSlashDate: string;
  description: string;
  category: string;
  amountCents: number;
  runningBalanceCents: number;
}

export interface InternalMtdCategorySummary {
  category: string;
  type: 'Income' | 'Expense';
  count: number;
  totalCents: number;
  sharePct: number;
}

export interface InternalMtdDailySummary {
  isoDate: string;
  shortSlashDate: string;
  depositsCents: number;
  withdrawalsCents: number;
  netCents: number;
  endingBalanceCents: number;
}

export interface InternalMtdModel {
  reportTitle: string;
  businessName: string;
  monthKey: string;
  monthLabel: string;
  periodLabel: string;
  periodSlug: string;
  generatedDateLabel: string;
  beginningBalanceCents: number;
  totalDepositsCents: number;
  totalWithdrawalsCents: number;
  netChangeCents: number;
  endingBalanceCents: number;
  depositCount: number;
  withdrawalCount: number;
  avgDepositCents: number;
  avgWithdrawalCents: number;
  avgDailyBalanceCents: number;
  rows: InternalMtdLedgerRow[];
  incomeCategories: InternalMtdCategorySummary[];
  expenseCategories: InternalMtdCategorySummary[];
  dailySummaries: InternalMtdDailySummary[];
}

function formatMoney(cents: number, signed = false): string {
  const abs = (Math.abs(cents) / 100).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  if (cents < 0) return `-$${abs}`;
  if (signed && cents > 0) return `+$${abs}`;
  return `$${abs}`;
}

function formatSlashDate(isoDate: string): string {
  const [y, m, d] = isoDate.split('-');
  if (!y || !m || !d) return isoDate;
  return `${Number(m)}/${Number(d)}/${y}`;
}

function formatLongDate(isoDate: string): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  if (!y || !m || !d || m < 1 || m > 12) return isoDate;
  return `${FULL_MONTH_NAMES[m - 1]} ${d}, ${y}`;
}

function formatMonthLabel(monthKey: string): string {
  const [y, m] = monthKey.split('-').map(Number);
  if (!y || !m || m < 1 || m > 12) return monthKey;
  return `${FULL_MONTH_NAMES[m - 1]} ${y}`;
}

function formatShortMonthDate(isoDate: string): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  if (!y || !m || !d || m < 1 || m > 12) return isoDate;
  return `${SHORT_MONTH_NAMES[m - 1]} ${String(d).padStart(2, '0')}, ${y}`;
}

export function buildInternalMtdModel(params: {
  transactions: SqlBusinessTransaction[];
  monthKey: string; // e.g. '2026-12'
  businessName?: string;
  referenceDate?: Date;
}): InternalMtdModel {
  const {
    transactions,
    monthKey,
    businessName = 'A1 Retail Company LLC',
    referenceDate = new Date(),
  } = params;

  const monthStartIso = `${monthKey}-01`;
  const [yearNum, monthNum] = monthKey.split('-').map(Number);
  const lastDayOfMonth = new Date(Date.UTC(yearNum, monthNum, 0)).getUTCDate();
  const monthEndCapIso = `${monthKey}-${String(lastDayOfMonth).padStart(2, '0')}`;

  const sortedAll = [...transactions]
    .map((tx) => ({
      ...tx,
      isoDate: parseTxDateToIso(tx.txDate),
    }))
    .sort((a, b) => a.isoDate.localeCompare(b.isoDate) || a.id - b.id);

  const beginningBalanceCents = sortedAll
    .filter((tx) => tx.isoDate < monthStartIso)
    .reduce((sum, tx) => sum + tx.amountCents, 0);

  const monthTx = sortedAll.filter(
    (tx) => tx.isoDate >= monthStartIso && tx.isoDate <= monthEndCapIso
  );

  let running = beginningBalanceCents;
  let totalDepositsCents = 0;
  let totalWithdrawalsCents = 0;
  let depositCount = 0;
  let withdrawalCount = 0;

  const incomeCatMap = new Map<string, { count: number; totalCents: number }>();
  const expenseCatMap = new Map<string, { count: number; totalCents: number }>();
  const dailyMap = new Map<
    string,
    { depositsCents: number; withdrawalsCents: number; endingBalanceCents: number }
  >();

  const rows: InternalMtdLedgerRow[] = monthTx.map((tx) => {
    running += tx.amountCents;

    if (tx.amountCents >= 0) {
      totalDepositsCents += tx.amountCents;
      depositCount += 1;
      const cur = incomeCatMap.get(tx.category) ?? { count: 0, totalCents: 0 };
      cur.count += 1;
      cur.totalCents += tx.amountCents;
      incomeCatMap.set(tx.category, cur);
    } else {
      const absAmt = Math.abs(tx.amountCents);
      totalWithdrawalsCents += absAmt;
      withdrawalCount += 1;
      const cur = expenseCatMap.get(tx.category) ?? { count: 0, totalCents: 0 };
      cur.count += 1;
      cur.totalCents += absAmt;
      expenseCatMap.set(tx.category, cur);
    }

    const dayEntry = dailyMap.get(tx.isoDate) ?? {
      depositsCents: 0,
      withdrawalsCents: 0,
      endingBalanceCents: running,
    };
    if (tx.amountCents >= 0) {
      dayEntry.depositsCents += tx.amountCents;
    } else {
      dayEntry.withdrawalsCents += Math.abs(tx.amountCents);
    }
    dayEntry.endingBalanceCents = running;
    dailyMap.set(tx.isoDate, dayEntry);

    return {
      id: tx.id,
      isoDate: tx.isoDate,
      txDate: tx.txDate || formatShortMonthDate(tx.isoDate),
      shortSlashDate: formatSlashDate(tx.isoDate),
      description: tx.description,
      category: tx.category,
      amountCents: tx.amountCents,
      runningBalanceCents: running,
    };
  });

  const incomeCategories: InternalMtdCategorySummary[] = [...incomeCatMap.entries()]
    .map(([category, info]) => ({
      category,
      type: 'Income' as const,
      count: info.count,
      totalCents: info.totalCents,
      sharePct: totalDepositsCents > 0 ? (info.totalCents / totalDepositsCents) * 100 : 0,
    }))
    .sort((a, b) => b.totalCents - a.totalCents);

  const expenseCategories: InternalMtdCategorySummary[] = [...expenseCatMap.entries()]
    .map(([category, info]) => ({
      category,
      type: 'Expense' as const,
      count: info.count,
      totalCents: info.totalCents,
      sharePct: totalWithdrawalsCents > 0 ? (info.totalCents / totalWithdrawalsCents) * 100 : 0,
    }))
    .sort((a, b) => b.totalCents - a.totalCents);

  const dailySummaries: InternalMtdDailySummary[] = [...dailyMap.entries()]
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([isoDate, info]) => ({
      isoDate,
      shortSlashDate: formatSlashDate(isoDate),
      depositsCents: info.depositsCents,
      withdrawalsCents: info.withdrawalsCents,
      netCents: info.depositsCents - info.withdrawalsCents,
      endingBalanceCents: info.endingBalanceCents,
    }));

  // Calculate calendar-day average daily ledger balance across the MTD span
  const lastTxIso = rows.length > 0 ? rows[rows.length - 1].isoDate : monthStartIso;
  const endDayNum = Number(lastTxIso.split('-')[2]) || 1;
  let dailyBalSum = 0;
  let carriedBal = beginningBalanceCents;
  for (let day = 1; day <= endDayNum; day++) {
    const iso = `${monthKey}-${String(day).padStart(2, '0')}`;
    const found = dailyMap.get(iso);
    if (found) carriedBal = found.endingBalanceCents;
    dailyBalSum += carriedBal;
  }
  const avgDailyBalanceCents = Math.round(dailyBalSum / Math.max(1, endDayNum));

  const generatedIso = referenceDate.toLocaleDateString('en-CA', {
    timeZone: 'America/Los_Angeles',
  });
  const monthLabel = formatMonthLabel(monthKey);
  const periodLabel = `${formatLongDate(monthStartIso)} – ${formatLongDate(lastTxIso)}`;

  return {
    reportTitle: 'Internal Bookkeeping Report — Month-to-Date (MTD) Summary',
    businessName,
    monthKey,
    monthLabel,
    periodLabel,
    periodSlug: `${monthKey}-MTD`,
    generatedDateLabel: formatLongDate(generatedIso),
    beginningBalanceCents,
    totalDepositsCents,
    totalWithdrawalsCents,
    netChangeCents: totalDepositsCents - totalWithdrawalsCents,
    endingBalanceCents: running,
    depositCount,
    withdrawalCount,
    avgDepositCents: depositCount > 0 ? Math.round(totalDepositsCents / depositCount) : 0,
    avgWithdrawalCents:
      withdrawalCount > 0 ? Math.round(totalWithdrawalsCents / withdrawalCount) : 0,
    avgDailyBalanceCents,
    rows,
    incomeCategories,
    expenseCategories,
    dailySummaries,
  };
}

const SLATE_DARK = '1E293B';
const SLATE_MUTED = '475569';
const SLATE_BORDER = 'CBD5E1';
const SLATE_ALT = 'F8FAFC';
const SLATE_TOTAL_BG = 'E2E8F0';
const INCOME_COLOR = '166534';
const EXPENSE_COLOR = '991B1B';
const PRINTABLE_WIDTH_DXA = 10800; // US Letter (12240) - 2 * 720 (0.5 in margins)

const noCellBorder = {
  top: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
  bottom: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
  left: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
  right: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
} as const;

function makeCell(
  text: string,
  opts: {
    widthDxa: number;
    align?: (typeof AlignmentType)[keyof typeof AlignmentType];
    bold?: boolean;
    color?: string;
    fill?: string;
    fontSize?: number;
    padV?: number;
    padH?: number;
    topBorder?: string;
    bottomBorder?: string;
    topSize?: number;
    bottomSize?: number;
  }
): TableCell {
  const {
    widthDxa,
    align = AlignmentType.LEFT,
    bold = false,
    color = '0F172A',
    fill,
    fontSize = 16,
    padV = 65,
    padH = 75,
    topBorder,
    bottomBorder,
    topSize = 6,
    bottomSize = 4,
  } = opts;

  return new TableCell({
    width: { size: widthDxa, type: WidthType.DXA },
    verticalAlign: VerticalAlign.CENTER,
    shading: fill ? { type: ShadingType.CLEAR, color: 'auto', fill } : undefined,
    margins: { top: padV, bottom: padV, left: padH, right: padH },
    borders: {
      top: topBorder
        ? { style: BorderStyle.SINGLE, size: topSize, color: topBorder }
        : noCellBorder.top,
      bottom: bottomBorder
        ? { style: BorderStyle.SINGLE, size: bottomSize, color: bottomBorder }
        : noCellBorder.bottom,
      left: noCellBorder.left,
      right: noCellBorder.right,
    },
    children: [
      new Paragraph({
        alignment: align,
        spacing: { before: 0, after: 0 },
        children: [
          new TextRun({
            text,
            bold,
            color,
            size: fontSize,
            font: 'Calibri',
          }),
        ],
      }),
    ],
  });
}

function sectionHeading(title: string): Paragraph {
  return new Paragraph({
    spacing: { before: 240, after: 100 },
    border: {
      bottom: { style: BorderStyle.SINGLE, size: 12, color: SLATE_DARK },
    },
    children: [
      new TextRun({
        text: title,
        bold: true,
        size: 22,
        color: SLATE_DARK,
        font: 'Calibri',
      }),
    ],
  });
}

export function buildInternalMtdDocument(model: InternalMtdModel): Document {
  // 1. Summary KPI Grid (4 columns summing to 10800 DXA)
  const kpiCols = [2700, 2700, 2700, 2700] as const;
  const kpiTable = new Table({
    width: { size: PRINTABLE_WIDTH_DXA, type: WidthType.DXA },
    layout: TableLayoutType.FIXED,
    columnWidths: [...kpiCols],
    borders: {
      top: { style: BorderStyle.SINGLE, size: 6, color: SLATE_BORDER },
      bottom: { style: BorderStyle.SINGLE, size: 6, color: SLATE_BORDER },
      left: { style: BorderStyle.SINGLE, size: 6, color: SLATE_BORDER },
      right: { style: BorderStyle.SINGLE, size: 6, color: SLATE_BORDER },
      insideHorizontal: { style: BorderStyle.SINGLE, size: 6, color: SLATE_BORDER },
      insideVertical: { style: BorderStyle.SINGLE, size: 6, color: SLATE_BORDER },
    },
    rows: [
      new TableRow({
        children: [
          makeCell('BEGINNING BALANCE', {
            widthDxa: kpiCols[0],
            bold: true,
            color: SLATE_MUTED,
            fill: SLATE_ALT,
            fontSize: 15,
            padV: 55,
          }),
          makeCell(`INCOME / DEPOSITS (${model.depositCount})`, {
            widthDxa: kpiCols[1],
            bold: true,
            color: SLATE_MUTED,
            fill: SLATE_ALT,
            fontSize: 15,
            padV: 55,
          }),
          makeCell(`EXPENSES / WITHDRAWALS (${model.withdrawalCount})`, {
            widthDxa: kpiCols[2],
            bold: true,
            color: SLATE_MUTED,
            fill: SLATE_ALT,
            fontSize: 15,
            padV: 55,
          }),
          makeCell('ENDING LEDGER BALANCE', {
            widthDxa: kpiCols[3],
            bold: true,
            color: SLATE_MUTED,
            fill: SLATE_ALT,
            fontSize: 15,
            padV: 55,
          }),
        ],
      }),
      new TableRow({
        children: [
          makeCell(formatMoney(model.beginningBalanceCents), {
            widthDxa: kpiCols[0],
            bold: true,
            fontSize: 22,
            padV: 90,
          }),
          makeCell(formatMoney(model.totalDepositsCents, true), {
            widthDxa: kpiCols[1],
            bold: true,
            color: INCOME_COLOR,
            fontSize: 22,
            padV: 90,
          }),
          makeCell(formatMoney(-model.totalWithdrawalsCents), {
            widthDxa: kpiCols[2],
            bold: true,
            color: EXPENSE_COLOR,
            fontSize: 22,
            padV: 90,
          }),
          makeCell(formatMoney(model.endingBalanceCents), {
            widthDxa: kpiCols[3],
            bold: true,
            color: SLATE_DARK,
            fontSize: 22,
            padV: 90,
          }),
        ],
      }),
      new TableRow({
        children: [
          makeCell(`Net Cash Flow: ${formatMoney(model.netChangeCents, true)}`, {
            widthDxa: kpiCols[0],
            color: model.netChangeCents >= 0 ? INCOME_COLOR : EXPENSE_COLOR,
            bold: true,
            fill: SLATE_ALT,
            fontSize: 16,
            padV: 60,
          }),
          makeCell(`Avg Deposit: ${formatMoney(model.avgDepositCents)}`, {
            widthDxa: kpiCols[1],
            color: SLATE_MUTED,
            fill: SLATE_ALT,
            fontSize: 16,
            padV: 60,
          }),
          makeCell(`Avg Expense: ${formatMoney(model.avgWithdrawalCents)}`, {
            widthDxa: kpiCols[2],
            color: SLATE_MUTED,
            fill: SLATE_ALT,
            fontSize: 16,
            padV: 60,
          }),
          makeCell(`Avg Daily Bal: ${formatMoney(model.avgDailyBalanceCents)}`, {
            widthDxa: kpiCols[3],
            color: SLATE_MUTED,
            fill: SLATE_ALT,
            fontSize: 16,
            padV: 60,
          }),
        ],
      }),
    ],
  });

  // 2. Category Breakdown Table (5 cols = 10800 DXA)
  const catCols = [4104, 1512, 1080, 2376, 1728] as const;
  const catRows: TableRow[] = [
    new TableRow({
      tableHeader: true,
      children: [
        makeCell('Category', {
          widthDxa: catCols[0],
          bold: true,
          color: 'FFFFFF',
          fill: SLATE_DARK,
          fontSize: 16,
        }),
        makeCell('Type', {
          widthDxa: catCols[1],
          bold: true,
          color: 'FFFFFF',
          fill: SLATE_DARK,
          align: AlignmentType.CENTER,
          fontSize: 16,
        }),
        makeCell('Count', {
          widthDxa: catCols[2],
          bold: true,
          color: 'FFFFFF',
          fill: SLATE_DARK,
          align: AlignmentType.RIGHT,
          fontSize: 16,
        }),
        makeCell('Total (USD)', {
          widthDxa: catCols[3],
          bold: true,
          color: 'FFFFFF',
          fill: SLATE_DARK,
          align: AlignmentType.RIGHT,
          fontSize: 16,
        }),
        makeCell('% of Group', {
          widthDxa: catCols[4],
          bold: true,
          color: 'FFFFFF',
          fill: SLATE_DARK,
          align: AlignmentType.RIGHT,
          fontSize: 16,
        }),
      ],
    }),
  ];

  model.incomeCategories.forEach((cat, idx) => {
    const fill = idx % 2 === 1 ? SLATE_ALT : undefined;
    catRows.push(
      new TableRow({
        children: [
          makeCell(cat.category, { widthDxa: catCols[0], fill, bottomBorder: SLATE_BORDER }),
          makeCell('Income', {
            widthDxa: catCols[1],
            fill,
            align: AlignmentType.CENTER,
            color: INCOME_COLOR,
            bottomBorder: SLATE_BORDER,
          }),
          makeCell(String(cat.count), {
            widthDxa: catCols[2],
            fill,
            align: AlignmentType.RIGHT,
            bottomBorder: SLATE_BORDER,
          }),
          makeCell(formatMoney(cat.totalCents, true), {
            widthDxa: catCols[3],
            fill,
            align: AlignmentType.RIGHT,
            color: INCOME_COLOR,
            bottomBorder: SLATE_BORDER,
          }),
          makeCell(`${cat.sharePct.toFixed(1)}%`, {
            widthDxa: catCols[4],
            fill,
            align: AlignmentType.RIGHT,
            bottomBorder: SLATE_BORDER,
          }),
        ],
      })
    );
  });

  catRows.push(
    new TableRow({
      children: [
        makeCell('Total Income / Deposits', {
          widthDxa: catCols[0],
          bold: true,
          fill: SLATE_TOTAL_BG,
          topBorder: SLATE_DARK,
          bottomBorder: SLATE_DARK,
        }),
        makeCell('Income', {
          widthDxa: catCols[1],
          bold: true,
          fill: SLATE_TOTAL_BG,
          align: AlignmentType.CENTER,
          color: INCOME_COLOR,
          topBorder: SLATE_DARK,
          bottomBorder: SLATE_DARK,
        }),
        makeCell(String(model.depositCount), {
          widthDxa: catCols[2],
          bold: true,
          fill: SLATE_TOTAL_BG,
          align: AlignmentType.RIGHT,
          topBorder: SLATE_DARK,
          bottomBorder: SLATE_DARK,
        }),
        makeCell(formatMoney(model.totalDepositsCents, true), {
          widthDxa: catCols[3],
          bold: true,
          fill: SLATE_TOTAL_BG,
          align: AlignmentType.RIGHT,
          color: INCOME_COLOR,
          topBorder: SLATE_DARK,
          bottomBorder: SLATE_DARK,
        }),
        makeCell('100.0%', {
          widthDxa: catCols[4],
          bold: true,
          fill: SLATE_TOTAL_BG,
          align: AlignmentType.RIGHT,
          topBorder: SLATE_DARK,
          bottomBorder: SLATE_DARK,
        }),
      ],
    })
  );

  model.expenseCategories.forEach((cat, idx) => {
    const fill = idx % 2 === 1 ? SLATE_ALT : undefined;
    catRows.push(
      new TableRow({
        children: [
          makeCell(cat.category, { widthDxa: catCols[0], fill, bottomBorder: SLATE_BORDER }),
          makeCell('Expense', {
            widthDxa: catCols[1],
            fill,
            align: AlignmentType.CENTER,
            color: EXPENSE_COLOR,
            bottomBorder: SLATE_BORDER,
          }),
          makeCell(String(cat.count), {
            widthDxa: catCols[2],
            fill,
            align: AlignmentType.RIGHT,
            bottomBorder: SLATE_BORDER,
          }),
          makeCell(formatMoney(-cat.totalCents), {
            widthDxa: catCols[3],
            fill,
            align: AlignmentType.RIGHT,
            color: EXPENSE_COLOR,
            bottomBorder: SLATE_BORDER,
          }),
          makeCell(`${cat.sharePct.toFixed(1)}%`, {
            widthDxa: catCols[4],
            fill,
            align: AlignmentType.RIGHT,
            bottomBorder: SLATE_BORDER,
          }),
        ],
      })
    );
  });

  catRows.push(
    new TableRow({
      children: [
        makeCell('Total Expenses / Withdrawals', {
          widthDxa: catCols[0],
          bold: true,
          fill: SLATE_TOTAL_BG,
          topBorder: SLATE_DARK,
          bottomBorder: SLATE_DARK,
        }),
        makeCell('Expense', {
          widthDxa: catCols[1],
          bold: true,
          fill: SLATE_TOTAL_BG,
          align: AlignmentType.CENTER,
          color: EXPENSE_COLOR,
          topBorder: SLATE_DARK,
          bottomBorder: SLATE_DARK,
        }),
        makeCell(String(model.withdrawalCount), {
          widthDxa: catCols[2],
          bold: true,
          fill: SLATE_TOTAL_BG,
          align: AlignmentType.RIGHT,
          topBorder: SLATE_DARK,
          bottomBorder: SLATE_DARK,
        }),
        makeCell(formatMoney(-model.totalWithdrawalsCents), {
          widthDxa: catCols[3],
          bold: true,
          fill: SLATE_TOTAL_BG,
          align: AlignmentType.RIGHT,
          color: EXPENSE_COLOR,
          topBorder: SLATE_DARK,
          bottomBorder: SLATE_DARK,
        }),
        makeCell('100.0%', {
          widthDxa: catCols[4],
          bold: true,
          fill: SLATE_TOTAL_BG,
          align: AlignmentType.RIGHT,
          topBorder: SLATE_DARK,
          bottomBorder: SLATE_DARK,
        }),
      ],
    })
  );

  const categoryTable = new Table({
    width: { size: PRINTABLE_WIDTH_DXA, type: WidthType.DXA },
    layout: TableLayoutType.FIXED,
    columnWidths: [...catCols],
    rows: catRows,
  });

  // 3. Daily Cash Flow & Running Balance Table (5 cols = 10800 DXA)
  const dailyCols = [1800, 2250, 2250, 2250, 2250] as const;
  const dailyTable = new Table({
    width: { size: PRINTABLE_WIDTH_DXA, type: WidthType.DXA },
    layout: TableLayoutType.FIXED,
    columnWidths: [...dailyCols],
    rows: [
      new TableRow({
        tableHeader: true,
        children: [
          makeCell('Date', {
            widthDxa: dailyCols[0],
            bold: true,
            color: 'FFFFFF',
            fill: SLATE_DARK,
            fontSize: 16,
          }),
          makeCell('Income (+)', {
            widthDxa: dailyCols[1],
            bold: true,
            color: 'FFFFFF',
            fill: SLATE_DARK,
            align: AlignmentType.RIGHT,
            fontSize: 16,
          }),
          makeCell('Expenses (-)', {
            widthDxa: dailyCols[2],
            bold: true,
            color: 'FFFFFF',
            fill: SLATE_DARK,
            align: AlignmentType.RIGHT,
            fontSize: 16,
          }),
          makeCell('Net Daily Change', {
            widthDxa: dailyCols[3],
            bold: true,
            color: 'FFFFFF',
            fill: SLATE_DARK,
            align: AlignmentType.RIGHT,
            fontSize: 16,
          }),
          makeCell('Ending Balance', {
            widthDxa: dailyCols[4],
            bold: true,
            color: 'FFFFFF',
            fill: SLATE_DARK,
            align: AlignmentType.RIGHT,
            fontSize: 16,
          }),
        ],
      }),
      ...model.dailySummaries.map((d, idx) => {
        const fill = idx % 2 === 1 ? SLATE_ALT : undefined;
        return new TableRow({
          children: [
            makeCell(d.shortSlashDate, {
              widthDxa: dailyCols[0],
              fill,
              bottomBorder: SLATE_BORDER,
              fontSize: 15,
            }),
            makeCell(d.depositsCents > 0 ? formatMoney(d.depositsCents, true) : '—', {
              widthDxa: dailyCols[1],
              fill,
              align: AlignmentType.RIGHT,
              color: d.depositsCents > 0 ? INCOME_COLOR : SLATE_MUTED,
              bottomBorder: SLATE_BORDER,
              fontSize: 15,
            }),
            makeCell(d.withdrawalsCents > 0 ? formatMoney(-d.withdrawalsCents) : '—', {
              widthDxa: dailyCols[2],
              fill,
              align: AlignmentType.RIGHT,
              color: d.withdrawalsCents > 0 ? EXPENSE_COLOR : SLATE_MUTED,
              bottomBorder: SLATE_BORDER,
              fontSize: 15,
            }),
            makeCell(formatMoney(d.netCents, true), {
              widthDxa: dailyCols[3],
              fill,
              align: AlignmentType.RIGHT,
              color: d.netCents >= 0 ? INCOME_COLOR : EXPENSE_COLOR,
              bottomBorder: SLATE_BORDER,
              fontSize: 15,
            }),
            makeCell(formatMoney(d.endingBalanceCents), {
              widthDxa: dailyCols[4],
              fill,
              bold: true,
              align: AlignmentType.RIGHT,
              bottomBorder: SLATE_BORDER,
              fontSize: 15,
            }),
          ],
        });
      }),
      new TableRow({
        children: [
          makeCell('MTD Totals', {
            widthDxa: dailyCols[0],
            bold: true,
            fill: SLATE_TOTAL_BG,
            topBorder: SLATE_DARK,
            bottomBorder: SLATE_DARK,
            fontSize: 15,
          }),
          makeCell(formatMoney(model.totalDepositsCents, true), {
            widthDxa: dailyCols[1],
            bold: true,
            color: INCOME_COLOR,
            fill: SLATE_TOTAL_BG,
            align: AlignmentType.RIGHT,
            topBorder: SLATE_DARK,
            bottomBorder: SLATE_DARK,
            fontSize: 15,
          }),
          makeCell(formatMoney(-model.totalWithdrawalsCents), {
            widthDxa: dailyCols[2],
            bold: true,
            color: EXPENSE_COLOR,
            fill: SLATE_TOTAL_BG,
            align: AlignmentType.RIGHT,
            topBorder: SLATE_DARK,
            bottomBorder: SLATE_DARK,
            fontSize: 15,
          }),
          makeCell(formatMoney(model.netChangeCents, true), {
            widthDxa: dailyCols[3],
            bold: true,
            color: model.netChangeCents >= 0 ? INCOME_COLOR : EXPENSE_COLOR,
            fill: SLATE_TOTAL_BG,
            align: AlignmentType.RIGHT,
            topBorder: SLATE_DARK,
            bottomBorder: SLATE_DARK,
            fontSize: 15,
          }),
          makeCell(formatMoney(model.endingBalanceCents), {
            widthDxa: dailyCols[4],
            bold: true,
            fill: SLATE_TOTAL_BG,
            align: AlignmentType.RIGHT,
            topBorder: SLATE_DARK,
            bottomBorder: SLATE_DARK,
            fontSize: 15,
          }),
        ],
      }),
    ],
  });

  // 4. Detailed Month-to-Date Transaction Ledger (6 cols = 10800 DXA)
  const txCols = [1080, 4212, 1620, 1296, 1296, 1296] as const;
  const ledgerTable = new Table({
    width: { size: PRINTABLE_WIDTH_DXA, type: WidthType.DXA },
    layout: TableLayoutType.FIXED,
    columnWidths: [...txCols],
    rows: [
      new TableRow({
        tableHeader: true,
        children: [
          makeCell('Date', {
            widthDxa: txCols[0],
            bold: true,
            color: 'FFFFFF',
            fill: SLATE_DARK,
            fontSize: 15,
          }),
          makeCell('Description', {
            widthDxa: txCols[1],
            bold: true,
            color: 'FFFFFF',
            fill: SLATE_DARK,
            fontSize: 15,
          }),
          makeCell('Category', {
            widthDxa: txCols[2],
            bold: true,
            color: 'FFFFFF',
            fill: SLATE_DARK,
            fontSize: 15,
          }),
          makeCell('Income (+)', {
            widthDxa: txCols[3],
            bold: true,
            color: 'FFFFFF',
            fill: SLATE_DARK,
            align: AlignmentType.RIGHT,
            fontSize: 15,
          }),
          makeCell('Expense (-)', {
            widthDxa: txCols[4],
            bold: true,
            color: 'FFFFFF',
            fill: SLATE_DARK,
            align: AlignmentType.RIGHT,
            fontSize: 15,
          }),
          makeCell('Balance', {
            widthDxa: txCols[5],
            bold: true,
            color: 'FFFFFF',
            fill: SLATE_DARK,
            align: AlignmentType.RIGHT,
            fontSize: 15,
          }),
        ],
      }),
      ...model.rows.map((row, idx) => {
        const fill = idx % 2 === 1 ? SLATE_ALT : undefined;
        return new TableRow({
          children: [
            makeCell(row.shortSlashDate, {
              widthDxa: txCols[0],
              fill,
              bottomBorder: SLATE_BORDER,
              fontSize: 14,
              padV: 50,
              padH: 60,
            }),
            makeCell(row.description, {
              widthDxa: txCols[1],
              fill,
              bottomBorder: SLATE_BORDER,
              fontSize: 14,
              padV: 50,
              padH: 60,
            }),
            makeCell(row.category, {
              widthDxa: txCols[2],
              fill,
              color: SLATE_MUTED,
              bottomBorder: SLATE_BORDER,
              fontSize: 14,
              padV: 50,
              padH: 60,
            }),
            makeCell(row.amountCents >= 0 ? formatMoney(row.amountCents, true) : '', {
              widthDxa: txCols[3],
              fill,
              align: AlignmentType.RIGHT,
              color: INCOME_COLOR,
              bottomBorder: SLATE_BORDER,
              fontSize: 14,
              padV: 50,
              padH: 60,
            }),
            makeCell(row.amountCents < 0 ? formatMoney(row.amountCents) : '', {
              widthDxa: txCols[4],
              fill,
              align: AlignmentType.RIGHT,
              color: EXPENSE_COLOR,
              bottomBorder: SLATE_BORDER,
              fontSize: 14,
              padV: 50,
              padH: 60,
            }),
            makeCell(formatMoney(row.runningBalanceCents), {
              widthDxa: txCols[5],
              fill,
              bold: true,
              align: AlignmentType.RIGHT,
              bottomBorder: SLATE_BORDER,
              fontSize: 14,
              padV: 50,
              padH: 60,
            }),
          ],
        });
      }),
      new TableRow({
        children: [
          makeCell('', {
            widthDxa: txCols[0],
            bold: true,
            fill: SLATE_TOTAL_BG,
            topBorder: SLATE_DARK,
            bottomBorder: SLATE_DARK,
            fontSize: 14,
            padH: 60,
          }),
          makeCell(`Totals (${model.rows.length} transactions)`, {
            widthDxa: txCols[1],
            bold: true,
            fill: SLATE_TOTAL_BG,
            topBorder: SLATE_DARK,
            bottomBorder: SLATE_DARK,
            fontSize: 14,
            padH: 60,
          }),
          makeCell('', {
            widthDxa: txCols[2],
            bold: true,
            fill: SLATE_TOTAL_BG,
            topBorder: SLATE_DARK,
            bottomBorder: SLATE_DARK,
            fontSize: 14,
            padH: 60,
          }),
          makeCell(formatMoney(model.totalDepositsCents, true), {
            widthDxa: txCols[3],
            bold: true,
            color: INCOME_COLOR,
            fill: SLATE_TOTAL_BG,
            align: AlignmentType.RIGHT,
            topBorder: SLATE_DARK,
            bottomBorder: SLATE_DARK,
            fontSize: 14,
            padH: 60,
          }),
          makeCell(formatMoney(-model.totalWithdrawalsCents), {
            widthDxa: txCols[4],
            bold: true,
            color: EXPENSE_COLOR,
            fill: SLATE_TOTAL_BG,
            align: AlignmentType.RIGHT,
            topBorder: SLATE_DARK,
            bottomBorder: SLATE_DARK,
            fontSize: 14,
            padH: 60,
          }),
          makeCell(formatMoney(model.endingBalanceCents), {
            widthDxa: txCols[5],
            bold: true,
            fill: SLATE_TOTAL_BG,
            align: AlignmentType.RIGHT,
            topBorder: SLATE_DARK,
            bottomBorder: SLATE_DARK,
            fontSize: 14,
            padH: 60,
          }),
        ],
      }),
    ],
  });

  return new Document({
    title: `${model.businessName} — ${model.monthLabel} MTD Internal Bookkeeping Report`,
    subject: 'Internal Bookkeeping Report',
    creator: model.businessName,
    description: `Internal Bookkeeping Report covering ${model.periodLabel}`,
    sections: [
      {
        properties: {
          page: {
            size: { width: 12240, height: 15840 },
            margin: { top: 720, bottom: 720, left: 720, right: 720, header: 360, footer: 0 },
          },
        },
        headers: {
          default: new Header({
            children: [
              new Paragraph({
                alignment: AlignmentType.RIGHT,
                children: [
                  new TextRun({
                    text: `INTERNAL BOOKKEEPING REPORT  ·  ${model.businessName.toUpperCase()}  ·  ${model.monthLabel.toUpperCase()} MTD  ·  Page `,
                    size: 14,
                    color: SLATE_MUTED,
                    font: 'Calibri',
                  }),
                  new TextRun({
                    children: [PageNumber.CURRENT],
                    size: 14,
                    color: SLATE_MUTED,
                    font: 'Calibri',
                  }),
                  new TextRun({
                    text: ' of ',
                    size: 14,
                    color: SLATE_MUTED,
                    font: 'Calibri',
                  }),
                  new TextRun({
                    children: [PageNumber.TOTAL_PAGES],
                    size: 14,
                    color: SLATE_MUTED,
                    font: 'Calibri',
                  }),
                ],
              }),
            ],
          }),
        },
        footers: {},
        children: [
          new Paragraph({
            spacing: { before: 0, after: 40 },
            children: [
              new TextRun({
                text: 'INTERNAL BOOKKEEPING REPORT',
                bold: true,
                size: 18,
                color: SLATE_MUTED,
                font: 'Calibri',
              }),
            ],
          }),
          new Paragraph({
            spacing: { before: 0, after: 40 },
            children: [
              new TextRun({
                text: `${model.businessName} — ${model.monthLabel} MTD Summary`,
                bold: true,
                size: 36,
                color: SLATE_DARK,
                font: 'Calibri',
              }),
            ],
          }),
          new Paragraph({
            spacing: { before: 0, after: 120 },
            children: [
              new TextRun({
                text: `Reporting Period: ${model.periodLabel}   |   Generated: ${model.generatedDateLabel}   |   Transactions: ${model.rows.length}`,
                size: 17,
                color: SLATE_MUTED,
                font: 'Calibri',
              }),
            ],
          }),
          new Table({
            width: { size: PRINTABLE_WIDTH_DXA, type: WidthType.DXA },
            layout: TableLayoutType.FIXED,
            columnWidths: [PRINTABLE_WIDTH_DXA],
            rows: [
              new TableRow({
                children: [
                  makeCell(
                    'Internal Bookkeeping Report: Prepared for internal financial tracking and reconciliation only. This document is not an official bank statement, credit report, or third-party bank verification letter.',
                    {
                      widthDxa: PRINTABLE_WIDTH_DXA,
                      fill: 'F1F5F9',
                      color: '334155',
                      fontSize: 15,
                      padV: 75,
                      padH: 110,
                      topBorder: SLATE_BORDER,
                      bottomBorder: SLATE_BORDER,
                    }
                  ),
                ],
              }),
            ],
          }),
          sectionHeading('Month-to-Date Financial Overview'),
          kpiTable,
          sectionHeading('Income & Expense Breakdown by Category'),
          categoryTable,
          sectionHeading('Daily Cash Flow & Ending Balance'),
          dailyTable,
          sectionHeading(`Transaction Ledger (${model.rows.length} entries)`),
          ledgerTable,
        ],
      },
    ],
  });
}

export async function exportInternalMtdDocx(model: InternalMtdModel): Promise<string> {
  const doc = buildInternalMtdDocument(model);
  const blob = await Packer.toBlob(doc);
  const filename = `A1-Retail-Company-LLC-${model.periodSlug}-Internal-Bookkeeping-Report.docx`;
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return filename;
}

export function buildInternalMtdPdf(model: InternalMtdModel): jsPDF {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'letter' });
  const pageWidth = doc.internal.pageSize.getWidth(); // 612
  const pageHeight = doc.internal.pageSize.getHeight(); // 792
  const margin = 36; // 0.5 in
  const contentWidth = pageWidth - margin * 2; // 540 pt

  doc.setProperties({
    title: `${model.businessName} — ${model.monthLabel} MTD Internal Bookkeeping Report`,
    subject: 'Internal Bookkeeping Report',
    author: model.businessName,
    creator: model.businessName,
    keywords: 'Internal Bookkeeping Report, Month-to-Date Summary, Transaction Ledger',
  });

  const slateDark: [number, number, number] = [30, 41, 59];
  const slateMuted: [number, number, number] = [71, 85, 105];
  const slateBorder: [number, number, number] = [203, 213, 225];
  const slateAlt: [number, number, number] = [248, 250, 252];
  const slateTotal: [number, number, number] = [226, 232, 240];
  const incomeRgb: [number, number, number] = [22, 101, 52];
  const expenseRgb: [number, number, number] = [153, 27, 27];

  const drawSectionHeading = (title: string, y: number): number => {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(...slateDark);
    doc.text(title, margin, y);
    doc.setDrawColor(...slateDark);
    doc.setLineWidth(1.2);
    doc.line(margin, y + 4, pageWidth - margin, y + 4);
    return y + 12;
  };

  let cursorY = 48;

  // Header Banner
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(...slateMuted);
  doc.text('INTERNAL BOOKKEEPING REPORT', margin, cursorY);
  cursorY += 20;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(17.5);
  doc.setTextColor(...slateDark);
  doc.text(`${model.businessName} — ${model.monthLabel} MTD Summary`, margin, cursorY);
  cursorY += 15;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(...slateMuted);
  doc.text(
    `Reporting Period: ${model.periodLabel}   |   Generated: ${model.generatedDateLabel}   |   Transactions: ${model.rows.length}`,
    margin,
    cursorY
  );
  cursorY += 14;

  // Disclaimer Box
  autoTable(doc, {
    startY: cursorY,
    margin: { left: margin, right: margin },
    tableWidth: contentWidth,
    body: [
      [
        'Internal Bookkeeping Report: Prepared for internal financial tracking and reconciliation only. This document is not an official bank statement, credit report, or third-party bank verification letter.',
      ],
    ],
    theme: 'plain',
    styles: {
      font: 'helvetica',
      fontSize: 7.8,
      textColor: [51, 65, 85],
      fillColor: [241, 245, 249],
      lineColor: slateBorder,
      lineWidth: { top: 0.75, bottom: 0.75 },
      cellPadding: { top: 6, right: 8, bottom: 6, left: 8 },
    },
  });

  cursorY = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 18;

  // 1. Summary KPI Grid
  cursorY = drawSectionHeading('Month-to-Date Financial Overview', cursorY);
  autoTable(doc, {
    startY: cursorY,
    margin: { left: margin, right: margin },
    tableWidth: contentWidth,
    body: [
      [
        'BEGINNING BALANCE',
        `INCOME / DEPOSITS (${model.depositCount})`,
        `EXPENSES / WITHDRAWALS (${model.withdrawalCount})`,
        'ENDING LEDGER BALANCE',
      ],
      [
        formatMoney(model.beginningBalanceCents),
        formatMoney(model.totalDepositsCents, true),
        formatMoney(-model.totalWithdrawalsCents),
        formatMoney(model.endingBalanceCents),
      ],
      [
        `Net Cash Flow: ${formatMoney(model.netChangeCents, true)}`,
        `Avg Deposit: ${formatMoney(model.avgDepositCents)}`,
        `Avg Expense: ${formatMoney(model.avgWithdrawalCents)}`,
        `Avg Daily Bal: ${formatMoney(model.avgDailyBalanceCents)}`,
      ],
    ],
    theme: 'grid',
    columnStyles: {
      0: { cellWidth: contentWidth / 4 },
      1: { cellWidth: contentWidth / 4 },
      2: { cellWidth: contentWidth / 4 },
      3: { cellWidth: contentWidth / 4 },
    },
    styles: {
      font: 'helvetica',
      lineColor: slateBorder,
      lineWidth: 0.6,
      halign: 'left',
      valign: 'middle',
      cellPadding: { top: 5, right: 7, bottom: 5, left: 7 },
    },
    didParseCell: (data) => {
      if (data.row.index === 0) {
        data.cell.styles.fontStyle = 'bold';
        data.cell.styles.fontSize = 6.7;
        data.cell.styles.textColor = slateMuted;
        data.cell.styles.fillColor = slateAlt;
      } else if (data.row.index === 1) {
        data.cell.styles.fontStyle = 'bold';
        data.cell.styles.fontSize = 11.5;
        if (data.column.index === 1) data.cell.styles.textColor = incomeRgb;
        else if (data.column.index === 2) data.cell.styles.textColor = expenseRgb;
        else data.cell.styles.textColor = slateDark;
      } else if (data.row.index === 2) {
        data.cell.styles.fontSize = 7.4;
        data.cell.styles.fillColor = slateAlt;
        if (data.column.index === 0) {
          data.cell.styles.fontStyle = 'bold';
          data.cell.styles.textColor = model.netChangeCents >= 0 ? incomeRgb : expenseRgb;
        } else {
          data.cell.styles.textColor = slateMuted;
        }
      }
    },
  });

  cursorY = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 18;

  // 2. Category Breakdown
  cursorY = drawSectionHeading('Income & Expense Breakdown by Category', cursorY);
  const catBody: string[][] = [
    ...model.incomeCategories.map((c) => [
      c.category,
      'Income',
      String(c.count),
      formatMoney(c.totalCents, true),
      `${c.sharePct.toFixed(1)}%`,
    ]),
    [
      'Total Income / Deposits',
      'Income',
      String(model.depositCount),
      formatMoney(model.totalDepositsCents, true),
      '100.0%',
    ],
    ...model.expenseCategories.map((c) => [
      c.category,
      'Expense',
      String(c.count),
      formatMoney(-c.totalCents),
      `${c.sharePct.toFixed(1)}%`,
    ]),
    [
      'Total Expenses / Withdrawals',
      'Expense',
      String(model.withdrawalCount),
      formatMoney(-model.totalWithdrawalsCents),
      '100.0%',
    ],
  ];
  const incomeTotalRowIdx = model.incomeCategories.length;
  const expenseTotalRowIdx = catBody.length - 1;

  autoTable(doc, {
    startY: cursorY,
    margin: { left: margin, right: margin, top: 44, bottom: 32 },
    tableWidth: contentWidth,
    head: [['Category', 'Type', 'Count', 'Total (USD)', '% of Group']],
    body: catBody,
    theme: 'plain',
    columnStyles: {
      0: { cellWidth: 206 },
      1: { cellWidth: 76 },
      2: { cellWidth: 54 },
      3: { cellWidth: 118 },
      4: { cellWidth: 86 },
    },
    headStyles: {
      fillColor: slateDark,
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 8,
    },
    styles: {
      font: 'helvetica',
      fontSize: 8,
      textColor: [15, 23, 42],
      lineColor: slateBorder,
      lineWidth: { bottom: 0.4 },
      cellPadding: { top: 4.5, right: 6, bottom: 4.5, left: 6 },
    },
    alternateRowStyles: {
      fillColor: slateAlt,
    },
    didParseCell: (data) => {
      if (data.column.index === 1) data.cell.styles.halign = 'center';
      else if (data.column.index >= 2) data.cell.styles.halign = 'right';
      else data.cell.styles.halign = 'left';

      if (data.section === 'body') {
        const isTotal =
          data.row.index === incomeTotalRowIdx || data.row.index === expenseTotalRowIdx;
        if (isTotal) {
          data.cell.styles.fillColor = slateTotal;
          data.cell.styles.fontStyle = 'bold';
          data.cell.styles.lineColor = slateDark;
          data.cell.styles.lineWidth = { top: 0.8, bottom: 0.8 };
        }
        const rowType = data.row.raw && Array.isArray(data.row.raw) ? data.row.raw[1] : '';
        if (data.column.index === 1 || data.column.index === 3) {
          data.cell.styles.textColor = rowType === 'Income' ? incomeRgb : expenseRgb;
        }
      }
    },
  });

  cursorY = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 18;
  if (cursorY > pageHeight - 140) {
    doc.addPage();
    cursorY = 48;
  }

  // 3. Daily Cash Flow Rollup
  cursorY = drawSectionHeading('Daily Cash Flow & Ending Balance', cursorY);
  autoTable(doc, {
    startY: cursorY,
    margin: { left: margin, right: margin, top: 44, bottom: 32 },
    tableWidth: contentWidth,
    head: [['Date', 'Income (+)', 'Expenses (-)', 'Net Daily Change', 'Ending Balance']],
    body: model.dailySummaries.map((d) => [
      d.shortSlashDate,
      d.depositsCents > 0 ? formatMoney(d.depositsCents, true) : '—',
      d.withdrawalsCents > 0 ? formatMoney(-d.withdrawalsCents) : '—',
      formatMoney(d.netCents, true),
      formatMoney(d.endingBalanceCents),
    ]),
    foot: [
      [
        'MTD Totals',
        formatMoney(model.totalDepositsCents, true),
        formatMoney(-model.totalWithdrawalsCents),
        formatMoney(model.netChangeCents, true),
        formatMoney(model.endingBalanceCents),
      ],
    ],
    theme: 'plain',
    columnStyles: {
      0: { cellWidth: 90 },
      1: { cellWidth: 112.5 },
      2: { cellWidth: 112.5 },
      3: { cellWidth: 112.5 },
      4: { cellWidth: 112.5 },
    },
    headStyles: {
      fillColor: slateDark,
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 8,
    },
    footStyles: {
      fillColor: slateTotal,
      textColor: [15, 23, 42],
      fontStyle: 'bold',
      fontSize: 8,
      lineColor: slateDark,
      lineWidth: { top: 0.9, bottom: 0.9 },
    },
    styles: {
      font: 'helvetica',
      fontSize: 7.7,
      textColor: [15, 23, 42],
      lineColor: slateBorder,
      lineWidth: { bottom: 0.4 },
      cellPadding: { top: 3.8, right: 6, bottom: 3.8, left: 6 },
    },
    alternateRowStyles: {
      fillColor: slateAlt,
    },
    didParseCell: (data) => {
      data.cell.styles.halign = data.column.index === 0 ? 'left' : 'right';
      if (data.section === 'body' && data.column.index === 4) {
        data.cell.styles.fontStyle = 'bold';
      }
      if (data.section === 'body' || data.section === 'foot') {
        const text = String(data.cell.raw ?? '');
        if (data.column.index === 1 && text.startsWith('+')) {
          data.cell.styles.textColor = incomeRgb;
        } else if (data.column.index === 2 && text.startsWith('-')) {
          data.cell.styles.textColor = expenseRgb;
        } else if (data.column.index === 3) {
          data.cell.styles.textColor = text.startsWith('-') ? expenseRgb : incomeRgb;
        }
      }
    },
  });

  // 4. Detailed Transaction Ledger (start on fresh page for readability)
  doc.addPage();
  const ledgerY = drawSectionHeading(`Transaction Ledger (${model.rows.length} entries)`, 48);
  autoTable(doc, {
    startY: ledgerY,
    margin: { left: margin, right: margin, top: 44, bottom: 32 },
    tableWidth: contentWidth,
    head: [['Date', 'Description', 'Category', 'Income (+)', 'Expense (-)', 'Balance']],
    body: model.rows.map((r) => [
      r.shortSlashDate,
      r.description,
      r.category,
      r.amountCents >= 0 ? formatMoney(r.amountCents, true) : '',
      r.amountCents < 0 ? formatMoney(r.amountCents) : '',
      formatMoney(r.runningBalanceCents),
    ]),
    foot: [
      [
        '',
        `Totals (${model.rows.length} transactions)`,
        '',
        formatMoney(model.totalDepositsCents, true),
        formatMoney(-model.totalWithdrawalsCents),
        formatMoney(model.endingBalanceCents),
      ],
    ],
    theme: 'plain',
    columnStyles: {
      0: { cellWidth: 52 },
      1: { cellWidth: 212 },
      2: { cellWidth: 82 },
      3: { cellWidth: 64 },
      4: { cellWidth: 64 },
      5: { cellWidth: 66 },
    },
    headStyles: {
      fillColor: slateDark,
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 7.4,
    },
    footStyles: {
      fillColor: slateTotal,
      textColor: [15, 23, 42],
      fontStyle: 'bold',
      fontSize: 7.2,
      lineColor: slateDark,
      lineWidth: { top: 0.9, bottom: 0.9 },
    },
    styles: {
      font: 'helvetica',
      fontSize: 7,
      textColor: [15, 23, 42],
      lineColor: slateBorder,
      lineWidth: { bottom: 0.35 },
      cellPadding: { top: 3.4, right: 4, bottom: 3.4, left: 4 },
      overflow: 'linebreak',
    },
    alternateRowStyles: {
      fillColor: slateAlt,
    },
    didParseCell: (data) => {
      data.cell.styles.halign = data.column.index >= 3 ? 'right' : 'left';
      if (data.section === 'body' && data.column.index === 2) {
        data.cell.styles.textColor = slateMuted;
      }
      if (data.section === 'body' && data.column.index === 5) {
        data.cell.styles.fontStyle = 'bold';
      }
      if (data.section === 'body' || data.section === 'foot') {
        if (data.column.index === 3 && String(data.cell.raw ?? '').startsWith('+')) {
          data.cell.styles.textColor = incomeRgb;
        } else if (data.column.index === 4 && String(data.cell.raw ?? '').startsWith('-')) {
          data.cell.styles.textColor = expenseRgb;
        }
      }
    },
  });

  // Add neutral running header with page numbers on every page
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.2);
    doc.setTextColor(...slateMuted);
    doc.text(
      `INTERNAL BOOKKEEPING REPORT  ·  ${model.businessName.toUpperCase()}  ·  ${model.monthLabel.toUpperCase()} MTD  ·  Page ${p} of ${totalPages}`,
      pageWidth - margin,
      24,
      { align: 'right' }
    );
  }

  return doc;
}

export function exportInternalMtdPdf(model: InternalMtdModel): string {
  const doc = buildInternalMtdPdf(model);
  const filename = `A1-Retail-Company-LLC-${model.periodSlug}-Internal-Bookkeeping-Report.pdf`;
  doc.save(filename);
  return filename;
}

import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import {
  AlignmentType,
  BorderStyle,
  Document,
  Footer,
  Packer,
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
  getMonthKeyFromTxDate,
  parseTxDateToIso,
  STATEMENT_MONTH_OPTIONS,
} from '../data/reconciledLedgerData';
import type { SqlBusinessAccount, SqlBusinessTransaction } from './api';

export interface StatementTransactionRow {
  id: number;
  txDate: string;
  isoDate: string;
  monthKey: string;
  description: string;
  category: string;
  status: string;
  amountCents: number;
  runningBalanceCents: number;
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
}

export interface StatementCategorySummaryRow {
  category: string;
  txCount: number;
  totalCents: number;
}

export interface StatementModel {
  businessName: string;
  accountHolder: string;
  accountName: string;
  accountMask: string;
  accountTypeLabel: string;
  startMonthKey: string;
  endMonthKey: string;
  periodLabel: string;
  periodShortSlug: string;
  generatedDateLabel: string;
  referenceId: string;
  beginningBalanceCents: number;
  totalDepositsCents: number;
  totalWithdrawalsCents: number;
  netChangeCents: number;
  endingBalanceCents: number;
  depositCount: number;
  withdrawalCount: number;
  rows: StatementTransactionRow[];
  monthlyRollup: StatementMonthlyRollupRow[];
  categorySummary: StatementCategorySummaryRow[];
}

const MONTH_FULL_MAP = new Map(STATEMENT_MONTH_OPTIONS.map((m) => [m.monthKey, m]));

function getDaysInMonth(year: number, month: number): number {
  return new Date(year, month, 0).getDate();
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

export function formatStatementPeriodRange(startMonthKey: string, endMonthKey: string): string {
  const startInfo = MONTH_FULL_MAP.get(startMonthKey);
  const endInfo = MONTH_FULL_MAP.get(endMonthKey);
  if (!startInfo || !endInfo) {
    return `${startMonthKey} – ${endMonthKey}`;
  }
  const endDay =
    endInfo.year === 2026 && endInfo.month === 12
      ? 7
      : getDaysInMonth(endInfo.year, endInfo.month);
  const startMonthName = startInfo.label.split(' ')[0];
  const endMonthName = endInfo.label.split(' ')[0];
  return `${startMonthName} 1, ${startInfo.year} – ${endMonthName} ${endDay}, ${endInfo.year}`;
}

export function buildStatementModel(params: {
  accounts: SqlBusinessAccount[];
  selectedAccountId: number | 'all';
  transactions: SqlBusinessTransaction[];
  startMonthKey: string;
  endMonthKey: string;
  accountHolder: string;
}): StatementModel {
  const { accounts, selectedAccountId, transactions, accountHolder } = params;
  const startMonthKey =
    params.startMonthKey <= params.endMonthKey ? params.startMonthKey : params.endMonthKey;
  const endMonthKey =
    params.startMonthKey <= params.endMonthKey ? params.endMonthKey : params.startMonthKey;

  const targetAccount =
    selectedAccountId === 'all'
      ? null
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
      return a.id - b.id;
    });

  // Derive exact opening balance prior to the oldest recorded transaction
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
      isoDate: tx.isoDate,
      monthKey: tx.monthKey,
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

  // Build monthly rollup for all months in range
  const monthOptionsInRange = STATEMENT_MONTH_OPTIONS.filter(
    (m) => m.monthKey >= startMonthKey && m.monthKey <= endMonthKey
  );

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

    return {
      monthKey: m.monthKey,
      monthLabel: m.shortLabel,
      beginningBalanceCents: mBegin,
      depositsCents: mDeposits,
      withdrawalsCents: mWithdrawals,
      netChangeCents: mNet,
      endingBalanceCents: mEnd,
      txCount: monthRows.length,
    };
  });

  const categorySummary: StatementCategorySummaryRow[] = Array.from(categoryMap.entries())
    .map(([category, stats]) => ({
      category,
      txCount: stats.txCount,
      totalCents: stats.totalCents,
    }))
    .sort((a, b) => Math.abs(b.totalCents) - Math.abs(a.totalCents));

  const periodLabel = formatStatementPeriodRange(startMonthKey, endMonthKey);
  const periodShortSlug =
    startMonthKey === endMonthKey ? startMonthKey : `${startMonthKey}_to_${endMonthKey}`;

  const accountTypeLabel = targetAccount
    ? targetAccount.accountType === 'checking'
      ? 'Business Checking'
      : targetAccount.accountType === 'savings'
      ? 'Business Savings'
      : targetAccount.accountType === 'credit'
      ? 'Business Credit Card'
      : 'Business Line of Credit'
    : 'Combined Business Deposit Accounts';

  return {
    businessName: 'A1 Retail Sneaker Company',
    accountHolder,
    accountName: targetAccount ? targetAccount.name : 'All Deposit Accounts (Checking & Savings)',
    accountMask: targetAccount
      ? targetAccount.mask
      : scopedAccounts.map((a) => a.mask).join(' / ') || 'Deposit Accounts',
    accountTypeLabel,
    startMonthKey,
    endMonthKey,
    periodLabel,
    periodShortSlug,
    generatedDateLabel: 'December 7, 2026',
    referenceId: `WF-STMT-${periodShortSlug.replace(/-/g, '')}-${rows.length}`,
    beginningBalanceCents,
    totalDepositsCents,
    totalWithdrawalsCents,
    netChangeCents,
    endingBalanceCents,
    depositCount,
    withdrawalCount,
    rows,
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

export function exportStatementPdf(model: StatementModel) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'letter' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 40;

  // Wells Fargo Crimson Header Masthead
  doc.setFillColor(215, 30, 40); // #D71E28
  doc.rect(0, 0, pageWidth, 58, 'F');

  // Wells Fargo Gold Rule
  doc.setFillColor(255, 205, 65); // #FFCD41
  doc.rect(0, 58, pageWidth, 4, 'F');

  // Wordmark & Title
  doc.setTextColor(255, 255, 255);
  doc.setFont('times', 'bold');
  doc.setFontSize(20);
  doc.text('WELLS FARGO', margin, 36);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('Business Account Statement', pageWidth - margin, 31, { align: 'right' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text(model.periodLabel, pageWidth - margin, 45, { align: 'right' });

  // Account & Statement Metadata Block
  let cursorY = 82;
  doc.setTextColor(20, 20, 20);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text(model.businessName, margin, cursorY);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(59, 51, 49);
  doc.text(`Account Holder: ${model.accountHolder}`, margin, cursorY + 15);
  doc.text(`Account: ${model.accountName} (${model.accountMask})`, margin, cursorY + 28);
  doc.text(`Account Type: ${model.accountTypeLabel}`, margin, cursorY + 41);

  doc.setTextColor(59, 51, 49);
  doc.text(`Statement Period: ${model.periodLabel}`, pageWidth - margin, cursorY + 15, {
    align: 'right',
  });
  doc.text(`Statement Date: ${model.generatedDateLabel}`, pageWidth - margin, cursorY + 28, {
    align: 'right',
  });
  doc.text(`Statement Ref: ${model.referenceId}`, pageWidth - margin, cursorY + 41, {
    align: 'right',
  });

  cursorY += 58;

  // Summary of Account Activity Box
  doc.setDrawColor(229, 224, 220);
  doc.setFillColor(246, 244, 242);
  doc.roundedRect(margin, cursorY, pageWidth - margin * 2, 74, 4, 4, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(20, 20, 20);
  doc.text('Summary of Account Activity', margin + 12, cursorY + 18);

  const summaryCols = [
    { label: 'Beginning Balance', value: formatCurrencyCents(model.beginningBalanceCents) },
    {
      label: `Deposits & Additions (${model.depositCount})`,
      value: `+${formatCurrencyCents(model.totalDepositsCents)}`,
    },
    {
      label: `Withdrawals & Debits (${model.withdrawalCount})`,
      value: `-${formatCurrencyCents(model.totalWithdrawalsCents)}`,
    },
    { label: 'Ending Balance', value: formatCurrencyCents(model.endingBalanceCents) },
  ];

  const colWidth = (pageWidth - margin * 2 - 24) / 4;
  summaryCols.forEach((item, idx) => {
    const x = margin + 12 + idx * colWidth;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.2);
    doc.setTextColor(102, 94, 92);
    doc.text(item.label, x, cursorY + 37);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11.5);
    if (idx === 1) {
      doc.setTextColor(4, 120, 87);
    } else if (idx === 3) {
      doc.setTextColor(179, 27, 36);
    } else {
      doc.setTextColor(20, 20, 20);
    }
    doc.text(item.value, x, cursorY + 55);
  });

  cursorY += 92;

  // Monthly Cash Flow Rollup (when spanning multiple months)
  if (model.monthlyRollup.length > 1) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(20, 20, 20);
    doc.text('Monthly Statement Rollup', margin, cursorY);

    autoTable(doc, {
      startY: cursorY + 8,
      margin: { left: margin, right: margin },
      head: [
        [
          'Month',
          'Txns',
          'Beginning Bal.',
          'Deposits / Credits',
          'Withdrawals / Debits',
          'Net Change',
          'Ending Balance',
        ],
      ],
      body: model.monthlyRollup.map((m) => [
        m.monthLabel,
        String(m.txCount),
        formatCurrencyCents(m.beginningBalanceCents),
        formatCurrencyCents(m.depositsCents),
        `-${formatCurrencyCents(m.withdrawalsCents)}`,
        formatCurrencyCents(m.netChangeCents, true),
        formatCurrencyCents(m.endingBalanceCents),
      ]),
      styles: {
        font: 'helvetica',
        fontSize: 7.8,
        cellPadding: 4.5,
        textColor: [20, 20, 20],
        lineColor: [232, 227, 223],
        lineWidth: 0.4,
      },
      headStyles: {
        fillColor: [59, 51, 49],
        textColor: [255, 255, 255],
        fontStyle: 'bold',
      },
      alternateRowStyles: {
        fillColor: [250, 248, 247],
      },
      columnStyles: {
        1: { halign: 'right' },
        2: { halign: 'right' },
        3: { halign: 'right' },
        4: { halign: 'right' },
        5: { halign: 'right' },
        6: { halign: 'right', fontStyle: 'bold' },
      },
    });

    const lastY = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY;
    cursorY = (lastY ?? cursorY + 60) + 18;
  }

  // Category Breakdown Table
  if (model.categorySummary.length > 0) {
    if (cursorY > pageHeight - 140) {
      doc.addPage();
      cursorY = 48;
    }
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(20, 20, 20);
    doc.text('Activity Summary by Category', margin, cursorY);

    autoTable(doc, {
      startY: cursorY + 8,
      margin: { left: margin, right: margin },
      head: [['Category', 'Transactions', 'Net Amount (USD)']],
      body: model.categorySummary.map((c) => [
        c.category,
        String(c.txCount),
        formatCurrencyCents(c.totalCents, true),
      ]),
      styles: {
        font: 'helvetica',
        fontSize: 8.2,
        cellPadding: 4.5,
        textColor: [20, 20, 20],
        lineColor: [232, 227, 223],
        lineWidth: 0.4,
      },
      headStyles: {
        fillColor: [215, 30, 40],
        textColor: [255, 255, 255],
        fontStyle: 'bold',
      },
      alternateRowStyles: {
        fillColor: [250, 248, 247],
      },
      columnStyles: {
        1: { halign: 'right', cellWidth: 80 },
        2: { halign: 'right', cellWidth: 110, fontStyle: 'bold' },
      },
    });

    const lastY = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY;
    cursorY = (lastY ?? cursorY + 60) + 18;
  }

  // Full Chronological Transaction Ledger
  if (cursorY > pageHeight - 120) {
    doc.addPage();
    cursorY = 48;
  }
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(20, 20, 20);
  doc.text(`Itemized Transaction History (${model.rows.length} Posted Items)`, margin, cursorY);

  autoTable(doc, {
    startY: cursorY + 8,
    margin: { left: margin, right: margin, bottom: 44 },
    head: [
      [
        'Date',
        'Description',
        'Category',
        'Deposits / Credits',
        'Withdrawals / Debits',
        'Ending Balance',
      ],
    ],
    body:
      model.rows.length > 0
        ? model.rows.map((row) => [
            row.txDate,
            row.description,
            row.category,
            row.amountCents >= 0 ? formatCurrencyCents(row.amountCents) : '',
            row.amountCents < 0 ? formatCurrencyCents(Math.abs(row.amountCents)) : '',
            formatCurrencyCents(row.runningBalanceCents),
          ])
        : [['—', 'No transactions posted during this statement period.', '—', '', '', formatCurrencyCents(model.endingBalanceCents)]],
    styles: {
      font: 'helvetica',
      fontSize: 7.5,
      cellPadding: 4,
      textColor: [20, 20, 20],
      lineColor: [232, 227, 223],
      lineWidth: 0.35,
      overflow: 'linebreak',
    },
    headStyles: {
      fillColor: [59, 51, 49],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
    },
    alternateRowStyles: {
      fillColor: [250, 248, 247],
    },
    columnStyles: {
      0: { cellWidth: 58 },
      1: { cellWidth: 178 },
      2: { cellWidth: 86 },
      3: { halign: 'right', cellWidth: 68 },
      4: { halign: 'right', cellWidth: 72 },
      5: { halign: 'right', cellWidth: 70, fontStyle: 'bold' },
    },
  });

  // Add uniform footer across all pages
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    doc.setDrawColor(229, 224, 220);
    doc.line(margin, pageHeight - 30, pageWidth - margin, pageHeight - 30);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.8);
    doc.setTextColor(102, 94, 92);
    doc.text(
      `Wells Fargo Bank, N.A. Member FDIC · ${model.accountName} (${model.accountMask}) · Ref ${model.referenceId}`,
      margin,
      pageHeight - 17
    );
    doc.text(`Page ${p} of ${totalPages}`, pageWidth - margin, pageHeight - 17, {
      align: 'right',
    });
  }

  const filename = `WellsFargo-Business-Statement-${model.periodShortSlug}.pdf`;
  doc.save(filename);
}

function makeDocxCell(
  text: string,
  options: {
    bold?: boolean;
    color?: string;
    fill?: string;
    align?: (typeof AlignmentType)[keyof typeof AlignmentType];
    fontSize?: number;
    widthPct?: number;
  } = {}
): TableCell {
  return new TableCell({
    width: options.widthPct
      ? { size: options.widthPct, type: WidthType.PERCENTAGE }
      : undefined,
    shading: options.fill
      ? { type: ShadingType.CLEAR, color: 'auto', fill: options.fill }
      : undefined,
    margins: { top: 70, bottom: 70, left: 100, right: 100 },
    children: [
      new Paragraph({
        alignment: options.align ?? AlignmentType.LEFT,
        children: [
          new TextRun({
            text,
            bold: options.bold ?? false,
            color: options.color ?? '141414',
            size: options.fontSize ?? 17, // half-points (17 = 8.5pt)
            font: 'Calibri',
          }),
        ],
      }),
    ],
  });
}

export async function exportStatementDocx(model: StatementModel) {
  const tableBorders = {
    top: { style: BorderStyle.SINGLE, size: 4, color: 'E5E0DC' },
    bottom: { style: BorderStyle.SINGLE, size: 4, color: 'E5E0DC' },
    left: { style: BorderStyle.SINGLE, size: 4, color: 'E5E0DC' },
    right: { style: BorderStyle.SINGLE, size: 4, color: 'E5E0DC' },
    insideHorizontal: { style: BorderStyle.SINGLE, size: 4, color: 'EAE5E1' },
    insideVertical: { style: BorderStyle.SINGLE, size: 4, color: 'EAE5E1' },
  };

  // Masthead Banner Table
  const bannerTable = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    borders: {
      top: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
      left: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
      right: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
      insideVertical: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
      insideHorizontal: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
      bottom: { style: BorderStyle.SINGLE, size: 24, color: 'FFCD41' },
    },
    rows: [
      new TableRow({
        children: [
          new TableCell({
            width: { size: 50, type: WidthType.PERCENTAGE },
            shading: { type: ShadingType.CLEAR, color: 'auto', fill: 'D71E28' },
            margins: { top: 180, bottom: 180, left: 200, right: 160 },
            children: [
              new Paragraph({
                children: [
                  new TextRun({
                    text: 'WELLS FARGO',
                    bold: true,
                    color: 'FFFFFF',
                    size: 36,
                    font: 'Georgia',
                  }),
                ],
              }),
            ],
          }),
          new TableCell({
            width: { size: 50, type: WidthType.PERCENTAGE },
            shading: { type: ShadingType.CLEAR, color: 'auto', fill: 'D71E28' },
            margins: { top: 180, bottom: 180, left: 160, right: 200 },
            children: [
              new Paragraph({
                alignment: AlignmentType.RIGHT,
                children: [
                  new TextRun({
                    text: 'Business Account Statement',
                    bold: true,
                    color: 'FFFFFF',
                    size: 22,
                    font: 'Calibri',
                  }),
                ],
              }),
              new Paragraph({
                alignment: AlignmentType.RIGHT,
                children: [
                  new TextRun({
                    text: model.periodLabel,
                    color: 'FDECEC',
                    size: 18,
                    font: 'Calibri',
                  }),
                ],
              }),
            ],
          }),
        ],
      }),
    ],
  });

  // Account Metadata Table
  const metaTable = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    borders: tableBorders,
    rows: [
      new TableRow({
        children: [
          makeDocxCell('Business Entity', { bold: true, fill: 'F6F4F2', widthPct: 22 }),
          makeDocxCell(model.businessName, { bold: true, widthPct: 28 }),
          makeDocxCell('Statement Period', { bold: true, fill: 'F6F4F2', widthPct: 22 }),
          makeDocxCell(model.periodLabel, { widthPct: 28 }),
        ],
      }),
      new TableRow({
        children: [
          makeDocxCell('Account Holder', { bold: true, fill: 'F6F4F2' }),
          makeDocxCell(model.accountHolder),
          makeDocxCell('Statement Date', { bold: true, fill: 'F6F4F2' }),
          makeDocxCell(model.generatedDateLabel),
        ],
      }),
      new TableRow({
        children: [
          makeDocxCell('Account', { bold: true, fill: 'F6F4F2' }),
          makeDocxCell(`${model.accountName} (${model.accountMask})`),
          makeDocxCell('Reference ID', { bold: true, fill: 'F6F4F2' }),
          makeDocxCell(model.referenceId),
        ],
      }),
    ],
  });

  // Summary of Activity Table
  const summaryTable = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    borders: tableBorders,
    rows: [
      new TableRow({
        tableHeader: true,
        children: [
          makeDocxCell('Beginning Balance', {
            bold: true,
            color: 'FFFFFF',
            fill: '3B3331',
            align: AlignmentType.RIGHT,
            widthPct: 25,
          }),
          makeDocxCell(`Deposits & Additions (${model.depositCount})`, {
            bold: true,
            color: 'FFFFFF',
            fill: '3B3331',
            align: AlignmentType.RIGHT,
            widthPct: 25,
          }),
          makeDocxCell(`Withdrawals & Debits (${model.withdrawalCount})`, {
            bold: true,
            color: 'FFFFFF',
            fill: '3B3331',
            align: AlignmentType.RIGHT,
            widthPct: 25,
          }),
          makeDocxCell('Ending Balance', {
            bold: true,
            color: 'FFFFFF',
            fill: 'D71E28',
            align: AlignmentType.RIGHT,
            widthPct: 25,
          }),
        ],
      }),
      new TableRow({
        children: [
          makeDocxCell(formatCurrencyCents(model.beginningBalanceCents), {
            bold: true,
            align: AlignmentType.RIGHT,
            fontSize: 20,
          }),
          makeDocxCell(`+${formatCurrencyCents(model.totalDepositsCents)}`, {
            bold: true,
            color: '047857',
            align: AlignmentType.RIGHT,
            fontSize: 20,
          }),
          makeDocxCell(`-${formatCurrencyCents(model.totalWithdrawalsCents)}`, {
            bold: true,
            align: AlignmentType.RIGHT,
            fontSize: 20,
          }),
          makeDocxCell(formatCurrencyCents(model.endingBalanceCents), {
            bold: true,
            color: 'B31B24',
            align: AlignmentType.RIGHT,
            fontSize: 20,
          }),
        ],
      }),
    ],
  });

  const sectionsChildren: (Paragraph | Table)[] = [
    bannerTable,
    new Paragraph({ spacing: { before: 160, after: 80 }, children: [] }),
    metaTable,
    new Paragraph({
      spacing: { before: 220, after: 100 },
      children: [
        new TextRun({
          text: 'Summary of Account Activity',
          bold: true,
          size: 22,
          color: '141414',
          font: 'Calibri',
        }),
      ],
    }),
    summaryTable,
  ];

  // Monthly Rollup Table for multi-month statements
  if (model.monthlyRollup.length > 1) {
    sectionsChildren.push(
      new Paragraph({
        spacing: { before: 240, after: 100 },
        children: [
          new TextRun({
            text: 'Monthly Cash Flow Rollup',
            bold: true,
            size: 22,
            color: '141414',
            font: 'Calibri',
          }),
        ],
      })
    );

    const monthlyTable = new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      borders: tableBorders,
      rows: [
        new TableRow({
          tableHeader: true,
          children: [
            makeDocxCell('Month', { bold: true, color: 'FFFFFF', fill: '3B3331', widthPct: 14 }),
            makeDocxCell('Txns', {
              bold: true,
              color: 'FFFFFF',
              fill: '3B3331',
              align: AlignmentType.RIGHT,
              widthPct: 8,
            }),
            makeDocxCell('Beginning Bal.', {
              bold: true,
              color: 'FFFFFF',
              fill: '3B3331',
              align: AlignmentType.RIGHT,
              widthPct: 16,
            }),
            makeDocxCell('Deposits', {
              bold: true,
              color: 'FFFFFF',
              fill: '3B3331',
              align: AlignmentType.RIGHT,
              widthPct: 16,
            }),
            makeDocxCell('Withdrawals', {
              bold: true,
              color: 'FFFFFF',
              fill: '3B3331',
              align: AlignmentType.RIGHT,
              widthPct: 16,
            }),
            makeDocxCell('Net Change', {
              bold: true,
              color: 'FFFFFF',
              fill: '3B3331',
              align: AlignmentType.RIGHT,
              widthPct: 14,
            }),
            makeDocxCell('Ending Bal.', {
              bold: true,
              color: 'FFFFFF',
              fill: '3B3331',
              align: AlignmentType.RIGHT,
              widthPct: 16,
            }),
          ],
        }),
        ...model.monthlyRollup.map(
          (m, idx) =>
            new TableRow({
              children: [
                makeDocxCell(m.monthLabel, {
                  fill: idx % 2 === 1 ? 'FAF8F7' : undefined,
                  fontSize: 16,
                }),
                makeDocxCell(String(m.txCount), {
                  fill: idx % 2 === 1 ? 'FAF8F7' : undefined,
                  align: AlignmentType.RIGHT,
                  fontSize: 16,
                }),
                makeDocxCell(formatCurrencyCents(m.beginningBalanceCents), {
                  fill: idx % 2 === 1 ? 'FAF8F7' : undefined,
                  align: AlignmentType.RIGHT,
                  fontSize: 16,
                }),
                makeDocxCell(formatCurrencyCents(m.depositsCents), {
                  fill: idx % 2 === 1 ? 'FAF8F7' : undefined,
                  align: AlignmentType.RIGHT,
                  fontSize: 16,
                }),
                makeDocxCell(`-${formatCurrencyCents(m.withdrawalsCents)}`, {
                  fill: idx % 2 === 1 ? 'FAF8F7' : undefined,
                  align: AlignmentType.RIGHT,
                  fontSize: 16,
                }),
                makeDocxCell(formatCurrencyCents(m.netChangeCents, true), {
                  fill: idx % 2 === 1 ? 'FAF8F7' : undefined,
                  align: AlignmentType.RIGHT,
                  fontSize: 16,
                }),
                makeDocxCell(formatCurrencyCents(m.endingBalanceCents), {
                  bold: true,
                  fill: idx % 2 === 1 ? 'FAF8F7' : undefined,
                  align: AlignmentType.RIGHT,
                  fontSize: 16,
                }),
              ],
            })
        ),
      ],
    });
    sectionsChildren.push(monthlyTable);
  }

  // Itemized Transaction History Table
  sectionsChildren.push(
    new Paragraph({
      spacing: { before: 240, after: 100 },
      children: [
        new TextRun({
          text: `Itemized Transaction History (${model.rows.length} Posted Items)`,
          bold: true,
          size: 22,
          color: '141414',
          font: 'Calibri',
        }),
      ],
    })
  );

  const txTable = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    borders: tableBorders,
    rows: [
      new TableRow({
        tableHeader: true,
        children: [
          makeDocxCell('Date', { bold: true, color: 'FFFFFF', fill: '3B3331', widthPct: 12 }),
          makeDocxCell('Description', { bold: true, color: 'FFFFFF', fill: '3B3331', widthPct: 35 }),
          makeDocxCell('Category', { bold: true, color: 'FFFFFF', fill: '3B3331', widthPct: 17 }),
          makeDocxCell('Deposits', {
            bold: true,
            color: 'FFFFFF',
            fill: '3B3331',
            align: AlignmentType.RIGHT,
            widthPct: 12,
          }),
          makeDocxCell('Withdrawals', {
            bold: true,
            color: 'FFFFFF',
            fill: '3B3331',
            align: AlignmentType.RIGHT,
            widthPct: 12,
          }),
          makeDocxCell('Balance', {
            bold: true,
            color: 'FFFFFF',
            fill: '3B3331',
            align: AlignmentType.RIGHT,
            widthPct: 12,
          }),
        ],
      }),
      ...(model.rows.length > 0
        ? model.rows.map(
            (row, idx) =>
              new TableRow({
                children: [
                  makeDocxCell(row.txDate, {
                    fill: idx % 2 === 1 ? 'FAF8F7' : undefined,
                    fontSize: 15,
                  }),
                  makeDocxCell(row.description, {
                    fill: idx % 2 === 1 ? 'FAF8F7' : undefined,
                    fontSize: 15,
                  }),
                  makeDocxCell(row.category, {
                    color: '665E5C',
                    fill: idx % 2 === 1 ? 'FAF8F7' : undefined,
                    fontSize: 15,
                  }),
                  makeDocxCell(row.amountCents >= 0 ? formatCurrencyCents(row.amountCents) : '', {
                    color: '047857',
                    fill: idx % 2 === 1 ? 'FAF8F7' : undefined,
                    align: AlignmentType.RIGHT,
                    fontSize: 15,
                  }),
                  makeDocxCell(
                    row.amountCents < 0 ? formatCurrencyCents(Math.abs(row.amountCents)) : '',
                    {
                      fill: idx % 2 === 1 ? 'FAF8F7' : undefined,
                      align: AlignmentType.RIGHT,
                      fontSize: 15,
                    }
                  ),
                  makeDocxCell(formatCurrencyCents(row.runningBalanceCents), {
                    bold: true,
                    fill: idx % 2 === 1 ? 'FAF8F7' : undefined,
                    align: AlignmentType.RIGHT,
                    fontSize: 15,
                  }),
                ],
              })
          )
        : [
            new TableRow({
              children: [
                makeDocxCell('—', { fontSize: 16 }),
                makeDocxCell('No transactions posted during this statement period.', { fontSize: 16 }),
                makeDocxCell('—', { fontSize: 16 }),
                makeDocxCell('', { fontSize: 16 }),
                makeDocxCell('', { fontSize: 16 }),
                makeDocxCell(formatCurrencyCents(model.endingBalanceCents), {
                  bold: true,
                  align: AlignmentType.RIGHT,
                  fontSize: 16,
                }),
              ],
            }),
          ]),
    ],
  });

  sectionsChildren.push(txTable);

  const doc = new Document({
    creator: 'Wells Fargo Business Online',
    title: `Wells Fargo Business Statement — ${model.periodLabel}`,
    description: `Account statement for ${model.businessName} (${model.accountName} ${model.accountMask})`,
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
                    text: `Wells Fargo Bank, N.A. Member FDIC · ${model.referenceId} · Page `,
                    size: 16,
                    color: '665E5C',
                    font: 'Calibri',
                  }),
                  new TextRun({
                    children: [PageNumber.CURRENT],
                    size: 16,
                    color: '665E5C',
                    font: 'Calibri',
                  }),
                  new TextRun({
                    text: ' of ',
                    size: 16,
                    color: '665E5C',
                    font: 'Calibri',
                  }),
                  new TextRun({
                    children: [PageNumber.TOTAL_PAGES],
                    size: 16,
                    color: '665E5C',
                    font: 'Calibri',
                  }),
                ],
              }),
            ],
          }),
        },
        children: sectionsChildren,
      },
    ],
  });

  const blob = await Packer.toBlob(doc);
  const filename = `WellsFargo-Business-Statement-${model.periodShortSlug}.docx`;
  triggerBlobDownload(blob, filename);
}

export interface ReconciledLedgerEntry {
  txDate: string; // e.g. 'Jan 02, 2024'
  isoDate: string; // e.g. '2024-01-02'
  monthKey: string; // e.g. '2024-01'
  description: string;
  category: string;
  amountCents: number;
  status: 'Posted';
}

interface A1MonthlyScheduleRow {
  year: 2024 | 2025;
  month: number; // 1..12
  monthShort: string;
  lastDay: number;
  orders: number;
  units: number;
  grossCents: number;
  refundsCents: number;
  cogsCents: number;
  feesCents: number;
  shippingCents: number;
  overheadCents: number;
}

interface Resale2026MonthlyRow {
  month: number; // 1..12
  monthShort: string;
  lastDay: number;
  salesCents: number;
  inventoryCostCents: number;
  feesCents: number;
  shippingCents: number;
  marketingCents: number;
  packagingCents: number;
  storageRentCents: number;
  insuranceCents: number;
  softwareCents: number;
}

// Exact Section 6 Monthly Schedule from A1-Retail-Reconciled-Statements-Detailed-2024.csv
const A1_2024_SCHEDULE: A1MonthlyScheduleRow[] = [
  { year: 2024, month: 1, monthShort: 'Jan', lastDay: 31, orders: 13, units: 16, grossCents: 245000, refundsCents: 4410, cogsCents: 138425, feesCents: 28175, shippingCents: 11760, overheadCents: 13720 },
  { year: 2024, month: 2, monthShort: 'Feb', lastDay: 29, orders: 15, units: 19, grossCents: 278000, refundsCents: 5004, cogsCents: 157070, feesCents: 31970, shippingCents: 13344, overheadCents: 15568 },
  { year: 2024, month: 3, monthShort: 'Mar', lastDay: 31, orders: 18, units: 22, grossCents: 332000, refundsCents: 5976, cogsCents: 187580, feesCents: 38180, shippingCents: 15936, overheadCents: 18592 },
  { year: 2024, month: 4, monthShort: 'Apr', lastDay: 30, orders: 19, units: 24, grossCents: 356000, refundsCents: 6408, cogsCents: 201140, feesCents: 40940, shippingCents: 17088, overheadCents: 19936 },
  { year: 2024, month: 5, monthShort: 'May', lastDay: 31, orders: 21, units: 26, grossCents: 389000, refundsCents: 7002, cogsCents: 219785, feesCents: 44735, shippingCents: 18672, overheadCents: 21784 },
  { year: 2024, month: 6, monthShort: 'Jun', lastDay: 30, orders: 22, units: 28, grossCents: 412000, refundsCents: 7416, cogsCents: 232780, feesCents: 47380, shippingCents: 19776, overheadCents: 23072 },
  { year: 2024, month: 7, monthShort: 'Jul', lastDay: 31, orders: 23, units: 29, grossCents: 428500, refundsCents: 7713, cogsCents: 242102, feesCents: 49278, shippingCents: 20568, overheadCents: 23996 },
  { year: 2024, month: 8, monthShort: 'Aug', lastDay: 31, orders: 26, units: 33, grossCents: 485000, refundsCents: 8730, cogsCents: 274025, feesCents: 55775, shippingCents: 23280, overheadCents: 27160 },
  { year: 2024, month: 9, monthShort: 'Sep', lastDay: 30, orders: 24, units: 31, grossCents: 459000, refundsCents: 8262, cogsCents: 259335, feesCents: 52785, shippingCents: 22032, overheadCents: 25704 },
  { year: 2024, month: 10, monthShort: 'Oct', lastDay: 31, orders: 27, units: 35, grossCents: 514000, refundsCents: 9252, cogsCents: 290410, feesCents: 59110, shippingCents: 24672, overheadCents: 28784 },
  { year: 2024, month: 11, monthShort: 'Nov', lastDay: 30, orders: 31, units: 40, grossCents: 582000, refundsCents: 10476, cogsCents: 328830, feesCents: 66930, shippingCents: 27936, overheadCents: 32592 },
  { year: 2024, month: 12, monthShort: 'Dec', lastDay: 31, orders: 33, units: 43, grossCents: 618000, refundsCents: 11124, cogsCents: 349170, feesCents: 71070, shippingCents: 29664, overheadCents: 34608 },
];

// Exact Section 6 Monthly Schedule from A1-Retail-Reconciled-Statements-Detailed-2025.csv
const A1_2025_SCHEDULE: A1MonthlyScheduleRow[] = [
  { year: 2025, month: 1, monthShort: 'Jan', lastDay: 31, orders: 34, units: 44, grossCents: 642000, refundsCents: 11556, cogsCents: 362730, feesCents: 73830, shippingCents: 30816, overheadCents: 35952 },
  { year: 2025, month: 2, monthShort: 'Feb', lastDay: 28, orders: 36, units: 47, grossCents: 685000, refundsCents: 12330, cogsCents: 387025, feesCents: 78775, shippingCents: 32880, overheadCents: 38360 },
  { year: 2025, month: 3, monthShort: 'Mar', lastDay: 31, orders: 41, units: 53, grossCents: 778000, refundsCents: 14004, cogsCents: 439570, feesCents: 89470, shippingCents: 37344, overheadCents: 43568 },
  { year: 2025, month: 4, monthShort: 'Apr', lastDay: 30, orders: 43, units: 56, grossCents: 814000, refundsCents: 14652, cogsCents: 459910, feesCents: 93610, shippingCents: 39072, overheadCents: 45584 },
  { year: 2025, month: 5, monthShort: 'May', lastDay: 31, orders: 45, units: 58, grossCents: 849000, refundsCents: 15282, cogsCents: 479685, feesCents: 97635, shippingCents: 40752, overheadCents: 47544 },
  { year: 2025, month: 6, monthShort: 'Jun', lastDay: 30, orders: 47, units: 61, grossCents: 891000, refundsCents: 16038, cogsCents: 503415, feesCents: 102465, shippingCents: 42768, overheadCents: 49896 },
  { year: 2025, month: 7, monthShort: 'Jul', lastDay: 31, orders: 49, units: 63, grossCents: 923000, refundsCents: 16614, cogsCents: 521495, feesCents: 106145, shippingCents: 44304, overheadCents: 51688 },
  { year: 2025, month: 8, monthShort: 'Aug', lastDay: 31, orders: 55, units: 71, grossCents: 1038000, refundsCents: 18684, cogsCents: 586470, feesCents: 119370, shippingCents: 49824, overheadCents: 58128 },
  { year: 2025, month: 9, monthShort: 'Sep', lastDay: 30, orders: 53, units: 68, grossCents: 997000, refundsCents: 17946, cogsCents: 563305, feesCents: 114655, shippingCents: 47856, overheadCents: 55832 },
  { year: 2025, month: 10, monthShort: 'Oct', lastDay: 31, orders: 58, units: 75, grossCents: 1092000, refundsCents: 19656, cogsCents: 616980, feesCents: 125580, shippingCents: 52416, overheadCents: 61152 },
  { year: 2025, month: 11, monthShort: 'Nov', lastDay: 30, orders: 69, units: 89, grossCents: 1296000, refundsCents: 23328, cogsCents: 732240, feesCents: 149040, shippingCents: 62208, overheadCents: 72576 },
  { year: 2025, month: 12, monthShort: 'Dec', lastDay: 31, orders: 75, units: 98, grossCents: 1420000, refundsCents: 25560, cogsCents: 802300, feesCents: 163300, shippingCents: 68160, overheadCents: 79520 },
];

// Exact 12-Month Schedule from Sneaker_Clothing_Resale_PandL(P&L).csv (Jan 2026 - Dec 2026)
// Dec 2026 transactions are dated Dec 01 - Dec 07, 2026 (through current date).
const RESALE_2026_SCHEDULE: Resale2026MonthlyRow[] = [
  { month: 1, monthShort: 'Jan', lastDay: 31, salesCents: 10134533, inventoryCostCents: 6080720, feesCents: 1013453, shippingCents: 506727, marketingCents: 405381, packagingCents: 101345, storageRentCents: 50000, insuranceCents: 15000, softwareCents: 10000 },
  { month: 2, monthShort: 'Feb', lastDay: 28, salesCents: 10371004, inventoryCostCents: 6222602, feesCents: 1037100, shippingCents: 518550, marketingCents: 414840, packagingCents: 103710, storageRentCents: 50000, insuranceCents: 15000, softwareCents: 10000 },
  { month: 3, monthShort: 'Mar', lastDay: 31, salesCents: 10275666, inventoryCostCents: 6165400, feesCents: 1027567, shippingCents: 513783, marketingCents: 411027, packagingCents: 102757, storageRentCents: 50000, insuranceCents: 15000, softwareCents: 10000 },
  { month: 4, monthShort: 'Apr', lastDay: 30, salesCents: 10564308, inventoryCostCents: 6338585, feesCents: 1056431, shippingCents: 528215, marketingCents: 422572, packagingCents: 105643, storageRentCents: 50000, insuranceCents: 15000, softwareCents: 10000 },
  { month: 5, monthShort: 'May', lastDay: 31, salesCents: 10535293, inventoryCostCents: 6321176, feesCents: 1053529, shippingCents: 526765, marketingCents: 421412, packagingCents: 105353, storageRentCents: 50000, insuranceCents: 15000, softwareCents: 10000 },
  { month: 6, monthShort: 'Jun', lastDay: 30, salesCents: 10076569, inventoryCostCents: 6045941, feesCents: 1007657, shippingCents: 503828, marketingCents: 403063, packagingCents: 100766, storageRentCents: 50000, insuranceCents: 15000, softwareCents: 10000 },
  { month: 7, monthShort: 'Jul', lastDay: 31, salesCents: 10956134, inventoryCostCents: 6573680, feesCents: 1095613, shippingCents: 547807, marketingCents: 438245, packagingCents: 109561, storageRentCents: 50000, insuranceCents: 15000, softwareCents: 10000 },
  { month: 8, monthShort: 'Aug', lastDay: 31, salesCents: 11154624, inventoryCostCents: 6692774, feesCents: 1115462, shippingCents: 557731, marketingCents: 446185, packagingCents: 111546, storageRentCents: 50000, insuranceCents: 15000, softwareCents: 10000 },
  { month: 9, monthShort: 'Sep', lastDay: 30, salesCents: 10280934, inventoryCostCents: 6168560, feesCents: 1028093, shippingCents: 514047, marketingCents: 411237, packagingCents: 102809, storageRentCents: 50000, insuranceCents: 15000, softwareCents: 10000 },
  { month: 10, monthShort: 'Oct', lastDay: 31, salesCents: 10823664, inventoryCostCents: 6494198, feesCents: 1082366, shippingCents: 541183, marketingCents: 432947, packagingCents: 108237, storageRentCents: 50000, insuranceCents: 15000, softwareCents: 10000 },
  { month: 11, monthShort: 'Nov', lastDay: 30, salesCents: 10695309, inventoryCostCents: 6417185, feesCents: 1069531, shippingCents: 534765, marketingCents: 427812, packagingCents: 106953, storageRentCents: 50000, insuranceCents: 15000, softwareCents: 10000 },
  { month: 12, monthShort: 'Dec', lastDay: 7, salesCents: 10784879, inventoryCostCents: 6470927, feesCents: 1078488, shippingCents: 539244, marketingCents: 431395, packagingCents: 107849, storageRentCents: 50000, insuranceCents: 15000, softwareCents: 10000 },
];

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function makeDates(year: number, month: number, monthShort: string, day: number) {
  const mm = pad2(month);
  const dd = pad2(day);
  return {
    txDate: `${monthShort} ${dd}, ${year}`,
    isoDate: `${year}-${mm}-${dd}`,
    monthKey: `${year}-${mm}`,
  };
}

function buildReconciledLedger(): ReconciledLedgerEntry[] {
  const entries: ReconciledLedgerEntry[] = [];

  // 2024 Initial Capitalization & Equipment (Section 4 Cash Flow Bridge)
  entries.push({
    ...makeDates(2024, 1, 'Jan', 2),
    description: 'Owner Paid-In Capital Contribution (Initial Capitalization)',
    category: 'Owner Capital',
    amountCents: 1500000,
    status: 'Posted',
  });
  entries.push({
    ...makeDates(2024, 1, 'Jan', 5),
    description: 'Warehouse Racking, Scanners & Fulfillment Equipment (CapEx)',
    category: 'Equipment & CapEx',
    amountCents: -640000,
    status: 'Posted',
  });

  // 2024 & 2025 Monthly Operating Ledgers (Exact tie-out to Section 6 CSV schedules)
  const buildA1Year = (rows: A1MonthlyScheduleRow[]) => {
    for (const row of rows) {
      const ymCode = `${row.year}${pad2(row.month)}`;
      const batch1Cents = Math.floor(row.grossCents * 0.48);
      const batch2Cents = row.grossCents - batch1Cents;
      const ordersB1 = Math.floor(row.orders / 2);
      const ordersB2 = row.orders - ordersB1;

      entries.push({
        ...makeDates(row.year, row.month, row.monthShort, 8),
        description: `Wholesale Inventory Replenishment (COGS) — ${row.monthShort} ${row.year}`,
        category: 'Inventory / COGS',
        amountCents: -row.cogsCents,
        status: 'Posted',
      });

      entries.push({
        ...makeDates(row.year, row.month, row.monthShort, 15),
        description: `Amazon Marketplace Settlement AMZ-SET-${ymCode}-B1 (${ordersB1} Orders)`,
        category: 'Marketplace Settlement',
        amountCents: batch1Cents,
        status: 'Posted',
      });

      entries.push({
        ...makeDates(row.year, row.month, row.monthShort, 18),
        description: `Outbound Shipping & Double-Box Logistics (UPS/FedEx/USPS) — ${row.monthShort} ${row.year}`,
        category: 'Shipping & Fulfillment',
        amountCents: -row.shippingCents,
        status: 'Posted',
      });

      entries.push({
        ...makeDates(row.year, row.month, row.monthShort, 22),
        description: `Warehouse, Storage & Operating Overhead — ${row.monthShort} ${row.year}`,
        category: 'Warehouse & Overhead',
        amountCents: -row.overheadCents,
        status: 'Posted',
      });

      entries.push({
        ...makeDates(row.year, row.month, row.monthShort, 26),
        description: `Amazon Seller & Payment Processing Fees — ${row.monthShort} ${row.year}`,
        category: 'Marketplace Fees',
        amountCents: -row.feesCents,
        status: 'Posted',
      });

      entries.push({
        ...makeDates(row.year, row.month, row.monthShort, Math.min(28, row.lastDay)),
        description: `Customer Refunds & Returns Allowance — ${row.monthShort} ${row.year}`,
        category: 'Refunds & Returns',
        amountCents: -row.refundsCents,
        status: 'Posted',
      });

      entries.push({
        ...makeDates(row.year, row.month, row.monthShort, row.lastDay),
        description: `Amazon Marketplace Settlement AMZ-SET-${ymCode}-B2 (${ordersB2} Orders · ${row.units} Units Total)`,
        category: 'Marketplace Settlement',
        amountCents: batch2Cents,
        status: 'Posted',
      });
    }
  };

  buildA1Year(A1_2024_SCHEDULE);

  // 2024 Working Capital & Settlement Reserve Timing (Ties Dec 31, 2024 cash to exact $13,177.39)
  entries.push({
    ...makeDates(2024, 12, 'Dec', 31),
    description: 'Working Capital, Inventory Reserve & Settlement Timing Adjustment (FY 2024)',
    category: 'Working Capital & Reserves',
    amountCents: -551764,
    status: 'Posted',
  });

  buildA1Year(A1_2025_SCHEDULE);

  // 2025 Working Capital & Settlement Reserve Release (Ties Dec 31, 2025 cash to exact $36,637.52)
  entries.push({
    ...makeDates(2025, 12, 'Dec', 31),
    description: 'Net Working Capital & Marketplace Settlement Reserve Release (FY 2025)',
    category: 'Working Capital & Reserves',
    amountCents: 83863,
    status: 'Posted',
  });

  // 2026 Sneaker & Clothing Resale P&L Monthly Ledger (Jan 2026 - Dec 07, 2026)
  for (const row of RESALE_2026_SCHEDULE) {
    const isDec = row.month === 12;
    const ymCode = `2026${pad2(row.month)}`;
    const salesB1 = Math.floor(row.salesCents * 0.49);
    const salesB2 = row.salesCents - salesB1;

    // Schedule dates strictly on or before Dec 07, 2026 for December
    const dRent = isDec ? 1 : 1;
    const dIns = isDec ? 1 : 2;
    const dSoft = isDec ? 2 : 3;
    const dCogs = isDec ? 2 : 7;
    const dSales1 = isDec ? 3 : 14;
    const dShip = isDec ? 4 : 18;
    const dMktg = isDec ? 5 : 21;
    const dPack = isDec ? 5 : 24;
    const dFees = isDec ? 6 : 27;
    const dSales2 = isDec ? 7 : row.lastDay;

    entries.push({
      ...makeDates(2026, row.month, row.monthShort, dRent),
      description: `Storage / Warehouse Rent — ${row.monthShort} 2026`,
      category: 'Storage & Rent',
      amountCents: -row.storageRentCents,
      status: 'Posted',
    });

    entries.push({
      ...makeDates(2026, row.month, row.monthShort, dIns),
      description: `Commercial Business & Inventory Insurance — ${row.monthShort} 2026`,
      category: 'Insurance',
      amountCents: -row.insuranceCents,
      status: 'Posted',
    });

    entries.push({
      ...makeDates(2026, row.month, row.monthShort, dSoft),
      description: `E-Commerce Software & Inventory Subscriptions — ${row.monthShort} 2026`,
      category: 'Software & Subscriptions',
      amountCents: -row.softwareCents,
      status: 'Posted',
    });

    entries.push({
      ...makeDates(2026, row.month, row.monthShort, dCogs),
      description: `Wholesale Sneaker & Apparel Inventory Cost (COGS) — ${row.monthShort} 2026`,
      category: 'Inventory / COGS',
      amountCents: -row.inventoryCostCents,
      status: 'Posted',
    });

    entries.push({
      ...makeDates(2026, row.month, row.monthShort, dSales1),
      description: `Sneaker & Clothing Sales Settlement RESALE-${ymCode}-B1`,
      category: 'Marketplace Settlement',
      amountCents: salesB1,
      status: 'Posted',
    });

    entries.push({
      ...makeDates(2026, row.month, row.monthShort, dShip),
      description: `Shipping & Fulfillment Carrier Settlement — ${row.monthShort} 2026`,
      category: 'Shipping & Fulfillment',
      amountCents: -row.shippingCents,
      status: 'Posted',
    });

    entries.push({
      ...makeDates(2026, row.month, row.monthShort, dMktg),
      description: `Performance Marketing & Paid Media — ${row.monthShort} 2026`,
      category: 'Marketing',
      amountCents: -row.marketingCents,
      status: 'Posted',
    });

    entries.push({
      ...makeDates(2026, row.month, row.monthShort, dPack),
      description: `Packaging, Double-Box Cartons & Supplies — ${row.monthShort} 2026`,
      category: 'Packaging & Supplies',
      amountCents: -row.packagingCents,
      status: 'Posted',
    });

    entries.push({
      ...makeDates(2026, row.month, row.monthShort, dFees),
      description: `Marketplace & Payment Processing Fees — ${row.monthShort} 2026`,
      category: 'Marketplace Fees',
      amountCents: -row.feesCents,
      status: 'Posted',
    });

    entries.push({
      ...makeDates(2026, row.month, row.monthShort, dSales2),
      description: `Sneaker & Clothing Sales Settlement RESALE-${ymCode}-B2`,
      category: 'Marketplace Settlement',
      amountCents: salesB2,
      status: 'Posted',
    });
  }

  return entries;
}

export const RECONCILED_LEDGER_MARKER =
  'Owner Paid-In Capital Contribution (Initial Capitalization)';

export const LEGACY_STARTER_CHECKING_DESCRIPTIONS = [
  'Clover® Merchant Settlement Batch #8412',
  'Zelle® Payment from Harborview Retail LLC',
  'ADP® Bi-Weekly Payroll Debit',
  'Zelle® Supplier Payment – Pacific Packaging Co.',
];

export const RECONCILED_CHECKING_LEDGER: ReconciledLedgerEntry[] = buildReconciledLedger();

export const RECONCILED_CHECKING_BALANCE_CENTS: number = RECONCILED_CHECKING_LEDGER.reduce(
  (sum, entry) => sum + entry.amountCents,
  0
);

const MONTH_NAME_TO_NUM: Record<string, number> = {
  jan: 1,
  feb: 2,
  mar: 3,
  apr: 4,
  may: 5,
  jun: 6,
  jul: 7,
  aug: 8,
  sep: 9,
  oct: 10,
  nov: 11,
  dec: 12,
};

export function parseTxDateToIso(txDate: string): string {
  // Expected format: 'Dec 05, 2026' or 'Dec 5, 2026' or ISO '2026-12-05'
  if (/^\d{4}-\d{2}-\d{2}$/.test(txDate.trim())) {
    return txDate.trim();
  }
  const match = txDate.trim().match(/^([A-Za-z]{3})\s+(\d{1,2}),\s*(\d{4})$/);
  if (match) {
    const m = MONTH_NAME_TO_NUM[match[1].toLowerCase()];
    if (m) {
      return `${match[3]}-${pad2(m)}-${pad2(Number(match[2]))}`;
    }
  }
  const parsed = new Date(txDate);
  if (!Number.isNaN(parsed.getTime())) {
    return `${parsed.getFullYear()}-${pad2(parsed.getMonth() + 1)}-${pad2(parsed.getDate())}`;
  }
  return '2026-12-07';
}

export function getMonthKeyFromTxDate(txDate: string): string {
  return parseTxDateToIso(txDate).slice(0, 7);
}

export interface StatementMonthOption {
  monthKey: string; // '2024-01' .. '2026-12'
  label: string; // 'January 2024'
  shortLabel: string; // 'Jan 2024'
  year: number;
  month: number;
}

const FULL_MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

const SHORT_MONTH_NAMES = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

export const STATEMENT_MONTH_OPTIONS: StatementMonthOption[] = (() => {
  const list: StatementMonthOption[] = [];
  for (let year = 2024; year <= 2026; year++) {
    for (let month = 1; month <= 12; month++) {
      list.push({
        monthKey: `${year}-${pad2(month)}`,
        label: `${FULL_MONTH_NAMES[month - 1]} ${year}`,
        shortLabel: `${SHORT_MONTH_NAMES[month - 1]} ${year}`,
        year,
        month,
      });
    }
  }
  return list;
})();

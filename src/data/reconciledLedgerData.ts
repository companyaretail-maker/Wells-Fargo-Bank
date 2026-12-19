export interface ReconciledLedgerEntry {
  txDate: string; // e.g. 'Dec 10, 2026'
  isoDate: string; // e.g. '2026-12-10'
  monthKey: string; // e.g. '2026-12'
  description: string;
  category: string;
  amountCents: number;
  status: 'Posted';
}

export const ACCOUNT_OPEN_YEAR = 2026;
export const ACCOUNT_OPEN_MONTH = 1;
export const ACCOUNT_OPEN_DAY = 1;
export const ACCOUNT_OPEN_DATE_ISO = '2026-01-01';
export const ACCOUNT_OPEN_DATE_LABEL = 'Jan 1, 2026';
export const ACCOUNT_OPEN_MONTH_KEY = '2026-01';

export const MERCURY_DEPOSIT_CHECK_NUMBER = '4821';
export const MERCURY_DEPOSIT_DESCRIPTION = `Check Deposit — Mercury Bank (Check #${MERCURY_DEPOSIT_CHECK_NUMBER})`;
export const MERCURY_DEPOSIT_CENTS = 16386120; // $163,861.20

export function extractCheckNumber(description: string): string {
  const match = description.match(/Check\s*#(\d+)/i);
  return match ? match[1] : '';
}

export const RESALE_LEDGER_MARKER =
  'Shopify Payments Deposit — Jan 2026 A1RetailCompany.com Tech Fleece & Caps';

export const LEGACY_RESALE_SEED_DESCRIPTIONS = [
  'Check Deposit — Mercury Bank',
  'Nike Wholesale Direct — Dunk Low & Air Force 1 Inventory Order #NK-4418',
  'StockX Marketplace Payout — Air Jordan 1 Retro High OG & Jordan 4 Sales',
  'New Era Cap Co. Wholesale — 59FIFTY Fitted & 9FORTY Caps Restock',
  'Shopify Payments Deposit — Nike Sneakers, Tech Fleece & New Era Hats',
  'Nike.com Business Order — Nike Sportswear Tech Fleece Hoodies & Joggers',
  'GOAT App Payout #GT-9102 — Air Jordan 11 & Nike Dunk Sneaker Resales',
  'UPS & USPS Shipping Labels — Double-Box Sneaker & New Era Hat Orders',
  'eBay Authenticity Guarantee Payout — Jordan Retros & New Era Fitted Hats',
  'Jordan Brand Distributor Purchase — Jordan Retro 3 & Nike Apparel Pack',
  'Amazon Storefront Settlement — Nike Clothing & New Era Caps Online Sales',
  'Uline Packaging & Supplies — Sneaker Shipping Cartons & Hat Boxes',
  'Shopify Payments Settlement — Jordan Sneakers, Nike Fleece & New Era Caps',
  'StockX Reseller Payout — Air Jordan 4 Military Blue & Retro 1 OG',
  'Pirate Ship / USPS Priority Labels — Sneaker & Cap Reship Orders',
  'Shopify Payments Deposit — Nike Tech Fleece Set & New Era Fitteds',
  'GOAT App Payout #GT-9102 — Air Jordan 11 Gratitude & Dunk Low Sale',
  'eBay Authenticity Guarantee Payout — Jordan 1 Low & New Era 59FIFTY',
  'Amazon Storefront Payout — Nike Club Fleece & New Era Snapback Sales',
  'StockX Reseller Payout — Nike Dunk Low Panda & SB Dunk Sale',
  'GOAT App Payout #GT-9248 — Air Jordan 5 Retro & Nike Tech Fleece',
  'Shopify Payments Settlement — Online Sneaker, Nike Apparel & Cap Sales',
  'eBay Authenticity Guarantee Payout — Air Jordan 12 & New Era 59FIFTY',
  'A1RetailCompany.com Deposit — Nike Tech Fleece & New Era Fitted Sales',
  'A1RetailCompany.com Deposit — Jordan 1 Low & New Era 59FIFTY Orders',
  'A1RetailCompany.com Deposit — Dec 2026 Tech Fleece & Fitted Cap Orders',
  'A1RetailCompany.com Deposit — Dec 2026 Jordan Retro & Apparel Checkout',
  ...['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov'].flatMap(
    (m) => [
      `A1RetailCompany.com Deposit — ${m} 2026 Nike Tech Fleece & Apparel`,
      `StockX Marketplace Payout — ${m} 2026 Verified Sneaker Sales`,
    ]
  ),
];

interface MonthlyResalePlan {
  month: number;
  shortName: string;
  monthKey: string;
  d1WebsiteA: number; // Personal website Jordan & Dunk batch (cents)
  d2WebsiteB: number; // Personal website Nike Tech Fleece & apparel (cents)
  d3WebsiteC: number; // Personal website New Era fitteds & caps (cents)
  d4WebsiteD: number; // Personal website mid/late-month Jordan Retro checkout (cents)
  d5StockX: number; // StockX / GOAT marketplace payout (cents)
  w1Sneakers: number; // Nike SNKRS / Jordan restock (negative cents)
  w2Apparel: number; // Nike.com Tech Fleece & sportswear (negative cents)
  w3Hats: number; // New Era Cap Co. 59FIFTY/9FORTY lot (negative cents)
  w4RetailPickup: number; // Foot Locker / Champs bulk pickup (negative cents)
  w5Shipping: number; // Pirate Ship / UPS shipping (negative cents)
  w6Packaging: number; // Uline double-wall cartons & mailers (negative cents)
  sneakerTheme: string;
  capTheme: string;
}

// Jan–Nov 2026 monthly plans (plus Dec 1–17 below) calibrated so:
// - 2026 operational deposits average exactly $15,000.00/month ($180,000.00 total), mostly via A1RetailCompany.com
// - Monthly withdrawals range between ~$3,540 and ~$5,780 (~$4,691/month average) with realistic cents
const MONTHLY_2026_PLANS: MonthlyResalePlan[] = [
  {
    month: 1,
    shortName: 'Jan',
    monthKey: '2026-01',
    d1WebsiteA: 312000,
    d2WebsiteB: 284000,
    d3WebsiteC: 219000,
    d4WebsiteD: 345000,
    d5StockX: 265000,
    w1Sneakers: -138427,
    w2Apparel: -81264,
    w3Hats: -46819,
    w4RetailPickup: -69253,
    w5Shipping: -21846,
    w6Packaging: -10438,
    sneakerTheme: 'Jordan & Dunk Launch Batch',
    capTheme: 'MLB 59FIFTY Fitteds',
  },
  {
    month: 2,
    shortName: 'Feb',
    monthKey: '2026-02',
    d1WebsiteA: 328000,
    d2WebsiteB: 291000,
    d3WebsiteC: 234000,
    d4WebsiteD: 361000,
    d5StockX: 254000,
    w1Sneakers: -154862,
    w2Apparel: -91438,
    w3Hats: -52471,
    w4RetailPickup: -77629,
    w5Shipping: -24184,
    w6Packaging: -11459,
    sneakerTheme: 'All-Star Jordan 4 & Dunk Drops',
    capTheme: 'NBA All-Star New Era Caps',
  },
  {
    month: 3,
    shortName: 'Mar',
    monthKey: '2026-03',
    d1WebsiteA: 341000,
    d2WebsiteB: 298000,
    d3WebsiteC: 242000,
    d4WebsiteD: 372000,
    d5StockX: 259000,
    w1Sneakers: -172418,
    w2Apparel: -101874,
    w3Hats: -58342,
    w4RetailPickup: -86195,
    w5Shipping: -26913,
    w6Packaging: -12367,
    sneakerTheme: 'Air Max & Jordan 3 Restock',
    capTheme: 'Spring Training 59FIFTY Pack',
  },
  {
    month: 4,
    shortName: 'Apr',
    monthKey: '2026-04',
    d1WebsiteA: 326000,
    d2WebsiteB: 289000,
    d3WebsiteC: 238000,
    d4WebsiteD: 359000,
    d5StockX: 277000,
    w1Sneakers: -161294,
    w2Apparel: -95216,
    w3Hats: -54837,
    w4RetailPickup: -80462,
    w5Shipping: -25418,
    w6Packaging: -11849,
    sneakerTheme: 'Jordan 11 Low & SB Dunk Orders',
    capTheme: 'Opening Day New Era Fitteds',
  },
  {
    month: 5,
    shortName: 'May',
    monthKey: '2026-05',
    d1WebsiteA: 349000,
    d2WebsiteB: 302000,
    d3WebsiteC: 241000,
    d4WebsiteD: 378000,
    d5StockX: 264000,
    w1Sneakers: -193482,
    w2Apparel: -114629,
    w3Hats: -65148,
    w4RetailPickup: -96837,
    w5Shipping: -30142,
    w6Packaging: -13895,
    sneakerTheme: 'Air Jordan 4 Military & Dunk Pairs',
    capTheme: 'City Connect 9FORTY & 59FIFTY',
  },
  {
    month: 6,
    shortName: 'Jun',
    monthKey: '2026-06',
    d1WebsiteA: 318000,
    d2WebsiteB: 282000,
    d3WebsiteC: 226000,
    d4WebsiteD: 354000,
    d5StockX: 272000,
    w1Sneakers: -146173,
    w2Apparel: -86452,
    w3Hats: -49281,
    w4RetailPickup: -73416,
    w5Shipping: -22934,
    w6Packaging: -10827,
    sneakerTheme: 'Summer Jordan 1 Low & AF1 Releases',
    capTheme: 'Mariners & Yankees 59FIFTY Lot',
  },
  {
    month: 7,
    shortName: 'Jul',
    monthKey: '2026-07',
    d1WebsiteA: 352000,
    d2WebsiteB: 304000,
    d3WebsiteC: 248000,
    d4WebsiteD: 381000,
    d5StockX: 263000,
    w1Sneakers: -204163,
    w2Apparel: -120841,
    w3Hats: -68724,
    w4RetailPickup: -102186,
    w5Shipping: -31649,
    w6Packaging: -14572,
    sneakerTheme: 'Mid-Summer Jordan 5 & Dunk Drops',
    capTheme: 'Midsummer Classic New Era Caps',
  },
  {
    month: 8,
    shortName: 'Aug',
    monthKey: '2026-08',
    d1WebsiteA: 364000,
    d2WebsiteB: 315000,
    d3WebsiteC: 259000,
    d4WebsiteD: 389000,
    d5StockX: 265000,
    w1Sneakers: -217834,
    w2Apparel: -128947,
    w3Hats: -73182,
    w4RetailPickup: -108914,
    w5Shipping: -33628,
    w6Packaging: -15563,
    sneakerTheme: 'Back-to-School Jordan & Fleece Drop',
    capTheme: 'NFL Sideline & MLB 59FIFTY Pack',
  },
  {
    month: 9,
    shortName: 'Sep',
    monthKey: '2026-09',
    d1WebsiteA: 314000,
    d2WebsiteB: 286000,
    d3WebsiteC: 229000,
    d4WebsiteD: 352000,
    d5StockX: 265000,
    w1Sneakers: -133148,
    w2Apparel: -78629,
    w3Hats: -44916,
    w4RetailPickup: -66783,
    w5Shipping: -20854,
    w6Packaging: -9817,
    sneakerTheme: 'Fall Jordan 12 & Nike Club Fleece',
    capTheme: 'Postseason New Era Fitteds',
  },
  {
    month: 10,
    shortName: 'Oct',
    monthKey: '2026-10',
    d1WebsiteA: 343000,
    d2WebsiteB: 299000,
    d3WebsiteC: 244000,
    d4WebsiteD: 371000,
    d5StockX: 264000,
    w1Sneakers: -181629,
    w2Apparel: -107483,
    w3Hats: -61274,
    w4RetailPickup: -91046,
    w5Shipping: -28419,
    w6Packaging: -13268,
    sneakerTheme: 'Halloween Dunk & Jordan 4 Orders',
    capTheme: 'World Series 59FIFTY Fitteds',
  },
  {
    month: 11,
    shortName: 'Nov',
    monthKey: '2026-11',
    d1WebsiteA: 358000,
    d2WebsiteB: 309000,
    d3WebsiteC: 251000,
    d4WebsiteD: 384000,
    d5StockX: 259000,
    w1Sneakers: -211274,
    w2Apparel: -125168,
    w3Hats: -71039,
    w4RetailPickup: -105842,
    w5Shipping: -32691,
    w6Packaging: -15123,
    sneakerTheme: 'Black Friday Jordan & Tech Fleece',
    capTheme: 'Holiday New Era 59FIFTY Caps',
  },
];

function buildJanToNov2026Entries(): ReconciledLedgerEntry[] {
  const entries: ReconciledLedgerEntry[] = [];
  for (const plan of MONTHLY_2026_PLANS) {
    const mStr = String(plan.month).padStart(2, '0');
    const makeDate = (day: number) => ({
      txDate: `${plan.shortName} ${String(day).padStart(2, '0')}, 2026`,
      isoDate: `2026-${mStr}-${String(day).padStart(2, '0')}`,
      monthKey: plan.monthKey,
    });

    // Add realistic non-zero cents to every deposit while preserving exact monthly total
    const mIdx = plan.month;
    const c1 = ((mIdx * 17 + 13) % 89) + 11; // 11..99
    const c2 = ((mIdx * 23 + 31) % 89) + 11;
    const c3 = ((mIdx * 29 + 47) % 89) + 11;
    const cSq = ((mIdx * 37 + 19) % 89) + 11;
    const cAmz = ((mIdx * 41 + 29) % 89) + 11;
    const c3rd = ((mIdx * 43 + 53) % 89) + 11;

    const baseSquare = Math.round((plan.d5StockX * 0.36) / 100) * 100;
    const baseAmazon = Math.round((plan.d5StockX * 0.34) / 100) * 100;
    const baseThird = plan.d5StockX - baseSquare - baseAmazon;

    let d1Amount = plan.d1WebsiteA + c1;
    const d2Amount = plan.d2WebsiteB + c2;
    const d3Amount = plan.d3WebsiteC + c3;
    const squareCents = baseSquare + cSq;
    const amazonCents = baseAmazon + cAmz;
    const thirdChannelCents = baseThird + c3rd;

    const addedCents = c1 + c2 + c3 + cSq + cAmz + c3rd;
    let d4Amount = plan.d4WebsiteD - addedCents;
    if (d4Amount % 100 === 0) {
      d4Amount -= 17;
      d1Amount += 17;
    }
    const useStockXThisMonth = plan.month === 1 || plan.month === 5 || plan.month === 9;

    entries.push(
      {
        ...makeDate(3),
        description: `Nike SNKRS Restock — ${plan.shortName} 2026 Air Jordan & Dunk Lot`,
        category: 'Reseller Inventory',
        amountCents: plan.w1Sneakers,
        status: 'Posted',
      },
      {
        ...makeDate(5),
        description: `A1RetailCompany.com Deposit — ${plan.shortName} 2026 ${plan.sneakerTheme}`,
        category: 'Personal Website Sales',
        amountCents: d1Amount,
        status: 'Posted',
      },
      {
        ...makeDate(8),
        description: `Nike.com Apparel Order — ${plan.shortName} 2026 Tech Fleece & Joggers`,
        category: 'Reseller Inventory',
        amountCents: plan.w2Apparel,
        status: 'Posted',
      },
      {
        ...makeDate(10),
        description: `New Era Cap Co. Direct — ${plan.shortName} 2026 ${plan.capTheme}`,
        category: 'Reseller Inventory',
        amountCents: plan.w3Hats,
        status: 'Posted',
      },
      {
        ...makeDate(12),
        description: `Shopify Payments Deposit — ${plan.shortName} 2026 A1RetailCompany.com Tech Fleece & Caps`,
        category: 'Shopify Online Sales',
        amountCents: d2Amount,
        status: 'Posted',
      },
      {
        ...makeDate(14),
        description: `Square Online & POS Deposit — ${plan.shortName} 2026 Sneaker & Hat Sales`,
        category: 'Square Sales',
        amountCents: squareCents,
        status: 'Posted',
      },
      {
        ...makeDate(15),
        description: `Foot Locker / Champs Pickup — ${plan.shortName} 2026 Jordan Retro Lot`,
        category: 'Reseller Inventory',
        amountCents: plan.w4RetailPickup,
        status: 'Posted',
      },
      {
        ...makeDate(17),
        description: `A1RetailCompany.com Deposit — ${plan.shortName} 2026 ${plan.capTheme}`,
        category: 'Personal Website Sales',
        amountCents: d3Amount,
        status: 'Posted',
      },
      {
        ...makeDate(19),
        description: `Amazon Storefront Settlement — ${plan.shortName} 2026 Nike Apparel & Fitted Caps`,
        category: 'Amazon Marketplace',
        amountCents: amazonCents,
        status: 'Posted',
      },
      {
        ...makeDate(20),
        description: `Pirate Ship / UPS Ground — ${plan.shortName} 2026 Website Fulfillment`,
        category: 'Shipping & Fulfillment',
        amountCents: plan.w5Shipping,
        status: 'Posted',
      },
      {
        ...makeDate(22),
        description: useStockXThisMonth
          ? `StockX Marketplace Payout — ${plan.shortName} 2026 Verified Jordan Sales`
          : `eBay Authenticity Guarantee Payout — ${plan.shortName} 2026 Jordan & Nike Sales`,
        category: useStockXThisMonth ? 'Marketplace Payout' : 'eBay Marketplace',
        amountCents: thirdChannelCents,
        status: 'Posted',
      },
      {
        ...makeDate(25),
        description: `Uline Packaging Supplies — ${plan.shortName} 2026 Sneaker & Hat Cartons`,
        category: 'Packaging & Supplies',
        amountCents: plan.w6Packaging,
        status: 'Posted',
      },
      {
        ...makeDate(27),
        description: `A1RetailCompany.com Deposit — ${plan.shortName} 2026 Late-Month Website Checkout`,
        category: 'Personal Website Sales',
        amountCents: d4Amount,
        status: 'Posted',
      }
    );
  }
  return entries;
}

const EARLY_DEC_2026_ENTRIES: ReconciledLedgerEntry[] = [
  {
    txDate: 'Dec 02, 2026',
    isoDate: '2026-12-02',
    monthKey: '2026-12',
    description: 'Nike SNKRS Restock — Dec 2026 Air Jordan 11 & Dunk Low Lot',
    category: 'Reseller Inventory',
    amountCents: -148237,
    status: 'Posted',
  },
  {
    txDate: 'Dec 03, 2026',
    isoDate: '2026-12-03',
    monthKey: '2026-12',
    description: 'A1RetailCompany.com Deposit — Dec 2026 Cyber Week Sneaker Orders',
    category: 'Personal Website Sales',
    amountCents: 384027,
    status: 'Posted',
  },
  {
    txDate: 'Dec 04, 2026',
    isoDate: '2026-12-04',
    monthKey: '2026-12',
    description: 'Square Online & POS Deposit — Dec 2026 Sneaker & Fitted Cap Sales',
    category: 'Square Sales',
    amountCents: 112064,
    status: 'Posted',
  },
  {
    txDate: 'Dec 05, 2026',
    isoDate: '2026-12-05',
    monthKey: '2026-12',
    description: 'Nike.com Apparel & New Era Direct — Dec 2026 Holiday Stock',
    category: 'Reseller Inventory',
    amountCents: -119468,
    status: 'Posted',
  },
  {
    txDate: 'Dec 06, 2026',
    isoDate: '2026-12-06',
    monthKey: '2026-12',
    description: 'Shopify Payments Deposit — Dec 2026 A1RetailCompany.com Tech Fleece & Caps',
    category: 'Shopify Online Sales',
    amountCents: 299695,
    status: 'Posted',
  },
  {
    txDate: 'Dec 07, 2026',
    isoDate: '2026-12-07',
    monthKey: '2026-12',
    description: 'Amazon Storefront Settlement — Dec 2026 Nike Apparel & New Era Hats',
    category: 'Amazon Marketplace',
    amountCents: 94019,
    status: 'Posted',
  },
  {
    txDate: 'Dec 08, 2026',
    isoDate: '2026-12-08',
    monthKey: '2026-12',
    description: 'Foot Locker Bulk Pickup & UPS Labels — Dec 2026 Early Fulfillment',
    category: 'Reseller Inventory',
    amountCents: -74382,
    status: 'Posted',
  },
  {
    txDate: 'Dec 09, 2026',
    isoDate: '2026-12-09',
    monthKey: '2026-12',
    description: 'A1RetailCompany.com Deposit — Dec 2026 Jordan Retro & Website Checkout',
    category: 'Personal Website Sales',
    amountCents: 190043,
    status: 'Posted',
  },
];

export const INITIAL_CHECKING_LEDGER: ReconciledLedgerEntry[] = [
  ...buildJanToNov2026Entries(),
  ...EARLY_DEC_2026_ENTRIES,
  {
    txDate: 'Dec 10, 2026',
    isoDate: '2026-12-10',
    monthKey: '2026-12',
    description: MERCURY_DEPOSIT_DESCRIPTION,
    category: 'Check Deposit',
    amountCents: MERCURY_DEPOSIT_CENTS,
    status: 'Posted',
  },
  {
    txDate: 'Dec 10, 2026',
    isoDate: '2026-12-10',
    monthKey: '2026-12',
    description: 'Nike SNKRS Purchase — Air Jordan 4 Retro & Dunk Low Pairs (2)',
    category: 'Reseller Inventory',
    amountCents: -41547,
    status: 'Posted',
  },
  {
    txDate: 'Dec 11, 2026',
    isoDate: '2026-12-11',
    monthKey: '2026-12',
    description: 'New Era Cap Co. — 59FIFTY Fitted & 9FORTY MLB/NBA Hats (6 Caps)',
    category: 'Reseller Inventory',
    amountCents: -21450,
    status: 'Posted',
  },
  {
    txDate: 'Dec 11, 2026',
    isoDate: '2026-12-11',
    monthKey: '2026-12',
    description: 'A1RetailCompany.com Deposit — Air Jordan 4 & Nike Dunk Online Orders',
    category: 'Personal Website Sales',
    amountCents: 61840,
    status: 'Posted',
  },
  {
    txDate: 'Dec 12, 2026',
    isoDate: '2026-12-12',
    monthKey: '2026-12',
    description: 'Pirate Ship / USPS Priority Labels — Website Order Fulfillment',
    category: 'Shipping & Fulfillment',
    amountCents: -4680,
    status: 'Posted',
  },
  {
    txDate: 'Dec 12, 2026',
    isoDate: '2026-12-12',
    monthKey: '2026-12',
    description: 'Shopify Payments Deposit — A1RetailCompany.com Tech Fleece & Fitteds',
    category: 'Shopify Online Sales',
    amountCents: 48537,
    status: 'Posted',
  },
  {
    txDate: 'Dec 13, 2026',
    isoDate: '2026-12-13',
    monthKey: '2026-12',
    description: 'Nike.com Order — Nike Sportswear Tech Fleece Hoodies & Joggers',
    category: 'Reseller Inventory',
    amountCents: -36829,
    status: 'Posted',
  },
  {
    txDate: 'Dec 13, 2026',
    isoDate: '2026-12-13',
    monthKey: '2026-12',
    description: 'A1RetailCompany.com Deposit — Air Jordan 11 & Nike Apparel Checkout',
    category: 'Personal Website Sales',
    amountCents: 54260,
    status: 'Posted',
  },
  {
    txDate: 'Dec 14, 2026',
    isoDate: '2026-12-14',
    monthKey: '2026-12',
    description: "Foot Locker Resell Pickup — Air Jordan 3 Retro & Air Force 1 '07",
    category: 'Reseller Inventory',
    amountCents: -39064,
    status: 'Posted',
  },
  {
    txDate: 'Dec 14, 2026',
    isoDate: '2026-12-14',
    monthKey: '2026-12',
    description: 'eBay Authenticity Guarantee Payout — Jordan 1 Low & New Era 59FIFTY Sales',
    category: 'eBay Marketplace',
    amountCents: 46275,
    status: 'Posted',
  },
  {
    txDate: 'Dec 15, 2026',
    isoDate: '2026-12-15',
    monthKey: '2026-12',
    description: 'Uline Packaging Supplies — Double-Wall Sneaker & Hat Mailers',
    category: 'Packaging & Supplies',
    amountCents: -6840,
    status: 'Posted',
  },
  {
    txDate: 'Dec 15, 2026',
    isoDate: '2026-12-15',
    monthKey: '2026-12',
    description: 'StockX Reseller Payout — Air Jordan 1 Retro High OG Sale',
    category: 'Marketplace Payout',
    amountCents: 39420,
    status: 'Posted',
  },
  {
    txDate: 'Dec 16, 2026',
    isoDate: '2026-12-16',
    monthKey: '2026-12',
    description: 'Lids / New Era Direct — Seattle Mariners & Bulls 59FIFTY Fitteds',
    category: 'Reseller Inventory',
    amountCents: -17819,
    status: 'Posted',
  },
  {
    txDate: 'Dec 16, 2026',
    isoDate: '2026-12-16',
    monthKey: '2026-12',
    description: 'A1RetailCompany.com Deposit — Nike Dunk Low Panda & Apparel Sales',
    category: 'Personal Website Sales',
    amountCents: 52890,
    status: 'Posted',
  },
  {
    txDate: 'Dec 17, 2026',
    isoDate: '2026-12-17',
    monthKey: '2026-12',
    description: 'Champs Sports Purchase — Nike Sportswear Fleece & Jordan Tees',
    category: 'Reseller Inventory',
    amountCents: -24550,
    status: 'Posted',
  },
  {
    txDate: 'Dec 17, 2026',
    isoDate: '2026-12-17',
    monthKey: '2026-12',
    description: 'UPS Ground Shipping — Insured Sneaker Double-Box Labels',
    category: 'Shipping & Fulfillment',
    amountCents: -5215,
    status: 'Posted',
  },
  {
    txDate: 'Dec 17, 2026',
    isoDate: '2026-12-17',
    monthKey: '2026-12',
    description: 'A1RetailCompany.com Deposit — Air Jordan 5 Retro, Nike Fleece & Caps',
    category: 'Personal Website Sales',
    amountCents: 68930,
    status: 'Posted',
  },
];

export const INITIAL_CHECKING_BALANCE_CENTS = INITIAL_CHECKING_LEDGER.reduce(
  (sum, entry) => sum + entry.amountCents,
  0
);

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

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

export const FULL_MONTH_NAMES = [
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

export const SHORT_MONTH_NAMES = [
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

export function parseTxDateToIso(txDate: string): string {
  const trimmed = txDate.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    return trimmed;
  }
  const match = trimmed.match(/^([A-Za-z]{3})\s+(\d{1,2}),\s*(\d{4})$/);
  if (match) {
    const m = MONTH_NAME_TO_NUM[match[1].toLowerCase()];
    if (m) {
      return `${match[3]}-${pad2(m)}-${pad2(Number(match[2]))}`;
    }
  }
  const parsed = new Date(trimmed);
  if (!Number.isNaN(parsed.getTime())) {
    return `${parsed.getFullYear()}-${pad2(parsed.getMonth() + 1)}-${pad2(parsed.getDate())}`;
  }
  return ACCOUNT_OPEN_DATE_ISO;
}

export function getMonthKeyFromTxDate(txDate: string): string {
  return parseTxDateToIso(txDate).slice(0, 7);
}

export interface StatementMonthOption {
  monthKey: string; // '2026-12' .. current 'YYYY-MM'
  label: string; // 'December 2026'
  shortLabel: string; // 'Dec 2026'
  year: number;
  month: number;
}

export function getCurrentMonthKey(referenceDate: Date = new Date()): string {
  const refYear = referenceDate.getFullYear();
  const refMonth = referenceDate.getMonth() + 1;
  if (
    refYear < ACCOUNT_OPEN_YEAR ||
    (refYear === ACCOUNT_OPEN_YEAR && refMonth < ACCOUNT_OPEN_MONTH)
  ) {
    return ACCOUNT_OPEN_MONTH_KEY;
  }
  return `${refYear}-${pad2(refMonth)}`;
}

export function getStatementMonthOptions(
  referenceDate: Date = new Date()
): StatementMonthOption[] {
  const endKey = getCurrentMonthKey(referenceDate);
  const [endYear, endMonth] = endKey.split('-').map(Number);

  const list: StatementMonthOption[] = [];
  let y = ACCOUNT_OPEN_YEAR;
  let m = ACCOUNT_OPEN_MONTH;

  while (y < endYear || (y === endYear && m <= endMonth)) {
    list.push({
      monthKey: `${y}-${pad2(m)}`,
      label: `${FULL_MONTH_NAMES[m - 1]} ${y}`,
      shortLabel: `${SHORT_MONTH_NAMES[m - 1]} ${y}`,
      year: y,
      month: m,
    });
    m += 1;
    if (m > 12) {
      m = 1;
      y += 1;
    }
  }

  return list;
}

export function formatLongDateLabel(referenceDate: Date = new Date()): string {
  return `${FULL_MONTH_NAMES[referenceDate.getMonth()]} ${referenceDate.getDate()}, ${referenceDate.getFullYear()}`;
}

export function formatShortDateLabel(referenceDate: Date = new Date()): string {
  return `${SHORT_MONTH_NAMES[referenceDate.getMonth()]} ${pad2(referenceDate.getDate())}, ${referenceDate.getFullYear()}`;
}

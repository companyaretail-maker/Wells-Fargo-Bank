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

// Unique marker for the expanded V2 ledger (10–15 deposits, 5–10 withdrawals per month,
// distinct monthly buyouts, checks, online transfers, and ATM deposits/withdrawals w/ locations).
export const RESALE_LEDGER_MARKER =
  'a1sneakersco.onhercules.app Settlement — Jan 03 Nike Dunk Low & Jordan 1 Launch';

// Prior V0 exact descriptions from earlier seed iterations
export const LEGACY_RESALE_SEED_DESCRIPTIONS = [
  'Check Deposit — Mercury Bank',
  MERCURY_DEPOSIT_DESCRIPTION,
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
  // Prior V1 Dec 10–17 seeded rows
  'Nike SNKRS Purchase — Air Jordan 4 Retro & Dunk Low Pairs (2)',
  'New Era Cap Co. — 59FIFTY Fitted & 9FORTY MLB/NBA Hats (6 Caps)',
  'A1RetailCompany.com Deposit — Air Jordan 4 & Nike Dunk Online Orders',
  'Pirate Ship / USPS Priority Labels — Website Order Fulfillment',
  'Shopify Payments Deposit — A1RetailCompany.com Tech Fleece & Fitteds',
  'Nike.com Order — Nike Sportswear Tech Fleece Hoodies & Joggers',
  'A1RetailCompany.com Deposit — Air Jordan 11 & Nike Apparel Checkout',
  "Foot Locker Resell Pickup — Air Jordan 3 Retro & Air Force 1 '07",
  'eBay Authenticity Guarantee Payout — Jordan 1 Low & New Era 59FIFTY Sales',
  'Uline Packaging Supplies — Double-Wall Sneaker & Hat Mailers',
  'StockX Reseller Payout — Air Jordan 1 Retro High OG Sale',
  'Lids / New Era Direct — Seattle Mariners & Bulls 59FIFTY Fitteds',
  'A1RetailCompany.com Deposit — Nike Dunk Low Panda & Apparel Sales',
  'Champs Sports Purchase — Nike Sportswear Fleece & Jordan Tees',
  'UPS Ground Shipping — Insured Sneaker Double-Box Labels',
  'A1RetailCompany.com Deposit — Air Jordan 5 Retro, Nike Fleece & Caps',
  // Prior V1 Early Dec rows
  'Nike SNKRS Restock — Dec 2026 Air Jordan 11 & Dunk Low Lot',
  'A1RetailCompany.com Deposit — Dec 2026 Cyber Week Sneaker Orders',
  'Square Online & POS Deposit — Dec 2026 Sneaker & Fitted Cap Sales',
  'Nike.com Apparel & New Era Direct — Dec 2026 Holiday Stock',
  'Shopify Payments Deposit — Dec 2026 A1RetailCompany.com Tech Fleece & Caps',
  'Amazon Storefront Settlement — Dec 2026 Nike Apparel & New Era Hats',
  'Foot Locker Bulk Pickup & UPS Labels — Dec 2026 Early Fulfillment',
  'A1RetailCompany.com Deposit — Dec 2026 Jordan Retro & Website Checkout',
  ...['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov'].flatMap(
    (m) => [
      `A1RetailCompany.com Deposit — ${m} 2026 Nike Tech Fleece & Apparel`,
      `StockX Marketplace Payout — ${m} 2026 Verified Sneaker Sales`,
    ]
  ),
];

const LEGACY_V1_DESCRIPTION_SET = new Set(LEGACY_RESALE_SEED_DESCRIPTIONS);

const LEGACY_V1_MONTHLY_PATTERNS: RegExp[] = [
  /^Nike SNKRS Restock — (Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov) 2026 Air Jordan & Dunk Lot$/,
  /^A1RetailCompany\.com Deposit — (Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov) 2026 /,
  /^Nike\.com Apparel Order — (Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov) 2026 Tech Fleece & Joggers$/,
  /^New Era Cap Co\. Direct — (Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov) 2026 /,
  /^Shopify Payments Deposit — (Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov) 2026 A1RetailCompany\.com Tech Fleece & Caps$/,
  /^Square Online & POS Deposit — (Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov) 2026 Sneaker & Hat Sales$/,
  /^Foot Locker \/ Champs Pickup — (Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov) 2026 Jordan Retro Lot$/,
  /^Amazon Storefront Settlement — (Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov) 2026 Nike Apparel & Fitted Caps$/,
  /^Pirate Ship \/ UPS Ground — (Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov) 2026 Website Fulfillment$/,
  /^StockX Marketplace Payout — (Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov) 2026 Verified Jordan Sales$/,
  /^eBay Authenticity Guarantee Payout — (Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov) 2026 Jordan & Nike Sales$/,
  /^Uline Packaging Supplies — (Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov) 2026 Sneaker & Hat Cartons$/,
];

export function isLegacySeededDescription(description: string): boolean {
  if (LEGACY_V1_DESCRIPTION_SET.has(description)) return true;
  if (/\(Dec 25, \d{4}\)$/.test(description)) return true;
  if (/^A1RetailCompany\.com Settlement — /i.test(description)) return true;
  return LEGACY_V1_MONTHLY_PATTERNS.some((re) => re.test(description));
}

type RawTxTuple = [day: number, description: string, category: string, amountCents: number];

const MONTH_SHORT_2026 = [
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

function buildMonthEntries(
  month: number,
  targetOpsDepositCents: number,
  rows: RawTxTuple[],
  depositBounds?: { minCents: number; maxCents: number }
): ReconciledLedgerEntry[] {
  const shortName = MONTH_SHORT_2026[month - 1];
  const mStr = String(month).padStart(2, '0');
  const monthKey = `2026-${mStr}`;

  // Calibrate the largest non-Mercury operational deposit so every month adds up exactly to targetOpsDepositCents
  // while guaranteeing non-zero cents on every single row.
  const entries: ReconciledLedgerEntry[] = rows.map(([day, description, category, amountCents]) => {
    const dStr = String(day).padStart(2, '0');
    const uniqueDescription = /^ATM Cash (Deposit|Withdrawal) — /i.test(description)
      ? `${description} (ATM #WA-${mStr}${dStr})`
      : description;
    return {
      txDate: `${shortName} ${dStr}, 2026`,
      isoDate: `2026-${mStr}-${dStr}`,
      monthKey,
      description: uniqueDescription,
      category,
      amountCents,
      status: 'Posted',
    };
  });

  // Distribute operating deposits across a natural mix of lower ($300s–$900s) and
  // higher ($1,000s–$2,300s) amounts while preserving relative ordering (smaller
  // ATM/Square payouts lower, larger launches higher), non-zero cents, and exact
  // monthly deposit totals.
  const allOpsDepositIndices = entries
    .map((e, i) => ({ e, i }))
    .filter(({ e }) => e.amountCents > 0 && e.description !== MERCURY_DEPOSIT_DESCRIPTION);

  if (allOpsDepositIndices.length > 0) {
    const count = allOpsDepositIndices.length;
    const mean = targetOpsDepositCents / count;
    // Order by raw deposit value (tie-break by entry index) so relative ordering stays natural
    const ordered = allOpsDepositIndices
      .map((item, pos) => ({ ...item, pos }))
      .sort((a, b) => a.e.amountCents - b.e.amountCents || a.i - b.i);

    const hardMin = depositBounds?.minCents ?? 21500;
    const hardMax = depositBounds?.maxCents ?? 268000;
    const minCents = depositBounds
      ? depositBounds.minCents
      : Math.max(24500, Math.round(mean * 0.27));
    const maxCents = depositBounds
      ? depositBounds.maxCents
      : Math.min(265000, Math.round(mean * 1.73));
    const smoothed = new Array<number>(count);

    ordered.forEach(({ pos, e }, rankIdx) => {
      const t = count === 1 ? 0.5 : rankIdx / (count - 1);
      // Slight deterministic organic wobble so amounts don't look evenly spaced
      const wobbleSpan = depositBounds ? 6500 : 10500;
      const wobble =
        (deterministicHash(`${monthKey}:${e.isoDate}:${e.description}`) % (wobbleSpan * 2 + 1)) -
        wobbleSpan;
      const base = minCents + t * (maxCents - minCents);
      let next = Math.round(base + wobble);
      if (next < hardMin) next = hardMin + (deterministicHash(e.description) % 6800);
      if (next > hardMax) next = hardMax - (deterministicHash(e.description) % 6800);
      if (next % 100 === 0) next += pos % 2 === 0 ? 17 : -17;
      smoothed[pos] = next;
    });

    // Rebalance back to the exact monthly targetOpsDepositCents while keeping bounds & non-zero cents
    let diff = targetOpsDepositCents - smoothed.reduce((s, v) => s + v, 0);
    let cursor = 0;
    while (diff !== 0) {
      const idx = cursor % count;
      const stepMag = Math.min(Math.abs(diff), 197);
      const step = diff > 0 ? stepMag : -stepMag;
      const candidate = smoothed[idx] + step;
      if (candidate >= hardMin && candidate <= hardMax && candidate % 100 !== 0) {
        smoothed[idx] = candidate;
        diff -= step;
      } else {
        const alt = diff > 0 ? Math.max(1, step - 1) : Math.min(-1, step + 1);
        const altCand = smoothed[idx] + alt;
        if (altCand >= hardMin && altCand <= hardMax && altCand % 100 !== 0) {
          smoothed[idx] = altCand;
          diff -= alt;
        }
      }
      cursor += 1;
      if (cursor > count * 5000) break;
    }

    for (let k = 0; k < count; k++) {
      if (smoothed[k] % 100 === 0) {
        const partner = (k + 1) % count;
        smoothed[k] += 13;
        smoothed[partner] -= 13;
        if (smoothed[partner] % 100 === 0) {
          smoothed[k] += 6;
          smoothed[partner] -= 6;
        }
      }
    }

    allOpsDepositIndices.forEach(({ i }, pos) => {
      entries[i].amountCents = smoothed[pos];
    });
  }

  // Smoothly pull all withdrawals toward the monthly average so no withdrawal
  // is unrealistically tiny or huge while preserving relative ordering, non-zero cents,
  // and exact monthly withdrawal totals.
  const withdrawalIndices = entries
    .map((e, i) => ({ e, i }))
    .filter(({ e }) => e.amountCents < 0);

  if (withdrawalIndices.length > 0) {
    const count = withdrawalIndices.length;
    const rawAbs = withdrawalIndices.map(({ e }) => Math.abs(e.amountCents));
    const targetWithdrawalAbs = rawAbs.reduce((s, v) => s + v, 0);
    const rawMin = Math.min(...rawAbs);
    const rawMax = Math.max(...rawAbs);
    const mean = targetWithdrawalAbs / count;
    // Target spread: roughly ±$165 around each month's mean (keeps withdrawals ~ $420–$860)
    const halfSpread = Math.min(16500, Math.max(7000, mean * 0.27));

    const smoothedAbs = withdrawalIndices.map(({ e }, pos) => {
      const val = Math.abs(e.amountCents);
      const normalized =
        rawMax === rawMin
          ? (pos - (count - 1) / 2) / Math.max(1, count - 1)
          : (val - rawMin) / (rawMax - rawMin) - 0.5;
      let next = Math.round(mean + normalized * 2 * halfSpread);
      if (next % 100 === 0) next += pos % 2 === 0 ? 19 : -19;
      return next;
    });

    let wDiff = targetWithdrawalAbs - smoothedAbs.reduce((s, v) => s + v, 0);
    let wCursor = 0;
    while (wDiff !== 0) {
      const idx = wCursor % count;
      const step = wDiff > 0 ? Math.min(wDiff, 29) : Math.max(wDiff, -29);
      const candidate = smoothedAbs[idx] + step;
      if (candidate > 10000 && candidate % 100 !== 0) {
        smoothedAbs[idx] = candidate;
        wDiff -= step;
      } else {
        const alt = wDiff > 0 ? Math.max(1, step - 1) : Math.min(-1, step + 1);
        if (smoothedAbs[idx] + alt > 10000 && (smoothedAbs[idx] + alt) % 100 !== 0) {
          smoothedAbs[idx] += alt;
          wDiff -= alt;
        }
      }
      wCursor += 1;
      if (wCursor > count * 2000) break;
    }

    for (let k = 0; k < count; k++) {
      if (smoothedAbs[k] % 100 === 0) {
        const partner = (k + 1) % count;
        smoothedAbs[k] += 11;
        smoothedAbs[partner] -= 11;
        if (smoothedAbs[partner] % 100 === 0) {
          smoothedAbs[k] += 6;
          smoothedAbs[partner] -= 6;
        }
      }
    }

    withdrawalIndices.forEach(({ i }, pos) => {
      entries[i].amountCents = -smoothedAbs[pos];
    });
  }

  return entries.sort((a, b) => {
    if (a.isoDate !== b.isoDate) return a.isoDate.localeCompare(b.isoDate);
    if (a.description === MERCURY_DEPOSIT_DESCRIPTION) return -1;
    if (b.description === MERCURY_DEPOSIT_DESCRIPTION) return 1;
    return 0;
  });
}

// Each month (Jan–Dec 2026) has:
// - 10 to 15 deposits
// - 5 to 10 withdrawals
// - Distinct vendors, sneaker/apparel/cap buyouts, checks, online transfers, and ATM locations
// - Non-zero cents on every transaction
// - 12-month operational deposits sum = $180,000.00 ($15,000.00/mo average)
// - Monthly withdrawals vary naturally within $3,200–$5,900
export const INITIAL_CHECKING_LEDGER: ReconciledLedgerEntry[] = [
  // ── JANUARY 2026: 11 deposits, 6 withdrawals | Ops Deposits: $13,800.00 ──
  ...buildMonthEntries(1, 1380000, [
    [2, 'Nike SNKRS Allocation — Air Jordan 1 High Black Toe & Dunk Low Lot', 'Reseller Inventory', -108437],
    [3, 'a1sneakersco.onhercules.app Settlement — Jan 03 Nike Dunk Low & Jordan 1 Launch', 'Personal Website Sales', 184263],
    [5, 'Shopify Payments Payout — Winter Tech Fleece & Essentials Batch', 'Shopify Online Sales', 152841],
    [6, 'ATM Cash Deposit — 909 1st Ave, Seattle, WA 98104', 'ATM Deposit', 64025],
    [8, 'Square POS Settlement — Pioneer Square Showroom Walk-In Sales', 'Square Sales', 98417],
    [10, 'New Era Wholesale Direct — Mariners & Sonics 59FIFTY Fitted Case', 'Reseller Inventory', -61248],
    [11, 'Amazon Storefront Payout — Nike Club Fleece & Winter Beanies', 'Amazon Marketplace', 112689],
    [13, 'eBay Authenticity Guarantee — Jordan 3 White Cement & SB Dunk', 'eBay Marketplace', 139542],
    [15, 'Check #1041 — Belltown Kicks Local 4-Pair Sneaker Buyout', 'Check Withdrawal', -84520],
    [16, 'StockX Seller Payout — Air Jordan 4 Bred Reimagined & Yeezy 350', 'Marketplace Payout', 124836],
    [18, 'a1sneakersco.onhercules.app Settlement — Mid-Month Fitted Caps & Hoodies', 'Personal Website Sales', 136478],
    [20, 'ATM Cash Withdrawal — 1201 3rd Ave, Seattle, WA 98101 (Trade Cash)', 'ATM Withdrawal', -32015],
    [21, 'GOAT Seller Cashout — Air Force 1 Craft & Jordan 11 Gratitude', 'Marketplace Payout', 98214],
    [23, 'Pirate Ship / UPS Ground — January Website & Marketplace Labels', 'Shipping & Fulfillment', -27462],
    [25, 'Shopify Payments Payout — Late-Jan Sneaker Restock Orders', 'Shopify Online Sales', 142158],
    [27, 'Online Transfer — WA State Sales Tax Reserve Allocation', 'Online Transfer', -58040],
    [29, 'Square Online Checkout — Local Seattle Pickup Orders', 'Square Sales', 126537],
  ]),

  // ── FEBRUARY 2026: 10 deposits, 5 withdrawals | Ops Deposits: $12,600.00 ──
  ...buildMonthEntries(2, 1260000, [
    [2, 'Foot Locker District Pickup — All-Star Weekend Jordan 4 Pack', 'Reseller Inventory', -112684],
    [4, 'a1sneakersco.onhercules.app Settlement — Feb Early Jordan 4 & Fleece Drop', 'Personal Website Sales', 176429],
    [6, 'Shopify Payments Payout — All-Star Capsule Apparel & Tees', 'Shopify Online Sales', 148273],
    [9, 'Square POS Settlement — Capitol Hill Weekend Pop-Up Sales', 'Square Sales', 114358],
    [10, 'ATM Cash Deposit — 300 Pine St, Seattle, WA 98101', 'ATM Deposit', 52045],
    [12, 'Champs Sports Bulk Buy — Nike Sportswear Joggers & Crews', 'Reseller Inventory', -68419],
    [14, 'Amazon Storefront Payout — New Era NBA All-Star Caps & Socks', 'Amazon Marketplace', 96842],
    [16, 'eBay Authenticity Guarantee — Jordan 1 Low OG & Air Max 90', 'eBay Marketplace', 142615],
    [18, 'ATM Cash Withdrawal — 400 E Pine St, Seattle, WA 98122 (Showroom Cash)', 'ATM Withdrawal', -28035],
    [19, 'StockX Seller Payout — Nike SB Dunk Low & Kobe 6 Protro', 'Marketplace Payout', 162483],
    [21, 'Online Transfer Received — Pop-Up Square Reserve Sweep', 'Online Transfer', 78560],
    [23, 'Uline Packaging & Labels — Corrugated Shoe Cartons & Void Fill', 'Packaging & Supplies', -21874],
    [24, 'a1sneakersco.onhercules.app Settlement — Late-Feb Apparel & Sneaker Carts', 'Personal Website Sales', 132641],
    [26, 'Check #1042 — Emerald City Vintage 5-Pair Apparel & Shoe Buyout', 'Check Withdrawal', -97912],
    [27, 'Shopify Payments Payout — End-of-Feb Clearance Fitteds', 'Shopify Online Sales', 155354],
  ]),

  // ── MARCH 2026: 13 deposits, 8 withdrawals | Ops Deposits: $15,400.00 ──
  ...buildMonthEntries(3, 1540000, [
    [1, 'Nike.com Commercial Order — Air Max Day & Spring Fleece Lot', 'Reseller Inventory', -124853],
    [3, 'a1sneakersco.onhercules.app Settlement — Air Max 1 & Jordan 3 Launch', 'Personal Website Sales', 169247],
    [5, 'Shopify Payments Payout — Spring Tech Fleece Tracksuits', 'Shopify Online Sales', 141862],
    [6, 'ATM Cash Deposit — 1201 3rd Ave, Seattle, WA 98101', 'ATM Deposit', 71085],
    [7, 'Square POS Settlement — Downtown First Thursday Pop-Up', 'Square Sales', 94538],
    [9, 'New Era Cap Co. Direct — MLB Spring Training 59FIFTY Lot', 'Reseller Inventory', -54219],
    [10, 'Check #1043 — Ballard Streetwear Boutique Inventory Buyout', 'Check Withdrawal', -91544],
    [11, 'Amazon Storefront Payout — Spring Training Hats & Nike Tees', 'Amazon Marketplace', 118426],
    [12, 'eBay Authenticity Guarantee — Air Jordan 5 Metallic & Dunk Low', 'eBay Marketplace', 134791],
    [14, 'Online Transfer — Supplier Escrow for Spring Consignment Lot', 'Online Transfer', -46025],
    [15, 'GOAT Seller Cashout — Air Jordan 1 Lost & Found & Air Force 1', 'Marketplace Payout', 129534],
    [17, 'ATM Cash Withdrawal — 1420 5th Ave, Seattle, WA 98101 (Buyout Cash)', 'ATM Withdrawal', -42060],
    [18, 'a1sneakersco.onhercules.app Settlement — St. Patrick Green SB Dunk Drop', 'Personal Website Sales', 152873],
    [19, 'StockX Seller Payout — New Balance 990v6 & Jordan 4 Thunder', 'Marketplace Payout', 118649],
    [20, 'Pirate Ship / USPS Priority — March Insured Parcel Labels', 'Shipping & Fulfillment', -31284],
    [22, 'Shopify Payments Payout — Mid-March Cap & Hoodie Restock', 'Shopify Online Sales', 126418],
    [24, 'Check Deposit #2114 — Pacific NW Kicks Consignment Settlement', 'Check Deposit', 84532],
    [25, 'Uline Supplies — Poly Mailers, Tamper Tape & Thermal Labels', 'Packaging & Supplies', -16842],
    [26, 'Square Online Checkout — Express Local Courier Orders', 'Square Sales', 102914],
    [27, 'Online Transfer — Q1 WA Business & Occupation Tax Reserve', 'Online Transfer', -74115],
    [29, 'a1sneakersco.onhercules.app Settlement — Late-March Air Max & Fleece Batch', 'Personal Website Sales', 95131],
  ]),

  // ── APRIL 2026: 12 deposits, 7 withdrawals | Ops Deposits: $14,500.00 ──
  ...buildMonthEntries(4, 1450000, [
    [2, 'Nike SNKRS Restock — Jordan 11 Low & Spring Dunk Pack', 'Reseller Inventory', -118426],
    [3, 'a1sneakersco.onhercules.app Settlement — Opening Day Mariners Fitteds', 'Personal Website Sales', 148932],
    [5, 'Shopify Payments Payout — April Sneaker & Fleece Checkout', 'Shopify Online Sales', 156418],
    [7, 'Square POS Settlement — T-Mobile Park Opening Week Pop-Up', 'Square Sales', 128574],
    [8, 'ATM Cash Deposit — 909 1st Ave, Seattle, WA 98104', 'ATM Deposit', 68035],
    [10, 'Lids / New Era Wholesale — MLB Opening Day 59FIFTY Run', 'Reseller Inventory', -49817],
    [11, 'Amazon Storefront Payout — Nike Dri-FIT Tops & Snapback Caps', 'Amazon Marketplace', 104629],
    [13, 'Check #1044 — Rainier Valley Collector 6-Pair Jordan Buyout', 'Check Withdrawal', -88563],
    [14, 'eBay Authenticity Guarantee — Jordan 6 Infrared & Nike Dunk', 'eBay Marketplace', 132781],
    [16, 'ATM Cash Withdrawal — 2101 Westlake Ave, Seattle, WA 98121', 'ATM Withdrawal', -36045],
    [17, 'StockX Seller Payout — Air Jordan 1 Mocha & Travis Low Pair', 'Marketplace Payout', 164293],
    [19, 'Online Transfer — Q1 Federal Estimated Tax Payment Reserve', 'Online Transfer', -92530],
    [21, 'GOAT Seller Cashout — Air Jordan 4 Pine Green & AF1 White', 'Marketplace Payout', 112648],
    [22, 'UPS Ground & Pirate Ship — April Sneaker Fulfillment Labels', 'Shipping & Fulfillment', -28471],
    [23, 'a1sneakersco.onhercules.app Settlement — Mid-April Apparel & Accessories', 'Personal Website Sales', 124567],
    [25, 'Shopify Payments Payout — Late-April Retro Restock Carts', 'Shopify Online Sales', 118492],
    [27, 'Uline Packaging — Double-Wall 14x10x5 Sneaker Shipping Boxes', 'Packaging & Supplies', -24119],
    [28, 'Square Online Checkout — South Lake Union Delivery Orders', 'Square Sales', 96348],
    [30, 'Online Transfer Received — Tax Account True-Up Credit', 'Online Transfer', 94283],
  ]),

  // ── MAY 2026: 14 deposits, 9 withdrawals | Ops Deposits: $16,200.00 ──
  ...buildMonthEntries(5, 1620000, [
    [1, 'Nike SNKRS Drop — Air Jordan 4 Military Blue Wholesale Lot', 'Reseller Inventory', -136482],
    [2, 'a1sneakersco.onhercules.app Settlement — Military Blue Launch Weekend', 'Personal Website Sales', 174263],
    [4, 'Shopify Payments Payout — May Tech Fleece Shorts & Hoodies', 'Shopify Online Sales', 142819],
    [5, 'ATM Cash Deposit — 425 Bellevue Way NE, Bellevue, WA 98004', 'ATM Deposit', 82055],
    [6, 'Square POS Settlement — Bellevue Square Weekend Pop-Up', 'Square Sales', 118432],
    [8, 'Foot Locker District Buy — Air Force 1 & Dunk Low Sizing Run', 'Reseller Inventory', -79246],
    [9, 'Amazon Storefront Payout — City Connect 9FORTY Caps & Socks', 'Amazon Marketplace', 102487],
    [11, 'Check #1045 — Fremont Sneakerhead Collection Buyout (7 Pairs)', 'Check Withdrawal', -106518],
    [12, 'eBay Authenticity Guarantee — Jordan 3 Reimagined & SB Dunk', 'eBay Marketplace', 138654],
    [14, 'Online Transfer — Showroom Display Shelving & Fixtures', 'Online Transfer', -42530],
    [15, 'StockX Seller Payout — Air Jordan 11 Cool Grey & New Balance', 'Marketplace Payout', 124916],
    [16, 'ATM Cash Withdrawal — 10500 NE 8th St, Bellevue, WA 98004', 'ATM Withdrawal', -45025],
    [17, 'a1sneakersco.onhercules.app Settlement — Mid-May City Connect Hat Drop', 'Personal Website Sales', 118673],
    [19, 'GOAT Seller Cashout — Nike Kobe 4 & Jordan 4 Bred Pairs', 'Marketplace Payout', 142815],
    [20, 'New Era Cap Co. Direct — Summer Mesh Truckers & Fitteds', 'Reseller Inventory', -48637],
    [21, 'Shopify Payments Payout — Late-May Fleece & Tees Batch', 'Shopify Online Sales', 126498],
    [22, 'Pirate Ship / UPS Insured — May Double-Box Shipments', 'Shipping & Fulfillment', -32461],
    [23, 'Square Online Checkout — Georgetown Warehouse Pickup Sales', 'Square Sales', 94218],
    [24, 'ATM Cash Deposit — 909 1st Ave, Seattle, WA 98104', 'ATM Deposit', 48525],
    [25, 'Uline Supplies — Kraft Tape, Tissue & Bubble Cushioning', 'Packaging & Supplies', -19482],
    [27, 'Amazon Storefront Payout — Late-May Nike Sportswear Shorts', 'Amazon Marketplace', 89264],
    [28, 'Online Transfer — WA Sales Tax Monthly Reserve Sweep', 'Online Transfer', -16435],
    [29, 'eBay Authenticity Guarantee — Memorial Day Weekend Sales', 'eBay Marketplace', 116381],
  ]),

  // ── JUNE 2026: 11 deposits, 6 withdrawals | Ops Deposits: $13,400.00 ──
  ...buildMonthEntries(6, 1340000, [
    [2, 'Jordan Brand Allocation — Summer Jordan 1 Low & Shorts Pack', 'Reseller Inventory', -102847],
    [3, 'a1sneakersco.onhercules.app Settlement — Early Summer Jordan 1 Low Drop', 'Personal Website Sales', 162419],
    [5, 'Shopify Payments Payout — Lightweight Tees & Fleece Shorts', 'Shopify Online Sales', 138652],
    [8, 'Square POS Settlement — Pike Place Summer Market Booth', 'Square Sales', 109427],
    [9, 'ATM Cash Deposit — 400 E Pine St, Seattle, WA 98122', 'ATM Deposit', 59065],
    [11, 'Champs Sports Bulk Buy — Air Force 1 Triple White Restock', 'Reseller Inventory', -64819],
    [12, 'Amazon Storefront Payout — Mariners & Yankees 59FIFTY Fitteds', 'Amazon Marketplace', 98436],
    [15, 'Online Transfer — Q2 Federal Estimated Tax Payment Reserve', 'Online Transfer', -89040],
    [16, 'eBay Authenticity Guarantee — Jordan 11 Low Legend Blue & AF1', 'eBay Marketplace', 129548],
    [18, 'ATM Cash Withdrawal — 909 1st Ave, Seattle, WA 98104 (Cash Buyout)', 'ATM Withdrawal', -34055],
    [19, 'StockX Seller Payout — Nike Dunk Low Grey Fog & SB Pairs', 'Marketplace Payout', 141623],
    [22, 'Check #1046 — West Seattle Sneaker Estate Lot (4 Pairs)', 'Check Withdrawal', -72538],
    [23, 'GOAT Seller Cashout — Air Jordan 3 Black Cement & Apparel', 'Marketplace Payout', 118924],
    [25, 'Pirate Ship / USPS Priority — June Order Fulfillment Labels', 'Shipping & Fulfillment', -25416],
    [26, 'a1sneakersco.onhercules.app Settlement — Late-June Summer Capsule Orders', 'Personal Website Sales', 134628],
    [28, 'Shopify Payments Payout — End-of-June Hat & Tee Bundle Sales', 'Shopify Online Sales', 126878],
    [30, 'Square Online Checkout — Express Seattle Bike Courier Orders', 'Square Sales', 120437],
  ]),

  // ── JULY 2026: 13 deposits, 8 withdrawals | Ops Deposits: $15,800.00 ──
  ...buildMonthEntries(7, 1580000, [
    [1, 'Nike.com Commercial Buy — Mid-Summer Dunk & Sportswear Fleece', 'Reseller Inventory', -129463],
    [3, 'a1sneakersco.onhercules.app Settlement — July 4th Holiday Sneaker Drop', 'Personal Website Sales', 178412],
    [5, 'Shopify Payments Payout — Independence Day Apparel Promo', 'Shopify Online Sales', 146829],
    [6, 'ATM Cash Deposit — 1420 5th Ave, Seattle, WA 98101', 'ATM Deposit', 76045],
    [8, 'Square POS Settlement — Southcenter Summer Pop-Up Booth', 'Square Sales', 112638],
    [9, 'New Era Wholesale — Midsummer Classic Fitted Cap Release', 'Reseller Inventory', -58924],
    [10, 'Check #1047 — Tacoma Kicks Wholesale 5-Pair Jordan Buyout', 'Check Withdrawal', -96518],
    [12, 'Amazon Storefront Payout — Nike Club Shorts & Bucket Hats', 'Amazon Marketplace', 108473],
    [14, 'eBay Authenticity Guarantee — Jordan 5 Grape & Air Max 95', 'eBay Marketplace', 132694],
    [15, 'ATM Cash Withdrawal — 600 Southcenter Pkwy, Tukwila, WA 98188', 'ATM Withdrawal', -39075],
    [16, 'StockX Seller Payout — Air Jordan 4 White Oreo & Yeezy Slides', 'Marketplace Payout', 129546],
    [18, 'Online Transfer — Freight & Storage Unit Monthly Lease', 'Online Transfer', -52530],
    [19, 'GOAT Seller Cashout — Air Jordan 1 University Blue & Dunks', 'Marketplace Payout', 138427],
    [21, 'Foot Locker Pickup — Jordan 1 Mid & Air Force 1 Restock', 'Reseller Inventory', -76482],
    [22, 'a1sneakersco.onhercules.app Settlement — Mid-July Fleece & Fitted Caps', 'Personal Website Sales', 119654],
    [24, 'Pirate Ship / UPS Ground — July Double-Box Sneaker Shipments', 'Shipping & Fulfillment', -33814],
    [25, 'Shopify Payments Payout — Late-July Sneaker Restock Batch', 'Shopify Online Sales', 124831],
    [26, 'Uline Supplies — Shoe Cartons, Silica Packs & Shipping Labels', 'Packaging & Supplies', -20817],
    [28, 'Square Online Checkout — Curbside Pickup & Local Deliveries', 'Square Sales', 96419],
    [29, 'Check Deposit #2189 — Eastside Boutique Consignment Payout', 'Check Deposit', 72560],
    [30, 'Online Transfer Received — Inventory Reimbursement Sweep', 'Online Transfer', 43472],
  ]),

  // ── AUGUST 2026: 15 deposits, 10 withdrawals | Ops Deposits: $17,900.00 ──
  ...buildMonthEntries(8, 1790000, [
    [1, 'Nike SNKRS Allocation — Back-to-School Jordan 1 & Dunk Pack', 'Reseller Inventory', -142684],
    [2, 'a1sneakersco.onhercules.app Settlement — BTS Early-Access Sneaker Drop', 'Personal Website Sales', 168419],
    [3, 'Shopify Payments Payout — Back-to-School Tech Fleece Sets', 'Shopify Online Sales', 152837],
    [5, 'ATM Cash Deposit — 909 1st Ave, Seattle, WA 98104', 'ATM Deposit', 84055],
    [6, 'Square POS Settlement — University District Pop-Up Event', 'Square Sales', 124692],
    [7, 'New Era Cap Co. Direct — NFL Sideline & Seahawks 59FIFTY Run', 'Reseller Inventory', -63819],
    [8, 'Amazon Storefront Payout — Nike Backpacks, Socks & Hoodies', 'Amazon Marketplace', 118426],
    [10, 'Check #1048 — Queen Anne Sneaker Collector Bulk Buy (6 Pairs)', 'Check Withdrawal', -98542],
    [11, 'eBay Authenticity Guarantee — Jordan 4 Metallic & SB Dunk', 'eBay Marketplace', 139654],
    [12, 'ATM Cash Withdrawal — 1201 3rd Ave, Seattle, WA 98101 (Trade Cash)', 'ATM Withdrawal', -46025],
    [13, 'StockX Seller Payout — Air Jordan 11 Concord & Dunk Low', 'Marketplace Payout', 126483],
    [14, 'Foot Locker District Pickup — Back-to-School AF1 & Jordan 3', 'Reseller Inventory', -72419],
    [15, 'GOAT Seller Cashout — Air Jordan 6 Carmine & Nike Fleece', 'Marketplace Payout', 119847],
    [16, 'Online Transfer — Photography Studio & Product Listing Shoot', 'Online Transfer', -34060],
    [17, 'a1sneakersco.onhercules.app Settlement — Mid-Aug Seahawks & NFL Caps', 'Personal Website Sales', 134628],
    [18, 'Nike.com Apparel Order — Club Fleece Hoodies & Cargo Joggers', 'Reseller Inventory', -54218],
    [19, 'Shopify Payments Payout — Late-Aug Tech Fleece Bundle Sales', 'Shopify Online Sales', 128541],
    [20, 'Pirate Ship / UPS Insured — August Peak Fulfillment Labels', 'Shipping & Fulfillment', -36482],
    [21, 'Square Online Checkout — Campus Delivery & Pickup Orders', 'Square Sales', 96427],
    [22, 'ATM Cash Deposit — 300 Pine St, Seattle, WA 98101', 'ATM Deposit', 51535],
    [23, 'Uline Packaging — Extra-Strength Sneaker Boxes & Poly Bags', 'Packaging & Supplies', -22614],
    [24, 'Amazon Storefront Payout — Late-Aug Back-to-School Apparel', 'Amazon Marketplace', 102463],
    [26, 'eBay Authenticity Guarantee — Air Jordan 1 Chicago & Cap Lot', 'eBay Marketplace', 118942],
    [27, 'Online Transfer — August WA Sales Tax Allocation', 'Online Transfer', -14380],
    [29, 'StockX Seller Payout — End-of-Month Verified Sneaker Sales', 'Marketplace Payout', 123151],
  ]),

  // ── SEPTEMBER 2026: 10 deposits, 5 withdrawals | Ops Deposits: $12,400.00 ──
  ...buildMonthEntries(9, 1240000, [
    [2, 'Jordan Brand Wholesale — Fall Jordan 12 & Club Fleece Order', 'Reseller Inventory', -108437],
    [3, 'a1sneakersco.onhercules.app Settlement — Fall Launch Jordan 12 & Fleece', 'Personal Website Sales', 158429],
    [6, 'Shopify Payments Payout — Seahawks Season Opener Apparel', 'Shopify Online Sales', 142618],
    [8, 'Square POS Settlement — Pioneer Square Game-Day Pop-Up', 'Square Sales', 119543],
    [10, 'ATM Cash Deposit — 2101 Westlake Ave, Seattle, WA 98121', 'ATM Deposit', 61045],
    [12, 'Champs Sports Bulk Buy — Nike Tech Fleece Hoodies & Joggers', 'Reseller Inventory', -76824],
    [14, 'Amazon Storefront Payout — Postseason MLB & NFL 59FIFTY Caps', 'Amazon Marketplace', 104672],
    [15, 'Online Transfer — Q3 Federal Estimated Tax Payment Reserve', 'Online Transfer', -94530],
    [17, 'eBay Authenticity Guarantee — Air Jordan 12 Flu Game & AF1', 'eBay Marketplace', 132891],
    [19, 'ATM Cash Withdrawal — 1501 4th Ave, Seattle, WA 98101', 'ATM Withdrawal', -31045],
    [20, 'StockX Seller Payout — Nike Dunk Low Michigan & SB Dunks', 'Marketplace Payout', 148263],
    [22, 'GOAT Seller Cashout — Air Jordan 3 Fire Red & New Era Lot', 'Marketplace Payout', 112684],
    [24, 'Check #1049 — Kirkland Private Collector 4-Pair Buyout', 'Check Withdrawal', -37218],
    [26, 'a1sneakersco.onhercules.app Settlement — Late-Sep Fleece & Fitted Caps', 'Personal Website Sales', 129451],
    [28, 'Shopify Payments Payout — End-of-Q3 Restock Online Orders', 'Shopify Online Sales', 130404],
  ]),

  // ── OCTOBER 2026: 12 deposits, 7 withdrawals | Ops Deposits: $14,900.00 ──
  ...buildMonthEntries(10, 1490000, [
    [1, 'Nike SNKRS Restock — Halloween Dunk & Fall Jordan 4 Pack', 'Reseller Inventory', -121846],
    [2, 'a1sneakersco.onhercules.app Settlement — Early Oct Jordan 4 & Fleece', 'Personal Website Sales', 162418],
    [4, 'Shopify Payments Payout — October Outerwear & Tech Fleece', 'Shopify Online Sales', 144629],
    [6, 'Square POS Settlement — Capitol Hill Autumn Pop-Up Booth', 'Square Sales', 118432],
    [8, 'ATM Cash Deposit — 10820 NE 4th St, Bellevue, WA 98004', 'ATM Deposit', 71055],
    [9, 'New Era Cap Co. Direct — World Series 59FIFTY Fitted Case', 'Reseller Inventory', -59417],
    [11, 'Amazon Storefront Payout — Fall Hoodies, Beanies & Caps', 'Amazon Marketplace', 108643],
    [12, 'Check #1050 — Wallingford Sneaker Resale Lot (6 Pairs)', 'Check Withdrawal', -92563],
    [14, 'eBay Authenticity Guarantee — World Series Caps & Jordan 1', 'eBay Marketplace', 134819],
    [15, 'ATM Cash Withdrawal — 401 Broadway E, Seattle, WA 98102', 'ATM Withdrawal', -38045],
    [16, 'StockX Seller Payout — Nike SB Dunk Halloween & Jordan 4', 'Marketplace Payout', 129574],
    [18, 'Online Transfer — Holiday Inventory Pre-Order Deposit', 'Online Transfer', -78530],
    [20, 'GOAT Seller Cashout — Air Jordan 11 Jubilee & Apparel', 'Marketplace Payout', 121684],
    [22, 'Pirate Ship / UPS Ground — October Insured Shipping Labels', 'Shipping & Fulfillment', -29642],
    [23, 'a1sneakersco.onhercules.app Settlement — Mid-Oct Halloween Dunk Orders', 'Personal Website Sales', 136492],
    [25, 'Uline Packaging — Holiday Double-Wall Cartons & Labels', 'Packaging & Supplies', -22481],
    [27, 'Shopify Payments Payout — Late-Oct Fleece & Fitteds Batch', 'Shopify Online Sales', 128419],
    [29, 'Square Online Checkout — Pre-Holiday Local Pickup Orders', 'Square Sales', 104618],
    [30, 'Online Transfer Received — Pre-Order Vendor Rebate Credit', 'Online Transfer', 129217],
  ]),

  // ── NOVEMBER 2026: 14 deposits, 9 withdrawals | Ops Deposits: $17,100.00 ──
  ...buildMonthEntries(11, 1710000, [
    [1, 'Nike.com Commercial Buy — Holiday Jordan & Tech Fleece Drop', 'Reseller Inventory', -138426],
    [2, 'a1sneakersco.onhercules.app Settlement — Early Nov Holiday Outerwear', 'Personal Website Sales', 156418],
    [4, 'Shopify Payments Payout — Pre-Black Friday Early Access', 'Shopify Online Sales', 142689],
    [5, 'ATM Cash Deposit — 909 1st Ave, Seattle, WA 98104', 'ATM Deposit', 79045],
    [6, 'Square POS Settlement — First Thursday Downtown Showroom', 'Square Sales', 112463],
    [8, 'Foot Locker District Pickup — Holiday Jordan 3 & AF1 Pack', 'Reseller Inventory', -78419],
    [9, 'Amazon Storefront Payout — Holiday Gift Caps & Nike Fleece', 'Amazon Marketplace', 119542],
    [10, 'Check #1051 — Columbia City Boutique Closing Buyout (7 Pairs)', 'Check Withdrawal', -102538],
    [12, 'eBay Authenticity Guarantee — Air Jordan 4 Bred & New Era', 'eBay Marketplace', 132648],
    [13, 'New Era Wholesale Direct — Holiday Velvet & Wool 59FIFTYs', 'Reseller Inventory', -54629],
    [14, 'ATM Cash Withdrawal — 1201 3rd Ave, Seattle, WA 98101 (Cash Buy)', 'ATM Withdrawal', -44025],
    [15, 'StockX Seller Payout — Air Jordan 1 Shadow & SB Dunk Lot', 'Marketplace Payout', 128941],
    [16, 'GOAT Seller Cashout — Air Jordan 11 Gratitude & Tech Fleece', 'Marketplace Payout', 118426],
    [18, 'Online Transfer — Holiday Warehouse & Temp Packing Help', 'Online Transfer', -48530],
    [19, 'a1sneakersco.onhercules.app Settlement — Pre-Thanksgiving Apparel Push', 'Personal Website Sales', 134627],
    [21, 'Pirate Ship / UPS Priority — November Holiday Fulfillment', 'Shipping & Fulfillment', -34817],
    [22, 'Shopify Payments Payout — Pre-BFCM Sneaker Restock Batch', 'Shopify Online Sales', 129548],
    [23, 'Uline Supplies — Holiday Mailers, Gift Tissue & Ribbon', 'Packaging & Supplies', -24619],
    [24, 'Square Online Checkout — Thanksgiving Week Local Pickups', 'Square Sales', 98416],
    [25, 'ATM Cash Deposit — 425 Bellevue Way NE, Bellevue, WA 98004', 'ATM Deposit', 54035],
    [27, 'a1sneakersco.onhercules.app Settlement — Black Friday Doorbuster Orders', 'Personal Website Sales', 184263],
    [28, 'Online Transfer — WA Sales Tax Reserve Allocation', 'Online Transfer', -17245],
    [30, 'Shopify Payments Payout — Small Business Saturday Checkout', 'Shopify Online Sales', 118939],
  ]),

  // ── DECEMBER 2026 (Dec 01–17 cutoff): 12 deposits, 8 withdrawals | Ops Deposits: $10,500.00 ($200–$1,500 range) ──
  ...buildMonthEntries(12, 1050000, [
    [1, 'Nike SNKRS Allocation — Dec Holiday Jordan 11 & Dunk Lot', 'Reseller Inventory', -124837],
    [2, 'a1sneakersco.onhercules.app Settlement — Cyber Monday Sneaker Orders', 'Personal Website Sales', 176429],
    [3, 'Shopify Payments Payout — Cyber Week Tech Fleece & Fitteds', 'Shopify Online Sales', 152841],
    [4, 'ATM Cash Deposit — 909 1st Ave, Seattle, WA 98104', 'ATM Deposit', 68055],
    [5, 'Square POS Settlement — December Holiday Pop-Up Showcase', 'Square Sales', 114628],
    [6, 'New Era Cap Co. Direct — Holiday Championship 59FIFTY Run', 'Reseller Inventory', -56419],
    [7, 'Amazon Storefront Payout — Holiday Nike Apparel & Beanies', 'Amazon Marketplace', 112463],
    [8, 'Check #1052 — Pioneer Square Private Collector Buyout (6 Pairs)', 'Check Withdrawal', -89542],
    [9, 'eBay Authenticity Guarantee — Jordan 11 Concord & Dunk Low', 'eBay Marketplace', 138694],
    [10, 'ATM Cash Withdrawal — 300 Pine St, Seattle, WA 98101 (Holiday Cash)', 'ATM Withdrawal', -39025],
    [11, 'StockX Seller Payout — Air Jordan 4 Retro & Travis Low Sale', 'Marketplace Payout', 129546],
    [11, 'Foot Locker Pickup — Holiday Jordan 3 & Air Force 1 Restock', 'Reseller Inventory', -68427],
    [12, 'a1sneakersco.onhercules.app Settlement — Mid-Dec Gift Box Sneaker Orders', 'Personal Website Sales', 148273],
    [13, 'Pirate Ship / UPS Ground — Insured Holiday Double-Box Labels', 'Shipping & Fulfillment', -32614],
    [13, 'GOAT Seller Cashout — Air Jordan 5 Retro & Nike Tech Fleece', 'Marketplace Payout', 124689],
    [14, 'Uline Packaging — Holiday Gift Cartons & Tamper Tape', 'Packaging & Supplies', -21482],
    [15, 'Shopify Payments Payout — Holiday Express Shipping Checkout', 'Shopify Online Sales', 136492],
    [15, 'Online Transfer — Year-End Accountant & Sales Tax Reserve', 'Online Transfer', -42815],
    [16, 'Square Online Checkout — Seattle Same-Day Holiday Couriers', 'Square Sales', 118437],
    [17, 'a1sneakersco.onhercules.app Settlement — Final Pre-Cutoff Gift Orders', 'Personal Website Sales', 179453],
  ], { minCents: 21500, maxCents: 148500 }),
];

export const INITIAL_CHECKING_BALANCE_CENTS = INITIAL_CHECKING_LEDGER.reduce(
  (sum, entry) => sum + entry.amountCents,
  0
);

const BASELINE_CUTOFF_ISO = '2026-12-17';

const RUN_TO_DATE_DEPOSIT_TEMPLATES: Array<{
  desc: (label: string, md: string) => string;
  category: string;
}> = [
  {
    desc: (label) => `a1sneakersco.onhercules.app Settlement — Direct Online Orders (${label})`,
    category: 'Personal Website Sales',
  },
  {
    desc: (label) => `Shopify Payments Payout — Sneaker & Fleece Storefront (${label})`,
    category: 'Shopify Online Sales',
  },
  {
    desc: (label) => `Square POS Settlement — Pioneer Square Showroom Sales (${label})`,
    category: 'Square Sales',
  },
  {
    desc: (label) => `Amazon Storefront Payout — Nike Apparel & Fitted Caps (${label})`,
    category: 'Amazon Marketplace',
  },
  {
    desc: (label) => `eBay Authenticity Guarantee — Verified Sneaker Sales (${label})`,
    category: 'eBay Marketplace',
  },
  {
    desc: (label) => `StockX Seller Payout — Retro Jordan & Dunk Orders (${label})`,
    category: 'Marketplace Payout',
  },
  {
    desc: (label) => `GOAT Seller Cashout — Apparel & Footwear Payout (${label})`,
    category: 'Marketplace Payout',
  },
  {
    desc: (_label, md) => `ATM Cash Deposit — 909 1st Ave, Seattle, WA 98104 (ATM #WA-${md})`,
    category: 'ATM Deposit',
  },
  {
    desc: (label) => `Square Online Checkout — Local Seattle Pickup Orders (${label})`,
    category: 'Square Sales',
  },
  {
    desc: (_label, md) => `ATM Cash Deposit — 300 Pine St, Seattle, WA 98101 (ATM #WA-${md})`,
    category: 'ATM Deposit',
  },
];

const RUN_TO_DATE_WITHDRAWAL_TEMPLATES: Array<{
  desc: (label: string, md: string, chk: number) => string;
  category: string;
}> = [
  {
    desc: (label) => `Nike.com Commercial Buy — Footwear & Apparel Restock (${label})`,
    category: 'Reseller Inventory',
  },
  {
    desc: (label) => `New Era Wholesale Direct — 59FIFTY Fitted Cap Run (${label})`,
    category: 'Reseller Inventory',
  },
  {
    desc: (label) => `Pirate Ship / UPS Ground — Insured Parcel Labels (${label})`,
    category: 'Shipping & Fulfillment',
  },
  {
    desc: (label, _md, chk) => `Check #${chk} — Seattle Private Collector Buyout (${label})`,
    category: 'Check Withdrawal',
  },
  {
    desc: (label) => `Foot Locker District Buy — Retro Sizing Restock (${label})`,
    category: 'Reseller Inventory',
  },
  {
    desc: (label) => `Uline Packaging — Shipping Cartons & Tamper Tape (${label})`,
    category: 'Packaging & Supplies',
  },
  {
    desc: (_label, md) => `ATM Cash Withdrawal — 1201 3rd Ave, Seattle, WA 98101 (ATM #WA-${md})`,
    category: 'ATM Withdrawal',
  },
  {
    desc: (label) => `Online Transfer — WA State Sales Tax Reserve (${label})`,
    category: 'Online Transfer',
  },
];

function deterministicHash(seed: string): number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/**
 * Generates deterministic, balanced, realistic deposits and withdrawals after
 * the 2026 baseline cutoff (Dec 17, 2026) through the live current date so the
 * dashboard, ledger, and statements always run current to today.
 */
function getSeattleIsoDate(date: Date): string {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Los_Angeles',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  const y = parts.find((p) => p.type === 'year')?.value ?? String(date.getFullYear());
  const m = parts.find((p) => p.type === 'month')?.value ?? pad2(date.getMonth() + 1);
  const d = parts.find((p) => p.type === 'day')?.value ?? pad2(date.getDate());
  return `${y}-${m}-${d}`;
}

export function getCheckingLedgerThroughDate(
  referenceDate: Date = new Date()
): ReconciledLedgerEntry[] {
  const refIso = getSeattleIsoDate(referenceDate);
  if (refIso <= BASELINE_CUTOFF_ISO) {
    return INITIAL_CHECKING_LEDGER;
  }

  const extras: ReconciledLedgerEntry[] = [];
  const start = new Date('2026-12-18T12:00:00Z');
  const end = new Date(`${refIso}T12:00:00Z`);
  // Safety cap (~16 months forward) so unusual system clocks cannot stall startup
  const maxDays = 500;
  let dayIdx = 0;
  let checkSeq = 1053;

  while (start <= end && dayIdx < maxDays) {
    const y = start.getUTCFullYear();
    const m = start.getUTCMonth() + 1;
    const d = start.getUTCDate();
    const isoDate = `${y}-${pad2(m)}-${pad2(d)}`;
    const monthKey = `${y}-${pad2(m)}`;
    const txDate = `${SHORT_MONTH_NAMES[m - 1]} ${pad2(d)}, ${y}`;
    const md = `${pad2(m)}${pad2(d)}`;
    const h = deterministicHash(isoDate);

    // Skip Christmas Day bank holiday (12/25) — no bank settlements posted
    if (md === '1225') {
      start.setUTCDate(start.getUTCDate() + 1);
      dayIdx += 1;
      continue;
    }

    // Deposit on almost every day (~2 out of 3 days, matching 10–15+ deposits/mo rhythm)
    if (dayIdx % 3 !== 2 || (h & 3) === 0) {
      const tpl = RUN_TO_DATE_DEPOSIT_TEMPLATES[(h + dayIdx) % RUN_TO_DATE_DEPOSIT_TEMPLATES.length];
      const bucket = (h >>> 3) % 10;
      let cents: number;
      if (monthKey === '2026-12') {
        // December deposits kept strictly between $200 and $1,500
        if (bucket < 4) {
          // Lower (~40%): $215.00 – $620.00
          cents = 21500 + ((h >>> 7) % 40500);
        } else if (bucket < 7) {
          // Mid (~30%): $625.00 – $1,080.00
          cents = 62500 + ((h >>> 7) % 45500);
        } else {
          // Upper (~30%): $1,085.00 – $1,485.00
          cents = 108500 + ((h >>> 7) % 40000);
        }
      } else if (bucket < 4) {
        // Lower deposits (~40%): $285.00 – $895.00
        cents = 28500 + ((h >>> 7) % 61000);
      } else if (bucket < 7) {
        // Mid deposits (~30%): $905.00 – $1,485.00
        cents = 90500 + ((h >>> 7) % 58000);
      } else {
        // Higher deposits (~30%): $1,515.00 – $2,350.00
        cents = 151500 + ((h >>> 7) % 83500);
      }
      if (cents % 100 === 0) cents += 17 + (h % 71);
      extras.push({
        txDate,
        isoDate,
        monthKey,
        description: tpl.desc(txDate, md),
        category: tpl.category,
        amountCents: cents,
        status: 'Posted',
      });
    }

    // Withdrawal roughly every other day (~1 every 2 days, matching 7–10+ withdrawals/mo rhythm)
    if (dayIdx % 2 === 1) {
      const tpl =
        RUN_TO_DATE_WITHDRAWAL_TEMPLATES[((h >>> 5) + dayIdx) % RUN_TO_DATE_WITHDRAWAL_TEMPLATES.length];
      const useCheck = tpl.category === 'Check Withdrawal';
      const chkNum = useCheck ? checkSeq++ : 0;
      let cents = 43500 + ((h >>> 8) % 39000); // $435.00 – $825.00
      if (cents % 100 === 0) cents += 13 + ((h >>> 4) % 67);
      extras.push({
        txDate,
        isoDate,
        monthKey,
        description: tpl.desc(txDate, md, chkNum),
        category: tpl.category,
        amountCents: -cents,
        status: 'Posted',
      });
    }

    start.setUTCDate(start.getUTCDate() + 1);
    dayIdx += 1;
  }

  return [...INITIAL_CHECKING_LEDGER, ...extras];
}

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
  monthKey: string; // '2026-01' .. current 'YYYY-MM'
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

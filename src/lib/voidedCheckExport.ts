import { jsPDF } from 'jspdf';

export interface VoidedCheckData {
  bankName: string;
  bankBranchLine: string;
  bankWebsite: string;
  accountName: string;
  accountType: string;
  accountNumber: string;
  accountMask: string;
  achRoutingNumber: string;
  domesticWireRoutingNumber: string;
  internationalSwiftCode: string;
  businessName: string;
  streetAddress: string;
  cityStateZip: string;
  checkNumber: string;
  dateLabel: string;
  memo: string;
  masked: boolean;
}

export const DEFAULT_VOIDED_CHECK_BUSINESS = {
  bankName: 'Wells Fargo Bank, N.A.',
  bankBranchLine: 'Seattle, WA',
  bankWebsite: 'wellsfargo.com',
  businessName: 'A1 RETAIL COMPANY LLC',
  streetAddress: '909 1ST AVE STE 100',
  cityStateZip: 'SEATTLE, WA 98104-1066',
  checkNumber: '1001',
  memo: 'Direct Deposit / ACH Account Verification',
};

export function formatVoidedCheckAccountNumber(
  accountNumber: string,
  mask: string,
  masked: boolean
): string {
  const clean = accountNumber.trim();
  if (!clean) return mask || 'Unavailable';
  if (!masked) return clean;
  if (clean.length <= 4) return clean;
  return `${'•'.repeat(Math.max(4, clean.length - 4))}${clean.slice(-4)}`;
}

export function buildAchCopySummary(data: VoidedCheckData): string {
  const acct = formatVoidedCheckAccountNumber(
    data.accountNumber,
    data.accountMask,
    data.masked
  );
  const typeLabel =
    data.accountType.toLowerCase() === 'savings'
      ? 'Business Savings'
      : 'Business Checking';
  return [
    `Bank Name: ${data.bankName}`,
    `Account Holder: ${data.businessName}`,
    `Address: ${data.streetAddress}, ${data.cityStateZip}`,
    `Account Type: ${typeLabel} (${data.accountName})`,
    `Routing Number (Direct Deposit / ACH): ${data.achRoutingNumber || 'Unavailable'}`,
    `Routing Number (Domestic Wire): ${data.domesticWireRoutingNumber || 'Unavailable'}`,
    `Account Number: ${acct}`,
    data.internationalSwiftCode ? `SWIFT / BIC: ${data.internationalSwiftCode}` : null,
    `Verification Check #: ${data.checkNumber} (VOID — Non-Negotiable)`,
  ]
    .filter(Boolean)
    .join('\n');
}

function getSafeFileSlug(value: string): string {
  return value.replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '').toLowerCase() || 'account';
}

function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Draw E-13B MICR Transit symbol (⑆) onto Canvas 2D context */
function drawCanvasMicrTransit(
  ctx: CanvasRenderingContext2D,
  x: number,
  topY: number,
  height: number
): number {
  const u = height / 14;
  ctx.fillStyle = '#111111';
  // Left tall vertical bar
  ctx.fillRect(x, topY, u * 1.9, height);
  // Two right small squares
  ctx.fillRect(x + u * 3.1, topY + u * 1.4, u * 2.5, u * 3.2);
  ctx.fillRect(x + u * 3.1, topY + u * 9.4, u * 2.5, u * 3.2);
  // Right tall vertical bar
  ctx.fillRect(x + u * 6.8, topY, u * 1.9, height);
  return x + u * 10.6;
}

/** Draw E-13B MICR On-Us symbol (⑈) onto Canvas 2D context */
function drawCanvasMicrOnUs(
  ctx: CanvasRenderingContext2D,
  x: number,
  topY: number,
  height: number
): number {
  const u = height / 14;
  ctx.fillStyle = '#111111';
  // Right tall wide vertical bar
  ctx.fillRect(x + u * 4.1, topY, u * 2.4, height);
  // Two left small squares
  ctx.fillRect(x, topY + u * 1.4, u * 2.6, u * 3.2);
  ctx.fillRect(x, topY + u * 9.4, u * 2.6, u * 3.2);
  return x + u * 8.6;
}

/** Draw E-13B MICR Transit symbol (⑆) onto jsPDF */
function drawPdfMicrTransit(doc: jsPDF, x: number, topY: number, height: number): number {
  const u = height / 14;
  doc.setFillColor(17, 17, 17);
  doc.rect(x, topY, u * 1.9, height, 'F');
  doc.rect(x + u * 3.1, topY + u * 1.4, u * 2.5, u * 3.2, 'F');
  doc.rect(x + u * 3.1, topY + u * 9.4, u * 2.5, u * 3.2, 'F');
  doc.rect(x + u * 6.8, topY, u * 1.9, height, 'F');
  return x + u * 10.6;
}

/** Draw E-13B MICR On-Us symbol (⑈) onto jsPDF */
function drawPdfMicrOnUs(doc: jsPDF, x: number, topY: number, height: number): number {
  const u = height / 14;
  doc.setFillColor(17, 17, 17);
  doc.rect(x + u * 4.1, topY, u * 2.4, height, 'F');
  doc.rect(x, topY + u * 1.4, u * 2.6, u * 3.2, 'F');
  doc.rect(x, topY + u * 9.4, u * 2.6, u * 3.2, 'F');
  return x + u * 8.6;
}

/** Compute short ABA fractional routing number for upper-right check corner */
export function getFractionalRoutingLabel(routingNumber: string): string {
  const digits = routingNumber.replace(/\D/g, '');
  if (digits.length < 8) return '19-203/1250';
  const abaPrefix = digits.slice(0, 4);
  return `19-${digits.slice(4, 7)}/${abaPrefix}`;
}

/**
 * Render a 300-DPI PNG business voided check (2550 × 1110 px) for direct deposit
 * and vendor upload portals.
 */
export async function exportVoidedCheckPng(data: VoidedCheckData): Promise<void> {
  const W = 2550;
  const H = 1110;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context unavailable');

  const acctDisplay = formatVoidedCheckAccountNumber(
    data.accountNumber,
    data.accountMask,
    data.masked
  );
  const routingDisplay = data.achRoutingNumber || '000000000';
  const checkNum = data.checkNumber.trim() || '1001';
  const fracRouting = getFractionalRoutingLabel(routingDisplay);

  // Outer pure white cut margin
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, W, H);

  // Check body security paper gradient (classic Wells Fargo pale parchment-blue tint)
  const bodyX = 34;
  const bodyY = 34;
  const bodyW = W - 68;
  const bodyH = H - 208; // Leaves clean white MICR clear band at bottom

  const bgGrad = ctx.createLinearGradient(bodyX, bodyY, bodyX + bodyW, bodyY + bodyH);
  bgGrad.addColorStop(0, '#F6F8F9');
  bgGrad.addColorStop(0.5, '#FDFCFA');
  bgGrad.addColorStop(1, '#F1F5F7');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(bodyX, bodyY, bodyW, bodyH);

  // Subtle guilloché security waves across check body
  ctx.save();
  ctx.beginPath();
  ctx.rect(bodyX, bodyY, bodyW, bodyH);
  ctx.clip();
  ctx.strokeStyle = 'rgba(0, 90, 112, 0.055)';
  ctx.lineWidth = 2;
  for (let row = 0; row < 28; row++) {
    const baseY = bodyY + row * 34;
    ctx.beginPath();
    for (let x = bodyX; x <= bodyX + bodyW; x += 24) {
      const y = baseY + Math.sin(x * 0.008 + row * 0.7) * 14 + Math.cos(x * 0.021) * 5;
      if (x === bodyX) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(215, 30, 40, 0.032)';
  for (let row = 0; row < 16; row++) {
    const baseY = bodyY + 14 + row * 58;
    ctx.beginPath();
    for (let x = bodyX; x <= bodyX + bodyW; x += 30) {
      const y = baseY + Math.cos(x * 0.006 + row * 1.1) * 18;
      if (x === bodyX) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  ctx.restore();

  // Outer & inner decorative check security border
  ctx.strokeStyle = '#6D6763';
  ctx.lineWidth = 5;
  ctx.strokeRect(bodyX, bodyY, bodyW, bodyH);
  ctx.strokeStyle = '#B8B2AE';
  ctx.lineWidth = 2;
  ctx.strokeRect(bodyX + 12, bodyY + 12, bodyW - 24, bodyH - 24);

  // Micro-line bottom of tinted area
  ctx.fillStyle = '#7B7470';
  ctx.font = '600 18px "Arial", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(
    'SECURITY FEATURES INCLUDED. DETAILS ON BACK.  •  NON-NEGOTIABLE VOIDED CHECK  •  FOR DIRECT DEPOSIT / ACH VERIFICATION ONLY',
    W / 2,
    bodyY + bodyH - 18
  );

  // Top-left: Business name & address
  ctx.textAlign = 'left';
  ctx.fillStyle = '#141414';
  ctx.font = '700 44px "Arial", sans-serif';
  ctx.fillText(data.businessName.toUpperCase(), 108, 128);
  ctx.fillStyle = '#3B3331';
  ctx.font = '600 28px "Arial", sans-serif';
  ctx.fillText(data.streetAddress.toUpperCase(), 108, 170);
  ctx.fillText(data.cityStateZip.toUpperCase(), 108, 206);

  // Top-center: Official Wells Fargo red square badge + bank identity
  const badgeX = 1130;
  const badgeY = 82;
  const badgeSize = 148;
  ctx.fillStyle = '#D71E28';
  ctx.fillRect(badgeX, badgeY, badgeSize, badgeSize);
  // Subtle gold bottom bar accent on badge matching Wells Fargo lockup
  ctx.fillStyle = '#FFCD41';
  ctx.fillRect(badgeX, badgeY + badgeSize - 10, badgeSize, 10);
  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'center';
  ctx.font = '700 29px Georgia, "Times New Roman", serif';
  ctx.fillText('WELLS', badgeX + badgeSize / 2, badgeY + 62);
  ctx.fillText('FARGO', badgeX + badgeSize / 2, badgeY + 102);

  ctx.textAlign = 'left';
  ctx.fillStyle = '#141414';
  ctx.font = '700 32px "Arial", sans-serif';
  ctx.fillText(data.bankName, badgeX + badgeSize + 28, 126);
  ctx.fillStyle = '#4E4744';
  ctx.font = '400 24px "Arial", sans-serif';
  ctx.fillText(data.bankBranchLine, badgeX + badgeSize + 28, 162);
  ctx.fillText(data.bankWebsite, badgeX + badgeSize + 28, 194);

  // Top-right: Check number & fractional routing number & Date line
  ctx.textAlign = 'right';
  ctx.fillStyle = '#141414';
  ctx.font = '700 50px "Courier New", monospace';
  ctx.fillText(checkNum, W - 108, 134);
  ctx.fillStyle = '#554E4B';
  ctx.font = '600 22px "Arial", sans-serif';
  ctx.fillText(fracRouting, W - 108, 174);

  // Date field
  ctx.textAlign = 'left';
  ctx.fillStyle = '#3B3331';
  ctx.font = '700 24px "Arial", sans-serif';
  ctx.fillText('DATE', 1840, 294);
  ctx.strokeStyle = '#141414';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(1928, 300);
  ctx.lineTo(W - 108, 300);
  ctx.stroke();
  ctx.fillStyle = '#141414';
  ctx.font = '600 30px "Arial", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(data.dateLabel, (1928 + W - 108) / 2, 286);

  // Pay to the order of
  ctx.textAlign = 'left';
  ctx.fillStyle = '#3B3331';
  ctx.font = '700 22px "Arial", sans-serif';
  ctx.fillText('PAY TO THE', 108, 396);
  ctx.fillText('ORDER OF', 108, 424);
  ctx.strokeStyle = '#141414';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(278, 426);
  ctx.lineTo(1896, 426);
  ctx.stroke();

  ctx.fillStyle = '#B31B24';
  ctx.font = '700 42px "Courier New", monospace';
  ctx.fillText('***  V O I D  —  DO NOT DEPOSIT  ***', 320, 412);

  // Amount box ($)
  ctx.fillStyle = '#141414';
  ctx.font = '700 46px "Arial", sans-serif';
  ctx.fillText('$', 1930, 418);
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(1972, 356, 470, 76);
  ctx.strokeStyle = '#141414';
  ctx.lineWidth = 3;
  ctx.strokeRect(1972, 356, 470, 76);
  ctx.fillStyle = '#B31B24';
  ctx.font = '700 38px "Courier New", monospace';
  ctx.textAlign = 'center';
  ctx.fillText('*** VOID ***', 1972 + 235, 408);

  // Spelled-out amount line
  ctx.strokeStyle = '#141414';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(108, 536);
  ctx.lineTo(2220, 536);
  ctx.stroke();
  ctx.textAlign = 'left';
  ctx.fillStyle = '#554E4B';
  ctx.font = '700 26px "Courier New", monospace';
  ctx.fillText(
    '*** VOID — NON-NEGOTIABLE — FOR DIRECT DEPOSIT / ACH VERIFICATION ONLY ***',
    126,
    522
  );
  ctx.fillStyle = '#141414';
  ctx.font = '700 28px "Arial", sans-serif';
  ctx.fillText('DOLLARS', 2244, 534);

  // Account & Routing hint badge in middle-left under dollar line
  ctx.fillStyle = '#4E4744';
  ctx.font = '600 24px "Arial", sans-serif';
  ctx.fillText(
    `ACCOUNT TYPE: ${data.accountType.toUpperCase() === 'SAVINGS' ? 'BUSINESS SAVINGS' : 'BUSINESS CHECKING'}   •   ${data.accountName.toUpperCase()}`,
    108,
    608
  );
  ctx.fillStyle = '#141414';
  ctx.font = '600 24px "Courier New", monospace';
  ctx.fillText(
    `ACH RTN: ${routingDisplay}    |    ACCT: ${acctDisplay}`,
    108,
    646
  );

  // Memo line
  ctx.fillStyle = '#3B3331';
  ctx.font = '700 24px "Arial", sans-serif';
  ctx.fillText('MEMO', 108, 796);
  ctx.strokeStyle = '#141414';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(206, 800);
  ctx.lineTo(1230, 800);
  ctx.stroke();
  ctx.fillStyle = '#141414';
  ctx.font = 'italic 30px "Arial", sans-serif';
  ctx.fillText(data.memo, 224, 786);

  // Signature line
  ctx.strokeStyle = '#141414';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(1540, 800);
  ctx.lineTo(W - 108, 800);
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#B31B24';
  ctx.font = '700 32px "Arial", sans-serif';
  ctx.fillText('VOID — DO NOT SIGN', (1540 + W - 108) / 2, 782);
  ctx.fillStyle = '#665E5C';
  ctx.font = '600 18px "Arial", sans-serif';
  ctx.fillText('MP  AUTHORIZED SIGNATURE', (1540 + W - 108) / 2, 828);

  // Prominent translucent diagonal red VOID watermarks (classic Wells Fargo Voided Check)
  ctx.save();
  ctx.translate(W * 0.48, bodyY + bodyH * 0.56);
  ctx.rotate((-19 * Math.PI) / 180);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(215, 30, 40, 0.22)';
  ctx.strokeStyle = 'rgba(179, 27, 36, 0.36)';
  ctx.lineWidth = 10;
  ctx.font = '900 330px "Arial Black", "Arial", sans-serif';
  ctx.fillText('VOID', 0, 0);
  ctx.strokeText('VOID', 0, 0);
  ctx.restore();

  // Secondary smaller corner VOID stamps
  ctx.save();
  ctx.translate(460, 290);
  ctx.rotate((-16 * Math.PI) / 180);
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(215, 30, 40, 0.14)';
  ctx.font = '900 92px "Arial Black", "Arial", sans-serif';
  ctx.fillText('VOID', 0, 0);
  ctx.restore();

  ctx.save();
  ctx.translate(2160, 675);
  ctx.rotate((-16 * Math.PI) / 180);
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(215, 30, 40, 0.16)';
  ctx.font = '900 92px "Arial Black", "Arial", sans-serif';
  ctx.fillText('VOID', 0, 0);
  ctx.restore();

  // Bottom MICR clear band (pure white)
  const micrBandTop = bodyY + bodyH + 14;
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(bodyX, micrBandTop, bodyW, 148);

  // Subtle dashed guide lines showing MICR clear zone
  const micrTextY = micrBandTop + 88;
  const symTopY = micrBandTop + 44;
  const symH = 52;
  ctx.fillStyle = '#111111';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.font = '700 62px "Courier New", monospace';

  // Center the MICR line precisely across the bottom strip
  const routingTxt = routingDisplay;
  const acctTxt = acctDisplay;
  const checkTxt = checkNum;
  const gap = 90;
  const estimatedW =
    2 * 40 + ctx.measureText(routingTxt).width + gap + ctx.measureText(acctTxt).width + 38 + gap + ctx.measureText(checkTxt).width;
  let mx = Math.max(120, (W - estimatedW) / 2);

  mx = drawCanvasMicrTransit(ctx, mx, symTopY, symH);
  ctx.fillText(routingTxt, mx, micrTextY);
  mx += ctx.measureText(routingTxt).width + 10;
  mx = drawCanvasMicrTransit(ctx, mx, symTopY, symH);

  mx += gap;
  ctx.fillText(acctTxt, mx, micrTextY);
  mx += ctx.measureText(acctTxt).width + 10;
  mx = drawCanvasMicrOnUs(ctx, mx, symTopY, symH);

  mx += gap;
  ctx.fillText(checkTxt, mx, micrTextY);

  // Subtle cut/verification line border around entire PNG check card
  ctx.strokeStyle = '#CFC9C4';
  ctx.setLineDash([12, 8]);
  ctx.lineWidth = 3;
  ctx.strokeRect(10, 10, W - 20, H - 20);
  ctx.setLineDash([]);

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error('Failed to export PNG'))),
      'image/png',
      1.0
    );
  });
  const slug = getSafeFileSlug(data.accountMask || data.accountName);
  triggerBlobDownload(blob, `wells-fargo-voided-check-${slug}.png`);
}

/**
 * Generate a high-resolution vector US Letter PDF Direct Deposit / ACH Account
 * Verification Sheet featuring the Wells Fargo Voided Check and structured account details.
 */
export function exportVoidedCheckPdf(data: VoidedCheckData): void {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'pt',
    format: 'letter',
    compress: true,
  });
  const pageW = doc.internal.pageSize.getWidth(); // 612pt
  const pageH = doc.internal.pageSize.getHeight(); // 792pt
  const margin = 36;
  const contentW = pageW - margin * 2; // 540pt

  const acctDisplay = formatVoidedCheckAccountNumber(
    data.accountNumber,
    data.accountMask,
    data.masked
  );
  const routingDisplay = data.achRoutingNumber || 'Unavailable';
  const wireDisplay = data.domesticWireRoutingNumber || 'Unavailable';
  const swiftDisplay = data.internationalSwiftCode || 'Unavailable';
  const checkNum = data.checkNumber.trim() || '1001';
  const fracRouting = getFractionalRoutingLabel(routingDisplay);
  const typeLabel =
    data.accountType.toLowerCase() === 'savings'
      ? 'Business Savings'
      : 'Business Checking';

  // Top red bar header
  doc.setFillColor(215, 30, 40);
  doc.rect(margin, 32, 42, 42, 'F');
  doc.setFillColor(255, 205, 65);
  doc.rect(margin, 70, 42, 4, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('times', 'bold');
  doc.setFontSize(8.2);
  doc.text('WELLS', margin + 21, 50, { align: 'center' });
  doc.text('FARGO', margin + 21, 61, { align: 'center' });

  doc.setTextColor(20, 20, 20);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(17);
  doc.text('Voided Check — Account Verification', margin + 54, 51);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.8);
  doc.setTextColor(92, 85, 81);
  doc.text(
    `${data.bankName}  |  Direct Deposit, Payroll & ACH Verification  |  Generated ${data.dateLabel}`,
    margin + 54,
    66
  );

  doc.setDrawColor(215, 30, 40);
  doc.setLineWidth(1.5);
  doc.line(margin, 86, pageW - margin, 86);

  // Brief intro line
  doc.setTextColor(59, 51, 49);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.6);
  doc.text(
    'Provide this non-negotiable voided check to your employer, payroll provider, payment processor, or vendor to verify your Wells Fargo routing and account numbers for electronic deposits (ACH) and wire transfers.',
    margin,
    104,
    { maxWidth: contentW }
  );

  // ===== VECTOR VOIDED CHECK =====
  const cx = margin;
  const cy = 132;
  const cw = contentW; // 540pt
  const checkBodyH = 200;
  const micrH = 38;
  const totalCheckH = checkBodyH + micrH;

  // Outer dashed scissor frame
  doc.setDrawColor(190, 184, 180);
  doc.setLineWidth(0.75);
  doc.setLineDashPattern([4, 3], 0);
  doc.rect(cx - 4, cy - 4, cw + 8, totalCheckH + 8);
  doc.setLineDashPattern([], 0);

  // Check background pale tint
  doc.setFillColor(246, 248, 249);
  doc.rect(cx, cy, cw, checkBodyH, 'F');

  // Subtle horizontal wave/weave lines for security texture
  doc.setDrawColor(225, 233, 236);
  doc.setLineWidth(0.35);
  for (let i = 1; i < 20; i++) {
    doc.line(cx + 2, cy + i * 10, cx + cw - 2, cy + i * 10);
  }
  doc.setDrawColor(238, 232, 230);
  for (let i = 1; i < 26; i++) {
    doc.line(cx + i * 20, cy + 2, cx + i * 20, cy + checkBodyH - 2);
  }

  // Double border on check face
  doc.setDrawColor(109, 103, 99);
  doc.setLineWidth(1.1);
  doc.rect(cx, cy, cw, checkBodyH);
  doc.setDrawColor(184, 178, 174);
  doc.setLineWidth(0.5);
  doc.rect(cx + 3, cy + 3, cw - 6, checkBodyH - 6);

  // Business name & address (top-left)
  doc.setTextColor(20, 20, 20);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.text(data.businessName.toUpperCase(), cx + 16, cy + 24);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6.9);
  doc.setTextColor(59, 51, 49);
  doc.text(data.streetAddress.toUpperCase(), cx + 16, cy + 34);
  doc.text(data.cityStateZip.toUpperCase(), cx + 16, cy + 43);

  // Wells Fargo red badge (top-center)
  const bx = cx + 236;
  const by = cy + 12;
  const bs = 32;
  doc.setFillColor(215, 30, 40);
  doc.rect(bx, by, bs, bs, 'F');
  doc.setFillColor(255, 205, 65);
  doc.rect(bx, by + bs - 2.6, bs, 2.6, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('times', 'bold');
  doc.setFontSize(6.3);
  doc.text('WELLS', bx + bs / 2, by + 13.5, { align: 'center' });
  doc.text('FARGO', bx + bs / 2, by + 22, { align: 'center' });

  doc.setTextColor(20, 20, 20);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.8);
  doc.text(data.bankName, bx + bs + 6, by + 11);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6.0);
  doc.setTextColor(78, 71, 68);
  doc.text(data.bankBranchLine, bx + bs + 6, by + 19.5);
  doc.text(data.bankWebsite, bx + bs + 6, by + 27.5);

  // Check # & fractional routing (top-right)
  doc.setTextColor(20, 20, 20);
  doc.setFont('courier', 'bold');
  doc.setFontSize(11.5);
  doc.text(checkNum, cx + cw - 16, cy + 24, { align: 'right' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(5.8);
  doc.setTextColor(85, 78, 75);
  doc.text(fracRouting, cx + cw - 16, cy + 33, { align: 'right' });

  // Date field
  doc.setTextColor(59, 51, 49);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6.2);
  doc.text('DATE', cx + 388, cy + 62);
  doc.setDrawColor(20, 20, 20);
  doc.setLineWidth(0.75);
  doc.line(cx + 410, cy + 64, cx + cw - 16, cy + 64);
  doc.setTextColor(20, 20, 20);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.4);
  doc.text(data.dateLabel, (cx + 410 + cx + cw - 16) / 2, cy + 60.5, {
    align: 'center',
  });

  // Pay to the order of
  doc.setTextColor(59, 51, 49);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(5.6);
  doc.text('PAY TO THE', cx + 16, cy + 84);
  doc.text('ORDER OF', cx + 16, cy + 91);
  doc.line(cx + 56, cy + 92, cx + 398, cy + 92);
  doc.setTextColor(179, 27, 36);
  doc.setFont('courier', 'bold');
  doc.setFontSize(9.5);
  doc.text('***  V O I D  —  DO NOT DEPOSIT  ***', cx + 66, cy + 88);

  // Dollar amount box
  doc.setTextColor(20, 20, 20);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.text('$', cx + 406, cy + 89.5);
  doc.setFillColor(255, 255, 255);
  doc.rect(cx + 416, cy + 75, 108, 18, 'FD');
  doc.setTextColor(179, 27, 36);
  doc.setFont('courier', 'bold');
  doc.setFontSize(8.2);
  doc.text('*** VOID ***', cx + 470, cy + 87, { align: 'center' });

  // Spelled-out amount line
  doc.setDrawColor(20, 20, 20);
  doc.line(cx + 16, cy + 118, cx + 470, cy + 118);
  doc.setTextColor(85, 78, 75);
  doc.setFont('courier', 'bold');
  doc.setFontSize(6.2);
  doc.text(
    '*** VOID — NON-NEGOTIABLE — FOR DIRECT DEPOSIT / ACH VERIFICATION ONLY ***',
    cx + 22,
    cy + 114.5
  );
  doc.setTextColor(20, 20, 20);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6.8);
  doc.text('DOLLARS', cx + 476, cy + 117.5);

  // Account info note on check face
  doc.setTextColor(78, 71, 68);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6.2);
  doc.text(
    `ACCOUNT TYPE: ${typeLabel.toUpperCase()}  •  ${data.accountName.toUpperCase()}`,
    cx + 16,
    cy + 136
  );
  doc.setFont('courier', 'bold');
  doc.setFontSize(6.2);
  doc.setTextColor(20, 20, 20);
  doc.text(`ACH RTN: ${routingDisplay}   |   ACCT: ${acctDisplay}`, cx + 16, cy + 146);

  // Memo & Signature lines
  doc.setTextColor(59, 51, 49);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6.2);
  doc.text('MEMO', cx + 16, cy + 174);
  doc.setDrawColor(20, 20, 20);
  doc.line(cx + 42, cy + 175.5, cx + 266, cy + 175.5);
  doc.setFont('helvetica', 'italic');
  doc.setFontSize(6.8);
  doc.setTextColor(20, 20, 20);
  doc.text(data.memo, cx + 46, cy + 172, { maxWidth: 215 });

  doc.line(cx + 322, cy + 175.5, cx + cw - 16, cy + 175.5);
  doc.setTextColor(179, 27, 36);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.6);
  doc.text('VOID — DO NOT SIGN', (cx + 322 + cx + cw - 16) / 2, cy + 171, {
    align: 'center',
  });
  doc.setTextColor(102, 94, 92);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(4.6);
  doc.text('MP   AUTHORIZED SIGNATURE', (cx + 322 + cx + cw - 16) / 2, cy + 182, {
    align: 'center',
  });

  // Security micro-print line
  doc.setTextColor(123, 116, 112);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(4.3);
  doc.text(
    'SECURITY FEATURES INCLUDED. DETAILS ON BACK.  •  NON-NEGOTIABLE VOIDED CHECK  •  FOR DIRECT DEPOSIT / ACH VERIFICATION ONLY',
    cx + cw / 2,
    cy + checkBodyH - 6.5,
    { align: 'center' }
  );

  // Diagonal red translucent VOID watermark (uses jsPDF GState opacity when supported)
  doc.saveGraphicsState();
  const GStateCtor = (doc as unknown as { GState?: new (opts: { opacity: number }) => unknown })
    .GState;
  if (GStateCtor) {
    doc.setGState(new GStateCtor({ opacity: 0.23 }));
  }
  doc.setTextColor(215, 30, 40);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(78);
  doc.text('VOID', cx + cw * 0.46, cy + checkBodyH * 0.62, {
    align: 'center',
    angle: 19,
  });
  doc.setFontSize(22);
  doc.text('VOID', cx + 88, cy + 68, { align: 'center', angle: 16 });
  doc.text('VOID', cx + cw - 82, cy + 150, { align: 'center', angle: 16 });
  doc.restoreGraphicsState();

  // White MICR band at bottom
  const micrBandY = cy + checkBodyH;
  doc.setFillColor(255, 255, 255);
  doc.rect(cx, micrBandY, cw, micrH, 'F');
  doc.setFont('courier', 'bold');
  doc.setFontSize(13.5);
  doc.setTextColor(17, 17, 17);

  const symY = micrBandY + 13;
  const symH = 11.5;
  const txtY = micrBandY + 23;
  const routingClean = data.achRoutingNumber || '000000000';
  const rW = doc.getTextWidth(routingClean);
  const aW = doc.getTextWidth(acctDisplay);
  const cW = doc.getTextWidth(checkNum);
  const gap = 24;
  const micrTotalW = 9 + rW + 2 + 9 + gap + aW + 2 + 7.5 + gap + cW;
  let mx = Math.max(cx + 24, cx + (cw - micrTotalW) / 2);

  const routingStartX = mx;
  mx = drawPdfMicrTransit(doc, mx, symY, symH);
  doc.text(routingClean, mx, txtY);
  mx += rW + 2;
  mx = drawPdfMicrTransit(doc, mx, symY, symH);
  const routingEndX = mx - 2;

  mx += gap;
  const acctStartX = mx;
  doc.text(acctDisplay, mx, txtY);
  mx += aW + 2;
  mx = drawPdfMicrOnUs(doc, mx, symY, symH);
  const acctEndX = mx - 2;

  mx += gap;
  const chkStartX = mx;
  doc.text(checkNum, mx, txtY);
  const chkEndX = mx + cW;

  // Callout brackets under MICR line
  const capY = cy + totalCheckH + 16;
  doc.setDrawColor(140, 134, 130);
  doc.setLineWidth(0.5);
  doc.setTextColor(92, 85, 81);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6.5);
  [
    { x1: routingStartX, x2: routingEndX, label: 'Routing Number (ACH)' },
    { x1: acctStartX, x2: acctEndX, label: 'Account Number' },
    { x1: chkStartX, x2: chkEndX, label: 'Check #' },
  ].forEach(({ x1, x2, label }) => {
    doc.line(x1, capY - 6, x2, capY - 6);
    doc.line(x1, capY - 9, x1, capY - 6);
    doc.line(x2, capY - 9, x2, capY - 6);
    doc.text(label, (x1 + x2) / 2, capY + 2, { align: 'center' });
  });

  // ===== VERIFIED ACCOUNT & ROUTING DETAILS BOX =====
  const boxY = capY + 28;
  doc.setFillColor(250, 248, 247);
  doc.rect(margin, boxY, contentW, 24, 'F');
  doc.setDrawColor(215, 30, 40);
  doc.setLineWidth(1.2);
  doc.line(margin, boxY + 24, margin + contentW, boxY + 24);
  doc.setTextColor(20, 20, 20);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.text('Account & Routing Verification Summary', margin + 10, boxY + 15.5);

  const summaryRows: Array<[string, string]> = [
    ['Financial Institution', `${data.bankName} — ${data.bankBranchLine}`],
    ['Account Holder / Business', data.businessName],
    ['Mailing Address', `${data.streetAddress}, ${data.cityStateZip}`],
    ['Account Type', `${typeLabel} — ${data.accountName}`],
    ['Direct Deposit / ACH Routing #', routingDisplay],
    ['Domestic Wire Routing #', wireDisplay],
    ['Account Number', acctDisplay],
    ['International Wire (SWIFT / BIC)', swiftDisplay],
    ['Verification Check # / Status', `#${checkNum}  —  VOID (Non-Negotiable)`],
  ];

  let ry = boxY + 24;
  summaryRows.forEach(([label, val], idx) => {
    const rowH = 22;
    if (idx % 2 === 1) {
      doc.setFillColor(252, 251, 250);
      doc.rect(margin, ry, contentW, rowH, 'F');
    }
    doc.setDrawColor(232, 226, 222);
    doc.setLineWidth(0.5);
    doc.line(margin, ry + rowH, margin + contentW, ry + rowH);
    doc.setTextColor(85, 78, 75);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.8);
    doc.text(label, margin + 10, ry + 14.5);
    doc.setTextColor(20, 20, 20);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.2);
    doc.text(val, margin + contentW - 10, ry + 14.5, { align: 'right' });
    ry += rowH;
  });

  // Outer border on summary table
  doc.setDrawColor(210, 204, 200);
  doc.setLineWidth(0.6);
  doc.rect(margin, boxY, contentW, ry - boxY);

  // Instructions & disclaimer block
  const noteY = ry + 26;
  doc.setFillColor(255, 248, 246);
  doc.rect(margin, noteY, contentW, 66, 'F');
  doc.setFillColor(215, 30, 40);
  doc.rect(margin, noteY, 3.5, 66, 'F');
  doc.setTextColor(20, 20, 20);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.8);
  doc.text('Important Notice — Non-Negotiable Verification Document', margin + 12, noteY + 17);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.8);
  doc.setTextColor(59, 51, 49);
  doc.text(
    'This voided check is marked VOID strictly for account verification, direct deposit setup, payroll enrollment, and authorized ACH payments or debits. It holds no monetary value and cannot be signed, cashed, endorsed, or deposited. For domestic wire transfers, always use the Domestic Wire Routing Number listed above rather than the Direct Deposit / ACH routing number.',
    margin + 12,
    noteY + 31,
    { maxWidth: contentW - 24 }
  );

  // Subtle bottom bank copyright line (no page numbering at bottom)
  doc.setFontSize(7);
  doc.setTextColor(120, 114, 110);
  doc.text(
    'Wells Fargo Bank, N.A. Member FDIC. Deposits verified through Business Online Banking.',
    margin,
    pageH - 28
  );

  const slug = getSafeFileSlug(data.accountMask || data.accountName);
  doc.save(`wells-fargo-voided-check-${slug}.pdf`);
}

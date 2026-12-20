import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Copy,
  Download,
  Eye,
  EyeOff,
  FileImage,
  Pencil,
  Printer,
  RotateCcw,
  ShieldCheck,
} from 'lucide-react';
import type { SqlBusinessAccount } from '../lib/api';
import {
  DEFAULT_VOIDED_CHECK_BUSINESS,
  VoidedCheckData,
  buildAchCopySummary,
  exportVoidedCheckPdf,
  exportVoidedCheckPng,
  formatVoidedCheckAccountNumber,
  getFractionalRoutingLabel,
} from '../lib/voidedCheckExport';

interface VoidedCheckModalProps {
  open: boolean;
  onClose: () => void;
  accounts: SqlBusinessAccount[];
  initialAccountId?: number;
  referenceDate: Date;
}

/** Crisp inline SVG E-13B MICR Transit symbol (⑆) */
const MicrTransitSvg: React.FC<{ className?: string }> = ({ className = 'h-[18px] w-[14px]' }) => (
  <svg
    viewBox="0 0 11 14"
    fill="currentColor"
    aria-hidden="true"
    className={`inline-block shrink-0 ${className}`}
  >
    <rect x="0" y="0" width="1.9" height="14" />
    <rect x="3.1" y="1.4" width="2.5" height="3.2" />
    <rect x="3.1" y="9.4" width="2.5" height="3.2" />
    <rect x="6.8" y="0" width="1.9" height="14" />
  </svg>
);

/** Crisp inline SVG E-13B MICR On-Us symbol (⑈) */
const MicrOnUsSvg: React.FC<{ className?: string }> = ({ className = 'h-[18px] w-[12px]' }) => (
  <svg
    viewBox="0 0 9 14"
    fill="currentColor"
    aria-hidden="true"
    className={`inline-block shrink-0 ${className}`}
  >
    <rect x="0" y="1.4" width="2.6" height="3.2" />
    <rect x="0" y="9.4" width="2.6" height="3.2" />
    <rect x="4.1" y="0" width="2.4" height="14" />
  </svg>
);

function formatCheckDate(date: Date): string {
  return date.toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });
}

export const VoidedCheckModal: React.FC<VoidedCheckModalProps> = ({
  open,
  onClose,
  accounts,
  initialAccountId,
  referenceDate,
}) => {
  const defaultAccountId = useMemo(() => {
    if (initialAccountId && accounts.some((a) => a.id === initialAccountId)) {
      return initialAccountId;
    }
    const checking = accounts.find((a) => a.accountType === 'checking');
    return checking?.id ?? accounts[0]?.id ?? 0;
  }, [accounts, initialAccountId]);

  const [selectedId, setSelectedId] = useState<number>(defaultAccountId);
  const [showEditor, setShowEditor] = useState(false);
  const [masked, setMasked] = useState(false);
  const [businessName, setBusinessName] = useState(DEFAULT_VOIDED_CHECK_BUSINESS.businessName);
  const [streetAddress, setStreetAddress] = useState(DEFAULT_VOIDED_CHECK_BUSINESS.streetAddress);
  const [cityStateZip, setCityStateZip] = useState(DEFAULT_VOIDED_CHECK_BUSINESS.cityStateZip);
  const [checkNumber, setCheckNumber] = useState(DEFAULT_VOIDED_CHECK_BUSINESS.checkNumber);
  const [dateLabel, setDateLabel] = useState(() => formatCheckDate(referenceDate));
  const [memo, setMemo] = useState(DEFAULT_VOIDED_CHECK_BUSINESS.memo);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [exporting, setExporting] = useState<'pdf' | 'png' | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setSelectedId(defaultAccountId);
      setDateLabel(formatCheckDate(referenceDate));
      setNotice(null);
      setCopiedKey(null);
    }
  }, [open, defaultAccountId, referenceDate]);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  const activeAccount = useMemo(
    () => accounts.find((a) => a.id === selectedId) ?? accounts[0],
    [accounts, selectedId]
  );

  const checkData: VoidedCheckData | null = useMemo(() => {
    if (!activeAccount) return null;
    return {
      bankName: DEFAULT_VOIDED_CHECK_BUSINESS.bankName,
      bankBranchLine: DEFAULT_VOIDED_CHECK_BUSINESS.bankBranchLine,
      bankWebsite: DEFAULT_VOIDED_CHECK_BUSINESS.bankWebsite,
      accountName: activeAccount.name,
      accountType: activeAccount.accountType,
      accountNumber: activeAccount.accountNumber || '',
      accountMask: activeAccount.mask,
      achRoutingNumber: activeAccount.achRoutingNumber || '',
      domesticWireRoutingNumber: activeAccount.domesticWireRoutingNumber || '',
      internationalSwiftCode: activeAccount.internationalSwiftCode || '',
      businessName: businessName.trim() || DEFAULT_VOIDED_CHECK_BUSINESS.businessName,
      streetAddress: streetAddress.trim() || DEFAULT_VOIDED_CHECK_BUSINESS.streetAddress,
      cityStateZip: cityStateZip.trim() || DEFAULT_VOIDED_CHECK_BUSINESS.cityStateZip,
      checkNumber: checkNumber.trim() || DEFAULT_VOIDED_CHECK_BUSINESS.checkNumber,
      dateLabel: dateLabel.trim() || formatCheckDate(referenceDate),
      memo: memo.trim() || DEFAULT_VOIDED_CHECK_BUSINESS.memo,
      masked,
    };
  }, [
    activeAccount,
    businessName,
    streetAddress,
    cityStateZip,
    checkNumber,
    dateLabel,
    memo,
    masked,
    referenceDate,
  ]);

  if (!open || !checkData) return null;

  const acctDisplay = formatVoidedCheckAccountNumber(
    checkData.accountNumber,
    checkData.accountMask,
    checkData.masked
  );
  const routingDisplay = checkData.achRoutingNumber || 'Unavailable';
  const fracRouting = getFractionalRoutingLabel(checkData.achRoutingNumber || '');
  const accountTypeLabel =
    checkData.accountType.toLowerCase() === 'savings' ? 'Business Savings' : 'Business Checking';

  const handleCopy = async (key: string, value: string, label: string) => {
    if (!value || value === 'Unavailable') return;
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      setNotice(`Copied ${label} to clipboard.`);
      setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 2000);
    } catch {
      setNotice('Clipboard access unavailable. Please copy manually.');
    }
  };

  const handlePrint = () => {
    document.body.classList.add('printing-voided-check');
    setTimeout(() => {
      window.print();
      setTimeout(() => {
        document.body.classList.remove('printing-voided-check');
      }, 400);
    }, 50);
  };

  const handleDownloadPdf = () => {
    setExporting('pdf');
    setNotice(null);
    try {
      exportVoidedCheckPdf(checkData);
      setNotice('Downloaded Wells Fargo Voided Check verification PDF.');
    } catch {
      setNotice('Unable to generate PDF. Please try again.');
    } finally {
      setExporting(null);
    }
  };

  const handleDownloadPng = async () => {
    setExporting('png');
    setNotice(null);
    try {
      await exportVoidedCheckPng(checkData);
      setNotice('Downloaded high-resolution Voided Check PNG (300 DPI).');
    } catch {
      setNotice('Unable to generate PNG image. Please try again.');
    } finally {
      setExporting(null);
    }
  };

  const handleReset = () => {
    setBusinessName(DEFAULT_VOIDED_CHECK_BUSINESS.businessName);
    setStreetAddress(DEFAULT_VOIDED_CHECK_BUSINESS.streetAddress);
    setCityStateZip(DEFAULT_VOIDED_CHECK_BUSINESS.cityStateZip);
    setCheckNumber(DEFAULT_VOIDED_CHECK_BUSINESS.checkNumber);
    setDateLabel(formatCheckDate(referenceDate));
    setMemo(DEFAULT_VOIDED_CHECK_BUSINESS.memo);
    setMasked(false);
    setNotice('Reset check details to default account values.');
  };

  return (
    <div
      className="fixed inset-0 z-[70] bg-[#EFECE8] flex flex-col overflow-hidden voided-check-print-root"
      role="dialog"
      aria-modal="true"
      aria-label="Wells Fargo Voided Check — Account Verification"
    >
      {/* Top Toolbar */}
      <header className="voided-check-no-print bg-white border-b border-[#D8D3CE] px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3 shrink-0 shadow-xs">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-[#CFC9C4] bg-white hover:bg-[#F4F0ED] text-[13px] font-semibold text-[#141414] cursor-pointer shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
            Back
          </button>
          <div className="min-w-0">
            <h1 className="text-[16px] sm:text-[18px] font-bold text-[#141414] truncate">
              Voided Check — Account Verification
            </h1>
            <p className="text-[12px] text-[#665E5C] truncate">
              {checkData.bankName} · {checkData.accountName} ({checkData.accountMask})
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setMasked((prev) => !prev)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-[#CFC9C4] bg-white hover:bg-[#F4F0ED] text-[12.5px] font-semibold text-[#3B3331] cursor-pointer"
          >
            {masked ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
            {masked ? 'Show Full #' : 'Mask #'}
          </button>

          <button
            type="button"
            onClick={() => setShowEditor((prev) => !prev)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-[12.5px] font-semibold cursor-pointer transition-colors ${
              showEditor
                ? 'bg-[#3B3331] text-white border-[#3B3331]'
                : 'bg-white text-[#141414] border-[#CFC9C4] hover:bg-[#F4F0ED]'
            }`}
          >
            <Pencil className="w-3.5 h-3.5" />
            Edit Details
          </button>

          <button
            type="button"
            onClick={handlePrint}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-[#CFC9C4] bg-white hover:bg-[#F4F0ED] text-[12.5px] font-semibold text-[#141414] cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            Print
          </button>

          <button
            type="button"
            disabled={exporting !== null}
            onClick={() => void handleDownloadPng()}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#3B3331] hover:bg-[#141414] disabled:opacity-60 text-white text-[12.5px] font-semibold cursor-pointer"
          >
            <FileImage className="w-3.5 h-3.5" />
            {exporting === 'png' ? 'PNG...' : 'Download PNG'}
          </button>

          <button
            type="button"
            disabled={exporting !== null}
            onClick={handleDownloadPdf}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#D71E28] hover:bg-[#B31B24] disabled:opacity-60 text-white text-[12.5px] font-semibold cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            {exporting === 'pdf' ? 'PDF...' : 'Download PDF'}
          </button>
        </div>
      </header>

      {/* Collapsible Editor Panel */}
      {showEditor && (
        <div className="voided-check-no-print bg-[#FAF8F7] border-b border-[#D8D3CE] px-4 sm:px-6 py-4 shrink-0">
          <div className="max-w-[960px] mx-auto space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-[12.5px] font-semibold text-[#3B3331]">
                Customize printed check details (preview &amp; exports only — does not alter your live account)
              </div>
              <button
                type="button"
                onClick={handleReset}
                className="inline-flex items-center gap-1 text-[12px] font-semibold text-[#B31B24] hover:underline cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset defaults
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {accounts.length > 1 && (
                <div>
                  <label className="block text-[11.5px] font-semibold text-[#554E4B] mb-1">
                    Account
                  </label>
                  <select
                    value={activeAccount?.id ?? ''}
                    onChange={(e) => setSelectedId(Number(e.target.value))}
                    className="w-full px-2.5 py-1.5 text-[13px] border border-[#C7C2BF] rounded bg-white text-[#141414]"
                  >
                    {accounts.map((acc) => (
                      <option key={acc.id} value={acc.id}>
                        {acc.name} ({acc.mask})
                      </option>
                    ))}
                  </select>
                </div>
              )}
              <div>
                <label className="block text-[11.5px] font-semibold text-[#554E4B] mb-1">
                  Business Name
                </label>
                <input
                  type="text"
                  value={businessName}
                  onChange={(e) => setBusinessName(e.target.value)}
                  className="w-full px-2.5 py-1.5 text-[13px] border border-[#C7C2BF] rounded bg-white text-[#141414]"
                />
              </div>
              <div>
                <label className="block text-[11.5px] font-semibold text-[#554E4B] mb-1">
                  Street Address
                </label>
                <input
                  type="text"
                  value={streetAddress}
                  onChange={(e) => setStreetAddress(e.target.value)}
                  className="w-full px-2.5 py-1.5 text-[13px] border border-[#C7C2BF] rounded bg-white text-[#141414]"
                />
              </div>
              <div>
                <label className="block text-[11.5px] font-semibold text-[#554E4B] mb-1">
                  City, State ZIP
                </label>
                <input
                  type="text"
                  value={cityStateZip}
                  onChange={(e) => setCityStateZip(e.target.value)}
                  className="w-full px-2.5 py-1.5 text-[13px] border border-[#C7C2BF] rounded bg-white text-[#141414]"
                />
              </div>
              <div>
                <label className="block text-[11.5px] font-semibold text-[#554E4B] mb-1">
                  Check #
                </label>
                <input
                  type="text"
                  value={checkNumber}
                  onChange={(e) => setCheckNumber(e.target.value)}
                  maxLength={10}
                  className="w-full px-2.5 py-1.5 text-[13px] border border-[#C7C2BF] rounded bg-white text-[#141414] tabular-nums"
                />
              </div>
              <div>
                <label className="block text-[11.5px] font-semibold text-[#554E4B] mb-1">
                  Date
                </label>
                <input
                  type="text"
                  value={dateLabel}
                  onChange={(e) => setDateLabel(e.target.value)}
                  className="w-full px-2.5 py-1.5 text-[13px] border border-[#C7C2BF] rounded bg-white text-[#141414]"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-[11.5px] font-semibold text-[#554E4B] mb-1">
                  Memo Line
                </label>
                <input
                  type="text"
                  value={memo}
                  onChange={(e) => setMemo(e.target.value)}
                  className="w-full px-2.5 py-1.5 text-[13px] border border-[#C7C2BF] rounded bg-white text-[#141414]"
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Main Scrollable Preview Canvas */}
      <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-6">
        <div className="max-w-[960px] mx-auto space-y-6">
          {notice && (
            <div className="voided-check-no-print flex items-center gap-2 bg-emerald-50 border border-emerald-200 text-emerald-900 rounded-md px-4 py-2.5 text-[13px] font-medium">
              <Check className="w-4 h-4 text-emerald-700 shrink-0" />
              <span>{notice}</span>
            </div>
          )}

          {/* Print Sheet Title (visible nicely on screen & print) */}
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#D8D3CE]">
            <div>
              <div className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#B31B24]">
                Official Account Verification
              </div>
              <p className="text-[13px] text-[#3B3331] mt-0.5">
                Use this non-negotiable Wells Fargo voided check to verify routing and account details for direct deposit, payroll, or ACH payments.
              </p>
            </div>
            {accounts.length > 1 && !showEditor && (
              <select
                aria-label="Select account for voided check"
                value={activeAccount?.id ?? ''}
                onChange={(e) => setSelectedId(Number(e.target.value))}
                className="voided-check-no-print px-3 py-1.5 text-[12.5px] font-medium border border-[#C7C2BF] rounded-md bg-white text-[#141414]"
              >
                {accounts.map((acc) => (
                  <option key={acc.id} value={acc.id}>
                    {acc.name} ({acc.mask})
                  </option>
                ))}
              </select>
            )}
          </div>

          {/* ===== AUTHENTIC WELLS FARGO BUSINESS VOIDED CHECK ===== */}
          <div className="overflow-x-auto pb-1">
            <div className="min-w-[680px] bg-white p-2 sm:p-2.5 rounded-sm border-2 border-dashed border-[#C7C1BC] shadow-[0_10px_30px_rgba(20,20,20,0.12)]">
              {/* Check Face Tinted Security Body */}
              <div className="relative border-2 border-[#6D6763] bg-gradient-to-br from-[#F4F7F8] via-[#FDFCFA] to-[#EFF4F6] overflow-hidden">
                {/* Security Guilloché Wave SVG Pattern */}
                <svg
                  className="absolute inset-0 w-full h-full pointer-events-none select-none opacity-65"
                  xmlns="http://www.w3.org/2000/svg"
                  preserveAspectRatio="none"
                  aria-hidden="true"
                >
                  <defs>
                    <pattern
                      id="wfCheckSecurityWeave"
                      width="120"
                      height="32"
                      patternUnits="userSpaceOnUse"
                    >
                      <path
                        d="M0 16 Q 30 4, 60 16 T 120 16"
                        fill="none"
                        stroke="rgba(0,90,112,0.09)"
                        strokeWidth="1"
                      />
                      <path
                        d="M0 24 Q 30 12, 60 24 T 120 24"
                        fill="none"
                        stroke="rgba(215,30,40,0.05)"
                        strokeWidth="0.9"
                      />
                    </pattern>
                  </defs>
                  <rect width="100%" height="100%" fill="url(#wfCheckSecurityWeave)" />
                </svg>

                {/* Inner security hairline border */}
                <div className="relative m-[5px] border border-[#B8B2AE] px-5 sm:px-7 pt-5 pb-3.5">
                  {/* Top Row: Business Address | Wells Fargo Red Square Emblem | Check # */}
                  <div className="grid grid-cols-12 items-start gap-3">
                    <div className="col-span-5 text-left">
                      <div className="text-[15px] sm:text-[17px] font-bold tracking-[0.01em] text-[#141414] leading-tight">
                        {checkData.businessName.toUpperCase()}
                      </div>
                      <div className="text-[11px] font-semibold text-[#3B3331] mt-1 leading-snug">
                        <div>{checkData.streetAddress.toUpperCase()}</div>
                        <div>{checkData.cityStateZip.toUpperCase()}</div>
                      </div>
                    </div>

                    <div className="col-span-4 flex items-center justify-center gap-2.5 pt-0.5">
                      <div className="w-[46px] h-[46px] bg-[#D71E28] border-b-[4px] border-[#FFCD41] flex flex-col items-center justify-center shrink-0 shadow-xs">
                        <span className="font-serif text-[8.5px] font-bold leading-[1.08] text-white tracking-[0.04em]">
                          WELLS
                        </span>
                        <span className="font-serif text-[8.5px] font-bold leading-[1.08] text-white tracking-[0.04em]">
                          FARGO
                        </span>
                      </div>
                      <div className="text-left leading-tight">
                        <div className="text-[12px] font-bold text-[#141414]">
                          {checkData.bankName}
                        </div>
                        <div className="text-[10px] text-[#554E4B]">
                          {checkData.bankBranchLine}
                        </div>
                        <div className="text-[10px] text-[#554E4B]">
                          {checkData.bankWebsite}
                        </div>
                      </div>
                    </div>

                    <div className="col-span-3 text-right">
                      <div className="font-mono text-[18px] font-bold text-[#141414] leading-none tabular-nums">
                        {checkData.checkNumber}
                      </div>
                      <div className="text-[9.5px] font-semibold text-[#554E4B] mt-1 tabular-nums">
                        {fracRouting}
                      </div>
                    </div>
                  </div>

                  {/* Date Line */}
                  <div className="mt-4 flex justify-end items-end gap-2">
                    <span className="text-[10px] font-bold uppercase tracking-wide text-[#3B3331]">
                      Date
                    </span>
                    <div className="w-[190px] border-b border-[#141414] text-center text-[12px] font-semibold text-[#141414] pb-0.5">
                      {checkData.dateLabel}
                    </div>
                  </div>

                  {/* Pay To The Order Of + Dollar Box */}
                  <div className="mt-4 flex items-end gap-3">
                    <div className="flex-1 flex items-end gap-2 min-w-0">
                      <div className="text-[8.5px] font-bold uppercase leading-[1.15] text-[#3B3331] shrink-0 pb-0.5">
                        <div>Pay to the</div>
                        <div>order of</div>
                      </div>
                      <div className="flex-1 border-b border-[#141414] pb-0.5 px-2 font-mono text-[13.5px] sm:text-[15px] font-bold tracking-[0.08em] text-[#B31B24] truncate">
                        *** V O I D — DO NOT DEPOSIT ***
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <span className="text-[16px] font-bold text-[#141414]">$</span>
                      <div className="w-[155px] h-[30px] border border-[#141414] bg-white flex items-center justify-center font-mono text-[13px] font-bold tracking-[0.05em] text-[#B31B24]">
                        *** VOID ***
                      </div>
                    </div>
                  </div>

                  {/* Spelled-out Amount Line */}
                  <div className="mt-5 flex items-end gap-2">
                    <div className="flex-1 border-b border-[#141414] pb-0.5 px-1 font-mono text-[10px] sm:text-[10.5px] font-bold text-[#554E4B] tracking-[0.03em]">
                      *** VOID — NON-NEGOTIABLE — FOR DIRECT DEPOSIT / ACH VERIFICATION ONLY ***
                    </div>
                    <span className="text-[10px] font-bold uppercase text-[#141414] shrink-0 pb-0.5">
                      Dollars
                    </span>
                  </div>

                  {/* Account Reference Note */}
                  <div className="mt-3 text-[10px] text-[#4E4744] space-y-0.5">
                    <div className="font-semibold uppercase tracking-[0.02em]">
                      Account Type: {accountTypeLabel} &nbsp;•&nbsp; {checkData.accountName}
                    </div>
                    <div className="font-mono font-semibold text-[#141414] tabular-nums">
                      ACH RTN: {routingDisplay} &nbsp;|&nbsp; ACCT: {acctDisplay}
                    </div>
                  </div>

                  {/* Memo & Signature Row */}
                  <div className="mt-7 grid grid-cols-12 items-end gap-6">
                    <div className="col-span-6 flex items-end gap-2">
                      <span className="text-[10px] font-bold uppercase text-[#3B3331] shrink-0 pb-0.5">
                        Memo
                      </span>
                      <div className="flex-1 border-b border-[#141414] pb-0.5 px-1 text-[11.5px] italic text-[#141414] truncate">
                        {checkData.memo}
                      </div>
                    </div>
                    <div className="col-span-6 text-center">
                      <div className="border-b border-[#141414] pb-0.5 text-[11.5px] font-bold tracking-[0.12em] text-[#B31B24]">
                        VOID — DO NOT SIGN
                      </div>
                      <div className="text-[7.5px] font-semibold uppercase tracking-[0.12em] text-[#665E5C] mt-0.5">
                        MP &nbsp; Authorized Signature
                      </div>
                    </div>
                  </div>

                  {/* Micro-print Bottom Edge */}
                  <div className="mt-3.5 text-center text-[7px] font-semibold uppercase tracking-[0.08em] text-[#7B7470]">
                    Security features included. Details on back. &nbsp;•&nbsp; Non-negotiable voided check &nbsp;•&nbsp; For direct deposit / ACH verification only
                  </div>

                  {/* Prominent Diagonal Red Translucent VOID Stamps */}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none select-none absolute inset-0 flex items-center justify-center overflow-hidden"
                  >
                    <span
                      className="-rotate-[19deg] font-black text-[112px] sm:text-[138px] leading-none tracking-[0.12em] text-[#D71E28]/22 border-y-[4px] border-[#D71E28]/22 px-6 py-1"
                    >
                      VOID
                    </span>
                  </div>
                  <div
                    aria-hidden="true"
                    className="pointer-events-none select-none absolute top-[34px] left-[13%] -rotate-[16deg] font-black text-[30px] tracking-[0.14em] text-[#D71E28]/14"
                  >
                    VOID
                  </div>
                  <div
                    aria-hidden="true"
                    className="pointer-events-none select-none absolute bottom-[48px] right-[8%] -rotate-[16deg] font-black text-[30px] tracking-[0.14em] text-[#D71E28]/16"
                  >
                    VOID
                  </div>
                </div>
              </div>

              {/* White MICR Clear Band */}
              <div className="bg-white pt-4 pb-2.5 px-4">
                <div className="flex items-center justify-center gap-6 sm:gap-9 font-mono text-[19px] sm:text-[23px] font-bold tracking-[0.08em] text-[#111111] tabular-nums">
                  {/* Routing (Transit) */}
                  <div className="flex flex-col items-center">
                    <div className="flex items-center gap-1.5">
                      <MicrTransitSvg />
                      <span>{checkData.achRoutingNumber || '000000000'}</span>
                      <MicrTransitSvg />
                    </div>
                    <div className="w-full border-t border-[#9E9793] mt-1.5 pt-0.5 text-center font-sans text-[9.5px] font-bold uppercase tracking-[0.06em] text-[#554E4B]">
                      Routing Number (ACH)
                    </div>
                  </div>

                  {/* Account Number (On-Us) */}
                  <div className="flex flex-col items-center">
                    <div className="flex items-center gap-1.5">
                      <span>{acctDisplay}</span>
                      <MicrOnUsSvg />
                    </div>
                    <div className="w-full border-t border-[#9E9793] mt-1.5 pt-0.5 text-center font-sans text-[9.5px] font-bold uppercase tracking-[0.06em] text-[#554E4B]">
                      Account Number
                    </div>
                  </div>

                  {/* Check Number */}
                  <div className="flex flex-col items-center">
                    <div>{checkData.checkNumber}</div>
                    <div className="w-full border-t border-[#9E9793] mt-1.5 pt-0.5 text-center font-sans text-[9.5px] font-bold uppercase tracking-[0.06em] text-[#554E4B]">
                      Check #
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* ===== VERIFIED ACCOUNT & ROUTING DETAILS SUMMARY ===== */}
          <section className="bg-white rounded-md border border-[#DED9D5] overflow-hidden shadow-xs">
            <div className="px-5 py-3.5 bg-[#FAF8F7] border-b border-[#D8D3CE] flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4.5 h-4.5 text-[#D71E28]" />
                <h2 className="text-[15px] font-bold text-[#141414]">
                  Account &amp; Routing Verification Summary
                </h2>
              </div>
              <button
                type="button"
                onClick={() =>
                  void handleCopy('all-ach', buildAchCopySummary(checkData), 'all ACH details')
                }
                className="voided-check-no-print inline-flex items-center gap-1.5 px-3 py-1 rounded-full border border-[#CFC9C4] bg-white hover:bg-[#141414] hover:text-white text-[12px] font-semibold text-[#141414] transition-colors cursor-pointer"
              >
                {copiedKey === 'all-ach' ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                    Copied All ACH Info
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    Copy All ACH Info
                  </>
                )}
              </button>
            </div>

            <div className="divide-y divide-[#EFEAE6] text-[13.5px]">
              {[
                {
                  key: 'bank',
                  label: 'Financial Institution',
                  value: `${checkData.bankName} — ${checkData.bankBranchLine}`,
                  copyable: false,
                },
                {
                  key: 'holder',
                  label: 'Account Holder / Business',
                  value: checkData.businessName,
                  copyable: false,
                },
                {
                  key: 'address',
                  label: 'Mailing Address',
                  value: `${checkData.streetAddress}, ${checkData.cityStateZip}`,
                  copyable: false,
                },
                {
                  key: 'type',
                  label: 'Account Type',
                  value: `${accountTypeLabel} — ${checkData.accountName}`,
                  copyable: false,
                },
                {
                  key: 'ach',
                  label: 'Direct Deposit / ACH Routing Number',
                  value: routingDisplay,
                  copyable: Boolean(checkData.achRoutingNumber),
                  mono: true,
                },
                {
                  key: 'wire',
                  label: 'Domestic Wire Routing Number',
                  value: checkData.domesticWireRoutingNumber || 'Unavailable',
                  copyable: Boolean(checkData.domesticWireRoutingNumber),
                  mono: true,
                },
                {
                  key: 'acct',
                  label: 'Account Number',
                  value: acctDisplay,
                  copyable: Boolean(checkData.accountNumber),
                  mono: true,
                },
                {
                  key: 'swift',
                  label: 'International Wire (SWIFT / BIC)',
                  value: checkData.internationalSwiftCode || 'Unavailable',
                  copyable: Boolean(checkData.internationalSwiftCode),
                  mono: true,
                },
                {
                  key: 'status',
                  label: 'Verification Check # / Status',
                  value: `#${checkData.checkNumber} — VOID (Non-Negotiable)`,
                  copyable: false,
                },
              ].map((row) => (
                <div
                  key={row.key}
                  className="px-5 py-2.5 flex flex-wrap items-center justify-between gap-2"
                >
                  <span className="text-[#554E4B]">{row.label}</span>
                  <div className="flex items-center gap-2">
                    <span
                      className={`font-semibold text-[#141414] tabular-nums ${
                        row.mono ? 'font-mono text-[13.5px]' : ''
                      }`}
                    >
                      {row.value}
                    </span>
                    {row.copyable && (
                      <button
                        type="button"
                        aria-label={`Copy ${row.label}`}
                        onClick={() =>
                          void handleCopy(
                            row.key,
                            row.key === 'acct' ? checkData.accountNumber : row.value,
                            row.label
                          )
                        }
                        className="voided-check-no-print p-1 rounded text-[#665E5C] hover:text-[#141414] hover:bg-[#F4F0ED] cursor-pointer"
                      >
                        {copiedKey === row.key ? (
                          <Check className="w-3.5 h-3.5 text-emerald-700" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Disclaimer Banner */}
          <div className="bg-[#FFF8F6] border border-[#E6C5C2] border-l-4 border-l-[#D71E28] rounded-sm px-4 py-3 text-[12.5px] text-[#3B3331] leading-relaxed">
            <strong className="font-bold text-[#141414]">
              Important Notice — Non-Negotiable Verification Document:{' '}
            </strong>
            This voided check is marked <strong>VOID</strong> strictly for account verification, direct deposit enrollment, payroll setup, and authorized ACH payments or debits. It holds no monetary value and cannot be signed, endorsed, cashed, or deposited. For domestic wire transfers, always use the Domestic Wire Routing Number shown above rather than the Direct Deposit / ACH routing number.
          </div>
        </div>
      </div>
    </div>
  );
};

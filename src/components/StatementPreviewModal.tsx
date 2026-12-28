import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Download,
  FileSpreadsheet,
  FileText,
  Pencil,
  Plus,
  Printer,
  RotateCcw,
  Trash2,
  X,
} from 'lucide-react';
import {
  ACCOUNT_OPEN_MONTH_KEY,
  SHORT_MONTH_NAMES,
  getCurrentMonthKey,
  getStatementMonthOptions,
  parseTxDateToIso,
} from '../data/reconciledLedgerData';
import type { SqlBusinessAccount, SqlBusinessTransaction } from '../lib/api';
import {
  DEFAULT_STATEMENT_BRANDING,
  StatementAccountOption,
  StatementBrandingOverrides,
  buildStatementDisclosures,
  buildStatementModel,
  computeFeeSummaryRows,
  encodeCode39Bars,
  exportBalanceSheetCsv,
  exportProfitLossCsv,
  exportStatementDocx,
  exportStatementPdf,
  formatCurrencyCents,
  formatPlainNumberCents,
  getMonthSpecificBusinessNote,
} from '../lib/statementExport';

interface StatementPreviewModalProps {
  open: boolean;
  onClose: () => void;
  accounts: SqlBusinessAccount[];
  selectedAccountId: number | 'all';
  transactions: SqlBusinessTransaction[];
  initialMode: 'range' | 'monthly';
  initialSingleMonth: string;
  initialStartMonth: string;
  initialEndMonth: string;
  accountHolder: string;
  referenceDate: Date;
}

const PreviewBarcodeSvg: React.FC<{ code: string; width?: number; height?: number }> = ({
  code,
  width = 188,
  height = 30,
}) => {
  const { bars, totalWidth, normalized } = useMemo(() => encodeCode39Bars(code), [code]);
  return (
    <div className="inline-flex flex-col items-center bg-white border border-[#C3C0BD] px-2 pt-1 pb-0.5">
      <svg
        viewBox={`0 0 ${totalWidth} ${height}`}
        preserveAspectRatio="none"
        shapeRendering="crispEdges"
        style={{ width: `${width}px`, height: `${height}px` }}
        className="block"
      >
        {bars.map((bar, idx) => (
          <rect key={idx} x={bar.x} y={0} width={bar.w} height={height} fill="#000000" />
        ))}
      </svg>
      <span className="font-mono text-[8.5px] font-bold tracking-[0.06em] text-[#0D0D0D] leading-tight mt-0.5">
        {normalized || code}
      </span>
    </div>
  );
};

const WellsFargoBadge: React.FC = () => (
  <div className="w-[48px] h-[48px] bg-[#D71E28] flex flex-col items-center justify-center relative shrink-0 select-none">
    <span className="font-serif font-bold text-[#FFCD41] text-[10.5px] leading-[1.08] tracking-tight">
      WELLS
    </span>
    <span className="font-serif font-bold text-[#FFCD41] text-[10.5px] leading-[1.08] tracking-tight">
      FARGO
    </span>
    <div className="absolute bottom-0 left-0 right-0 h-[3px] bg-[#FFCD41]" />
  </div>
);

const CheckboxSquare: React.FC<{ checked: boolean }> = ({ checked }) => (
  <span
    className="inline-flex items-center justify-center w-[11px] h-[11px] border border-black bg-white shrink-0"
    aria-hidden="true"
  >
    {checked && (
      <svg viewBox="0 0 12 12" className="w-[9px] h-[9px]" fill="none">
        <path
          d="M2 6.2L4.8 9.2L10 2.5"
          stroke="#000000"
          strokeWidth="2"
          strokeLinecap="square"
          strokeLinejoin="miter"
        />
      </svg>
    )}
  </span>
);

function isoToTxDateLabel(isoDate: string): string {
  const parts = isoDate.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return isoDate;
  return `${SHORT_MONTH_NAMES[parts[1] - 1]} ${String(parts[2]).padStart(2, '0')}, ${parts[0]}`;
}

export const StatementPreviewModal: React.FC<StatementPreviewModalProps> = ({
  open,
  onClose,
  accounts,
  selectedAccountId,
  transactions,
  initialMode,
  initialSingleMonth,
  initialStartMonth,
  initialEndMonth,
  accountHolder,
  referenceDate,
}) => {
  const monthOptionsAsc = useMemo(() => getStatementMonthOptions(referenceDate), [referenceDate]);
  const monthOptionsDesc = useMemo(() => [...monthOptionsAsc].reverse(), [monthOptionsAsc]);

  const [periodMode, setPeriodMode] = useState<'monthly' | 'range' | 'custom'>(initialMode);
  const [singleMonth, setSingleMonth] = useState(initialSingleMonth);
  const [startMonth, setStartMonth] = useState(initialStartMonth);
  const [endMonth, setEndMonth] = useState(initialEndMonth);
  const [customStartIso, setCustomStartIso] = useState(`${initialSingleMonth}-01`);
  const [customEndIso, setCustomEndIso] = useState(`${initialSingleMonth}-28`);
  const [customPeriodLabel, setCustomPeriodLabel] = useState('');

  const [editOpen, setEditOpen] = useState(true);
  const [editorTab, setEditorTab] = useState<'dates' | 'header' | 'tx'>('dates');
  const [pageFilter, setPageFilter] = useState<'all' | 1 | 2 | 3 | 4>('all');
  const [exporting, setExporting] = useState<'pdf' | 'docx' | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [branding, setBranding] = useState<StatementBrandingOverrides>(() => ({
    ...DEFAULT_STATEMENT_BRANDING,
    accountOptions: DEFAULT_STATEMENT_BRANDING.accountOptions.map((o) => ({ ...o })),
  }));

  // Editable transaction copy (scoped strictly to preview & exported files)
  const [editableTx, setEditableTx] = useState<SqlBusinessTransaction[]>(transactions);
  const [txDirty, setTxDirty] = useState(false);

  // Add-transaction draft form
  const [newTxDate, setNewTxDate] = useState(`${initialSingleMonth}-15`);
  const [newTxDesc, setNewTxDesc] = useState('');
  const [newTxCat, setNewTxCat] = useState('Personal Website Sales');
  const [newTxAmount, setNewTxAmount] = useState('');

  useEffect(() => {
    if (!open) return;
    setPeriodMode(initialMode);
    setSingleMonth(initialSingleMonth);
    setStartMonth(initialStartMonth);
    setEndMonth(initialEndMonth);
    const [y, m] = initialSingleMonth.split('-').map(Number);
    const lastDay = y && m ? new Date(y, m, 0).getDate() : 28;
    setCustomStartIso(`${initialSingleMonth}-01`);
    setCustomEndIso(`${initialSingleMonth}-${String(lastDay).padStart(2, '0')}`);
    setNewTxDate(`${initialSingleMonth}-15`);
    setCustomPeriodLabel('');
    setNotice(null);
    setPageFilter('all');
    if (!txDirty) {
      setEditableTx(transactions);
    }
  }, [
    open,
    initialMode,
    initialSingleMonth,
    initialStartMonth,
    initialEndMonth,
    transactions,
    txDirty,
  ]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const defaultAccountId = useMemo(() => {
    if (selectedAccountId !== 'all') return selectedAccountId;
    return accounts.find((a) => a.accountType === 'checking')?.id ?? accounts[0]?.id ?? 1;
  }, [accounts, selectedAccountId]);

  const model = useMemo(() => {
    const startMk = periodMode === 'monthly' ? singleMonth : startMonth;
    const endMk = periodMode === 'monthly' ? singleMonth : endMonth;
    return buildStatementModel({
      accounts,
      selectedAccountId,
      transactions: editableTx,
      startMonthKey: startMk,
      endMonthKey: endMk,
      startDateIso: periodMode === 'custom' ? customStartIso : undefined,
      endDateIso: periodMode === 'custom' ? customEndIso : undefined,
      accountHolder,
      referenceDate,
      overrides: {
        ...branding,
        periodLabel: customPeriodLabel.trim() || undefined,
      },
    });
  }, [
    accounts,
    selectedAccountId,
    editableTx,
    periodMode,
    singleMonth,
    startMonth,
    endMonth,
    customStartIso,
    customEndIso,
    accountHolder,
    referenceDate,
    branding,
    customPeriodLabel,
  ]);

  const disclosures = useMemo(() => buildStatementDisclosures(model), [model]);
  const feeSummary = useMemo(() => computeFeeSummaryRows(model), [model]);
  const depositedCheckNums = useMemo(
    () =>
      Array.from(
        new Set(
          model.rows
            .filter((r) => r.checkNumber.length > 0 && r.amountCents > 0)
            .map((r) => r.checkNumber)
        )
      ),
    [model.rows]
  );
  const hasDepositedChecks = depositedCheckNums.length > 0;
  const monthSpecificNote = useMemo(
    () => getMonthSpecificBusinessNote(model.endMonthKey, hasDepositedChecks),
    [model.endMonthKey, hasDepositedChecks]
  );

  // Rows belonging to current selected period for quick inline editing
  const activePeriodTx = useMemo(() => {
    const ids = new Set(model.rows.map((r) => r.id));
    return editableTx
      .filter((tx) => ids.has(tx.id))
      .sort((a, b) => parseTxDateToIso(a.txDate).localeCompare(parseTxDateToIso(b.txDate)));
  }, [editableTx, model.rows]);

  if (!open) return null;

  const totalPages = 4;

  const handleToggleOption = (idx: number) => {
    setBranding((prev) => {
      const next: StatementAccountOption[] = prev.accountOptions.map((opt, i) =>
        i === idx ? { ...opt, checked: !opt.checked } : opt
      );
      return { ...prev, accountOptions: next };
    });
  };

  const handleUpdateTxField = (
    id: number,
    patch: Partial<{ txDate: string; description: string; category: string; amountCents: number }>
  ) => {
    setTxDirty(true);
    setEditableTx((prev) => prev.map((tx) => (tx.id === id ? { ...tx, ...patch } : tx)));
  };

  const handleDeleteTx = (id: number) => {
    setTxDirty(true);
    setEditableTx((prev) => prev.filter((tx) => tx.id !== id));
  };

  const handleAddTx = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = Number.parseFloat(newTxAmount);
    if (!newTxDesc.trim() || Number.isNaN(parsed) || parsed === 0) return;
    const newId =
      editableTx.reduce((max, t) => Math.max(max, Math.abs(t.id)), 10000) + 1;
    setTxDirty(true);
    setEditableTx((prev) => [
      ...prev,
      {
        id: newId,
        userUid: prev[0]?.userUid ?? 'preview',
        accountId: defaultAccountId,
        txDate: isoToTxDateLabel(newTxDate),
        description: newTxDesc.trim(),
        category: newTxCat.trim() || 'Adjustment',
        amountCents: Math.round(parsed * 100),
        status: 'Posted',
      },
    ]);
    setNewTxDesc('');
    setNewTxAmount('');
    setNotice('Added custom transaction to statement preview & exports.');
  };

  const handleResetAll = () => {
    setBranding({
      ...DEFAULT_STATEMENT_BRANDING,
      accountOptions: DEFAULT_STATEMENT_BRANDING.accountOptions.map((o) => ({ ...o })),
    });
    setEditableTx(transactions);
    setTxDirty(false);
    setCustomPeriodLabel('');
    setPeriodMode('range');
    setStartMonth(ACCOUNT_OPEN_MONTH_KEY);
    setEndMonth(getCurrentMonthKey(referenceDate));
    setNotice('Reset preview & editor back to live account data.');
  };

  const handleExportPdf = () => {
    setNotice(null);
    setExporting('pdf');
    try {
      exportStatementPdf(model);
      setNotice(`Exported PDF statement for ${model.periodLabel}.`);
    } finally {
      setExporting(null);
    }
  };

  const handleExportDocx = async () => {
    setNotice(null);
    setExporting('docx');
    try {
      await exportStatementDocx(model);
      setNotice(`Exported Word (.docx) statement for ${model.periodLabel}.`);
    } finally {
      setExporting(null);
    }
  };

  const handleExportPL = () => {
    exportProfitLossCsv(model);
    setNotice(`Exported Profit & Loss CSV for ${model.periodLabel}.`);
  };

  const handleExportBS = () => {
    exportBalanceSheetCsv(model);
    setNotice(`Exported Balance Sheet CSV for ${model.periodLabel}.`);
  };

  const renderPageHeader = (pageNum: number) => (
    <div className="flex items-start justify-between gap-4 pb-2 mb-5">
      <div className="min-w-0 pt-0.5">
        {pageNum === 1 && (
          <h2 className="text-[20px] font-bold text-black leading-tight tracking-tight mb-1">
            Wells Fargo {model.accountName}
          </h2>
        )}
        <div
          className={`flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[9.5px] text-black ${
            pageNum === 1 ? '' : 'pt-3'
          }`}
        >
          <span>
            Account number: <strong className="font-bold">{model.accountNumberDisplay}</strong>
          </span>
          <span className="inline-block w-[4.5px] h-[4.5px] bg-black" aria-hidden="true" />
          <span>{model.periodLabel}</span>
          <span className="inline-block w-[4.5px] h-[4.5px] bg-black" aria-hidden="true" />
          <span>
            Page {pageNum} of {totalPages}
          </span>
        </div>
      </div>
      <WellsFargoBadge />
    </div>
  );

  const showPage = (p: 1 | 2 | 3 | 4) => pageFilter === 'all' || pageFilter === p;

  return (
    <div className="fixed inset-0 z-[70] bg-[#1F1C1A]/90 flex flex-col overflow-hidden">
      {/* Top Action Bar */}
      <header className="print:hidden bg-white border-b border-[#DCD7D3] px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-[#3B3331] hover:text-[#141414] px-2.5 py-1.5 rounded border border-[#D4CFCA] hover:bg-[#F4F0ED] cursor-pointer whitespace-nowrap"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back
          </button>
          <div className="min-w-0">
            <div className="text-[14px] font-bold text-[#141414] truncate">
              Statement Preview &amp; Editor
            </div>
            <div className="text-[11.5px] text-[#665E5C] truncate tabular-nums">
              {model.periodLabel} · {model.rows.length} items · {model.businessName}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setEditOpen((v) => !v)}
            className={`inline-flex items-center gap-1.5 text-[12px] font-semibold px-3 py-1.5 rounded-full border cursor-pointer whitespace-nowrap transition-colors ${
              editOpen
                ? 'bg-[#5A469B] border-[#5A469B] text-white'
                : 'bg-white border-[#C7C2BF] text-[#3B3331] hover:bg-[#F4F0ED]'
            }`}
          >
            <Pencil className="w-3.5 h-3.5" />
            {editOpen ? 'Hide Editor' : 'Edit Statement'}
          </button>
          <button
            type="button"
            onClick={handleExportPL}
            className="inline-flex items-center gap-1.5 bg-white hover:bg-[#F4F0ED] border border-[#C7C2BF] text-[#141414] text-[12px] font-semibold px-3 py-1.5 rounded-full cursor-pointer whitespace-nowrap"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-700" />
            P&amp;L CSV
          </button>
          <button
            type="button"
            onClick={handleExportBS}
            className="inline-flex items-center gap-1.5 bg-white hover:bg-[#F4F0ED] border border-[#C7C2BF] text-[#141414] text-[12px] font-semibold px-3 py-1.5 rounded-full cursor-pointer whitespace-nowrap"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-[#5A469B]" />
            Balance Sheet CSV
          </button>
          <button
            type="button"
            disabled={exporting !== null}
            onClick={handleExportPdf}
            className="inline-flex items-center gap-1.5 bg-[#D71E28] hover:bg-[#B31B24] disabled:opacity-60 text-white text-[12px] font-semibold px-3.5 py-1.5 rounded-full cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            {exporting === 'pdf' ? 'PDF...' : 'PDF'}
          </button>
          <button
            type="button"
            disabled={exporting !== null}
            onClick={() => void handleExportDocx()}
            className="inline-flex items-center gap-1.5 bg-[#3B3331] hover:bg-[#141414] disabled:opacity-60 text-white text-[12px] font-semibold px-3.5 py-1.5 rounded-full cursor-pointer whitespace-nowrap"
          >
            <FileText className="w-3.5 h-3.5" />
            {exporting === 'docx' ? 'DOCX...' : 'DOCX'}
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 bg-white hover:bg-[#F4F0ED] border border-[#C7C2BF] text-[#3B3331] text-[12px] font-semibold px-2.5 py-1.5 rounded-full cursor-pointer"
            title="Print Statement"
          >
            <Printer className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded hover:bg-[#F4F0ED] text-[#57534E] cursor-pointer"
            aria-label="Close Preview"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </header>

      {notice && (
        <div className="print:hidden bg-emerald-50 border-b border-emerald-200 px-4 py-1.5 text-[12px] text-emerald-800 flex items-center justify-between shrink-0">
          <span>{notice}</span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            className="text-emerald-700 hover:underline text-[11.5px] font-semibold cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Body: Collapsible Editor Sidebar + Paper Preview Canvas */}
      <div className="flex-1 flex flex-col lg:flex-row min-h-0 overflow-hidden">
        {editOpen && (
          <aside className="print:hidden w-full lg:w-[376px] bg-white border-b lg:border-b-0 lg:border-r border-[#DCD7D3] flex flex-col shrink-0 max-h-[44vh] lg:max-h-none overflow-hidden">
            <div className="flex items-center justify-between px-3 py-2 border-b border-[#ECE7E3] bg-[#FAF8F7]">
              <div className="flex gap-1">
                {(['dates', 'header', 'tx'] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setEditorTab(t)}
                    className={`px-2.5 py-1 rounded text-[11.5px] font-semibold cursor-pointer transition-colors ${
                      editorTab === t
                        ? 'bg-[#141414] text-white'
                        : 'text-[#57534E] hover:bg-[#EAE5E1]'
                    }`}
                  >
                    {t === 'dates' ? 'Dates & Months' : t === 'header' ? 'Header & Boxes' : `Edit Items (${activePeriodTx.length})`}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={handleResetAll}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#B31B24] hover:underline cursor-pointer"
                title="Reset all preview edits to live account data"
              >
                <RotateCcw className="w-3 h-3" />
                Reset
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-3.5 space-y-3 text-[12px]">
              <div className="text-[11px] text-[#665E5C] bg-[#FAF8F7] border border-[#ECE7E3] rounded px-2.5 py-2 leading-snug">
                Changes update this preview and your PDF, DOCX, P&amp;L CSV, and Balance Sheet CSV exports without changing live account records.
              </div>

              {editorTab === 'dates' && (
                <div className="space-y-3">
                  <div>
                    <label className="block font-semibold text-[#3B3331] mb-1">
                      Period Mode
                    </label>
                    <div className="grid grid-cols-3 gap-1 bg-[#F4F0ED] p-0.5 rounded">
                      {(
                        [
                          ['monthly', 'Month'],
                          ['range', 'Months'],
                          ['custom', 'Dates'],
                        ] as const
                      ).map(([modeKey, label]) => (
                        <button
                          key={modeKey}
                          type="button"
                          onClick={() => setPeriodMode(modeKey)}
                          className={`py-1.5 text-[11.5px] font-semibold rounded-xs cursor-pointer ${
                            periodMode === modeKey
                              ? 'bg-white text-[#141414] shadow-xs'
                              : 'text-[#665E5C]'
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {periodMode === 'monthly' && (
                    <div>
                      <label className="block font-semibold text-[#3B3331] mb-1">
                        Statement Month
                      </label>
                      <select
                        value={singleMonth}
                        onChange={(e) => setSingleMonth(e.target.value)}
                        className="w-full px-2.5 py-1.5 border border-[#C7C2BF] rounded bg-white text-[#141414]"
                      >
                        {monthOptionsDesc.map((m) => (
                          <option key={m.monthKey} value={m.monthKey}>
                            {m.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  {periodMode === 'range' && (
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block font-semibold text-[#3B3331] mb-1">
                          From Month
                        </label>
                        <select
                          value={startMonth}
                          onChange={(e) => setStartMonth(e.target.value)}
                          className="w-full px-2 py-1.5 border border-[#C7C2BF] rounded bg-white text-[#141414]"
                        >
                          {monthOptionsAsc.map((m) => (
                            <option key={m.monthKey} value={m.monthKey}>
                              {m.shortLabel}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block font-semibold text-[#3B3331] mb-1">
                          Through Month
                        </label>
                        <select
                          value={endMonth}
                          onChange={(e) => setEndMonth(e.target.value)}
                          className="w-full px-2 py-1.5 border border-[#C7C2BF] rounded bg-white text-[#141414]"
                        >
                          {monthOptionsDesc.map((m) => (
                            <option key={m.monthKey} value={m.monthKey}>
                              {m.shortLabel}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  )}

                  {periodMode === 'custom' && (
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block font-semibold text-[#3B3331] mb-1">
                          Start Date
                        </label>
                        <input
                          type="date"
                          value={customStartIso}
                          onChange={(e) => setCustomStartIso(e.target.value)}
                          className="w-full px-2 py-1.5 border border-[#C7C2BF] rounded bg-white text-[#141414]"
                        />
                      </div>
                      <div>
                        <label className="block font-semibold text-[#3B3331] mb-1">
                          End Date
                        </label>
                        <input
                          type="date"
                          value={customEndIso}
                          onChange={(e) => setCustomEndIso(e.target.value)}
                          className="w-full px-2 py-1.5 border border-[#C7C2BF] rounded bg-white text-[#141414]"
                        />
                      </div>
                    </div>
                  )}

                  <div>
                    <label className="block font-semibold text-[#3B3331] mb-1">
                      Custom Period Header Text (optional)
                    </label>
                    <input
                      type="text"
                      value={customPeriodLabel}
                      onChange={(e) => setCustomPeriodLabel(e.target.value)}
                      placeholder="Auto from selected dates/months"
                      className="w-full px-2.5 py-1.5 border border-[#C7C2BF] rounded bg-white text-[#141414]"
                    />
                  </div>
                </div>
              )}

              {editorTab === 'header' && (
                <div className="space-y-3">
                  <div>
                    <label className="block font-semibold text-[#3B3331] mb-1">
                      Business Name
                    </label>
                    <input
                      type="text"
                      value={branding.businessName}
                      onChange={(e) =>
                        setBranding((prev) => ({ ...prev, businessName: e.target.value }))
                      }
                      className="w-full px-2.5 py-1.5 border border-[#C7C2BF] rounded"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-[#3B3331] mb-1">
                      Street Address
                    </label>
                    <input
                      type="text"
                      value={branding.businessStreetLine}
                      onChange={(e) =>
                        setBranding((prev) => ({ ...prev, businessStreetLine: e.target.value }))
                      }
                      className="w-full px-2.5 py-1.5 border border-[#C7C2BF] rounded"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-[#3B3331] mb-1">
                      City, State &amp; ZIP
                    </label>
                    <input
                      type="text"
                      value={branding.businessLocationLine}
                      onChange={(e) =>
                        setBranding((prev) => ({ ...prev, businessLocationLine: e.target.value }))
                      }
                      className="w-full px-2.5 py-1.5 border border-[#C7C2BF] rounded"
                    />
                  </div>

                  <div className="pt-2 border-t border-[#ECE7E3]">
                    <div className="font-semibold text-[#3B3331] mb-1.5">
                      Account Options Checkboxes (Page 1)
                    </div>
                    <div className="space-y-1.5">
                      {branding.accountOptions.map((opt, idx) => (
                        <label
                          key={opt.label}
                          className="flex items-center justify-between gap-2 px-2 py-1 rounded border border-[#EAE5E1] cursor-pointer hover:bg-[#FAF8F7]"
                        >
                          <span className="text-[#141414]">{opt.label}</span>
                          <input
                            type="checkbox"
                            checked={opt.checked}
                            onChange={() => handleToggleOption(idx)}
                            className="accent-[#141414] w-3.5 h-3.5"
                          />
                        </label>
                      ))}
                    </div>
                  </div>

                  <div className="pt-2 border-t border-[#ECE7E3] space-y-2">
                    <div>
                      <label className="block font-semibold text-[#3B3331] mb-1">
                        Notice Strip Title
                      </label>
                      <input
                        type="text"
                        value={branding.noticeStripTitle}
                        onChange={(e) =>
                          setBranding((prev) => ({ ...prev, noticeStripTitle: e.target.value }))
                        }
                        className="w-full px-2.5 py-1.5 border border-[#C7C2BF] rounded"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-[#3B3331] mb-1">
                        Notice Strip Message
                      </label>
                      <textarea
                        rows={3}
                        value={branding.noticeStripBody}
                        onChange={(e) =>
                          setBranding((prev) => ({ ...prev, noticeStripBody: e.target.value }))
                        }
                        className="w-full px-2.5 py-1.5 border border-[#C7C2BF] rounded"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-[#3B3331] mb-1">
                        &ldquo;Your Business and Wells Fargo&rdquo; Copy
                      </label>
                      <textarea
                        rows={3}
                        value={branding.yourBusinessCopy}
                        onChange={(e) =>
                          setBranding((prev) => ({ ...prev, yourBusinessCopy: e.target.value }))
                        }
                        className="w-full px-2.5 py-1.5 border border-[#C7C2BF] rounded"
                      />
                    </div>
                  </div>
                </div>
              )}

              {editorTab === 'tx' && (
                <div className="space-y-3">
                  <form
                    onSubmit={handleAddTx}
                    className="p-2.5 rounded border border-[#E5E0DC] bg-[#FAF8F7] space-y-2"
                  >
                    <div className="font-semibold text-[#141414] flex items-center gap-1">
                      <Plus className="w-3.5 h-3.5" />
                      Add Statement Item
                    </div>
                    <div className="grid grid-cols-2 gap-1.5">
                      <input
                        type="date"
                        value={newTxDate}
                        onChange={(e) => setNewTxDate(e.target.value)}
                        className="px-2 py-1 border border-[#C7C2BF] rounded bg-white text-[11px]"
                        required
                      />
                      <input
                        type="number"
                        step="0.01"
                        value={newTxAmount}
                        onChange={(e) => setNewTxAmount(e.target.value)}
                        placeholder="+125.50 or -45.25"
                        className="px-2 py-1 border border-[#C7C2BF] rounded bg-white text-[11px]"
                        required
                      />
                    </div>
                    <input
                      type="text"
                      value={newTxDesc}
                      onChange={(e) => setNewTxDesc(e.target.value)}
                      placeholder="Description (e.g. Check #1055, ATM Deposit...)"
                      className="w-full px-2 py-1 border border-[#C7C2BF] rounded bg-white text-[11px]"
                      required
                    />
                    <div className="flex gap-1.5">
                      <input
                        type="text"
                        value={newTxCat}
                        onChange={(e) => setNewTxCat(e.target.value)}
                        placeholder="Category"
                        className="flex-1 px-2 py-1 border border-[#C7C2BF] rounded bg-white text-[11px]"
                      />
                      <button
                        type="submit"
                        className="px-3 py-1 bg-[#141414] hover:bg-[#3B3331] text-white rounded text-[11px] font-semibold cursor-pointer"
                      >
                        Add
                      </button>
                    </div>
                  </form>

                  <div className="space-y-2">
                    {activePeriodTx.map((tx) => (
                      <div
                        key={tx.id}
                        className="p-2 rounded border border-[#E5E0DC] bg-white space-y-1.5"
                      >
                        <div className="flex items-center justify-between gap-1.5">
                          <input
                            type="date"
                            value={parseTxDateToIso(tx.txDate)}
                            onChange={(e) =>
                              handleUpdateTxField(tx.id, {
                                txDate: isoToTxDateLabel(e.target.value),
                              })
                            }
                            className="px-1.5 py-0.5 border border-[#DCD7D3] rounded text-[11px]"
                          />
                          <input
                            type="number"
                            step="0.01"
                            value={(tx.amountCents / 100).toFixed(2)}
                            onChange={(e) => {
                              const v = Number.parseFloat(e.target.value);
                              if (!Number.isNaN(v)) {
                                handleUpdateTxField(tx.id, { amountCents: Math.round(v * 100) });
                              }
                            }}
                            className="w-[96px] px-1.5 py-0.5 border border-[#DCD7D3] rounded text-[11px] text-right font-mono tabular-nums"
                          />
                          <button
                            type="button"
                            onClick={() => handleDeleteTx(tx.id)}
                            className="p-1 text-[#B31B24] hover:bg-red-50 rounded cursor-pointer"
                            title="Remove item from statement"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <input
                          type="text"
                          value={tx.description}
                          onChange={(e) =>
                            handleUpdateTxField(tx.id, { description: e.target.value })
                          }
                          className="w-full px-1.5 py-0.5 border border-[#DCD7D3] rounded text-[11px]"
                        />
                        <input
                          type="text"
                          value={tx.category}
                          onChange={(e) =>
                            handleUpdateTxField(tx.id, { category: e.target.value })
                          }
                          className="w-full px-1.5 py-0.5 border border-[#EAE5E1] rounded text-[10.5px] text-[#57534E]"
                        />
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </aside>
        )}

        {/* Right Paper Preview Canvas */}
        <main className="flex-1 overflow-y-auto bg-[#E5E2DF] p-4 sm:p-6">
          {/* Page Filter Tabs */}
          <div className="print:hidden max-w-[816px] mx-auto mb-4 flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex items-center gap-1 bg-white p-1 rounded border border-[#D4CFCA]">
              {(['all', 1, 2, 3, 4] as const).map((pf) => (
                <button
                  key={String(pf)}
                  type="button"
                  onClick={() => setPageFilter(pf)}
                  className={`px-2.5 py-1 text-[11.5px] font-semibold rounded-xs cursor-pointer transition-colors ${
                    pageFilter === pf
                      ? 'bg-[#141414] text-white'
                      : 'text-[#57534E] hover:bg-[#F4F0ED]'
                  }`}
                >
                  {pf === 'all' ? 'All Pages (4)' : `Page ${pf}`}
                </button>
              ))}
            </div>
            <div className="text-[11.5px] text-[#57534E]">
              Top-only page numbering · Live match with PDF &amp; DOCX exports
            </div>
          </div>

          <div className="space-y-6 flex flex-col items-center">
            {/* PAGE 1: Cover Summary */}
            {showPage(1) && (
              <section className="w-full max-w-[816px] min-h-[1056px] bg-white shadow-lg border border-[#D6D2CE] px-[52px] py-[40px] text-black font-sans flex flex-col print:shadow-none print:border-0 print:break-after-page">
                {renderPageHeader(1)}

                {/* Address Left | Questions? Right */}
                <div className="grid grid-cols-12 gap-6 mt-12">
                  <div className="col-span-7 text-[10.5px] leading-[1.45]">
                    <div className="font-bold text-[11px]">{model.businessName}</div>
                    <div>{model.businessStreetLine}</div>
                    <div>{model.businessLocationLine}</div>
                  </div>
                  <div className="col-span-5 border-l-[3px] border-black pl-3.5 text-[9.5px] leading-[1.42]">
                    <div className="font-bold text-[11.5px] mb-1">Questions?</div>
                    <div className="italic text-[#141414]">
                      Available by phone 24 hours a day, 7 days a week:
                    </div>
                    <div className="italic text-[#141414] mb-1">
                      Telecommunications Relay Services calls accepted
                    </div>
                    <div className="mb-1">
                      <strong className="text-[11px]">1-800-CALL-WELLS</strong> (1-800-225-5935)
                    </div>
                    <div>
                      <span className="italic">TTY:</span> 1-800-877-4833
                    </div>
                    <div>
                      <span className="italic">En español:</span> 1-877-337-7454
                    </div>
                    <div>
                      <span className="italic">Online:</span> wellsfargo.com/biz
                    </div>
                    <div className="mt-1 flex gap-1.5">
                      <span className="italic shrink-0">Write:</span>
                      <div>
                        <div>Wells Fargo Bank, N.A.</div>
                        <div>P.O. Box 6995</div>
                        <div>Portland, OR 97228-6995</div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Your Business & Wells Fargo | Account Options */}
                <div className="grid grid-cols-12 gap-6 mt-10">
                  <div className="col-span-7 border-t-[3px] border-black pt-2">
                    <h3 className="font-bold text-[13px] mb-2">Your Business and Wells Fargo</h3>
                    <p className="text-[9.8px] leading-[1.42] text-[#121212]">
                      {model.yourBusinessCopy}
                    </p>
                  </div>
                  <div className="col-span-5 border-t-[3px] border-black pt-2">
                    <h3 className="font-bold text-[13px] mb-1.5">Account Options</h3>
                    <p className="italic text-[9.2px] leading-[1.35] text-[#141414] mb-2.5">
                      {model.accountOptionsHelpCopy}
                    </p>
                    <div className="space-y-1.5 text-[10px]">
                      {model.accountOptions.map((opt, idx) => (
                        <button
                          key={opt.label}
                          type="button"
                          onClick={() => handleToggleOption(idx)}
                          className="w-full flex items-center justify-between gap-2 text-left hover:bg-[#FAF8F7] rounded px-0.5 cursor-pointer"
                          title="Click to toggle checkbox"
                        >
                          <span>{opt.label}</span>
                          <CheckboxSquare checked={opt.checked} />
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Notice Strip */}
                <div className="border-t-[2px] border-black mt-10 pt-2.5">
                  <div className="font-bold text-[9.8px] mb-1">{model.noticeStripTitle}</div>
                  <p className="text-[9.3px] leading-[1.42] text-[#161616]">
                    {model.noticeStripBody}
                  </p>
                </div>

                {/* Activity summary | Account & Routing */}
                <div className="grid grid-cols-12 gap-6 mt-10">
                  <div className="col-span-7 border-t-[3px] border-black pt-2">
                    <h3 className="font-bold text-[12px] mb-2.5">Activity summary</h3>
                    <div className="pl-7 space-y-1.5 text-[10px] tabular-nums">
                      <div className="flex justify-between">
                        <span>Beginning balance on {model.startShortSlash}</span>
                        <span>{formatCurrencyCents(model.beginningBalanceCents)}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>Deposits/Credits</span>
                        <span>{formatPlainNumberCents(model.totalDepositsCents)}</span>
                      </div>
                      <div className="flex justify-between border-b-[3px] border-black pb-1.5">
                        <span>Withdrawals/Debits</span>
                        <span>- {formatPlainNumberCents(model.totalWithdrawalsCents)}</span>
                      </div>
                      <div className="flex justify-between font-bold pt-0.5">
                        <span>Ending balance on {model.endShortSlash}</span>
                        <span>{formatPlainNumberCents(model.endingBalanceCents)}</span>
                      </div>
                      <div className="flex justify-between pt-2">
                        <span>Average ledger balance this period</span>
                        <span>{formatCurrencyCents(model.averageLedgerBalanceCents)}</span>
                      </div>
                    </div>
                  </div>
                  <div className="col-span-5 border-l-[3px] border-black pl-3.5 text-[9.5px] leading-[1.42]">
                    <div>Account number: &nbsp;{model.accountNumberDisplay}</div>
                    <div>{model.businessName}</div>
                    <div className="italic mb-2.5">Washington account terms and conditions apply</div>
                    <div>For Direct Deposit use</div>
                    <div className="mb-2.5">Routing Number (RTN): {model.achRoutingDisplay}</div>
                    <div>For Wire Transfers use</div>
                    <div>Routing Number (RTN): {model.domesticWireRoutingDisplay}</div>
                  </div>
                </div>

                {/* Page 1 Verification Barcode Strip */}
                <div className="mt-auto pt-10">
                  <div className="border-t border-[#888888] pt-3 flex items-start justify-between gap-4">
                    <div className="text-[9px] leading-[1.45]">
                      <div className="font-bold text-[9.5px] mb-0.5">
                        Statement Verification Code
                      </div>
                      <div className="font-mono">Ref: {model.verificationBarcodeValue}</div>
                      <div>
                        {model.businessStreetLine}, {model.businessLocationLine}
                      </div>
                      <div>Period: {model.periodLabel}</div>
                    </div>
                    <PreviewBarcodeSvg code={model.verificationBarcodeValue} width={220} height={32} />
                  </div>
                </div>
              </section>
            )}

            {/* PAGE 2: Transaction History + Daily Balances & Monthly Verification */}
            {showPage(2) && (
              <section className="w-full max-w-[816px] min-h-[1056px] bg-white shadow-lg border border-[#D6D2CE] px-[52px] py-[40px] text-black font-sans print:shadow-none print:border-0 print:break-after-page">
                {renderPageHeader(2)}

                <div className="border-t-[3px] border-black pt-2 mt-4">
                  <h3 className="font-bold text-[12.5px] mb-2">Transaction history</h3>
                  <table className="w-full table-fixed border-collapse text-[8.8px]">
                    <colgroup>
                      <col className="w-[9%]" />
                      <col className="w-[9%]" />
                      <col className="w-[43%]" />
                      <col className="w-[13%]" />
                      <col className="w-[13%]" />
                      <col className="w-[13%]" />
                    </colgroup>
                    <thead>
                      <tr className="border-y-[1.5px] border-black font-bold align-bottom">
                        <th className="py-1.5 pr-1.5 text-left">Date</th>
                        <th className="py-1.5 px-1 text-center">Check<br />Number</th>
                        <th className="py-1.5 px-2 text-left">Description</th>
                        <th className="py-1.5 px-1.5 text-right">Deposits/<br />Credits</th>
                        <th className="py-1.5 px-1.5 text-right">Withdrawals/<br />Debits</th>
                        <th className="py-1.5 pl-1.5 text-right">Ending daily<br />balance</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#D7D4D2]">
                      {model.rows.length === 0 ? (
                        <tr>
                          <td className="py-2 pr-1.5 text-left whitespace-nowrap">{model.startShortSlash}</td>
                          <td className="py-2 px-1 text-center" />
                          <td className="py-2 px-2 italic text-left">No posted transactions in this period.</td>
                          <td className="py-2 px-1.5 text-right" />
                          <td className="py-2 px-1.5 text-right" />
                          <td className="py-2 pl-1.5 text-right font-bold tabular-nums whitespace-nowrap">
                            {formatPlainNumberCents(model.endingBalanceCents)}
                          </td>
                        </tr>
                      ) : (
                        model.rows.map((row, idx) => (
                          <tr key={row.id} className={idx % 2 === 1 ? 'bg-[#F7F7F8]' : ''}>
                            <td className="py-1 pr-1.5 text-left tabular-nums whitespace-nowrap align-top">
                              {row.shortSlashDate}
                            </td>
                            <td className="py-1 px-1 text-center tabular-nums whitespace-nowrap align-top">
                              {row.checkNumber}
                            </td>
                            <td className="py-1 px-2 text-left leading-[1.3] break-words align-top">
                              {row.description}
                            </td>
                            <td className="py-1 px-1.5 text-right tabular-nums whitespace-nowrap align-top">
                              {row.amountCents >= 0 ? formatPlainNumberCents(row.amountCents) : ''}
                            </td>
                            <td className="py-1 px-1.5 text-right tabular-nums whitespace-nowrap align-top">
                              {row.amountCents < 0
                                ? formatPlainNumberCents(Math.abs(row.amountCents))
                                : ''}
                            </td>
                            <td className="py-1 pl-1.5 text-right font-bold tabular-nums whitespace-nowrap align-top">
                              {formatPlainNumberCents(row.runningBalanceCents)}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                    <tfoot>
                      <tr className="border-y-[1.5px] border-black bg-[#F6F6F7] font-bold">
                        <td className="py-1.5 pr-1.5" />
                        <td className="py-1.5 px-1" />
                        <td className="py-1.5 px-2 text-left">Totals</td>
                        <td className="py-1.5 px-1.5 text-right tabular-nums whitespace-nowrap">
                          {formatPlainNumberCents(model.totalDepositsCents)}
                        </td>
                        <td className="py-1.5 px-1.5 text-right tabular-nums whitespace-nowrap">
                          {formatPlainNumberCents(model.totalWithdrawalsCents)}
                        </td>
                        <td className="py-1.5 pl-1.5 text-right tabular-nums whitespace-nowrap">
                          {formatPlainNumberCents(model.endingBalanceCents)}
                        </td>
                      </tr>
                    </tfoot>
                  </table>
                </div>

                {/* Daily Balances & Monthly Verification */}
                <div className="border-t-[3px] border-black pt-2 mt-8">
                  <h3 className="font-bold text-[12.5px]">Daily balances &amp; monthly verification</h3>
                  <div className="text-[8.8px] text-[#202020] mb-3">
                    {model.businessName} · {model.businessStreetLine}, {model.businessLocationLine}
                  </div>
                  <div className="space-y-4">
                    {model.monthlyRollup.map((month) => {
                      const cols = 3;
                      const rowsPerCol = Math.max(1, Math.ceil(month.dailyBalances.length / cols));
                      return (
                        <div key={month.monthKey} className="border border-[#C3BFBC]">
                          <div className="bg-[#F7F6F5] px-3 py-2 flex items-center justify-between gap-3 border-b border-black">
                            <div className="text-[8.8px] leading-[1.4]">
                              <div className="font-bold text-[10.5px]">{month.monthLabel}</div>
                              <div>
                                Beginning: {formatCurrencyCents(month.beginningBalanceCents)} &nbsp; Deposits: +{formatCurrencyCents(month.depositsCents)} &nbsp; Withdrawals: -{formatCurrencyCents(month.withdrawalsCents)}
                              </div>
                              <div className="font-bold">
                                Ending Balance: {formatCurrencyCents(month.endingBalanceCents)} · {month.txCount} {month.txCount === 1 ? 'item' : 'items'}
                              </div>
                            </div>
                            <div className="text-right shrink-0">
                              <div className="text-[7px] font-bold tracking-[0.06em] text-[#484442]">
                                MONTHLY VERIFICATION REF
                              </div>
                              <div className="font-mono text-[9.5px] font-bold text-black mt-0.5">
                                {month.verificationCode}
                              </div>
                            </div>
                          </div>
                          <div className="grid grid-cols-3 text-[8.5px] divide-x divide-[#D7D4D2]">
                            {Array.from({ length: cols }).map((_, colIdx) => {
                              const slice = month.dailyBalances.slice(
                                colIdx * rowsPerCol,
                                (colIdx + 1) * rowsPerCol
                              );
                              return (
                                <div key={colIdx}>
                                  <div className="flex justify-between font-bold px-2 py-1 border-b border-black">
                                    <span>Date</span>
                                    <span>Ending daily balance</span>
                                  </div>
                                  {slice.map((d, rIdx) => (
                                    <div
                                      key={d.isoDate}
                                      className={`flex justify-between px-2 py-0.5 tabular-nums ${
                                        rIdx % 2 === 1 ? 'bg-[#F7F7F8]' : ''
                                      }`}
                                    >
                                      <span>{d.shortSlashDate}</span>
                                      <span className="font-bold">
                                        {formatPlainNumberCents(d.endingBalanceCents)}
                                      </span>
                                    </div>
                                  ))}
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </section>
            )}

            {/* PAGE 3: Account transaction fees summary + IMPORTANT ACCOUNT INFORMATION */}
            {showPage(3) && (
              <section className="w-full max-w-[816px] min-h-[1056px] bg-white shadow-lg border border-[#D6D2CE] px-[52px] py-[40px] text-black font-sans flex flex-col print:shadow-none print:border-0 print:break-after-page">
                {renderPageHeader(3)}

                <div className="border-t-[3px] border-black pt-2 mt-6">
                  <h3 className="font-bold text-[12px] mb-2">Account transaction fees summary</h3>
                  <table className="w-full border-collapse text-[9px]">
                    <thead>
                      <tr className="italic border-b border-black text-left">
                        <th className="py-1 pr-2">Service charge description</th>
                        <th className="py-1 px-1.5 text-right">Units used</th>
                        <th className="py-1 px-1.5 text-right">Units<br />included</th>
                        <th className="py-1 px-1.5 text-right">Excess<br />units</th>
                        <th className="py-1 px-1.5 text-right">Service charge per<br />excess units ($)</th>
                        <th className="py-1 pl-1.5 text-right">Total service<br />charge ($)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-black/40">
                      {feeSummary.rows.map((fr) => (
                        <tr key={fr.desc}>
                          <td className="py-1.5 pr-2">{fr.desc}</td>
                          <td className="py-1.5 px-1.5 text-right tabular-nums">{fr.unitsUsed}</td>
                          <td className="py-1.5 px-1.5 text-right tabular-nums">{fr.unitsIncluded}</td>
                          <td className="py-1.5 px-1.5 text-right tabular-nums">{fr.excessUnits}</td>
                          <td className="py-1.5 px-1.5 text-right tabular-nums">{fr.ratePerExcess}</td>
                          <td className="py-1.5 pl-1.5 text-right tabular-nums">{fr.totalCharge}</td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot>
                      <tr className="border-t-[1.5px] border-black font-bold">
                        <td className="py-1.5">Total service charges</td>
                        <td colSpan={4} />
                        <td className="py-1.5 pl-1.5 text-right tabular-nums">
                          {feeSummary.totalChargesFormatted}
                        </td>
                      </tr>
                    </tfoot>
                  </table>
                </div>

                {/* Yellow Checkmark + IMPORTANT ACCOUNT INFORMATION */}
                <div className="mt-10">
                  <div className="flex items-center gap-3 pb-2 border-b border-[#A0A0A0]">
                    <div className="w-[26px] h-[26px] bg-[#FFE438] flex items-center justify-center shrink-0">
                      <svg viewBox="0 0 24 24" className="w-[20px] h-[20px]" fill="none">
                        <path
                          d="M5 13.2L9.6 18L19 6"
                          stroke="#FFFFFF"
                          strokeWidth="3.5"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                    </div>
                    <h3 className="text-[19px] font-normal tracking-wide text-black">
                      IMPORTANT ACCOUNT INFORMATION
                    </h3>
                  </div>

                  <div className="mt-4 space-y-3 text-[9.5px] leading-[1.45] text-black">
                    <p>
                      Periodically, it is necessary to update selected sections of the disclosures you received when you opened your account. These updates provide you with the most up to date account information and are very important; so please review this information carefully and feel free to contact us with any questions or concerns.
                    </p>
                    <p>
                      We updated the Business Account Agreement (&ldquo;Agreement&rdquo;). In the section titled &ldquo;Available balance, posting order, and overdrafts,&rdquo; the following question about our standard overdraft coverage was added:
                    </p>
                    <div>
                      <div className="font-bold">What is Wells Fargo&apos;s standard overdraft coverage?</div>
                      <p>
                        Our standard overdraft coverage is when, at our discretion, we pay checks or automatic payments (such as ACH payments) into overdraft rather than returning them unpaid. You can request to remove our standard overdraft coverage from your account by speaking to a banker.
                      </p>
                    </div>
                    <div className="space-y-1">
                      <p>
                        Important: If you remove our standard overdraft coverage from your account, the following will apply if you do not have enough money in your account or accounts linked for Overdraft Protection to cover a transaction:
                      </p>
                      <p>- We will return your checks and automatic payments (such as ACH payments) and assess a non-sufficient funds/NSF returned item fee and you could be assessed additional fees by merchants.</p>
                      <p>- We will not authorize transactions such as ATM withdrawals or everyday debit card purchases into overdraft.</p>
                      <p>- We will not authorize certain transactions (such as cashed checks, recurring debit card transactions, or Bill Pay transactions) into overdraft. However, if these transactions are authorized when your account has enough money but are later presented for payment when your account does not have enough money, we will pay the transaction into overdraft and charge an overdraft fee.</p>
                    </div>
                    <p>
                      All other aspects of the Agreement remain the same. If there is a conflict between the language above and the Agreement, this language will control.
                    </p>
                    <p>
                      If you remove our standard overdraft coverage and your account is enrolled in Debit Card Overdraft Service, Debit Card Overdraft Service will be removed and we will not authorize transactions such as ATM withdrawals or everyday debit card purchases into overdraft.
                    </p>
                    <p>
                      To learn more about tools that Wells Fargo offers to help you avoid overdraft and/or returned item fees, visit wellsfargo.com/biz/checking/quickstart/overdraft-protection, speak with a local banker or call the phone number on the top of your statement. Thank you for being a Wells Fargo customer. As a valued Wells Fargo customer we hope you find this information helpful.
                    </p>
                    <div>
                      <div className="font-bold">
                        {model.periodLabel} — Account &amp; Monthly Fee Notice ({model.accountName} {model.accountMask})
                      </div>
                      <p>
                        {disclosures.feeStatusLabel} ({disclosures.feeStatusDetail}).{' '}
                        {disclosures.txAllowanceLabel} ({disclosures.txAllowanceDetail}).{' '}
                        {monthSpecificNote}
                      </p>
                    </div>
                    {hasDepositedChecks && (
                      <p>
                        Deposited Check Availability Notice: This statement includes Check #
                        {depositedCheckNums.join(', #')}. Under Regulation CC and Washington
                        commercial account terms, individual checks exceeding $5,525 may be subject
                        to extended verification holds prior to final collection.
                      </p>
                    )}
                  </div>
                </div>

                <div className="mt-auto pt-8 text-[7.5px] text-[#2D2D2D] pl-3">
                  <div>Ref = {model.referenceId}</div>
                  <div>
                    {model.businessStreetLine}, {model.businessLocationLine}
                  </div>
                </div>
              </section>
            )}

            {/* PAGE 4: General statement policies + BLANK Worksheet (no ending balance!) + 24-row grid */}
            {showPage(4) && (
              <section className="w-full max-w-[816px] min-h-[1056px] bg-white shadow-lg border border-[#D6D2CE] px-[52px] py-[40px] text-black font-sans flex flex-col print:shadow-none print:border-0">
                {renderPageHeader(4)}

                <div className="border-t-[3px] border-black pt-2 mt-6">
                  <h3 className="font-bold text-[11.5px] mb-2">
                    General statement policies for Wells Fargo Bank
                  </h3>
                  <div className="grid grid-cols-2 gap-6 text-[8.8px] leading-[1.4]">
                    <p>
                      <span className="inline-block w-[4.5px] h-[4.5px] bg-black mr-1 align-middle" />
                      <strong className="font-bold">Notice:</strong> Wells Fargo Bank, N.A. may furnish information about accounts belonging to individuals, including sole proprietorships, to consumer reporting agencies. If this applies to you, you have the right to dispute the accuracy of information that we have reported by writing to us at: Overdraft Collections and Recovery, P.O. Box 5058, Portland, OR 97208-5058.
                    </p>
                    <p>
                      You must describe the specific information that is inaccurate or in dispute and the basis for any dispute with supporting documentation. In the case of information that relates to an identity theft, you will need to provide us with an identity theft report. Review this statement within 30 days of the statement date; Washington State account terms apply.
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-12 gap-5 mt-8">
                  {/* Left: Account Balance Calculation Worksheet (BLANK Line A — NO ending balance!) */}
                  <div className="col-span-5 border-t-[2px] border-black pt-2 text-[8.4px] leading-[1.38]">
                    <h4 className="font-bold text-[10.5px] mb-2">
                      Account Balance Calculation Worksheet
                    </h4>
                    <ol className="space-y-1.5 list-decimal pl-4 mb-4">
                      <li>Use the following worksheet to calculate your overall account balance.</li>
                      <li>
                        Go through your register and mark each check, withdrawal, ATM transaction, payment, deposit or other credit listed on your statement. Be sure that your register shows any interest paid into your account and any service charges, automatic payments or ATM transactions withdrawn from your account during this statement period.
                      </li>
                      <li>
                        Use the chart to the right to list any deposits, transfers to your account, outstanding checks, ATM withdrawals, ATM payments or any other withdrawals (including any from previous months) which are listed in your register but not shown on your statement.
                      </li>
                    </ol>

                    <div className="space-y-4">
                      <div>
                        <div className="font-bold">ENTER</div>
                        <div className="flex items-end gap-1 mt-0.5">
                          <span className="font-bold shrink-0">A.</span>
                          <span className="flex-1">
                            The ending balance shown on your statement . . .
                          </span>
                          <span>$</span>
                          <span className="w-[74px] border-b border-black inline-block" />
                        </div>
                      </div>

                      <div>
                        <div className="font-bold">ADD</div>
                        <div className="mt-0.5 space-y-1.5">
                          <div className="flex items-end gap-1">
                            <span className="font-bold shrink-0">B.</span>
                            <span className="flex-1">Any deposits listed in your</span>
                            <span>$</span>
                            <span className="w-[74px] border-b border-black inline-block" />
                          </div>
                          <div className="flex items-end gap-1 pl-3">
                            <span className="flex-1">register or transfers into</span>
                            <span>$</span>
                            <span className="w-[74px] border-b border-black inline-block" />
                          </div>
                          <div className="flex items-end gap-1 pl-3">
                            <span className="flex-1">your account which are not</span>
                            <span>$</span>
                            <span className="w-[74px] border-b border-black inline-block" />
                          </div>
                          <div className="flex items-end gap-1 pl-3">
                            <span className="flex-1">shown on your statement.</span>
                            <span>+ $</span>
                            <span className="w-[74px] border-b border-black inline-block" />
                          </div>
                          <div className="flex items-end gap-1 pl-3 pt-1">
                            <span className="flex-1">. . . . . . . . . . . . . . . . .</span>
                            <span className="font-bold">TOTAL</span>
                            <span>$</span>
                            <span className="w-[74px] border-b border-black inline-block" />
                          </div>
                        </div>
                      </div>

                      <div>
                        <div className="font-bold">CALCULATE THE SUBTOTAL</div>
                        <div className="pl-3">(Add Parts A and B)</div>
                        <div className="flex items-end gap-1 pl-3 pt-2">
                          <span className="flex-1">. . . . . . . . . . . . . . . . .</span>
                          <span className="font-bold">TOTAL</span>
                          <span>$</span>
                          <span className="w-[74px] border-b border-black inline-block" />
                        </div>
                      </div>

                      <div>
                        <div className="font-bold">SUBTRACT</div>
                        <div className="flex items-end gap-1 mt-0.5">
                          <span className="font-bold shrink-0">C.</span>
                          <span className="flex-1">
                            The total outstanding checks and withdrawals from the chart to the right
                          </span>
                          <span>- $</span>
                          <span className="w-[74px] border-b border-black inline-block" />
                        </div>
                      </div>

                      <div>
                        <div className="font-bold">CALCULATE THE ENDING BALANCE</div>
                        <div className="font-bold pl-3">(Part A + Part B - Part C)</div>
                        <div className="flex items-center justify-between gap-2 pl-3 mt-1">
                          <span className="leading-[1.25]">
                            This amount should be the same as the current balance shown in your check register
                          </span>
                          <div className="border-[2px] border-black w-[92px] h-[28px] px-1.5 flex items-center shrink-0 font-bold text-[9.5px]">
                            $
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Right: 24-row blank Items Outstanding Grid */}
                  <div className="col-span-7 border-t-[2px] border-black pt-1">
                    <table className="w-full border-collapse text-[8.5px]">
                      <thead>
                        <tr className="font-bold text-center">
                          <th className="py-1 w-[18%]">Number</th>
                          <th className="py-1 w-[58%]">Items Outstanding</th>
                          <th className="py-1 w-[24%]">Amount</th>
                        </tr>
                      </thead>
                      <tbody>
                        {Array.from({ length: 24 }).map((_, i) => (
                          <tr key={i}>
                            <td className="border border-black h-[20px]" />
                            <td className="border border-black h-[20px]" />
                            <td className="border border-black h-[20px]" />
                          </tr>
                        ))}
                      </tbody>
                      <tfoot>
                        <tr>
                          <td />
                          <td className="text-right font-bold pr-2 py-1">Total amount &nbsp;$</td>
                          <td className="border border-black h-[22px]" />
                        </tr>
                      </tfoot>
                    </table>
                  </div>
                </div>

                <div className="mt-auto pt-8 text-[7.5px] text-[#262626]">
                  ©2026 Wells Fargo Bank, N.A. All rights reserved. Member FDIC. · {model.businessName}
                </div>
              </section>
            )}
          </div>
        </main>
      </div>
    </div>
  );
};

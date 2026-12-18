import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  ArrowLeftRight,
  Send,
  Search,
  CheckCircle2,
  Building2,
  CreditCard,
  Landmark,
  ShieldCheck,
  Plus,
  AlertCircle,
  Calendar,
  FileText,
  Download,
  Trash2,
  ChevronLeft,
  ChevronRight,
  FileSpreadsheet,
  Copy,
  Check,
  Eye,
  EyeOff,
  Info,
  Lock,
} from 'lucide-react';
import { ModalType } from '../data/businessData';
import { useAuth } from '../context/AuthContext';
import {
  cancelAppointment,
  fetchDashboard,
  SqlAppointment,
  SqlBusinessAccount,
  SqlBusinessApplication,
  SqlBusinessTransaction,
  submitCardPayment,
  submitInternalTransfer,
  submitZellePayment,
} from '../lib/api';
import {
  getMonthKeyFromTxDate,
  parseTxDateToIso,
  STATEMENT_MONTH_OPTIONS,
} from '../data/reconciledLedgerData';
import {
  buildStatementModel,
  exportStatementDocx,
  exportStatementPdf,
  formatCurrencyCents,
} from '../lib/statementExport';

interface BusinessOnlineDashboardProps {
  username: string;
  refreshNonce: number;
  onSignOff: () => void;
  onOpenModal: (modal: ModalType) => void;
  onExploreProducts: () => void;
}

const TX_PAGE_SIZE = 25;
const MONTHS_DESC = [...STATEMENT_MONTH_OPTIONS].reverse();

export const BusinessOnlineDashboard: React.FC<BusinessOnlineDashboardProps> = ({
  username,
  refreshNonce,
  onSignOff,
  onOpenModal,
  onExploreProducts,
}) => {
  const { getIdToken } = useAuth();
  const [accounts, setAccounts] = useState<SqlBusinessAccount[]>([]);
  const [transactions, setTransactions] = useState<SqlBusinessTransaction[]>([]);
  const [applications, setApplications] = useState<SqlBusinessApplication[]>([]);
  const [appointments, setAppointments] = useState<SqlAppointment[]>([]);

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [submittingAction, setSubmittingAction] = useState(false);

  const [activeAction, setActiveAction] = useState<'zelle' | 'transfer' | 'card'>('zelle');
  const [dashboardTab, setDashboardTab] = useState<'overview' | 'manage' | 'routing-balance'>('overview');
  const [routingAccId, setRoutingAccId] = useState<number>(0);
  const [showFullAccountNum, setShowFullAccountNum] = useState(true);
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [selectedAccFilter, setSelectedAccFilter] = useState<number | 'all'>('all');
  const [txSearch, setTxSearch] = useState('');
  const [txPeriodFilter, setTxPeriodFilter] = useState<string>('all');
  const [txTypeFilter, setTxTypeFilter] = useState<'all' | 'deposits' | 'withdrawals'>('all');
  const [txPage, setTxPage] = useState(1);

  // Statements & Documents Center (Jan 2024 – Dec 2026)
  const [stmtMode, setStmtMode] = useState<'range' | 'monthly'>('range');
  const [stmtAccountId, setStmtAccountId] = useState<number | 'all'>('all');
  const [stmtStartMonth, setStmtStartMonth] = useState('2024-01');
  const [stmtEndMonth, setStmtEndMonth] = useState('2026-12');
  const [stmtSingleMonth, setStmtSingleMonth] = useState('2026-12');
  const [exportingFormat, setExportingFormat] = useState<'pdf' | 'docx' | null>(null);
  const [exportNotice, setExportNotice] = useState<string | null>(null);

  // Zelle form
  const [zelleMode, setZelleMode] = useState<'send' | 'request'>('send');
  const [zelleTarget, setZelleTarget] = useState('Pacific Packaging Co.');
  const [zelleAmt, setZelleAmt] = useState('');
  const [zelleMemo, setZelleMemo] = useState('');

  // Transfer & Card payment form
  const [fromAccId, setFromAccId] = useState<number>(0);
  const [toAccId, setToAccId] = useState<number>(0);
  const [transferAmt, setTransferAmt] = useState('');
  const [cardPayAmt, setCardPayAmt] = useState('');
  const [feedback, setFeedback] = useState('');
  const [cancelingId, setCancelingId] = useState<number | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const token = await getIdToken();
      if (!token) {
        setLoadError('Your session has expired. Please sign on again.');
        setLoading(false);
        return;
      }
      const data = await fetchDashboard(token);
      setAccounts(data.accounts);
      setTransactions(data.transactions);
      setApplications(data.applications);
      setAppointments(data.appointments);

      const checkingAcc = data.accounts.find((a) => a.accountType === 'checking');
      if (checkingAcc) {
        setStmtAccountId((prev) => (prev === 'all' ? checkingAcc.id : prev));
        setRoutingAccId((prev) => prev || checkingAcc.id);
      }

      const depositAccounts = data.accounts.filter(
        (a) => a.accountType === 'checking' || a.accountType === 'savings'
      );
      if (depositAccounts.length >= 2) {
        setFromAccId((prev) => prev || depositAccounts[0].id);
        setToAccId((prev) => prev || depositAccounts[1].id);
      }
    } catch (err: unknown) {
      setLoadError(err instanceof Error ? err.message : 'Unable to load account summary.');
    } finally {
      setLoading(false);
    }
  }, [getIdToken]);

  useEffect(() => {
    void loadData();
  }, [loadData, refreshNonce]);

  const totalCashCents = accounts
    .filter((a) => a.accountType === 'checking' || a.accountType === 'savings')
    .reduce((sum, a) => sum + a.balanceCents, 0);

  const creditCardAccount = accounts.find((a) => a.accountType === 'credit');
  const checkingAccount = accounts.find((a) => a.accountType === 'checking');
  const depositAccounts = accounts.filter(
    (a) => a.accountType === 'checking' || a.accountType === 'savings'
  );
  const routingAccount =
    depositAccounts.find((a) => a.id === routingAccId) || checkingAccount || depositAccounts[0] || null;

  const handleCopyDetail = async (key: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedField(key);
      setTimeout(() => {
        setCopiedField((curr) => (curr === key ? null : curr));
      }, 1800);
    } catch {
      // Clipboard API unavailable in context
    }
  };

  const formatDollars = (cents: number) =>
    (cents / 100).toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });

  const handleZelleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setActionError(null);
    setFeedback('');
    const val = parseFloat(zelleAmt);
    if (!val || val <= 0) return;

    setSubmittingAction(true);
    try {
      const token = await getIdToken();
      if (!token) throw new Error('Please sign on again to continue.');
      const res = await submitZellePayment(token, {
        mode: zelleMode,
        counterparty: zelleTarget,
        amount: val,
        memo: zelleMemo,
      });

      setAccounts((prev) => prev.map((a) => (a.id === res.account.id ? res.account : a)));
      setTransactions((prev) => [res.transaction, ...prev]);
      setZelleAmt('');
      setZelleMemo('');
      setFeedback(
        zelleMode === 'send'
          ? `Sent $${val.toFixed(2)} to ${zelleTarget} via Zelle® for Business.`
          : `Payment of $${val.toFixed(2)} recorded from ${zelleTarget} via Zelle®.`
      );
    } catch (err: unknown) {
      setActionError(err instanceof Error ? err.message : 'Unable to process Zelle® transfer.');
    } finally {
      setSubmittingAction(false);
    }
  };

  const handleTransferSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setActionError(null);
    setFeedback('');
    const val = parseFloat(transferAmt);
    if (!val || val <= 0 || fromAccId === toAccId) return;

    setSubmittingAction(true);
    try {
      const token = await getIdToken();
      if (!token) throw new Error('Please sign on again to continue.');
      const res = await submitInternalTransfer(token, {
        fromAccountId: fromAccId,
        toAccountId: toAccId,
        amount: val,
      });

      setAccounts((prev) =>
        prev.map((a) => {
          if (a.id === res.fromAccount.id) return res.fromAccount;
          if (a.id === res.toAccount.id) return res.toAccount;
          return a;
        })
      );
      setTransactions((prev) => [res.transaction, ...prev]);
      setTransferAmt('');
      setFeedback(
        `Transferred $${val.toFixed(2)} from ${res.fromAccount.name} to ${res.toAccount.name}.`
      );
    } catch (err: unknown) {
      setActionError(err instanceof Error ? err.message : 'Unable to complete transfer.');
    } finally {
      setSubmittingAction(false);
    }
  };

  const handleCardPaySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setActionError(null);
    setFeedback('');
    const val = parseFloat(cardPayAmt);
    if (!val || val <= 0 || !creditCardAccount) return;

    setSubmittingAction(true);
    try {
      const token = await getIdToken();
      if (!token) throw new Error('Please sign on again to continue.');
      const res = await submitCardPayment(token, {
        fromAccountId: fromAccId,
        cardAccountId: creditCardAccount.id,
        amount: val,
      });

      setAccounts((prev) =>
        prev.map((a) => {
          if (a.id === res.fromAccount.id) return res.fromAccount;
          if (a.id === res.cardAccount.id) return res.cardAccount;
          return a;
        })
      );
      setTransactions((prev) => [res.transaction, ...prev]);
      setCardPayAmt('');
      setFeedback(
        `Paid $${val.toFixed(2)} toward ${res.cardAccount.name} (${res.cardAccount.mask}).`
      );
    } catch (err: unknown) {
      setActionError(err instanceof Error ? err.message : 'Unable to process card payment.');
    } finally {
      setSubmittingAction(false);
    }
  };

  const handleCancelAppointment = async (id: number) => {
    setCancelingId(id);
    try {
      const token = await getIdToken();
      if (!token) return;
      await cancelAppointment(token, id);
      setAppointments((prev) => prev.filter((item) => item.id !== id));
    } catch (err: unknown) {
      setLoadError(err instanceof Error ? err.message : 'Unable to cancel appointment.');
    } finally {
      setCancelingId(null);
    }
  };

  // Chronologically sorted (newest first) transactions for the ledger table
  const sortedTransactions = useMemo(() => {
    return [...transactions].sort((a, b) => {
      const isoA = parseTxDateToIso(a.txDate);
      const isoB = parseTxDateToIso(b.txDate);
      if (isoA !== isoB) return isoB.localeCompare(isoA);
      return b.id - a.id;
    });
  }, [transactions]);

  const filteredTx = useMemo(() => {
    const query = txSearch.trim().toLowerCase();
    return sortedTransactions.filter((tx) => {
      const matchesAcc = selectedAccFilter === 'all' || tx.accountId === selectedAccFilter;
      if (!matchesAcc) return false;

      if (txTypeFilter === 'deposits' && tx.amountCents < 0) return false;
      if (txTypeFilter === 'withdrawals' && tx.amountCents >= 0) return false;

      if (txPeriodFilter !== 'all') {
        const monthKey = getMonthKeyFromTxDate(tx.txDate);
        if (txPeriodFilter.length === 4) {
          if (!monthKey.startsWith(txPeriodFilter)) return false;
        } else if (monthKey !== txPeriodFilter) {
          return false;
        }
      }

      if (query) {
        const matchesText =
          tx.description.toLowerCase().includes(query) ||
          tx.category.toLowerCase().includes(query) ||
          tx.txDate.toLowerCase().includes(query);
        if (!matchesText) return false;
      }

      return true;
    });
  }, [sortedTransactions, selectedAccFilter, txTypeFilter, txPeriodFilter, txSearch]);

  useEffect(() => {
    setTxPage(1);
  }, [selectedAccFilter, txTypeFilter, txPeriodFilter, txSearch]);

  const totalTxPages = Math.max(1, Math.ceil(filteredTx.length / TX_PAGE_SIZE));
  const safeTxPage = Math.min(txPage, totalTxPages);
  const paginatedTx = useMemo(() => {
    const start = (safeTxPage - 1) * TX_PAGE_SIZE;
    return filteredTx.slice(start, start + TX_PAGE_SIZE);
  }, [filteredTx, safeTxPage]);

  const filteredNetSummary = useMemo(() => {
    let deposits = 0;
    let withdrawals = 0;
    for (const tx of filteredTx) {
      if (tx.amountCents >= 0) deposits += tx.amountCents;
      else withdrawals += Math.abs(tx.amountCents);
    }
    return { deposits, withdrawals, net: deposits - withdrawals };
  }, [filteredTx]);

  // Live Statement Model for Statements & Documents export center
  const effectiveStartMonth = stmtMode === 'monthly' ? stmtSingleMonth : stmtStartMonth;
  const effectiveEndMonth = stmtMode === 'monthly' ? stmtSingleMonth : stmtEndMonth;

  const statementModel = useMemo(
    () =>
      buildStatementModel({
        accounts,
        selectedAccountId: stmtAccountId,
        transactions,
        startMonthKey: effectiveStartMonth,
        endMonthKey: effectiveEndMonth,
        accountHolder: username,
      }),
    [accounts, stmtAccountId, transactions, effectiveStartMonth, effectiveEndMonth, username]
  );

  const handleApplyPreset = (preset: 'all' | '2026' | '2025' | '2024') => {
    setExportNotice(null);
    setStmtMode('range');
    if (preset === 'all') {
      setStmtStartMonth('2024-01');
      setStmtEndMonth('2026-12');
    } else if (preset === '2026') {
      setStmtStartMonth('2026-01');
      setStmtEndMonth('2026-12');
    } else if (preset === '2025') {
      setStmtStartMonth('2025-01');
      setStmtEndMonth('2025-12');
    } else {
      setStmtStartMonth('2024-01');
      setStmtEndMonth('2024-12');
    }
  };

  const handleExportPdf = () => {
    setExportNotice(null);
    setExportingFormat('pdf');
    try {
      exportStatementPdf(statementModel);
      setExportNotice(`Downloaded PDF statement for ${statementModel.periodLabel}.`);
    } catch {
      setLoadError('Unable to generate PDF statement. Please try again.');
    } finally {
      setExportingFormat(null);
    }
  };

  const handleExportDocx = async () => {
    setExportNotice(null);
    setExportingFormat('docx');
    try {
      await exportStatementDocx(statementModel);
      setExportNotice(`Downloaded Word (.docx) statement for ${statementModel.periodLabel}.`);
    } catch {
      setLoadError('Unable to generate DOCX statement. Please try again.');
    } finally {
      setExportingFormat(null);
    }
  };

  const handleExportCsv = () => {
    const escapeCell = (value: string) => `"${value.replace(/"/g, '""')}"`;
    const header = ['Date', 'Description', 'Category', 'Status', 'Amount (USD)'];
    const rows = filteredTx.map((tx) => [
      escapeCell(tx.txDate),
      escapeCell(tx.description),
      escapeCell(tx.category),
      escapeCell(tx.status),
      (tx.amountCents / 100).toFixed(2),
    ]);
    const csv = [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `wellsfargo-business-activity-${txPeriodFilter}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="bg-[#F6F4F2] min-h-[calc(100vh-68px)] py-8">
      <div className="max-w-[1160px] mx-auto px-4 sm:px-6">
        {/* Welcome Banner */}
        <div className="bg-white rounded-xl p-6 border border-[#E5E0DC] flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="text-[12.5px] font-semibold text-[#B31B24]">
              Wells Fargo Business Online® · A1 Retail Sneaker Company
            </div>
            <h1 className="text-[26px] sm:text-[30px] font-normal text-[#141414] mt-0.5">
              Welcome back, {username}
            </h1>
            <p className="text-[13.5px] text-[#665E5C] mt-0.5">
              Total Liquid Business Cash:{' '}
              <strong className="text-[#141414] tabular-nums">
                ${formatDollars(totalCashCents)}
              </strong>
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={onExploreProducts}
              className="border border-[#C7C2BF] bg-white hover:bg-[#F4F0ED] text-[#3B3331] text-[13.5px] font-semibold px-4 py-2 rounded-full cursor-pointer whitespace-nowrap"
            >
              Business Banking Home
            </button>
            <button
              type="button"
              onClick={() => onOpenModal('product-selector')}
              className="border border-[#3B3331] bg-white hover:bg-[#F4F0ED] text-[#141414] text-[13.5px] font-semibold px-5 py-2 rounded-full cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              Open New Business Account
            </button>
            <button
              type="button"
              onClick={onSignOff}
              className="bg-[#D71E28] hover:bg-[#B31B24] text-white text-[13.5px] font-semibold px-5 py-2 rounded-full cursor-pointer whitespace-nowrap"
            >
              Sign Off
            </button>
          </div>
        </div>

        {/* Localized Error Banner */}
        {loadError && (
          <div
            role="alert"
            className="mt-5 bg-white border border-[#D71E28]/40 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3 text-[14px] text-[#B31B24]"
          >
            <div className="flex items-center gap-2.5">
              <AlertCircle className="w-5 h-5 shrink-0" />
              <span>{loadError}</span>
            </div>
            <button
              type="button"
              onClick={() => void loadData()}
              className="text-[13px] font-semibold text-[#5A469B] hover:underline cursor-pointer"
            >
              Try again
            </button>
          </div>
        )}

        {/* Authenticated Dashboard Navigation Tabs (Overview · Manage · Routing & balance info) */}
        <div className="mt-5 bg-white rounded-xl border border-[#E5E0DC] px-3 sm:px-6 flex items-center justify-between gap-4 overflow-x-auto">
          <nav aria-label="Account Workspace Views" className="flex items-center gap-6 sm:gap-9">
            {[
              { id: 'overview' as const, label: 'Overview' },
              { id: 'manage' as const, label: 'Manage' },
              { id: 'routing-balance' as const, label: 'Routing & balance info' },
            ].map((tab) => {
              const isActive = dashboardTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setDashboardTab(tab.id)}
                  className={`relative py-3.5 text-[14px] whitespace-nowrap cursor-pointer transition-colors ${
                    isActive
                      ? 'font-bold text-[#141414]'
                      : 'font-normal text-[#3B3331] hover:text-[#141414]'
                  }`}
                >
                  {tab.label}
                  {isActive && (
                    <span
                      aria-hidden="true"
                      className="absolute bottom-0 left-0 right-0 h-[3px] bg-[#141414] rounded-t-xs"
                    />
                  )}
                </button>
              );
            })}
          </nav>
          <div className="hidden md:flex items-center gap-1.5 text-[12px] text-[#665E5C] shrink-0">
            <Lock className="w-3.5 h-3.5 text-[#5A469B]" />
            <span>Authenticated Session</span>
          </div>
        </div>

        {dashboardTab === 'routing-balance' && (
          <div className="mt-6 max-w-[780px] mx-auto space-y-6">
            {/* Account Selector & Back Link */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => setDashboardTab('overview')}
                className="inline-flex items-center gap-1.5 text-[13.5px] font-semibold text-[#5A469B] hover:underline cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
                Back to Overview
              </button>
              {depositAccounts.length > 0 && (
                <div className="flex items-center gap-2">
                  <label htmlFor="routing-acc-select" className="text-[12.5px] font-semibold text-[#3B3331]">
                    Account:
                  </label>
                  <select
                    id="routing-acc-select"
                    value={routingAccount?.id ?? ''}
                    onChange={(e) => setRoutingAccId(Number(e.target.value))}
                    className="px-3 py-1.5 text-[13.5px] border border-[#C7C2BF] rounded-lg bg-white text-[#141414]"
                  >
                    {depositAccounts.map((acc) => (
                      <option key={acc.id} value={acc.id}>
                        {acc.name} ({acc.mask})
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            {loading || !routingAccount ? (
              <div className="bg-white rounded-2xl p-6 border border-[#E5E0DC] h-64 animate-pulse" />
            ) : (
              <>
                {/* Account info Section */}
                <section>
                  <div className="flex items-center justify-between mb-3 px-1">
                    <h2 className="text-[22px] font-light text-[#141414] tracking-[-0.01em]">
                      Account info
                    </h2>
                    <span className="text-[12.5px] font-medium text-[#665E5C]">
                      {routingAccount.name} ({routingAccount.mask})
                    </span>
                  </div>
                  <div className="bg-white rounded-2xl border border-[#E5E0DC] shadow-xs divide-y divide-[#EFEAE6]">
                    <div className="px-5 py-4 flex flex-wrap items-center justify-between gap-3">
                      <span className="text-[15px] font-semibold text-[#141414]">
                        Account number
                      </span>
                      <div className="flex items-center gap-2.5">
                        <span className="text-[15.5px] font-semibold text-[#141414] tabular-nums tracking-wide">
                          {routingAccount.accountNumber
                            ? showFullAccountNum
                              ? routingAccount.accountNumber
                              : `••••••${routingAccount.accountNumber.slice(-4)}`
                            : routingAccount.mask}
                        </span>
                        {routingAccount.accountNumber && (
                          <>
                            <button
                              type="button"
                              onClick={() => setShowFullAccountNum((prev) => !prev)}
                              aria-label={showFullAccountNum ? 'Hide account number' : 'Show account number'}
                              className="p-1.5 rounded-md text-[#665E5C] hover:text-[#141414] hover:bg-[#F4F0ED] cursor-pointer"
                            >
                              {showFullAccountNum ? (
                                <EyeOff className="w-4 h-4" />
                              ) : (
                                <Eye className="w-4 h-4" />
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                void handleCopyDetail('acct-num', routingAccount.accountNumber!)
                              }
                              aria-label="Copy account number"
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-[#E5E0DC] text-[12px] font-semibold text-[#3B3331] hover:bg-[#F4F0ED] cursor-pointer"
                            >
                              {copiedField === 'acct-num' ? (
                                <>
                                  <Check className="w-3.5 h-3.5 text-emerald-700" />
                                  Copied
                                </>
                              ) : (
                                <>
                                  <Copy className="w-3.5 h-3.5" />
                                  Copy
                                </>
                              )}
                            </button>
                          </>
                        )}
                      </div>
                    </div>

                    <div className="px-5 py-4 space-y-3.5">
                      <h3 className="text-[15px] font-semibold text-[#141414]">
                        Routing numbers
                      </h3>

                      <div className="flex flex-wrap items-center justify-between gap-2 text-[14.5px]">
                        <span className="text-[#3B3331]">
                          Direct deposit &amp; electronic payments
                        </span>
                        <div className="flex items-center gap-2">
                          <span className="font-medium text-[#141414] tabular-nums">
                            {routingAccount.achRoutingNumber || 'Unavailable'}
                          </span>
                          {routingAccount.achRoutingNumber && (
                            <button
                              type="button"
                              onClick={() =>
                                void handleCopyDetail('ach', routingAccount.achRoutingNumber!)
                              }
                              aria-label="Copy direct deposit routing number"
                              className="p-1.5 rounded-md text-[#665E5C] hover:text-[#141414] hover:bg-[#F4F0ED] cursor-pointer"
                            >
                              {copiedField === 'ach' ? (
                                <Check className="w-3.5 h-3.5 text-emerald-700" />
                              ) : (
                                <Copy className="w-3.5 h-3.5" />
                              )}
                            </button>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 text-[14.5px]">
                        <span className="text-[#3B3331]">Domestic wire transfers</span>
                        <div className="flex items-center gap-2">
                          <span className="font-medium text-[#141414] tabular-nums">
                            {routingAccount.domesticWireRoutingNumber || 'Unavailable'}
                          </span>
                          {routingAccount.domesticWireRoutingNumber && (
                            <button
                              type="button"
                              onClick={() =>
                                void handleCopyDetail(
                                  'dom-wire',
                                  routingAccount.domesticWireRoutingNumber!
                                )
                              }
                              aria-label="Copy domestic wire routing number"
                              className="p-1.5 rounded-md text-[#665E5C] hover:text-[#141414] hover:bg-[#F4F0ED] cursor-pointer"
                            >
                              {copiedField === 'dom-wire' ? (
                                <Check className="w-3.5 h-3.5 text-emerald-700" />
                              ) : (
                                <Copy className="w-3.5 h-3.5" />
                              )}
                            </button>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 text-[14.5px]">
                        <span className="text-[#3B3331]">International wire transfers</span>
                        <div className="flex items-center gap-2">
                          <span className="font-medium text-[#141414] tabular-nums">
                            {routingAccount.internationalSwiftCode || 'Unavailable'}
                          </span>
                          {routingAccount.internationalSwiftCode && (
                            <button
                              type="button"
                              onClick={() =>
                                void handleCopyDetail(
                                  'intl-swift',
                                  routingAccount.internationalSwiftCode!
                                )
                              }
                              aria-label="Copy SWIFT code"
                              className="p-1.5 rounded-md text-[#665E5C] hover:text-[#141414] hover:bg-[#F4F0ED] cursor-pointer"
                            >
                              {copiedField === 'intl-swift' ? (
                                <Check className="w-3.5 h-3.5 text-emerald-700" />
                              ) : (
                                <Copy className="w-3.5 h-3.5" />
                              )}
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                </section>

                {/* Balance info Section */}
                <section>
                  <h2 className="text-[22px] font-light text-[#141414] tracking-[-0.01em] mb-3 px-1">
                    Balance info
                  </h2>
                  <div className="bg-white rounded-2xl border border-[#E5E0DC] shadow-xs p-5 space-y-3.5">
                    <div className="flex items-center justify-between gap-3 text-[14.5px]">
                      <span className="inline-flex items-center gap-1.5 text-[#3B3331]">
                        Current posted balance
                        <Info
                          className="w-3.5 h-3.5 text-[#665E5C]"
                          aria-label="Balance reflecting all posted deposits and withdrawals"
                        />
                      </span>
                      <span className="font-medium text-[#141414] tabular-nums">
                        ${formatDollars(routingAccount.balanceCents)}
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-3 text-[14.5px]">
                      <span className="text-[#3B3331]">Pending withdrawals/debits</span>
                      <span className="font-medium text-[#141414] tabular-nums">$0.00</span>
                    </div>

                    <div className="flex items-center justify-between gap-3 text-[14.5px]">
                      <span className="text-[#3B3331]">Pending deposits/credits</span>
                      <span className="font-medium text-[#141414] tabular-nums">$0.00</span>
                    </div>

                    <div className="pt-3 border-t border-[#EAE5E1] flex items-center justify-between gap-3 text-[15px]">
                      <span className="inline-flex items-center gap-1.5 font-semibold text-[#141414]">
                        Available balance
                        <Info
                          className="w-3.5 h-3.5 text-[#665E5C]"
                          aria-label="Funds currently available for withdrawal and payments"
                        />
                      </span>
                      <span className="font-bold text-[#141414] tabular-nums">
                        ${formatDollars(routingAccount.availableCents)}
                      </span>
                    </div>
                  </div>
                </section>

                {/* Interest Section */}
                <section>
                  <h2 className="text-[22px] font-light text-[#141414] tracking-[-0.01em] mb-3 px-1">
                    Interest
                  </h2>
                  <div className="bg-white rounded-2xl border border-[#E5E0DC] shadow-xs p-5 space-y-3">
                    <div className="flex items-center justify-between text-[14.5px]">
                      <span className="text-[#3B3331]">Annual Percentage Yield (APY)</span>
                      <span className="font-medium text-[#141414] tabular-nums">
                        {routingAccount.accountType === 'savings' ? '2.50%' : '0.00%'}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-[14.5px]">
                      <span className="text-[#3B3331]">Interest paid year-to-date</span>
                      <span className="font-medium text-[#141414] tabular-nums">
                        {routingAccount.accountType === 'savings' ? '$256.42' : '$0.00'}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-[14.5px]">
                      <span className="text-[#3B3331]">Interest paid last year</span>
                      <span className="font-medium text-[#141414] tabular-nums">$0.00</span>
                    </div>
                  </div>
                </section>

                <div className="flex items-center gap-2 text-[12px] text-[#665E5C] px-1">
                  <ShieldCheck className="w-4 h-4 text-[#5A469B] shrink-0" />
                  <span>
                    Account and routing numbers are only displayed after authenticated Wells Fargo Business Online® sign-on.
                  </span>
                </div>
              </>
            )}
          </div>
        )}

        {dashboardTab === 'manage' && (
          <div className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="bg-white rounded-xl p-6 border border-[#E5E0DC] space-y-4">
              <div>
                <h2 className="text-[19px] font-semibold text-[#141414]">
                  Account Preferences &amp; Transfers
                </h2>
                <p className="text-[13px] text-[#665E5C] mt-0.5">
                  Configure deposit instructions, electronic statements, and account controls for A1 Retail Sneaker Company.
                </p>
              </div>
              <div className="divide-y divide-[#F0ECE9] text-[14px]">
                <div className="py-3 flex items-center justify-between gap-3">
                  <div>
                    <div className="font-semibold text-[#141414]">Direct Deposit &amp; Wire Instructions</div>
                    <div className="text-[12.5px] text-[#665E5C]">
                      View account number ({checkingAccount?.mask}) and ACH/wire routing numbers
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setDashboardTab('routing-balance')}
                    className="text-[13px] font-semibold text-[#5A469B] hover:underline cursor-pointer whitespace-nowrap"
                  >
                    View details ›
                  </button>
                </div>
                <div className="py-3 flex items-center justify-between gap-3">
                  <div>
                    <div className="font-semibold text-[#141414]">Statements &amp; Tax Documents</div>
                    <div className="text-[12.5px] text-[#665E5C]">
                      Paperless delivery enabled · PDF &amp; DOCX exports (Jan 2024 – Dec 2026)
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setDashboardTab('overview')}
                    className="text-[13px] font-semibold text-[#5A469B] hover:underline cursor-pointer whitespace-nowrap"
                  >
                    Download ›
                  </button>
                </div>
                <div className="py-3 flex items-center justify-between gap-3">
                  <div>
                    <div className="font-semibold text-[#141414]">Zelle® &amp; ACH Limits</div>
                    <div className="text-[12.5px] text-[#665E5C]">
                      Business Checking daily Zelle® limit: $7,500 · Wire limit: $250,000
                    </div>
                  </div>
                  <span className="text-[12.5px] font-semibold text-emerald-700">Active</span>
                </div>
              </div>
            </div>

            <div className="bg-white rounded-xl p-6 border border-[#E5E0DC] space-y-4">
              <div>
                <h2 className="text-[19px] font-semibold text-[#141414]">
                  Business Banker &amp; Products
                </h2>
                <p className="text-[13px] text-[#665E5C] mt-0.5">
                  Expand your banking relationship or book time with a Seattle-area business specialist.
                </p>
              </div>
              <div className="space-y-3">
                <button
                  type="button"
                  onClick={() => onOpenModal('product-selector')}
                  className="w-full text-left p-4 rounded-xl border border-[#E5E0DC] hover:border-[#5A469B]/50 hover:bg-[#FAF8FC] transition-colors cursor-pointer"
                >
                  <div className="font-semibold text-[#141414]">Open Additional Business Account</div>
                  <div className="text-[12.5px] text-[#665E5C] mt-0.5">
                    Add secondary checking, treasury savings, or BusinessLine® credit
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => onOpenModal('appointment')}
                  className="w-full text-left p-4 rounded-xl border border-[#E5E0DC] hover:border-[#5A469B]/50 hover:bg-[#FAF8FC] transition-colors cursor-pointer"
                >
                  <div className="font-semibold text-[#141414]">Schedule a Business Banker Visit</div>
                  <div className="text-[12.5px] text-[#665E5C] mt-0.5">
                    In-branch or virtual treasury &amp; cash management review
                  </div>
                </button>
              </div>
            </div>
          </div>
        )}

        {dashboardTab === 'overview' && (
          <>

        {/* Account Cards Grid */}
        {loading ? (
          <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[1, 2, 3, 4].map((slot) => (
              <div
                key={slot}
                className="bg-white rounded-xl p-5 border border-[#E5E0DC] h-[174px] animate-pulse"
              >
                <div className="h-3 w-20 bg-[#EAE5E1] rounded mb-3" />
                <div className="h-4 w-40 bg-[#EAE5E1] rounded mb-4" />
                <div className="h-7 w-32 bg-[#EAE5E1] rounded" />
              </div>
            ))}
          </div>
        ) : (
          <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {accounts.map((acc) => (
              <div
                key={acc.id}
                onClick={() => setSelectedAccFilter(selectedAccFilter === acc.id ? 'all' : acc.id)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setSelectedAccFilter(selectedAccFilter === acc.id ? 'all' : acc.id);
                  }
                }}
                className={`bg-white rounded-xl p-5 border transition-all cursor-pointer flex flex-col justify-between ${
                  selectedAccFilter === acc.id
                    ? 'border-[#D71E28] ring-2 ring-[#D71E28]/15'
                    : 'border-[#E5E0DC] hover:border-[#B5AEA9]'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between text-[#665E5C] mb-2">
                    <span className="text-[12px] font-semibold uppercase tracking-wide">
                      {acc.accountType === 'checking'
                        ? 'Checking'
                        : acc.accountType === 'savings'
                        ? 'Savings'
                        : acc.accountType === 'credit'
                        ? 'Credit Card'
                        : 'Line of Credit'}
                    </span>
                    {acc.accountType === 'credit' ? (
                      <CreditCard className="w-4 h-4 text-[#D71E28]" />
                    ) : acc.accountType === 'loc' ? (
                      <Building2 className="w-4 h-4 text-[#5A469B]" />
                    ) : (
                      <Landmark className="w-4 h-4 text-[#3B3331]" />
                    )}
                  </div>
                  <div className="text-[15px] font-semibold text-[#141414]">
                    {acc.name}{' '}
                    <span className="font-normal text-[#665E5C] tabular-nums">{acc.mask}</span>
                  </div>
                  <div className="text-[26px] font-bold text-[#141414] mt-2 tabular-nums">
                    ${formatDollars(acc.balanceCents)}
                  </div>
                </div>
                <div className="mt-4 pt-3 border-t border-[#F0ECE9] text-[12px] flex items-end justify-between gap-2">
                  <div>
                    <div className="text-[#665E5C]">{acc.detailLabel}</div>
                    <div className="font-semibold text-[#5A469B] mt-0.5">{acc.detailValue}</div>
                  </div>
                  {(acc.accountType === 'checking' || acc.accountType === 'savings') && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setRoutingAccId(acc.id);
                        setDashboardTab('routing-balance');
                      }}
                      className="text-[11.5px] font-semibold text-[#5A469B] hover:underline cursor-pointer whitespace-nowrap"
                    >
                      Routing &amp; info ›
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Statements & Documents Center (Jan 2024 – Dec 2026) */}
        <div className="mt-6 bg-white rounded-xl border border-[#E5E0DC] overflow-hidden">
          <div className="px-5 py-4 border-b border-[#EFEAE6] flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <FileText className="w-4 h-4 text-[#D71E28]" />
                <h2 className="text-[18px] font-semibold text-[#141414]">
                  Statements &amp; Documents
                </h2>
              </div>
              <p className="text-[12.5px] text-[#665E5C] mt-0.5">
                Generate official PDF and Word (.docx) business account statements from January 2024 through December 7, 2026.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => handleApplyPreset('all')}
                className={`px-3 py-1.5 text-[12px] font-semibold rounded-md border transition-colors cursor-pointer ${
                  stmtMode === 'range' && stmtStartMonth === '2024-01' && stmtEndMonth === '2026-12'
                    ? 'bg-[#3B3331] text-white border-[#3B3331]'
                    : 'bg-white text-[#3B3331] border-[#D7D2CE] hover:bg-[#F6F4F2]'
                }`}
              >
                Jan 2024 – Present
              </button>
              <button
                type="button"
                onClick={() => handleApplyPreset('2026')}
                className={`px-3 py-1.5 text-[12px] font-semibold rounded-md border transition-colors cursor-pointer ${
                  stmtMode === 'range' && stmtStartMonth === '2026-01' && stmtEndMonth === '2026-12'
                    ? 'bg-[#3B3331] text-white border-[#3B3331]'
                    : 'bg-white text-[#3B3331] border-[#D7D2CE] hover:bg-[#F6F4F2]'
                }`}
              >
                FY 2026
              </button>
              <button
                type="button"
                onClick={() => handleApplyPreset('2025')}
                className={`px-3 py-1.5 text-[12px] font-semibold rounded-md border transition-colors cursor-pointer ${
                  stmtMode === 'range' && stmtStartMonth === '2025-01' && stmtEndMonth === '2025-12'
                    ? 'bg-[#3B3331] text-white border-[#3B3331]'
                    : 'bg-white text-[#3B3331] border-[#D7D2CE] hover:bg-[#F6F4F2]'
                }`}
              >
                FY 2025
              </button>
              <button
                type="button"
                onClick={() => handleApplyPreset('2024')}
                className={`px-3 py-1.5 text-[12px] font-semibold rounded-md border transition-colors cursor-pointer ${
                  stmtMode === 'range' && stmtStartMonth === '2024-01' && stmtEndMonth === '2024-12'
                    ? 'bg-[#3B3331] text-white border-[#3B3331]'
                    : 'bg-white text-[#3B3331] border-[#D7D2CE] hover:bg-[#F6F4F2]'
                }`}
              >
                FY 2024
              </button>
            </div>
          </div>

          <div className="p-5">
            <div className="grid grid-cols-1 md:grid-cols-12 gap-3.5 items-end">
              <div className="md:col-span-3">
                <label className="block text-[12px] font-semibold text-[#3B3331] mb-1">
                  Account
                </label>
                <select
                  value={stmtAccountId === 'all' ? 'all' : String(stmtAccountId)}
                  onChange={(e) =>
                    setStmtAccountId(e.target.value === 'all' ? 'all' : Number(e.target.value))
                  }
                  className="w-full px-3 py-2 text-[13.5px] border border-[#C7C2BF] rounded-lg bg-white text-[#141414]"
                >
                  {accounts.map((acc) => (
                    <option key={acc.id} value={acc.id}>
                      {acc.name} ({acc.mask})
                    </option>
                  ))}
                  <option value="all">Combined Deposit Accounts</option>
                </select>
              </div>

              <div className="md:col-span-2">
                <label className="block text-[12px] font-semibold text-[#3B3331] mb-1">
                  Statement Type
                </label>
                <div className="flex p-0.5 bg-[#F4F0ED] rounded-lg border border-[#E5E0DC]">
                  <button
                    type="button"
                    onClick={() => setStmtMode('range')}
                    className={`flex-1 py-1.5 text-[12.5px] font-semibold rounded-md cursor-pointer transition-colors ${
                      stmtMode === 'range'
                        ? 'bg-white text-[#141414] shadow-xs'
                        : 'text-[#665E5C]'
                    }`}
                  >
                    Range
                  </button>
                  <button
                    type="button"
                    onClick={() => setStmtMode('monthly')}
                    className={`flex-1 py-1.5 text-[12.5px] font-semibold rounded-md cursor-pointer transition-colors ${
                      stmtMode === 'monthly'
                        ? 'bg-white text-[#141414] shadow-xs'
                        : 'text-[#665E5C]'
                    }`}
                  >
                    Monthly
                  </button>
                </div>
              </div>

              {stmtMode === 'monthly' ? (
                <div className="md:col-span-3">
                  <label className="block text-[12px] font-semibold text-[#3B3331] mb-1">
                    Statement Month
                  </label>
                  <select
                    value={stmtSingleMonth}
                    onChange={(e) => setStmtSingleMonth(e.target.value)}
                    className="w-full px-3 py-2 text-[13.5px] border border-[#C7C2BF] rounded-lg bg-white text-[#141414]"
                  >
                    {MONTHS_DESC.map((m) => (
                      <option key={m.monthKey} value={m.monthKey}>
                        {m.label}
                      </option>
                    ))}
                  </select>
                </div>
              ) : (
                <>
                  <div className="md:col-span-2">
                    <label className="block text-[12px] font-semibold text-[#3B3331] mb-1">
                      From Month
                    </label>
                    <select
                      value={stmtStartMonth}
                      onChange={(e) => setStmtStartMonth(e.target.value)}
                      className="w-full px-2.5 py-2 text-[13.5px] border border-[#C7C2BF] rounded-lg bg-white text-[#141414]"
                    >
                      {STATEMENT_MONTH_OPTIONS.map((m) => (
                        <option key={m.monthKey} value={m.monthKey}>
                          {m.shortLabel}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="md:col-span-2">
                    <label className="block text-[12px] font-semibold text-[#3B3331] mb-1">
                      To Month
                    </label>
                    <select
                      value={stmtEndMonth}
                      onChange={(e) => setStmtEndMonth(e.target.value)}
                      className="w-full px-2.5 py-2 text-[13.5px] border border-[#C7C2BF] rounded-lg bg-white text-[#141414]"
                    >
                      {MONTHS_DESC.map((m) => (
                        <option key={m.monthKey} value={m.monthKey}>
                          {m.shortLabel}
                        </option>
                      ))}
                    </select>
                  </div>
                </>
              )}

              <div className={stmtMode === 'monthly' ? 'md:col-span-4 flex flex-wrap gap-2' : 'md:col-span-3 flex flex-wrap gap-2'}>
                <button
                  type="button"
                  disabled={loading || exportingFormat !== null}
                  onClick={handleExportPdf}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 bg-[#D71E28] hover:bg-[#B31B24] disabled:opacity-60 text-white text-[13px] font-semibold px-4 py-2 rounded-full transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" />
                  {exportingFormat === 'pdf' ? 'Building PDF...' : 'Export PDF'}
                </button>
                <button
                  type="button"
                  disabled={loading || exportingFormat !== null}
                  onClick={() => void handleExportDocx()}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 bg-[#3B3331] hover:bg-[#141414] disabled:opacity-60 text-white text-[13px] font-semibold px-4 py-2 rounded-full transition-colors cursor-pointer whitespace-nowrap"
                >
                  <FileText className="w-3.5 h-3.5" />
                  {exportingFormat === 'docx' ? 'Building DOCX...' : 'Export DOCX'}
                </button>
              </div>
            </div>

            {/* Live Statement Preview Metrics */}
            <div className="mt-4 pt-4 border-t border-[#F0ECE9] grid grid-cols-2 sm:grid-cols-5 gap-3">
              <div className="bg-[#FAF8F7] rounded-lg px-3.5 py-2.5 border border-[#EFEAE6]">
                <div className="text-[11px] font-semibold uppercase tracking-wide text-[#665E5C]">
                  Beginning Bal.
                </div>
                <div className="text-[16px] font-bold text-[#141414] mt-0.5 tabular-nums">
                  {formatCurrencyCents(statementModel.beginningBalanceCents)}
                </div>
              </div>
              <div className="bg-[#FAF8F7] rounded-lg px-3.5 py-2.5 border border-[#EFEAE6]">
                <div className="text-[11px] font-semibold uppercase tracking-wide text-[#665E5C]">
                  Deposits ({statementModel.depositCount})
                </div>
                <div className="text-[16px] font-bold text-emerald-700 mt-0.5 tabular-nums">
                  +{formatCurrencyCents(statementModel.totalDepositsCents)}
                </div>
              </div>
              <div className="bg-[#FAF8F7] rounded-lg px-3.5 py-2.5 border border-[#EFEAE6]">
                <div className="text-[11px] font-semibold uppercase tracking-wide text-[#665E5C]">
                  Withdrawals ({statementModel.withdrawalCount})
                </div>
                <div className="text-[16px] font-bold text-[#141414] mt-0.5 tabular-nums">
                  -{formatCurrencyCents(statementModel.totalWithdrawalsCents)}
                </div>
              </div>
              <div className="bg-[#FAF8F7] rounded-lg px-3.5 py-2.5 border border-[#EFEAE6]">
                <div className="text-[11px] font-semibold uppercase tracking-wide text-[#665E5C]">
                  Ending Balance
                </div>
                <div className="text-[16px] font-bold text-[#B31B24] mt-0.5 tabular-nums">
                  {formatCurrencyCents(statementModel.endingBalanceCents)}
                </div>
              </div>
              <div className="bg-[#FAF8F7] rounded-lg px-3.5 py-2.5 border border-[#EFEAE6] col-span-2 sm:col-span-1">
                <div className="text-[11px] font-semibold uppercase tracking-wide text-[#665E5C]">
                  Statement Scope
                </div>
                <div className="text-[13px] font-semibold text-[#3B3331] mt-1 tabular-nums">
                  {statementModel.rows.length} txns · {statementModel.monthlyRollup.length}{' '}
                  {statementModel.monthlyRollup.length === 1 ? 'month' : 'months'}
                </div>
              </div>
            </div>

            {exportNotice && (
              <div className="mt-3 p-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-[12.5px] flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{exportNotice}</span>
              </div>
            )}
          </div>
        </div>

        {/* Main Workspace: Quick Payments/Transfers + Transactions */}
        <div className="mt-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left Column: Zelle, Internal Transfers, and Pay Card */}
          <div className="lg:col-span-4 space-y-5">
            <div className="bg-white rounded-xl p-5 border border-[#E5E0DC]">
              <div className="flex items-center gap-1 p-1 bg-[#F4F0ED] rounded-lg mb-4">
                <button
                  type="button"
                  onClick={() => {
                    setActiveAction('zelle');
                    setFeedback('');
                    setActionError(null);
                  }}
                  className={`flex-1 py-2 text-[13px] font-semibold rounded-md transition-colors cursor-pointer inline-flex items-center justify-center gap-1.5 whitespace-nowrap ${
                    activeAction === 'zelle'
                      ? 'bg-white text-[#6D1ED4] shadow-xs'
                      : 'text-[#3B3331]'
                  }`}
                >
                  <Send className="w-3.5 h-3.5" />
                  Zelle®
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActiveAction('transfer');
                    setFeedback('');
                    setActionError(null);
                  }}
                  className={`flex-1 py-2 text-[13px] font-semibold rounded-md transition-colors cursor-pointer inline-flex items-center justify-center gap-1.5 whitespace-nowrap ${
                    activeAction === 'transfer'
                      ? 'bg-white text-[#141414] shadow-xs'
                      : 'text-[#3B3331]'
                  }`}
                >
                  <ArrowLeftRight className="w-3.5 h-3.5" />
                  Transfer
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActiveAction('card');
                    setFeedback('');
                    setActionError(null);
                  }}
                  className={`flex-1 py-2 text-[13px] font-semibold rounded-md transition-colors cursor-pointer inline-flex items-center justify-center gap-1.5 whitespace-nowrap ${
                    activeAction === 'card'
                      ? 'bg-white text-[#D71E28] shadow-xs'
                      : 'text-[#3B3331]'
                  }`}
                >
                  <CreditCard className="w-3.5 h-3.5" />
                  Pay Card
                </button>
              </div>

              {actionError && (
                <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-[#B31B24] text-[13px] flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{actionError}</span>
                </div>
              )}

              {feedback && (
                <div className="mb-4 p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-[13px] flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{feedback}</span>
                </div>
              )}

              {activeAction === 'zelle' && (
                <form onSubmit={handleZelleSubmit} className="space-y-3.5">
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setZelleMode('send')}
                      className={`flex-1 py-1.5 rounded-full text-[12.5px] font-semibold border cursor-pointer ${
                        zelleMode === 'send'
                          ? 'bg-[#6D1ED4] text-white border-[#6D1ED4]'
                          : 'bg-white text-[#3B3331] border-[#C7C2BF]'
                      }`}
                    >
                      Pay Supplier
                    </button>
                    <button
                      type="button"
                      onClick={() => setZelleMode('request')}
                      className={`flex-1 py-1.5 rounded-full text-[12.5px] font-semibold border cursor-pointer ${
                        zelleMode === 'request'
                          ? 'bg-[#6D1ED4] text-white border-[#6D1ED4]'
                          : 'bg-white text-[#3B3331] border-[#C7C2BF]'
                      }`}
                    >
                      Request Payment
                    </button>
                  </div>

                  <div>
                    <label className="block text-[12px] font-semibold text-[#3B3331] mb-1">
                      Business Contact
                    </label>
                    <select
                      value={zelleTarget}
                      onChange={(e) => setZelleTarget(e.target.value)}
                      className="w-full px-3 py-2 text-[14px] border border-[#C7C2BF] rounded-lg bg-white"
                    >
                      <option>Pacific Packaging Co.</option>
                      <option>Harborview Retail LLC</option>
                      <option>Northstar Logistics Inc.</option>
                      <option>Maya Chen (Employee Reimbursement)</option>
                    </select>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[12px] font-semibold text-[#3B3331] mb-1">
                        Amount (USD)
                      </label>
                      <input
                        type="number"
                        required
                        min="1"
                        step="0.01"
                        value={zelleAmt}
                        onChange={(e) => setZelleAmt(e.target.value)}
                        placeholder="0.00"
                        className="w-full px-3 py-2 text-[14px] border border-[#C7C2BF] rounded-lg tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="block text-[12px] font-semibold text-[#3B3331] mb-1">
                        Invoice / Memo
                      </label>
                      <input
                        type="text"
                        value={zelleMemo}
                        onChange={(e) => setZelleMemo(e.target.value)}
                        placeholder="Inv #4021"
                        className="w-full px-3 py-2 text-[14px] border border-[#C7C2BF] rounded-lg"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={submittingAction || loading}
                    className="w-full bg-[#6D1ED4] hover:bg-[#5714B0] disabled:opacity-60 text-white text-[14px] font-semibold py-2.5 rounded-full transition-colors cursor-pointer"
                  >
                    {submittingAction
                      ? 'Processing...'
                      : zelleMode === 'send'
                      ? 'Send with Zelle®'
                      : 'Request Payment with Zelle®'}
                  </button>
                </form>
              )}

              {activeAction === 'transfer' && (
                <form onSubmit={handleTransferSubmit} className="space-y-3.5">
                  <div>
                    <label className="block text-[12px] font-semibold text-[#3B3331] mb-1">
                      From Account
                    </label>
                    <select
                      value={fromAccId}
                      onChange={(e) => setFromAccId(Number(e.target.value))}
                      className="w-full px-3 py-2 text-[14px] border border-[#C7C2BF] rounded-lg bg-white"
                    >
                      {depositAccounts.map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.name} ({a.mask}) — ${formatDollars(a.balanceCents)}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[12px] font-semibold text-[#3B3331] mb-1">
                      To Account
                    </label>
                    <select
                      value={toAccId}
                      onChange={(e) => setToAccId(Number(e.target.value))}
                      className="w-full px-3 py-2 text-[14px] border border-[#C7C2BF] rounded-lg bg-white"
                    >
                      {depositAccounts.map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.name} ({a.mask}) — ${formatDollars(a.balanceCents)}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[12px] font-semibold text-[#3B3331] mb-1">
                      Transfer Amount (USD)
                    </label>
                    <input
                      type="number"
                      required
                      min="1"
                      step="0.01"
                      value={transferAmt}
                      onChange={(e) => setTransferAmt(e.target.value)}
                      placeholder="1000.00"
                      className="w-full px-3 py-2 text-[14px] border border-[#C7C2BF] rounded-lg tabular-nums"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={submittingAction || loading || depositAccounts.length < 2}
                    className="w-full bg-[#D71E28] hover:bg-[#B31B24] disabled:opacity-60 text-white text-[14px] font-semibold py-2.5 rounded-full transition-colors cursor-pointer"
                  >
                    {submittingAction ? 'Submitting...' : 'Submit Transfer'}
                  </button>
                </form>
              )}

              {activeAction === 'card' && (
                <form onSubmit={handleCardPaySubmit} className="space-y-3.5">
                  <div>
                    <label className="block text-[12px] font-semibold text-[#3B3331] mb-1">
                      Pay From Account
                    </label>
                    <select
                      value={fromAccId}
                      onChange={(e) => setFromAccId(Number(e.target.value))}
                      className="w-full px-3 py-2 text-[14px] border border-[#C7C2BF] rounded-lg bg-white"
                    >
                      {depositAccounts.map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.name} ({a.mask}) — ${formatDollars(a.balanceCents)}
                        </option>
                      ))}
                    </select>
                  </div>

                  {creditCardAccount && (
                    <div className="p-3 rounded-lg bg-[#FAF8F7] border border-[#EAE5E1] flex items-center justify-between text-[13px]">
                      <div>
                        <div className="font-semibold text-[#141414]">
                          {creditCardAccount.name} ({creditCardAccount.mask})
                        </div>
                        <div className="text-[#665E5C] tabular-nums">
                          Current balance: ${formatDollars(creditCardAccount.balanceCents)}
                        </div>
                      </div>
                      {creditCardAccount.balanceCents > 0 && (
                        <button
                          type="button"
                          onClick={() =>
                            setCardPayAmt((creditCardAccount.balanceCents / 100).toFixed(2))
                          }
                          className="text-[12.5px] font-semibold text-[#5A469B] hover:underline cursor-pointer whitespace-nowrap"
                        >
                          Pay full
                        </button>
                      )}
                    </div>
                  )}

                  <div>
                    <label className="block text-[12px] font-semibold text-[#3B3331] mb-1">
                      Payment Amount (USD)
                    </label>
                    <input
                      type="number"
                      required
                      min="0.01"
                      step="0.01"
                      max={creditCardAccount ? creditCardAccount.balanceCents / 100 : undefined}
                      value={cardPayAmt}
                      onChange={(e) => setCardPayAmt(e.target.value)}
                      placeholder="0.00"
                      className="w-full px-3 py-2 text-[14px] border border-[#C7C2BF] rounded-lg tabular-nums"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={
                      submittingAction ||
                      loading ||
                      !creditCardAccount ||
                      creditCardAccount.balanceCents <= 0
                    }
                    className="w-full bg-[#D71E28] hover:bg-[#B31B24] disabled:opacity-60 text-white text-[14px] font-semibold py-2.5 rounded-full transition-colors cursor-pointer"
                  >
                    {creditCardAccount && creditCardAccount.balanceCents <= 0
                      ? 'Balance Paid in Full'
                      : submittingAction
                      ? 'Submitting Payment...'
                      : 'Submit Card Payment'}
                  </button>
                </form>
              )}
            </div>

            {/* $825 Checking Bonus Progress Tracker */}
            <div className="bg-white rounded-xl p-5 border border-[#E5E0DC]">
              <div className="flex items-center justify-between mb-2">
                <span className="text-[14px] font-semibold text-[#141414]">
                  $825 Checking Bonus Progress
                </span>
                <span className="text-[12.5px] font-semibold text-emerald-700">Qualified</span>
              </div>
              <div className="w-full h-2.5 bg-[#ECE8E5] rounded-full overflow-hidden">
                <div className="h-full bg-[#D71E28] w-full" />
              </div>
              <p className="text-[12.5px] text-[#3B3331] mt-2.5 leading-snug">
                Qualifying $25,000+ deposit verified on Navigate Business Checking{' '}
                {checkingAccount?.mask ?? ''}. All balance requirements satisfied for your $825 cash bonus.
              </p>
              <div className="mt-3 pt-3 border-t border-[#F0ECE9] flex items-center gap-2 text-[12px] text-[#665E5C]">
                <ShieldCheck className="w-4 h-4 text-[#5A469B] shrink-0" />
                <span>Protected by Wells Fargo Business Online® Security Guarantee</span>
              </div>
            </div>
          </div>

          {/* Right Column: Full Account Activity Ledger (Jan 2024 – Dec 2026) + Saved Requests */}
          <div className="lg:col-span-8 space-y-5">
            <div className="bg-white rounded-xl p-5 border border-[#E5E0DC]">
              <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
                <div>
                  <h2 className="text-[19px] font-semibold text-[#141414]">Account Activity</h2>
                  <p className="text-[12.5px] text-[#665E5C]">
                    {selectedAccFilter === 'all'
                      ? 'All business accounts'
                      : accounts.find((a) => a.id === selectedAccFilter)?.name}{' '}
                    · {filteredTx.length} transactions · Net{' '}
                    <span className="font-semibold text-[#141414] tabular-nums">
                      {formatCurrencyCents(filteredNetSummary.net, true)}
                    </span>
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleExportCsv}
                    disabled={filteredTx.length === 0}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[12.5px] font-semibold text-[#3B3331] border border-[#C7C2BF] rounded-lg hover:bg-[#F4F0ED] disabled:opacity-50 cursor-pointer whitespace-nowrap"
                  >
                    <FileSpreadsheet className="w-3.5 h-3.5" />
                    Export CSV
                  </button>
                  {selectedAccFilter !== 'all' && (
                    <button
                      type="button"
                      onClick={() => setSelectedAccFilter('all')}
                      className="text-[12.5px] font-semibold text-[#5A469B] hover:underline cursor-pointer"
                    >
                      All accounts
                    </button>
                  )}
                </div>
              </div>

              {/* Ledger Filters Bar */}
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 mb-4">
                <div className="sm:col-span-5 relative">
                  <Search className="w-3.5 h-3.5 text-[#665E5C] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={txSearch}
                    onChange={(e) => setTxSearch(e.target.value)}
                    placeholder="Search description, batch, or category..."
                    className="w-full pl-8 pr-3 py-1.5 text-[13px] border border-[#C7C2BF] rounded-lg"
                  />
                </div>
                <div className="sm:col-span-4">
                  <select
                    aria-label="Filter by period"
                    value={txPeriodFilter}
                    onChange={(e) => setTxPeriodFilter(e.target.value)}
                    className="w-full px-2.5 py-1.5 text-[13px] border border-[#C7C2BF] rounded-lg bg-white text-[#141414]"
                  >
                    <option value="all">All Dates (Jan 2024 – Dec 2026)</option>
                    <option value="2026">Full Year 2026</option>
                    <option value="2025">Full Year 2025</option>
                    <option value="2024">Full Year 2024</option>
                    <optgroup label="By Month">
                      {MONTHS_DESC.map((m) => (
                        <option key={m.monthKey} value={m.monthKey}>
                          {m.label}
                        </option>
                      ))}
                    </optgroup>
                  </select>
                </div>
                <div className="sm:col-span-3">
                  <select
                    aria-label="Filter by transaction type"
                    value={txTypeFilter}
                    onChange={(e) =>
                      setTxTypeFilter(e.target.value as 'all' | 'deposits' | 'withdrawals')
                    }
                    className="w-full px-2.5 py-1.5 text-[13px] border border-[#C7C2BF] rounded-lg bg-white text-[#141414]"
                  >
                    <option value="all">All Types</option>
                    <option value="deposits">Deposits Only</option>
                    <option value="withdrawals">Withdrawals Only</option>
                  </select>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[#E5E0DC] text-[12px] text-[#665E5C]">
                      <th className="py-2.5 pr-3 font-semibold">Date</th>
                      <th className="py-2.5 pr-3 font-semibold">Description</th>
                      <th className="py-2.5 pr-3 font-semibold">Category</th>
                      <th className="py-2.5 text-right font-semibold">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F0ECE9] text-[13px]">
                    {paginatedTx.map((tx) => (
                      <tr key={tx.id} className="hover:bg-[#FAF8F7]">
                        <td className="py-2.5 pr-3 whitespace-nowrap text-[#665E5C] tabular-nums">
                          {tx.txDate}
                        </td>
                        <td className="py-2.5 pr-3 font-medium text-[#141414]">{tx.description}</td>
                        <td className="py-2.5 pr-3 text-[#665E5C] whitespace-nowrap">
                          {tx.category}
                        </td>
                        <td
                          className={`py-2.5 text-right font-semibold whitespace-nowrap tabular-nums ${
                            tx.amountCents >= 0 ? 'text-emerald-700' : 'text-[#141414]'
                          }`}
                        >
                          {tx.amountCents >= 0 ? '+' : '-'}${formatDollars(Math.abs(tx.amountCents))}
                        </td>
                      </tr>
                    ))}
                    {!loading && filteredTx.length === 0 && (
                      <tr>
                        <td colSpan={4} className="py-8 text-center text-[#665E5C]">
                          No matching transactions found for this filter.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              {/* Pagination Controls */}
              {filteredTx.length > TX_PAGE_SIZE && (
                <div className="mt-4 pt-3 border-t border-[#EFEAE6] flex flex-wrap items-center justify-between gap-3 text-[12.5px] text-[#665E5C]">
                  <span className="tabular-nums">
                    Showing {(safeTxPage - 1) * TX_PAGE_SIZE + 1}–
                    {Math.min(safeTxPage * TX_PAGE_SIZE, filteredTx.length)} of {filteredTx.length}{' '}
                    transactions
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={safeTxPage <= 1}
                      onClick={() => setTxPage((p) => Math.max(1, p - 1))}
                      className="inline-flex items-center gap-1 px-2.5 py-1 border border-[#C7C2BF] rounded-md text-[#3B3331] font-semibold hover:bg-[#F4F0ED] disabled:opacity-40 cursor-pointer"
                    >
                      <ChevronLeft className="w-3.5 h-3.5" />
                      Prev
                    </button>
                    <span className="px-2 font-semibold text-[#141414] tabular-nums">
                      Page {safeTxPage} of {totalTxPages}
                    </span>
                    <button
                      type="button"
                      disabled={safeTxPage >= totalTxPages}
                      onClick={() => setTxPage((p) => Math.min(totalTxPages, p + 1))}
                      className="inline-flex items-center gap-1 px-2.5 py-1 border border-[#C7C2BF] rounded-md text-[#3B3331] font-semibold hover:bg-[#F4F0ED] disabled:opacity-40 cursor-pointer"
                    >
                      Next
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Persisted Applications & Banker Appointments */}
            {(applications.length > 0 || appointments.length > 0) && (
              <div className="bg-white rounded-xl p-5 border border-[#E5E0DC] grid grid-cols-1 md:grid-cols-2 gap-5">
                <div>
                  <div className="flex items-center gap-2 text-[15px] font-semibold text-[#141414] mb-3">
                    <FileText className="w-4 h-4 text-[#D71E28]" />
                    <span>Submitted Applications</span>
                  </div>
                  {applications.length === 0 ? (
                    <p className="text-[13px] text-[#665E5C]">No active business applications yet.</p>
                  ) : (
                    <div className="space-y-2.5">
                      {applications.slice(0, 5).map((app) => (
                        <div key={app.id} className="p-3 rounded-lg bg-[#FAF8F7] border border-[#EAE5E1] text-[13px]">
                          <div className="font-semibold text-[#141414]">{app.productType}</div>
                          <div className="text-[#3B3331]">{app.businessName} · {app.entityType}</div>
                          <div className="text-[11.5px] text-[#5A469B] mt-0.5 tabular-nums">
                            Ref: {app.referenceCode}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div>
                  <div className="flex items-center gap-2 text-[15px] font-semibold text-[#141414] mb-3">
                    <Calendar className="w-4 h-4 text-[#5A469B]" />
                    <span>Scheduled Banker Visits</span>
                  </div>
                  {appointments.length === 0 ? (
                    <p className="text-[13px] text-[#665E5C]">No upcoming appointments scheduled.</p>
                  ) : (
                    <div className="space-y-2.5">
                      {appointments.slice(0, 5).map((appt) => (
                        <div
                          key={appt.id}
                          className="p-3 rounded-lg bg-[#FAF8F7] border border-[#EAE5E1] text-[13px] flex items-start justify-between gap-2"
                        >
                          <div>
                            <div className="font-semibold text-[#141414]">{appt.topic}</div>
                            <div className="text-[#3B3331]">
                              {appt.preferredDate} at {appt.preferredTime} · {appt.meetingMode}
                            </div>
                            <div className="text-[11.5px] text-[#665E5C] mt-0.5">{appt.businessName}</div>
                          </div>
                          <button
                            type="button"
                            disabled={cancelingId === appt.id}
                            onClick={() => void handleCancelAppointment(appt.id)}
                            aria-label={`Cancel appointment for ${appt.topic}`}
                            className="p-1.5 text-[#665E5C] hover:text-[#B31B24] rounded-md hover:bg-white transition-colors cursor-pointer shrink-0"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
          </>
        )}
      </div>
    </div>
  );
};


import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  ArrowLeftRight,
  Send,
  Search,
  CheckCircle2,
  Building2,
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
  Settings,
  Star,
  X,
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
  submitInternalTransfer,
  submitZellePayment,
} from '../lib/api';
import {
  ACCOUNT_OPEN_DATE_LABEL,
  ACCOUNT_OPEN_MONTH_KEY,
  MERCURY_DEPOSIT_DESCRIPTION,
  extractCheckNumber,
  formatLongDateLabel,
  getCurrentMonthKey,
  getMonthKeyFromTxDate,
  getStatementMonthOptions,
  parseTxDateToIso,
} from '../data/reconciledLedgerData';
import {
  buildStatementModel,
  encodeCode39Bars,
  exportBalanceSheetCsv,
  exportProfitLossCsv,
  exportStatementDocx,
  exportStatementPdf,
  formatCurrencyCents,
} from '../lib/statementExport';
import {
  buildInternalMtdModel,
  exportInternalMtdDocx,
  exportInternalMtdPdf,
} from '../lib/internalMtdExport';
import { BrokerageWorkspace } from './BrokerageWorkspace';
import { StatementPreviewModal } from './StatementPreviewModal';
import { VoidedCheckModal } from './VoidedCheckModal';
import type { DashboardNavTarget } from './Header';

export type DashboardNavRequest = DashboardNavTarget & { nonce: number };

interface BusinessOnlineDashboardProps {
  username: string;
  refreshNonce: number;
  navRequest?: DashboardNavRequest | null;
  onTabChange?: (tab: 'overview' | 'manage' | 'routing-balance' | 'brokerage') => void;
  onSignOff: () => void;
  onOpenModal: (modal: ModalType) => void;
  onExploreProducts: () => void;
}

const TX_PAGE_SIZE = 25;

const VerificationBarcodeSvg: React.FC<{
  code: string;
  compact?: boolean;
}> = ({ code, compact = false }) => {
  const { bars, totalWidth, normalized } = useMemo(() => encodeCode39Bars(code), [code]);
  return (
    <div className="inline-flex flex-col items-start">
      <div className="bg-white border border-[#E5E0DC] rounded-xs px-1.5 py-1">
        <svg
          viewBox={`0 0 ${totalWidth} 24`}
          preserveAspectRatio="none"
          shapeRendering="crispEdges"
          role="img"
          aria-label={`Verification barcode ${normalized || code}`}
          className={compact ? 'h-[18px] w-[112px] block' : 'h-[24px] w-[160px] block'}
        >
          {bars.map((bar, idx) => (
            <rect key={idx} x={bar.x} y={0} width={bar.w} height={24} fill="#141414" />
          ))}
        </svg>
      </div>
      <span className="mt-0.5 font-mono text-[10px] tracking-wide text-[#57534E] tabular-nums">
        {normalized || code}
      </span>
    </div>
  );
};

export const BusinessOnlineDashboard: React.FC<BusinessOnlineDashboardProps> = ({
  username,
  refreshNonce,
  navRequest,
  onTabChange,
  onSignOff,
  onOpenModal,
  onExploreProducts,
}) => {
  const { user, getIdToken } = useAuth();
  const [accounts, setAccounts] = useState<SqlBusinessAccount[]>([]);
  const [transactions, setTransactions] = useState<SqlBusinessTransaction[]>([]);
  const [applications, setApplications] = useState<SqlBusinessApplication[]>([]);
  const [appointments, setAppointments] = useState<SqlAppointment[]>([]);

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [submittingAction, setSubmittingAction] = useState(false);

  // Live current date captured and refreshed on login/data load so bank statements stay up to date
  const [sessionDate, setSessionDate] = useState<Date>(() => new Date());
  const currentMonthKey = useMemo(() => getCurrentMonthKey(sessionDate), [sessionDate]);
  const monthOptionsAsc = useMemo(() => getStatementMonthOptions(sessionDate), [sessionDate]);
  const monthOptionsDesc = useMemo(() => [...monthOptionsAsc].reverse(), [monthOptionsAsc]);
  const todayLongLabel = useMemo(() => formatLongDateLabel(sessionDate), [sessionDate]);

  const [viewLayout, setViewLayout] = useState<'card' | 'list'>('card');
  const [openMenuAccountId, setOpenMenuAccountId] = useState<number | null>(null);
  const [customizeOpen, setCustomizeOpen] = useState(false);
  const [accountOverlayOpen, setAccountOverlayOpen] = useState(false);
  const [accountOverlayTab, setAccountOverlayTab] = useState<'statements' | 'account-info'>(
    'statements'
  );
  const menuContainerRef = useRef<HTMLDivElement | null>(null);
  const activitySectionRef = useRef<HTMLDivElement | null>(null);
  const paymentRailRef = useRef<HTMLDivElement | null>(null);

  const [activeAction, setActiveAction] = useState<'zelle' | 'transfer' | 'card'>('zelle');
  const [dashboardTab, setDashboardTab] = useState<
    'overview' | 'manage' | 'routing-balance' | 'brokerage'
  >(() =>
    typeof window !== 'undefined' && window.location.hash.includes('/services/home/brokerage')
      ? 'brokerage'
      : 'overview'
  );
  const [routingAccId, setRoutingAccId] = useState<number>(0);
  const [showFullAccountNum, setShowFullAccountNum] = useState(true);
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [selectedAccFilter, setSelectedAccFilter] = useState<number | 'all'>('all');
  const [txSearch, setTxSearch] = useState('');
  const [txPeriodFilter, setTxPeriodFilter] = useState<string>('all');
  const [txTypeFilter, setTxTypeFilter] = useState<'all' | 'deposits' | 'withdrawals'>('all');
  const [txPage, setTxPage] = useState(1);

  // Statements & Documents Center (Dec 10, 2026 – live present date)
  const [stmtMode, setStmtMode] = useState<'range' | 'monthly'>('range');
  const [stmtAccountId, setStmtAccountId] = useState<number | 'all'>('all');
  const [stmtStartMonth, setStmtStartMonth] = useState(ACCOUNT_OPEN_MONTH_KEY);
  const [stmtEndMonth, setStmtEndMonth] = useState(() => getCurrentMonthKey(new Date()));
  const [stmtSingleMonth, setStmtSingleMonth] = useState(() => getCurrentMonthKey(new Date()));
  const [exportingFormat, setExportingFormat] = useState<'pdf' | 'docx' | null>(null);
  const [exportNotice, setExportNotice] = useState<string | null>(null);
  const [expandedMonthKey, setExpandedMonthKey] = useState<string | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewInitMode, setPreviewInitMode] = useState<'range' | 'monthly'>('range');
  const [previewInitSingleMonth, setPreviewInitSingleMonth] = useState(() =>
    getCurrentMonthKey(new Date())
  );
  const [previewInitStartMonth, setPreviewInitStartMonth] = useState(ACCOUNT_OPEN_MONTH_KEY);
  const [previewInitEndMonth, setPreviewInitEndMonth] = useState(() =>
    getCurrentMonthKey(new Date())
  );
  const [voidedCheckOpen, setVoidedCheckOpen] = useState(false);
  const [voidedCheckAccountId, setVoidedCheckAccountId] = useState<number | undefined>(
    undefined
  );

  // Zelle form
  const [zelleMode, setZelleMode] = useState<'send' | 'request'>('send');
  const [zelleTarget, setZelleTarget] = useState('Nike / Jordan Resell Supplier');
  const [zelleAmt, setZelleAmt] = useState('');
  const [zelleMemo, setZelleMemo] = useState('');

  // Transfer & Card payment form
  const [fromAccId, setFromAccId] = useState<number>(0);
  const [toAccId, setToAccId] = useState<number>(0);
  const [transferAmt, setTransferAmt] = useState('');
  const [feedback, setFeedback] = useState('');
  const [cancelingId, setCancelingId] = useState<number | null>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (menuContainerRef.current && !menuContainerRef.current.contains(e.target as Node)) {
        setOpenMenuAccountId(null);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  useEffect(() => {
    onTabChange?.(dashboardTab);
    if (typeof window === 'undefined') return;
    const targetHash =
      dashboardTab === 'brokerage'
        ? '#/services/home/brokerage'
        : '#/accounts/home/accountsummary';
    if (window.location.hash !== targetHash) {
      window.history.replaceState(null, '', targetHash);
    }
  }, [dashboardTab, onTabChange]);

  useEffect(() => {
    if (!navRequest) return;
    setDashboardTab(navRequest.tab);
    if (navRequest.tab === 'overview') {
      if (navRequest.openOverlay) {
        setAccountOverlayTab(navRequest.openOverlay);
        setAccountOverlayOpen(true);
      } else if (navRequest.action) {
        setActiveAction(navRequest.action);
        setTimeout(() => {
          paymentRailRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }, 60);
      } else if (navRequest.scrollTo === 'activity') {
        setTimeout(() => {
          activitySectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }, 60);
      }
    }
  }, [navRequest]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleHashChange = () => {
      if (window.location.hash.includes('/services/home/brokerage')) {
        setDashboardTab('brokerage');
      } else if (window.location.hash.includes('/accounts/home/accountsummary')) {
        setDashboardTab('overview');
      }
    };
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  const loadData = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    const liveNow = new Date();
    const liveMonthKey = getCurrentMonthKey(liveNow);
    setSessionDate(liveNow);
    setStmtMode('range');
    setStmtStartMonth(ACCOUNT_OPEN_MONTH_KEY);
    setStmtEndMonth(liveMonthKey);
    setStmtSingleMonth(liveMonthKey);
    setTxPeriodFilter('all');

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
      } else if (depositAccounts.length === 1) {
        setFromAccId(depositAccounts[0].id);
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

  useEffect(() => {
    const syncDateIfChanged = () => {
      const now = new Date();
      setSessionDate((prev) => {
        const prevKey = `${prev.getFullYear()}-${prev.getMonth()}-${prev.getDate()}`;
        const nowKey = `${now.getFullYear()}-${now.getMonth()}-${now.getDate()}`;
        if (prevKey === nowKey) return prev;
        const liveMonthKey = getCurrentMonthKey(now);
        setStmtEndMonth(liveMonthKey);
        setStmtSingleMonth(liveMonthKey);
        return now;
      });
    };

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        syncDateIfChanged();
      }
    };

    window.addEventListener('focus', syncDateIfChanged);
    document.addEventListener('visibilitychange', handleVisibility);
    const interval = window.setInterval(syncDateIfChanged, 60000);
    return () => {
      window.removeEventListener('focus', syncDateIfChanged);
      document.removeEventListener('visibilitychange', handleVisibility);
      window.clearInterval(interval);
    };
  }, []);

  const checkingAccounts = useMemo(
    () => accounts.filter((a) => a.accountType === 'checking'),
    [accounts]
  );
  const checkingAccount = checkingAccounts[0];
  const depositAccounts = checkingAccounts;
  const routingAccount =
    checkingAccounts.find((a) => a.id === routingAccId) || checkingAccount || null;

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
      if (a.description === MERCURY_DEPOSIT_DESCRIPTION && b.description !== MERCURY_DEPOSIT_DESCRIPTION) {
        return 1;
      }
      if (b.description === MERCURY_DEPOSIT_DESCRIPTION && a.description !== MERCURY_DEPOSIT_DESCRIPTION) {
        return -1;
      }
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

  // Live Statement Model (Dec 10, 2026 – live present date)
  const effectiveStartMonth = stmtMode === 'monthly' ? stmtSingleMonth : stmtStartMonth;
  const effectiveEndMonth = stmtMode === 'monthly' ? stmtSingleMonth : stmtEndMonth;

  const statementModel = useMemo(
    () =>
      buildStatementModel({
        accounts: checkingAccounts,
        selectedAccountId: stmtAccountId,
        transactions,
        startMonthKey: effectiveStartMonth,
        endMonthKey: effectiveEndMonth,
        accountHolder: username,
        referenceDate: sessionDate,
      }),
    [
      checkingAccounts,
      stmtAccountId,
      transactions,
      effectiveStartMonth,
      effectiveEndMonth,
      username,
      sessionDate,
    ]
  );

  const fullYearStatementModel = useMemo(
    () =>
      buildStatementModel({
        accounts: checkingAccounts,
        selectedAccountId: stmtAccountId,
        transactions,
        startMonthKey: ACCOUNT_OPEN_MONTH_KEY,
        endMonthKey: currentMonthKey,
        accountHolder: username,
        referenceDate: sessionDate,
      }),
    [checkingAccounts, stmtAccountId, transactions, currentMonthKey, username, sessionDate]
  );

  const handleApplyToPresent = () => {
    setExportNotice(null);
    setStmtMode('range');
    setStmtStartMonth(ACCOUNT_OPEN_MONTH_KEY);
    setStmtEndMonth(currentMonthKey);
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

  const handleOpenPreview = (
    mode: 'range' | 'monthly',
    singleMonth?: string,
    startMonth?: string,
    endMonth?: string
  ) => {
    setPreviewInitMode(mode);
    setPreviewInitSingleMonth(singleMonth || stmtSingleMonth);
    setPreviewInitStartMonth(startMonth || stmtStartMonth);
    setPreviewInitEndMonth(endMonth || stmtEndMonth);
    setPreviewOpen(true);
  };

  const handleExportPLCsv = () => {
    setExportNotice(null);
    try {
      exportProfitLossCsv(statementModel);
      setExportNotice(`Downloaded Profit & Loss CSV for ${statementModel.periodLabel}.`);
    } catch {
      setLoadError('Unable to generate Profit & Loss CSV. Please try again.');
    }
  };

  const handleExportBSCsv = () => {
    setExportNotice(null);
    try {
      exportBalanceSheetCsv(statementModel);
      setExportNotice(`Downloaded Balance Sheet CSV for ${statementModel.periodLabel}.`);
    } catch {
      setLoadError('Unable to generate Balance Sheet CSV. Please try again.');
    }
  };

  const handleExportInternalMtdDocx = async (targetMonthKey = '2026-12') => {
    setExportNotice(null);
    setExportingFormat('docx');
    try {
      const mtdModel = buildInternalMtdModel({
        transactions,
        monthKey: targetMonthKey,
        businessName: 'A1 Retail Company LLC',
        referenceDate: sessionDate,
      });
      const filename = await exportInternalMtdDocx(mtdModel);
      setExportNotice(`Downloaded ${filename} (${mtdModel.monthLabel} Internal Bookkeeping Report).`);
    } catch {
      setLoadError('Unable to generate MTD Internal Bookkeeping Report DOCX. Please try again.');
    } finally {
      setExportingFormat(null);
    }
  };

  const handleExportInternalMtdPdf = (targetMonthKey = '2026-12') => {
    setExportNotice(null);
    setExportingFormat('pdf');
    try {
      const mtdModel = buildInternalMtdModel({
        transactions,
        monthKey: targetMonthKey,
        businessName: 'A1 Retail Company LLC',
        referenceDate: sessionDate,
      });
      const filename = exportInternalMtdPdf(mtdModel);
      setExportNotice(`Downloaded ${filename} (${mtdModel.monthLabel} Internal Bookkeeping Report).`);
    } catch {
      setLoadError('Unable to generate MTD Internal Bookkeeping Report PDF. Please try again.');
    } finally {
      setExportingFormat(null);
    }
  };

  const handleExportMonth = async (monthKey: string, format: 'pdf' | 'docx') => {
    setExportNotice(null);
    setExportingFormat(format);
    try {
      const monthModel = buildStatementModel({
        accounts: checkingAccounts,
        selectedAccountId: stmtAccountId,
        transactions,
        startMonthKey: monthKey,
        endMonthKey: monthKey,
        accountHolder: username,
        referenceDate: sessionDate,
      });
      if (format === 'pdf') {
        exportStatementPdf(monthModel);
        setExportNotice(`Downloaded PDF statement for ${monthModel.periodLabel}.`);
      } else {
        await exportStatementDocx(monthModel);
        setExportNotice(`Downloaded Word (.docx) statement for ${monthModel.periodLabel}.`);
      }
    } catch {
      setLoadError(`Unable to generate ${format.toUpperCase()} statement. Please try again.`);
    } finally {
      setExportingFormat(null);
    }
  };

  const handleExportCsv = () => {
    const escapeCell = (value: string) => `"${value.replace(/"/g, '""')}"`;
    const header = ['Date', 'Check #', 'Description', 'Category', 'Status', 'Amount (USD)'];
    const rows = filteredTx.map((tx) => [
      escapeCell(tx.txDate),
      escapeCell(extractCheckNumber(tx.description)),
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
    <div className="relative bg-[#F2F0EE] min-h-[calc(100vh-152px)] py-6 sm:py-7">
      {/* Subtle warm lifestyle top band matching connect.secure.wellsfargo.com */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[230px] bg-gradient-to-b from-[#E7E0D8] via-[#EEE9E3] to-[#F2F0EE]"
      />

      <div className="relative max-w-[1080px] mx-auto px-4 sm:px-6">
        {/* Two-Column Account Summary Shell matching Wells Fargo Online HTML */}
        <div className="flex flex-col lg:flex-row gap-6 items-start">
          {/* LEFT MAIN COLUMN */}
          <div className="flex-1 min-w-0 w-full space-y-5">
            {/* Account Summary Title Row + Customize & Standard/List View Controls */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#DCD7D3] pb-3">
              <div>
                <h1 className="font-serif text-[26px] sm:text-[28px] font-normal text-[#4A4542] leading-tight">
                  {dashboardTab === 'brokerage' ? 'Brokerage & Advisors' : 'Account Summary'}
                </h1>
              </div>

              <div className="flex items-center gap-3 shrink-0">
                <button
                  type="button"
                  onClick={() => setCustomizeOpen((prev) => !prev)}
                  className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#3A2875] hover:underline cursor-pointer whitespace-nowrap"
                >
                  <Settings className="w-4 h-4 text-[#5A469B]" />
                  <span>Customize</span>
                </button>
                <span className="h-4 w-px bg-[#CFC9C4]" aria-hidden="true" />
                <div
                  className="inline-flex items-center gap-1"
                  role="group"
                  aria-label="Account view mode"
                >
                  <button
                    type="button"
                    onClick={() => setViewLayout('card')}
                    aria-label="Standard view"
                    title="Standard view"
                    aria-pressed={viewLayout === 'card'}
                    className={`p-1.5 rounded cursor-pointer transition-colors ${
                      viewLayout === 'card'
                        ? 'text-[#141414] bg-white border border-[#CFC9C4] shadow-2xs'
                        : 'text-[#665E5C] hover:text-[#141414]'
                    }`}
                  >
                    <svg width="18" height="18" viewBox="0 0 20 20" aria-hidden="true">
                      <g fill="none" fillRule="evenodd">
                        <path d="M7.5 3.5v5h11v-5h-11zM7.5 11.5v5h11v-5h-11z" stroke="currentColor" />
                        <path fill="currentColor" d="M1 3h5v6H1zM1 11h5v6H1z" />
                      </g>
                    </svg>
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewLayout('list')}
                    aria-label="List view"
                    title="List view"
                    aria-pressed={viewLayout === 'list'}
                    className={`p-1.5 rounded cursor-pointer transition-colors ${
                      viewLayout === 'list'
                        ? 'text-[#141414] bg-white border border-[#CFC9C4] shadow-2xs'
                        : 'text-[#665E5C] hover:text-[#141414]'
                    }`}
                  >
                    <svg width="18" height="18" viewBox="0 0 20 20" aria-hidden="true">
                      <path
                        d="M1 3h18v2H1V3zm0 6h18v2H1V9zm0-3h18v2H1V6zm0 6h18v2H1v-2zm0 3h18v2H1v-2z"
                        fill="currentColor"
                        fillRule="evenodd"
                      />
                    </svg>
                  </button>
                </div>
              </div>
            </div>

            {/* Customize Quick Bar */}
            {customizeOpen && (
              <div className="bg-white border border-[#DED9D5] rounded-md px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-[13px]">
                <div className="flex flex-wrap items-center gap-4">
                  <button
                    type="button"
                    onClick={() => {
                      setAccountOverlayTab('statements');
                      setAccountOverlayOpen(true);
                      setCustomizeOpen(false);
                    }}
                    className="inline-flex items-center gap-1.5 font-semibold text-[#5A469B] hover:underline cursor-pointer"
                  >
                    <FileText className="w-3.5 h-3.5" />
                    Open Statements &amp; Documents
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenModal('product-selector')}
                    className="inline-flex items-center gap-1 font-semibold text-[#5A469B] hover:underline cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Open another business account
                  </button>
                  <button
                    type="button"
                    onClick={onExploreProducts}
                    className="font-medium text-[#3B3331] hover:underline cursor-pointer"
                  >
                    Business Banking Home
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => setCustomizeOpen(false)}
                  className="text-[12px] font-semibold text-[#665E5C] hover:text-[#141414] cursor-pointer"
                >
                  Done
                </button>
              </div>
            )}

            {/* Error Banner */}
            {loadError && (
              <div
                role="alert"
                className="bg-white border border-[#D71E28]/40 rounded-md p-4 flex flex-wrap items-center justify-between gap-3 text-[13.5px] text-[#B31B24]"
              >
                <div className="flex items-center gap-2.5">
                  <AlertCircle className="w-4 h-4 shrink-0" />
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

            {/* ROUTING & BALANCE INFO TAB */}
            {dashboardTab === 'routing-balance' && (
              <div className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => setDashboardTab('overview')}
                    className="inline-flex items-center gap-1.5 text-[13.5px] font-semibold text-[#5A469B] hover:underline cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4" />
                    Back to Account Summary
                  </button>
                  {depositAccounts.length > 0 && (
                    <div className="flex items-center gap-2">
                      <label
                        htmlFor="routing-acc-select"
                        className="text-[12.5px] font-semibold text-[#3B3331]"
                      >
                        Account:
                      </label>
                      <select
                        id="routing-acc-select"
                        value={routingAccount?.id ?? ''}
                        onChange={(e) => setRoutingAccId(Number(e.target.value))}
                        className="px-3 py-1.5 text-[13.5px] border border-[#C7C2BF] rounded-md bg-white text-[#141414]"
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
                  <div className="bg-white rounded-md p-6 border border-[#DED9D5] h-64 animate-pulse" />
                ) : (
                  <>
                    <section>
                      <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5 px-0.5">
                        <h2 className="text-[20px] font-light text-[#141414] tracking-[-0.01em]">
                          Account info
                        </h2>
                        <div className="flex flex-wrap items-center gap-2.5">
                          <span className="text-[12.5px] font-medium text-[#665E5C]">
                            {routingAccount.name} ({routingAccount.mask})
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setVoidedCheckAccountId(routingAccount.id);
                              setVoidedCheckOpen(true);
                            }}
                            className="inline-flex items-center gap-1.5 bg-[#D71E28] hover:bg-[#B31B24] text-white text-[12.5px] font-semibold px-3.5 py-1.5 rounded-full transition-colors cursor-pointer whitespace-nowrap"
                          >
                            <ShieldCheck className="w-3.5 h-3.5" />
                            View Voided Check
                          </button>
                        </div>
                      </div>
                      <div className="bg-white rounded-md border border-[#DED9D5] divide-y divide-[#EFEAE6]">
                        <div className="px-5 py-4 flex flex-wrap items-center justify-between gap-3">
                          <span className="text-[14.5px] font-semibold text-[#141414]">
                            Account number
                          </span>
                          <div className="flex items-center gap-2.5">
                            <span className="text-[15px] font-semibold text-[#141414] tabular-nums tracking-wide">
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
                                  aria-label={
                                    showFullAccountNum ? 'Hide account number' : 'Show account number'
                                  }
                                  className="p-1.5 rounded text-[#665E5C] hover:text-[#141414] hover:bg-[#F4F0ED] cursor-pointer"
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
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-[#E5E0DC] text-[12px] font-semibold text-[#3B3331] hover:bg-[#F4F0ED] cursor-pointer"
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

                        <div className="px-5 py-4 space-y-3">
                          <h3 className="text-[14.5px] font-semibold text-[#141414]">
                            Routing numbers
                          </h3>

                          <div className="flex flex-wrap items-center justify-between gap-2 text-[14px]">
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
                                  className="p-1.5 rounded text-[#665E5C] hover:text-[#141414] hover:bg-[#F4F0ED] cursor-pointer"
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

                          <div className="flex flex-wrap items-center justify-between gap-2 text-[14px]">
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
                                  className="p-1.5 rounded text-[#665E5C] hover:text-[#141414] hover:bg-[#F4F0ED] cursor-pointer"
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

                          <div className="flex flex-wrap items-center justify-between gap-2 text-[14px]">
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
                                  className="p-1.5 rounded text-[#665E5C] hover:text-[#141414] hover:bg-[#F4F0ED] cursor-pointer"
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

                    <section>
                      <h2 className="text-[20px] font-light text-[#141414] tracking-[-0.01em] mb-2.5 px-0.5">
                        Balance info
                      </h2>
                      <div className="bg-white rounded-md border border-[#DED9D5] p-5 space-y-3">
                        <div className="flex items-center justify-between gap-3 text-[14px]">
                          <span className="inline-flex items-center gap-1.5 text-[#3B3331]">
                            Current posted balance
                            <Info className="w-3.5 h-3.5 text-[#665E5C]" />
                          </span>
                          <span className="font-medium text-[#141414] tabular-nums">
                            ${formatDollars(routingAccount.balanceCents)}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-3 text-[14px]">
                          <span className="text-[#3B3331]">Pending withdrawals/debits</span>
                          <span className="font-medium text-[#141414] tabular-nums">$0.00</span>
                        </div>
                        <div className="flex items-center justify-between gap-3 text-[14px]">
                          <span className="text-[#3B3331]">Pending deposits/credits</span>
                          <span className="font-medium text-[#141414] tabular-nums">$0.00</span>
                        </div>
                        <div className="pt-3 border-t border-[#EAE5E1] flex items-center justify-between gap-3 text-[14.5px]">
                          <span className="inline-flex items-center gap-1.5 font-semibold text-[#141414]">
                            Available balance
                            <Info className="w-3.5 h-3.5 text-[#665E5C]" />
                          </span>
                          <span className="font-bold text-[#141414] tabular-nums">
                            ${formatDollars(routingAccount.availableCents)}
                          </span>
                        </div>
                      </div>
                    </section>

                    <section>
                      <h2 className="text-[20px] font-light text-[#141414] tracking-[-0.01em] mb-2.5 px-0.5">
                        Interest
                      </h2>
                      <div className="bg-white rounded-md border border-[#DED9D5] p-5 space-y-2.5 text-[14px]">
                        <div className="flex items-center justify-between">
                          <span className="text-[#3B3331]">Annual Percentage Yield (APY)</span>
                          <span className="font-medium text-[#141414] tabular-nums">0.00%</span>
                        </div>
                        <div className="flex items-center justify-between">
                          <span className="text-[#3B3331]">Interest paid year-to-date</span>
                          <span className="font-medium text-[#141414] tabular-nums">$0.00</span>
                        </div>
                        <div className="flex items-center justify-between">
                          <span className="text-[#3B3331]">Interest paid last year</span>
                          <span className="font-medium text-[#141414] tabular-nums">$0.00</span>
                        </div>
                      </div>
                    </section>
                  </>
                )}
              </div>
            )}

            {/* BROKERAGE & ADVISORS TAB (#/services/home/brokerage) */}
            {dashboardTab === 'brokerage' && (
              <BrokerageWorkspace
                username={username}
                userEmail={user?.email || 'companyaretail@gmail.com'}
                checkingMask={checkingAccount?.mask}
                checkingBalanceFormatted={formatDollars(
                  checkingAccount?.availableCents ?? 0
                )}
                applications={applications}
                onBackToAccountSummary={() => setDashboardTab('overview')}
                onApplicationSaved={() => void loadData()}
              />
            )}

            {/* MANAGE TAB */}
            {dashboardTab === 'manage' && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div className="bg-white rounded-md p-5 border border-[#DED9D5] space-y-4">
                  <div>
                    <h2 className="text-[18px] font-semibold text-[#141414]">
                      Account Preferences &amp; Controls
                    </h2>
                    <p className="text-[12.5px] text-[#665E5C] mt-0.5">
                      Manage deposit instructions, mobile alerts, and electronic statements for A1 Retail Sneaker Company.
                    </p>
                  </div>
                  <div className="divide-y divide-[#F0ECE9] text-[13.5px]">
                    <div className="py-3 flex items-center justify-between gap-3">
                      <div>
                        <div className="font-semibold text-[#141414]">
                          Direct Deposit &amp; Wire Instructions
                        </div>
                        <div className="text-[12px] text-[#665E5C]">
                          View account number ({checkingAccount?.mask}) and routing numbers
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setDashboardTab('routing-balance')}
                        className="text-[12.5px] font-semibold text-[#5A469B] hover:underline cursor-pointer whitespace-nowrap"
                      >
                        View details ›
                      </button>
                    </div>
                    <div className="py-3 flex items-center justify-between gap-3">
                      <div>
                        <div className="font-semibold text-[#141414]">
                          Statements &amp; Tax Documents
                        </div>
                        <div className="text-[12px] text-[#665E5C]">
                          Paperless statements active · {ACCOUNT_OPEN_DATE_LABEL} – {todayLongLabel}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          if (checkingAccount) setStmtAccountId(checkingAccount.id);
                          setAccountOverlayTab('statements');
                          setAccountOverlayOpen(true);
                        }}
                        className="text-[12.5px] font-semibold text-[#5A469B] hover:underline cursor-pointer whitespace-nowrap"
                      >
                        Statements &amp; Docs ›
                      </button>
                    </div>
                    <div className="py-3 flex items-center justify-between gap-3">
                      <div>
                        <div className="font-semibold text-[#141414]">
                          Mobile Number &amp; Security Alerts
                        </div>
                        <div className="text-[12px] text-[#665E5C]">
                          2-Step Verification and real-time deposit alerts enabled
                        </div>
                      </div>
                      <span className="text-[12px] font-semibold text-emerald-700">Verified</span>
                    </div>
                  </div>
                </div>

                <div className="bg-white rounded-md p-5 border border-[#DED9D5] space-y-3">
                  <div>
                    <h2 className="text-[18px] font-semibold text-[#141414]">
                      Business Banker &amp; Services
                    </h2>
                    <p className="text-[12.5px] text-[#665E5C] mt-0.5">
                      Manage your Initiate Business Checking account or speak with a Seattle-area small business specialist.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setDashboardTab('brokerage')}
                    className="w-full text-left p-3.5 rounded-md border border-[#E5E0DC] hover:border-[#5A469B]/50 hover:bg-[#FAF8FC] transition-colors cursor-pointer"
                  >
                    <div className="font-semibold text-[14px] text-[#141414]">
                      Brokerage &amp; Cash Sweep (WellsTrade®)
                    </div>
                    <div className="text-[12px] text-[#665E5C] mt-0.5">
                      Set up Wells Fargo Advisors or WellsTrade® brokerage linked to checking
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenModal('appointment')}
                    className="w-full text-left p-3.5 rounded-md border border-[#E5E0DC] hover:border-[#5A469B]/50 hover:bg-[#FAF8FC] transition-colors cursor-pointer"
                  >
                    <div className="font-semibold text-[14px] text-[#141414]">
                      Schedule a Business Banker Visit
                    </div>
                    <div className="text-[12px] text-[#665E5C] mt-0.5">
                      In-branch or virtual cash management &amp; account setup review
                    </div>
                  </button>
                </div>
              </div>
            )}

            {/* OVERVIEW TAB (Exact Account Summary PDF Layout + Statements + Ledger) */}
            {dashboardTab === 'overview' && (
              <>
                {/* Account Card(s) */}
                {loading ? (
                  <div className="bg-white border border-[#DED9D5] rounded-md p-6 h-[196px] animate-pulse">
                    <div className="h-5 w-48 bg-[#EAE5E1] rounded mb-3" />
                    <div className="h-4 w-24 bg-[#EAE5E1] rounded mb-6" />
                    <div className="h-16 w-full bg-[#F5F2F0] rounded" />
                  </div>
                ) : (
                  <div className="space-y-4" ref={menuContainerRef}>
                    {checkingAccounts.map((acc) => {
                      const isMenuOpen = openMenuAccountId === acc.id;
                      const isSelected = selectedAccFilter === acc.id;

                      if (viewLayout === 'list') {
                        return (
                          <div
                            key={acc.id}
                            className={`bg-white border rounded-md px-5 py-4 flex flex-wrap items-center justify-between gap-4 ${
                              isSelected ? 'border-[#B31B24]' : 'border-[#DED9D5]'
                            }`}
                          >
                            <div className="flex items-center gap-3.5">
                              <div className="w-9 h-9 rounded bg-[#F5F2F0] border border-[#E5E0DC] flex items-center justify-center text-[#8B7E78] shrink-0">
                                <Landmark className="w-4 h-4" />
                              </div>
                              <div>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setRoutingAccId(acc.id);
                                    setDashboardTab('routing-balance');
                                  }}
                                  className="text-[16px] font-semibold text-[#B31B24] hover:underline cursor-pointer text-left"
                                >
                                  {acc.name}
                                </button>
                                <div className="text-[12.5px] text-[#665E5C] tabular-nums">
                                  {acc.mask} · {acc.detailLabel}: {acc.detailValue}
                                </div>
                              </div>
                            </div>

                            <div className="flex items-center gap-5">
                              <div className="text-right">
                                <div className="text-[20px] font-normal text-[#141414] tabular-nums">
                                  ${formatDollars(acc.availableCents)}
                                </div>
                                <div className="text-[11.5px] text-[#665E5C]">Available balance</div>
                              </div>
                              <div className="flex items-center gap-3">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setStmtAccountId(acc.id);
                                    setRoutingAccId(acc.id);
                                    setAccountOverlayTab('statements');
                                    setAccountOverlayOpen(true);
                                  }}
                                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-[#D7D2CE] bg-[#FAF9F8] hover:bg-[#F2EEEC] text-[12px] font-semibold text-[#3A2875] cursor-pointer whitespace-nowrap"
                                >
                                  <FileText className="w-3.5 h-3.5 text-[#D71E28]" />
                                  Statements &amp; Docs
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setRoutingAccId(acc.id);
                                    setDashboardTab('routing-balance');
                                  }}
                                  className="text-[12.5px] font-semibold text-[#3A2875] hover:underline cursor-pointer whitespace-nowrap"
                                >
                                  Routing &amp; info ›
                                </button>
                              </div>
                            </div>
                          </div>
                        );
                      }

                      return (
                        <div
                          key={acc.id}
                          className={`bg-white border rounded-md shadow-xs overflow-visible flex transition-colors ${
                            isSelected ? 'border-[#B31B24]' : 'border-[#DED9D5]'
                          }`}
                        >
                          {/* Main Account Card Body matching Wells Fargo AccountTile */}
                          <div className="flex-1 p-5 sm:p-6 min-w-0">
                            <div className="flex flex-wrap items-start justify-between gap-4">
                              <div className="flex items-start gap-3">
                                <div className="mt-0.5 shrink-0" aria-hidden="true">
                                  <svg width="42" height="34" viewBox="0 0 42 34">
                                    <g>
                                      <path
                                        fill="#D3D3D3"
                                        d="M0,4.5v20h4v3.817c0,1.231,0.56,1.996,1.461,1.996h16.762c0.963,0,1.776-0.914,1.776-1.996V24.5h18v-20H0z M3,6.5h16v2.062H3V6.5z M3,12.5v-2h11v2H3z M23.25,28.5c0,0.406-0.421,1.062-1.026,1.062H5.461c-0.642,0-0.711-0.871-0.711-1.246V17.064c0-0.924,0.718-1.001,1.062-1.001h16.411c0.614,0,1.026,0.402,1.026,1.185V28.5z M34.5,18.668v1.894H33v-1.786c-1.011-0.026-1.663-0.301-2.237-0.608l0.446-1.722c0.634,0.336,1.526,0.641,2.506,0.638c0.86-0.003,1.462-0.343,1.46-0.917c-0.002-0.559-0.502-0.909-1.619-1.273c-1.616-0.523-2.905-1.255-2.911-2.681C30.641,10.906,31.5,9.889,33,9.589V8.193l1.5-0.005v1.293c1.5,0.027,1.867,0.244,2.38,0.478l-0.36,1.663c-0.378-0.175-1.045-0.511-2.131-0.507c-0.98,0.003-1.274,0.431-1.272,0.843c0.001,0.471,0.541,0.792,1.826,1.243c1.812,0.611,2.372,1.417,2.377,2.755C37.324,17.262,36.75,18.368,34.5,18.668z"
                                      />
                                      <rect x="18" y="24.5" fill="#D3D3D3" width="3" height="2" />
                                      <rect x="6" y="24.5" fill="#D3D3D3" width="10" height="1" />
                                    </g>
                                  </svg>
                                </div>
                                <div>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setRoutingAccId(acc.id);
                                      setDashboardTab('routing-balance');
                                    }}
                                    className="text-left text-[17.5px] font-semibold text-[#B31B24] hover:underline leading-snug cursor-pointer"
                                  >
                                    {acc.name}
                                  </button>
                                  <div className="text-[12.5px] text-[#665E5C] mt-0.5 tabular-nums">
                                    {acc.mask}
                                  </div>
                                </div>
                              </div>

                              <div className="text-right ml-auto">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setRoutingAccId(acc.id);
                                    setDashboardTab('routing-balance');
                                  }}
                                  className="text-[25px] font-normal text-[#141414] leading-tight tabular-nums hover:underline cursor-pointer"
                                >
                                  <sup className="text-[14px] align-super mr-0.5">$</sup>
                                  {formatDollars(acc.availableCents)}
                                </button>
                                <div className="text-[12px] text-[#665E5C] mt-0.5">
                                  Available balance
                                </div>
                              </div>
                            </div>

                            {/* Established Account Footer Strip with Account & Statements Overlay Button */}
                            <div className="mt-5 pt-4 border-t border-[#EFEAE6] flex flex-wrap items-center justify-between gap-3">
                              <div className="flex items-center gap-2 text-[12.5px] text-[#3B3331]">
                                <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                                <span>
                                  <strong className="font-semibold text-[#141414]">A1 Retail Company LLC</strong> · Paperless statements active · Live through {todayLongLabel}
                                </span>
                              </div>
                              <div className="flex flex-wrap items-center gap-2.5">
                                <button
                                  type="button"
                                  disabled={loading}
                                  onClick={() => {
                                    setStmtAccountId(acc.id);
                                    setRoutingAccId(acc.id);
                                    handleOpenPreview(
                                      stmtMode,
                                      stmtSingleMonth,
                                      stmtStartMonth,
                                      stmtEndMonth
                                    );
                                  }}
                                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded bg-[#D71E28] hover:bg-[#B31B24] text-white text-[12.5px] font-semibold transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50"
                                >
                                  <Eye className="w-3.5 h-3.5" />
                                  Full Statement Preview &amp; Edit
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setStmtAccountId(acc.id);
                                    setRoutingAccId(acc.id);
                                    setAccountOverlayTab('statements');
                                    setAccountOverlayOpen(true);
                                  }}
                                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded border border-[#CFC9C4] bg-[#FAF9F8] hover:bg-[#F1ECE9] text-[12.5px] font-semibold text-[#3A2875] transition-colors cursor-pointer whitespace-nowrap"
                                >
                                  <FileText className="w-3.5 h-3.5 text-[#D71E28]" />
                                  Statements &amp; Docs
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setStmtAccountId(acc.id);
                                    setRoutingAccId(acc.id);
                                    setAccountOverlayTab('account-info');
                                    setAccountOverlayOpen(true);
                                  }}
                                  className="inline-flex items-center gap-1 text-[12.5px] font-semibold text-[#3A2875] hover:underline cursor-pointer whitespace-nowrap px-1.5 py-1"
                                >
                                  Account Overlay →
                                </button>
                              </div>
                            </div>
                          </div>

                          {/* Dark Charcoal Vertical Action Strip (⋮) matching AccountSummary */}
                          <div className="w-9 bg-[#524B47] hover:bg-[#433D3A] transition-colors flex items-center justify-center relative shrink-0 rounded-r-md">
                            <button
                              type="button"
                              aria-label={`Common tasks for ${acc.name} ending with ${acc.mask}`}
                              aria-expanded={isMenuOpen}
                              onClick={() =>
                                setOpenMenuAccountId((curr) => (curr === acc.id ? null : acc.id))
                              }
                              className="w-full h-full flex items-center justify-center text-white cursor-pointer"
                            >
                              <svg width="4" height="20" viewBox="0 0 4 20" fill="currentColor" aria-hidden="true">
                                <circle cx="2" cy="2" r="2" />
                                <circle cx="2" cy="10" r="2" />
                                <circle cx="2" cy="18" r="2" />
                              </svg>
                            </button>

                            {isMenuOpen && (
                              <div className="absolute right-10 top-3 w-60 bg-white border border-[#DED9D5] rounded-md shadow-lg py-1.5 z-30 text-[13px]">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setOpenMenuAccountId(null);
                                    setStmtAccountId(acc.id);
                                    setRoutingAccId(acc.id);
                                    setAccountOverlayTab('statements');
                                    setAccountOverlayOpen(true);
                                  }}
                                  className="w-full text-left px-3.5 py-2 text-[#141414] hover:bg-[#F4F0ED] cursor-pointer font-semibold"
                                >
                                  Statements &amp; Documents
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setOpenMenuAccountId(null);
                                    setRoutingAccId(acc.id);
                                    setAccountOverlayTab('account-info');
                                    setAccountOverlayOpen(true);
                                  }}
                                  className="w-full text-left px-3.5 py-2 text-[#141414] hover:bg-[#F4F0ED] cursor-pointer"
                                >
                                  Account &amp; routing overlay
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setOpenMenuAccountId(null);
                                    setRoutingAccId(acc.id);
                                    setDashboardTab('routing-balance');
                                  }}
                                  className="w-full text-left px-3.5 py-2 text-[#141414] hover:bg-[#F4F0ED] cursor-pointer"
                                >
                                  Routing &amp; balance info
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setOpenMenuAccountId(null);
                                    setDashboardTab('manage');
                                  }}
                                  className="w-full text-left px-3.5 py-2 text-[#141414] hover:bg-[#F4F0ED] cursor-pointer"
                                >
                                  Manage account settings
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setOpenMenuAccountId(null);
                                    setStmtAccountId(acc.id);
                                    handleExportPdf();
                                  }}
                                  className="w-full text-left px-3.5 py-2 text-[#141414] hover:bg-[#F4F0ED] cursor-pointer"
                                >
                                  Quick download (PDF)
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setOpenMenuAccountId(null);
                                    setSelectedAccFilter((curr) =>
                                      curr === acc.id ? 'all' : acc.id
                                    );
                                  }}
                                  className="w-full text-left px-3.5 py-2 text-[#3A2875] hover:bg-[#F4F0ED] cursor-pointer"
                                >
                                  {isSelected ? 'Show all activity' : 'Filter activity to this account'}
                                </button>
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Dedicated Bank Statements Preview & Editor Section */}
                {!loading && checkingAccounts.length > 0 && (
                  <section className="bg-white rounded-md p-5 border border-[#DED9D5] shadow-xs">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <FileText className="w-4.5 h-4.5 text-[#D71E28]" />
                          <h2 className="text-[17px] font-semibold text-[#141414]">
                            Statements — Full Preview &amp; Editor
                          </h2>
                        </div>
                        <p className="text-[12.5px] text-[#665E5C] mt-0.5">
                          Current through <strong className="font-semibold text-[#3B3331]">{todayLongLabel}</strong> · View all 4 pages side-by-side and edit dates, months, transactions, and amounts before exporting.
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <select
                          aria-label="Choose statement month to preview"
                          value={stmtMode === 'monthly' ? stmtSingleMonth : 'all'}
                          onChange={(e) => {
                            if (e.target.value === 'all') {
                              setStmtMode('range');
                              setStmtStartMonth(ACCOUNT_OPEN_MONTH_KEY);
                              setStmtEndMonth(currentMonthKey);
                            } else {
                              setStmtMode('monthly');
                              setStmtSingleMonth(e.target.value);
                            }
                          }}
                          className="px-2.5 py-1.5 text-[12.5px] border border-[#C7C2BF] rounded bg-white text-[#141414]"
                        >
                          <option value="all">Full Period ({ACCOUNT_OPEN_DATE_LABEL} – Present)</option>
                          {monthOptionsDesc.map((m) => (
                            <option key={m.monthKey} value={m.monthKey}>
                              {m.label}
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          onClick={() =>
                            handleOpenPreview(
                              stmtMode,
                              stmtSingleMonth,
                              stmtStartMonth,
                              stmtEndMonth
                            )
                          }
                          className="inline-flex items-center gap-1.5 bg-[#D71E28] hover:bg-[#B31B24] text-white text-[12.5px] font-semibold px-4 py-1.5 rounded-full transition-colors cursor-pointer whitespace-nowrap"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          Open Full Preview &amp; Edit
                        </button>
                      </div>
                    </div>

                    <div className="mt-4 pt-3.5 border-t border-[#F0ECE9] flex flex-wrap items-center justify-between gap-3 text-[12.5px]">
                      <div className="flex flex-wrap items-center gap-5">
                        <div>
                          <span className="text-[#665E5C]">Period: </span>
                          <span className="font-semibold text-[#141414]">
                            {statementModel.periodLabel}
                          </span>
                        </div>
                        <div>
                          <span className="text-[#665E5C]">Deposits ({statementModel.depositCount}): </span>
                          <span className="font-semibold text-emerald-700 tabular-nums">
                            +{formatCurrencyCents(statementModel.totalDepositsCents)}
                          </span>
                        </div>
                        <div>
                          <span className="text-[#665E5C]">Withdrawals ({statementModel.withdrawalCount}): </span>
                          <span className="font-semibold text-[#3B3331] tabular-nums">
                            -{formatCurrencyCents(statementModel.totalWithdrawalsCents)}
                          </span>
                        </div>
                        <div>
                          <span className="text-[#665E5C]">Ending Balance: </span>
                          <span className="font-bold text-[#141414] tabular-nums">
                            {formatCurrencyCents(statementModel.endingBalanceCents)}
                          </span>
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          disabled={exportingFormat !== null}
                          onClick={handleExportPdf}
                          className="px-3 py-1 rounded border border-[#D71E28]/35 bg-[#FFF8F8] hover:bg-[#D71E28] hover:text-white text-[#B31B24] text-[12px] font-semibold transition-colors cursor-pointer disabled:opacity-50"
                        >
                          {exportingFormat === 'pdf' ? 'PDF...' : 'PDF'}
                        </button>
                        <button
                          type="button"
                          disabled={exportingFormat !== null}
                          onClick={() => void handleExportDocx()}
                          className="px-3 py-1 rounded border border-[#CFC9C4] bg-white hover:bg-[#3B3331] hover:text-white text-[#3B3331] text-[12px] font-semibold transition-colors cursor-pointer disabled:opacity-50"
                        >
                          {exportingFormat === 'docx' ? 'DOCX...' : 'DOCX'}
                        </button>
                        <button
                          type="button"
                          disabled={exportingFormat !== null}
                          onClick={() => handleExportInternalMtdPdf('2026-12')}
                          className="px-3 py-1 rounded border border-slate-400 bg-slate-50 hover:bg-slate-800 hover:text-white text-slate-800 text-[12px] font-semibold transition-colors cursor-pointer disabled:opacity-50"
                        >
                          Dec MTD (PDF)
                        </button>
                        <button
                          type="button"
                          disabled={exportingFormat !== null}
                          onClick={() => void handleExportInternalMtdDocx('2026-12')}
                          className="px-3 py-1 rounded border border-slate-400 bg-slate-50 hover:bg-slate-800 hover:text-white text-slate-800 text-[12px] font-semibold transition-colors cursor-pointer disabled:opacity-50"
                        >
                          Dec MTD (DOCX)
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setVoidedCheckAccountId(
                              stmtAccountId === 'all' ? routingAccount?.id : stmtAccountId
                            );
                            setVoidedCheckOpen(true);
                          }}
                          className="px-3 py-1 rounded border border-[#CFC9C4] bg-white hover:bg-[#141414] hover:text-white text-[#141414] text-[12px] font-semibold transition-colors cursor-pointer"
                        >
                          Voided Check
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setAccountOverlayTab('statements');
                            setAccountOverlayOpen(true);
                          }}
                          className="text-[12px] font-semibold text-[#5A469B] hover:underline cursor-pointer pl-1"
                        >
                          All Months ›
                        </button>
                      </div>
                    </div>
                  </section>
                )}

                {/* Account Activity Ledger (Jan 1, 2026 – Present) */}
                <div
                  ref={activitySectionRef}
                  className="bg-white rounded-md p-5 border border-[#DED9D5]"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
                    <div>
                      <h2 className="text-[17px] font-semibold text-[#141414]">
                        Account Activity
                      </h2>
                      <p className="text-[12.5px] text-[#665E5C]">
                        {ACCOUNT_OPEN_DATE_LABEL} – {todayLongLabel} · {filteredTx.length}{' '}
                        {filteredTx.length === 1 ? 'transaction' : 'transactions'} · Net{' '}
                        <span className="font-semibold text-[#141414] tabular-nums">
                          {formatCurrencyCents(filteredNetSummary.net, true)}
                        </span>
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setAccountOverlayTab('statements');
                          setAccountOverlayOpen(true);
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[12.5px] font-semibold text-[#3A2875] bg-[#FAF9F8] border border-[#CFC9C4] rounded hover:bg-[#F1ECE9] cursor-pointer whitespace-nowrap"
                      >
                        <FileText className="w-3.5 h-3.5 text-[#D71E28]" />
                        Statements &amp; Docs
                      </button>
                      <button
                        type="button"
                        onClick={handleExportCsv}
                        disabled={filteredTx.length === 0}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[12.5px] font-semibold text-[#3B3331] border border-[#C7C2BF] rounded hover:bg-[#F4F0ED] disabled:opacity-50 cursor-pointer whitespace-nowrap"
                      >
                        <FileSpreadsheet className="w-3.5 h-3.5" />
                        Export CSV
                      </button>
                    </div>
                  </div>

                  {/* Ledger Filters */}
                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 mb-4">
                    <div className="sm:col-span-5 relative">
                      <Search className="w-3.5 h-3.5 text-[#665E5C] absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={txSearch}
                        onChange={(e) => setTxSearch(e.target.value)}
                        placeholder="Search deposit, payee, or category..."
                        className="w-full pl-8 pr-3 py-1.5 text-[13px] border border-[#C7C2BF] rounded"
                      />
                    </div>
                    <div className="sm:col-span-4">
                      <select
                        aria-label="Filter by period"
                        value={txPeriodFilter}
                        onChange={(e) => setTxPeriodFilter(e.target.value)}
                        className="w-full px-2.5 py-1.5 text-[13px] border border-[#C7C2BF] rounded bg-white text-[#141414]"
                      >
                        <option value="all">{ACCOUNT_OPEN_DATE_LABEL} – Present</option>
                        {monthOptionsDesc.map((m) => (
                          <option key={m.monthKey} value={m.monthKey}>
                            {m.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="sm:col-span-3">
                      <select
                        aria-label="Filter by transaction type"
                        value={txTypeFilter}
                        onChange={(e) =>
                          setTxTypeFilter(
                            e.target.value as 'all' | 'deposits' | 'withdrawals'
                          )
                        }
                        className="w-full px-2.5 py-1.5 text-[13px] border border-[#C7C2BF] rounded bg-white text-[#141414]"
                      >
                        <option value="all">All Types</option>
                        <option value="deposits">Deposits Only</option>
                        <option value="withdrawals">Withdrawals Only</option>
                      </select>
                    </div>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[700px] table-fixed text-left border-collapse">
                      <colgroup>
                        <col className="w-[106px]" />
                        <col className="w-[72px]" />
                        <col />
                        <col className="w-[164px]" />
                        <col className="w-[116px]" />
                      </colgroup>
                      <thead>
                        <tr className="border-b border-[#E5E0DC] text-[12px] text-[#665E5C]">
                          <th className="py-2.5 pr-3 font-semibold text-left">Date</th>
                          <th className="py-2.5 px-2 font-semibold text-center">Check #</th>
                          <th className="py-2.5 pr-3 font-semibold text-left">Description</th>
                          <th className="py-2.5 pr-3 font-semibold text-left">Category</th>
                          <th className="py-2.5 font-semibold text-right">Amount</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#F0ECE9] text-[13px]">
                        {paginatedTx.map((tx) => {
                          const checkNum = extractCheckNumber(tx.description);
                          return (
                            <tr key={tx.id} className="hover:bg-[#FAF8F7]">
                              <td className="py-2.5 pr-3 align-middle whitespace-nowrap text-[#665E5C] tabular-nums">
                                {tx.txDate}
                              </td>
                              <td className="py-2.5 px-2 align-middle whitespace-nowrap text-center text-[#665E5C] tabular-nums font-medium">
                                {checkNum || '—'}
                              </td>
                              <td
                                title={tx.description}
                                className="py-2.5 pr-3 align-middle font-medium text-[#141414] truncate"
                              >
                                {tx.description}
                              </td>
                              <td
                                title={tx.category}
                                className="py-2.5 pr-3 align-middle text-[#665E5C] truncate whitespace-nowrap"
                              >
                                {tx.category}
                              </td>
                              <td
                                className={`py-2.5 align-middle text-right font-semibold whitespace-nowrap tabular-nums ${
                                  tx.amountCents >= 0 ? 'text-emerald-700' : 'text-[#141414]'
                                }`}
                              >
                                {tx.amountCents >= 0 ? '+' : '-'}$
                                {formatDollars(Math.abs(tx.amountCents))}
                              </td>
                            </tr>
                          );
                        })}
                        {!loading && filteredTx.length === 0 && (
                          <tr>
                            <td colSpan={5} className="py-8 text-center text-[#665E5C]">
                              No transactions match your current filter.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>

                  {filteredTx.length > TX_PAGE_SIZE && (
                    <div className="mt-4 pt-3 border-t border-[#EFEAE6] flex flex-wrap items-center justify-between gap-3 text-[12.5px] text-[#665E5C]">
                      <span className="tabular-nums">
                        Showing {(safeTxPage - 1) * TX_PAGE_SIZE + 1}–
                        {Math.min(safeTxPage * TX_PAGE_SIZE, filteredTx.length)} of{' '}
                        {filteredTx.length} transactions
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={safeTxPage <= 1}
                          onClick={() => setTxPage((p) => Math.max(1, p - 1))}
                          className="inline-flex items-center gap-1 px-2.5 py-1 border border-[#C7C2BF] rounded text-[#3B3331] font-semibold hover:bg-[#F4F0ED] disabled:opacity-40 cursor-pointer"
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
                          className="inline-flex items-center gap-1 px-2.5 py-1 border border-[#C7C2BF] rounded text-[#3B3331] font-semibold hover:bg-[#F4F0ED] disabled:opacity-40 cursor-pointer"
                        >
                          Next
                          <ChevronRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                {/* Persisted Applications & Banker Appointments (only shown when records exist) */}
                {(applications.length > 0 || appointments.length > 0) && (
                  <div className="bg-white rounded-md p-5 border border-[#DED9D5] grid grid-cols-1 md:grid-cols-2 gap-5">
                    <div>
                      <div className="flex items-center gap-2 text-[14.5px] font-semibold text-[#141414] mb-3">
                        <FileText className="w-4 h-4 text-[#D71E28]" />
                        <span>Submitted Applications</span>
                      </div>
                      {applications.length === 0 ? (
                        <p className="text-[12.5px] text-[#665E5C]">
                          No active business applications.
                        </p>
                      ) : (
                        <div className="space-y-2">
                          {applications.slice(0, 5).map((app) => (
                            <div
                              key={app.id}
                              className="p-3 rounded bg-[#FAF8F7] border border-[#EAE5E1] text-[12.5px]"
                            >
                              <div className="font-semibold text-[#141414]">
                                {app.productType}
                              </div>
                              <div className="text-[#3B3331]">
                                {app.businessName} · {app.entityType}
                              </div>
                              <div className="text-[11.5px] text-[#5A469B] mt-0.5 tabular-nums">
                                Ref: {app.referenceCode}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    <div>
                      <div className="flex items-center gap-2 text-[14.5px] font-semibold text-[#141414] mb-3">
                        <Calendar className="w-4 h-4 text-[#5A469B]" />
                        <span>Scheduled Banker Visits</span>
                      </div>
                      {appointments.length === 0 ? (
                        <p className="text-[12.5px] text-[#665E5C]">
                          No upcoming appointments scheduled.
                        </p>
                      ) : (
                        <div className="space-y-2">
                          {appointments.slice(0, 5).map((appt) => (
                            <div
                              key={appt.id}
                              className="p-3 rounded bg-[#FAF8F7] border border-[#EAE5E1] text-[12.5px] flex items-start justify-between gap-2"
                            >
                              <div>
                                <div className="font-semibold text-[#141414]">{appt.topic}</div>
                                <div className="text-[#3B3331]">
                                  {appt.preferredDate} at {appt.preferredTime} · {appt.meetingMode}
                                </div>
                                <div className="text-[11.5px] text-[#665E5C] mt-0.5">
                                  {appt.businessName}
                                </div>
                              </div>
                              <button
                                type="button"
                                disabled={cancelingId === appt.id}
                                onClick={() => void handleCancelAppointment(appt.id)}
                                aria-label={`Cancel appointment for ${appt.topic}`}
                                className="p-1.5 text-[#665E5C] hover:text-[#B31B24] rounded hover:bg-white transition-colors cursor-pointer shrink-0"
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

                {/* Account Disclosures Section matching Account Summary HTML */}
                <section className="pt-3 border-t border-[#DCD7D3] space-y-2.5 text-[#4A4542]">
                  <h2 className="text-[16px] font-normal text-[#4A4542]">Account Disclosures</h2>
                  <p className="text-[12.5px] text-[#595350]">
                    Deposit products offered by Wells Fargo Bank, N.A. Member FDIC.
                  </p>
                  <div className="inline-flex items-center gap-1.5 text-[12px] text-[#595350]">
                    <svg width="15" height="14" viewBox="0 0 16 14" fill="none" aria-hidden="true">
                      <path d="M8 1L1 5.5H2.5V13H13.5V5.5H15L8 1Z" stroke="currentColor" strokeWidth="1.2" />
                      <line x1="5.2" y1="7.8" x2="10.8" y2="7.8" stroke="currentColor" strokeWidth="1.2" />
                      <line x1="5.2" y1="10.2" x2="10.8" y2="10.2" stroke="currentColor" strokeWidth="1.2" />
                    </svg>
                    <span>Equal Housing Lender</span>
                  </div>
                </section>
              </>
            )}
          </div>

          {/* RIGHT SIDEBAR matching Wells Fargo Account Summary HTML */}
          <aside className="w-full lg:w-[292px] shrink-0 space-y-4">
            {/* 1. Purple Zelle® Card ("Send money on the spot") */}
            <div
              ref={paymentRailRef}
              className="rounded-md overflow-hidden border border-[#5C18B5] bg-white shadow-xs"
            >
              {/* Top Purple Banner matching PDF */}
              <div className="bg-[#6D1ED4] text-white px-5 pt-5 pb-0 text-center">
                <h2 className="text-[20px] font-semibold leading-tight tracking-[-0.01em]">
                  Send money
                  <br />
                  on the spot
                </h2>

                <div className="mt-3.5 flex items-center justify-center gap-3 text-left">
                  {/* Clean crisp QR SVG badge */}
                  <div className="w-14 h-14 bg-white p-1.5 rounded-xs shrink-0">
                    <svg
                      viewBox="0 0 24 24"
                      className="w-full h-full text-[#141414]"
                      fill="currentColor"
                      aria-hidden="true"
                    >
                      <path d="M3 3h7v7H3V3zm2 2v3h3V5H5zm9-2h7v7h-7V3zm2 2v3h3V5h-3zM3 14h7v7H3v-7zm2 2v3h3v-3H5zm9-2h2v2h-2v-2zm3 0h4v2h-4v-2zm-3 3h2v4h-2v-4zm3 2h2v2h-2v-2zm2-2h2v4h-2v-4zm-4-1h2v2h-2v-2z" />
                    </svg>
                  </div>
                  <p className="text-[11px] leading-snug text-white/95">
                    Scan code to get it
                    <br />
                    in the app now.
                  </p>
                </div>

                {/* App Rating Line */}
                <div className="mt-3 flex items-center justify-center gap-1.5 text-[11px] text-white/95">
                  <span className="inline-flex items-center gap-0.5 text-[#FFCD41]">
                    {[1, 2, 3, 4, 5].map((i) => (
                      <Star key={i} className="w-3 h-3 fill-[#FFCD41]" />
                    ))}
                  </span>
                  <span className="tabular-nums font-medium">4.9 | 12.7M ratings</span>
                </div>

                {/* Mini Phone Preview matching PDF */}
                <div className="mt-3.5 mx-auto w-[196px] bg-white text-[#141414] rounded-t-2xl border-t-[4px] border-x-[4px] border-[#262322] px-3 pt-2 pb-3 text-left shadow-sm">
                  <div className="flex items-center justify-between text-[9px] font-semibold text-[#3B3331] pb-1.5">
                    <span>5:31</span>
                    <span className="text-[#6D1ED4] font-bold">Zelle®</span>
                  </div>
                  <div className="text-[11.5px] font-semibold text-[#141414] leading-tight">
                    Send Money with <span className="italic font-bold">Zelle</span>
                  </div>
                  <div className="mt-2 bg-[#FAF8F7] border border-[#E6E1DD] rounded p-1.5 text-[8.5px] leading-snug text-[#4A4542]">
                    Watch out—online payment scams are on the rise. Only send to trusted recipients.
                  </div>
                </div>
              </div>

              {/* Interactive Payments Tray (Zelle®, plus Transfer/Card only when relevant accounts exist) */}
              <div className="p-4 bg-white border-t border-[#E6E1DD]">
                {depositAccounts.length > 1 && (
                  <div className="flex items-center gap-1 p-1 bg-[#F4F0ED] rounded mb-3">
                    <button
                      type="button"
                      onClick={() => {
                        setActiveAction('zelle');
                        setFeedback('');
                        setActionError(null);
                      }}
                      className={`flex-1 py-1.5 text-[12px] font-semibold rounded-xs cursor-pointer inline-flex items-center justify-center gap-1 ${
                        activeAction === 'zelle'
                          ? 'bg-white text-[#6D1ED4] shadow-xs'
                          : 'text-[#3B3331]'
                      }`}
                    >
                      <Send className="w-3 h-3" />
                      Zelle®
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setActiveAction('transfer');
                        setFeedback('');
                        setActionError(null);
                      }}
                      className={`flex-1 py-1.5 text-[12px] font-semibold rounded-xs cursor-pointer inline-flex items-center justify-center gap-1 ${
                        activeAction === 'transfer'
                          ? 'bg-white text-[#141414] shadow-xs'
                          : 'text-[#3B3331]'
                      }`}
                    >
                      <ArrowLeftRight className="w-3 h-3" />
                      Transfer
                    </button>
                  </div>
                )}

                {actionError && (
                  <div className="mb-3 p-2.5 rounded bg-red-50 border border-red-200 text-[#B31B24] text-[12px] flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{actionError}</span>
                  </div>
                )}

                {feedback && (
                  <div className="mb-3 p-2.5 rounded bg-emerald-50 border border-emerald-200 text-emerald-800 text-[12px] flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{feedback}</span>
                  </div>
                )}

                {activeAction === 'zelle' && (
                  <form onSubmit={handleZelleSubmit} className="space-y-3">
                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        onClick={() => setZelleMode('send')}
                        className={`flex-1 py-1 rounded-full text-[11.5px] font-semibold border cursor-pointer ${
                          zelleMode === 'send'
                            ? 'bg-[#6D1ED4] text-white border-[#6D1ED4]'
                            : 'bg-white text-[#3B3331] border-[#C7C2BF]'
                        }`}
                      >
                        Send Money
                      </button>
                      <button
                        type="button"
                        onClick={() => setZelleMode('request')}
                        className={`flex-1 py-1 rounded-full text-[11.5px] font-semibold border cursor-pointer ${
                          zelleMode === 'request'
                            ? 'bg-[#6D1ED4] text-white border-[#6D1ED4]'
                            : 'bg-white text-[#3B3331] border-[#C7C2BF]'
                        }`}
                      >
                        Request
                      </button>
                    </div>

                    <div>
                      <label className="block text-[11.5px] font-semibold text-[#3B3331] mb-1">
                        Recipient / Supplier
                      </label>
                      <select
                        value={zelleTarget}
                        onChange={(e) => setZelleTarget(e.target.value)}
                        className="w-full px-2.5 py-1.5 text-[13px] border border-[#C7C2BF] rounded bg-white"
                      >
                        <option>Nike / Jordan Resell Supplier</option>
                        <option>New Era Cap Co. Restock</option>
                        <option>StockX / GOAT Consignment Buyer</option>
                        <option>Uline Sneaker &amp; Hat Boxes</option>
                        <option>Pirate Ship / UPS Reship Labels</option>
                      </select>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block text-[11.5px] font-semibold text-[#3B3331] mb-1">
                          Amount
                        </label>
                        <input
                          type="number"
                          required
                          min="1"
                          step="0.01"
                          value={zelleAmt}
                          onChange={(e) => setZelleAmt(e.target.value)}
                          placeholder="0.00"
                          className="w-full px-2.5 py-1.5 text-[13px] border border-[#C7C2BF] rounded tabular-nums"
                        />
                      </div>
                      <div>
                        <label className="block text-[11.5px] font-semibold text-[#3B3331] mb-1">
                          Memo
                        </label>
                        <input
                          type="text"
                          value={zelleMemo}
                          onChange={(e) => setZelleMemo(e.target.value)}
                          placeholder="Inv #4021"
                          className="w-full px-2.5 py-1.5 text-[13px] border border-[#C7C2BF] rounded"
                        />
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={submittingAction || loading}
                      className="w-full bg-[#6D1ED4] hover:bg-[#5714B0] disabled:opacity-60 text-white text-[13px] font-semibold py-2 rounded-full transition-colors cursor-pointer"
                    >
                      {submittingAction
                        ? 'Processing...'
                        : zelleMode === 'send'
                        ? 'Send with Zelle®'
                        : 'Request with Zelle®'}
                    </button>
                  </form>
                )}

                {activeAction === 'transfer' && depositAccounts.length > 1 && (
                  <form onSubmit={handleTransferSubmit} className="space-y-3">
                    <div>
                      <label className="block text-[11.5px] font-semibold text-[#3B3331] mb-1">
                        From Account
                      </label>
                      <select
                        value={fromAccId}
                        onChange={(e) => setFromAccId(Number(e.target.value))}
                        className="w-full px-2.5 py-1.5 text-[13px] border border-[#C7C2BF] rounded bg-white"
                      >
                        {depositAccounts.map((a) => (
                          <option key={a.id} value={a.id}>
                            {a.name} ({a.mask}) — ${formatDollars(a.balanceCents)}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11.5px] font-semibold text-[#3B3331] mb-1">
                        To Account
                      </label>
                      <select
                        value={toAccId}
                        onChange={(e) => setToAccId(Number(e.target.value))}
                        className="w-full px-2.5 py-1.5 text-[13px] border border-[#C7C2BF] rounded bg-white"
                      >
                        {depositAccounts.map((a) => (
                          <option key={a.id} value={a.id}>
                            {a.name} ({a.mask}) — ${formatDollars(a.balanceCents)}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11.5px] font-semibold text-[#3B3331] mb-1">
                        Amount (USD)
                      </label>
                      <input
                        type="number"
                        required
                        min="1"
                        step="0.01"
                        value={transferAmt}
                        onChange={(e) => setTransferAmt(e.target.value)}
                        placeholder="0.00"
                        className="w-full px-2.5 py-1.5 text-[13px] border border-[#C7C2BF] rounded tabular-nums"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={submittingAction || loading || depositAccounts.length < 2}
                      className="w-full bg-[#D71E28] hover:bg-[#B31B24] disabled:opacity-60 text-white text-[13px] font-semibold py-2 rounded-full transition-colors cursor-pointer"
                    >
                      {submittingAction ? 'Submitting...' : 'Submit Transfer'}
                    </button>
                  </form>
                )}
              </div>
            </div>

            {/* 2. Security Tools Card matching Account Summary HTML */}
            <div className="rounded-md overflow-hidden border border-[#DED9D5] bg-white shadow-xs">
              <div className="bg-[#524B47] text-white px-4 py-3 flex items-center gap-2.5">
                <svg width="18" height="20" viewBox="0 0 18 20" fill="none" className="text-[#FFCD41] shrink-0" aria-hidden="true">
                  <path
                    d="M9 1.2L2 4.2V9.4C2 14 5 17.8 9 19C13 17.8 16 14 16 9.4V4.2L9 1.2Z"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    strokeLinejoin="round"
                  />
                  <path
                    d="M6.2 10.1L8.1 12L12 8.1"
                    stroke="currentColor"
                    strokeWidth="1.6"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
                <span className="text-[14.5px] font-medium">Security Tools</span>
              </div>
              <div className="divide-y divide-[#ECE7E3]">
                <button
                  type="button"
                  onClick={() => onOpenModal('security-center')}
                  className="w-full px-4 py-3.5 text-left flex items-center justify-between gap-2 text-[13.5px] text-[#2A2624] hover:bg-[#FAF8F7] transition-colors cursor-pointer"
                >
                  <span>Visit the Security Center</span>
                  <ChevronRight className="w-4 h-4 text-[#665E5C] shrink-0" />
                </button>
                <button
                  type="button"
                  onClick={() => setDashboardTab('manage')}
                  className="w-full px-4 py-3.5 text-left flex items-center justify-between gap-2 text-[13.5px] text-[#2A2624] hover:bg-[#FAF8F7] transition-colors cursor-pointer"
                >
                  <span>Manage your mobile number</span>
                  <ChevronRight className="w-4 h-4 text-[#665E5C] shrink-0" />
                </button>
              </div>
            </div>

            {/* 3. Give Us Feedback Card matching Account Summary HTML */}
            <div className="rounded-md overflow-hidden border border-[#DED9D5] bg-white shadow-xs">
              <div className="bg-[#524B47] text-white px-4 py-3 flex items-center gap-2.5">
                <svg width="19" height="19" viewBox="0 0 22 22" fill="currentColor" className="text-[#FFCD41] shrink-0" aria-hidden="true">
                  <path d="M21.998,10.413l-7.203-1.752l2.267-3.721l-3.724,2.266l-1.749-7.205L10.414,0L8.659,7.205L4.94,4.94l2.265,3.721l-7.203,1.752v1.175l7.203,1.752L4.94,17.062l3.72-2.265L10.414,22h1.175l1.751-7.203l3.72,2.264l-2.265-3.721l7.203-1.752V10.413z M12.625,12.624l-1.624,6.677l-1.626-6.677L2.702,11l6.673-1.623l1.626-6.676l1.62,6.676L19.297,11L12.625,12.624z" />
                </svg>
                <span className="text-[14.5px] font-medium">Give Us Feedback</span>
              </div>
              <div>
                <button
                  type="button"
                  onClick={() => onOpenModal('appointment')}
                  className="w-full px-4 py-3.5 text-left flex items-center justify-between gap-2 text-[13.5px] text-[#2A2624] hover:bg-[#FAF8F7] transition-colors cursor-pointer"
                >
                  <span>Help us improve your experience</span>
                  <ChevronRight className="w-4 h-4 text-[#665E5C] shrink-0" />
                </button>
              </div>
            </div>

            {/* Quick Account Actions */}
            <div className="bg-white rounded-md border border-[#DED9D5] p-4 space-y-2.5">
              <div className="flex items-center gap-2 text-[12px] text-[#665E5C]">
                <ShieldCheck className="w-4 h-4 text-[#5A469B] shrink-0" />
                <span>Protected by Wells Fargo Business Online® Security Guarantee</span>
              </div>
              <div className="pt-2 border-t border-[#F0ECE9] flex items-center justify-between text-[12.5px]">
                <button
                  type="button"
                  onClick={onExploreProducts}
                  className="font-semibold text-[#5A469B] hover:underline cursor-pointer"
                >
                  Business Home
                </button>
                <button
                  type="button"
                  onClick={onSignOff}
                  className="font-semibold text-[#B31B24] hover:underline cursor-pointer"
                >
                  Sign Off
                </button>
              </div>
            </div>
          </aside>
        </div>
      </div>

      {/* Account & Statements Overlay Dialog */}
      {accountOverlayOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="account-overlay-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-[1px]"
          onClick={() => setAccountOverlayOpen(false)}
        >
          <div
            className="w-full max-w-3xl bg-white rounded-lg border border-[#DED9D5] shadow-2xl overflow-hidden max-h-[90vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Overlay Header */}
            <div className="bg-[#D71E28] border-b-[4px] border-[#FFCD41] px-5 py-4 text-white flex items-center justify-between gap-4">
              <div>
                <div className="text-[11.5px] uppercase tracking-wider text-white/85 font-semibold">
                  A1 Retail Company LLC · Business Account Overlay
                </div>
                <h2 id="account-overlay-title" className="text-[19px] font-semibold leading-snug mt-0.5">
                  {routingAccount?.name || 'Initiate Business Checking'}{' '}
                  <span className="font-normal text-white/90 tabular-nums">
                    ({routingAccount?.mask})
                  </span>
                </h2>
              </div>
              <div className="flex items-center gap-4">
                {routingAccount && (
                  <div className="hidden sm:block text-right">
                    <div className="text-[18px] font-semibold tabular-nums">
                      ${formatDollars(routingAccount.availableCents)}
                    </div>
                    <div className="text-[11px] text-white/85">Available balance</div>
                  </div>
                )}
                <button
                  type="button"
                  aria-label="Close account overlay"
                  onClick={() => setAccountOverlayOpen(false)}
                  className="p-1.5 rounded-full hover:bg-white/15 text-white cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Overlay Section Tabs */}
            <div className="px-5 border-b border-[#E5E0DC] bg-[#FAF9F8] flex items-center gap-6">
              <button
                type="button"
                onClick={() => setAccountOverlayTab('statements')}
                className={`relative py-3 text-[13.5px] cursor-pointer transition-colors ${
                  accountOverlayTab === 'statements'
                    ? 'font-bold text-[#141414]'
                    : 'font-normal text-[#3B3331] hover:text-[#141414]'
                }`}
              >
                Statements &amp; Documents
                {accountOverlayTab === 'statements' && (
                  <span aria-hidden="true" className="absolute bottom-0 left-0 right-0 h-[3px] bg-[#D71E28]" />
                )}
              </button>
              <button
                type="button"
                onClick={() => setAccountOverlayTab('account-info')}
                className={`relative py-3 text-[13.5px] cursor-pointer transition-colors ${
                  accountOverlayTab === 'account-info'
                    ? 'font-bold text-[#141414]'
                    : 'font-normal text-[#3B3331] hover:text-[#141414]'
                }`}
              >
                Account &amp; Routing Info
                {accountOverlayTab === 'account-info' && (
                  <span aria-hidden="true" className="absolute bottom-0 left-0 right-0 h-[3px] bg-[#D71E28]" />
                )}
              </button>
            </div>

            {/* Overlay Content Body */}
            <div className="p-5 overflow-y-auto space-y-5">
              {accountOverlayTab === 'statements' ? (
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                    <div>
                      <div className="flex items-center gap-2">
                        <FileText className="w-4 h-4 text-[#D71E28]" />
                        <h3 className="text-[16px] font-semibold text-[#141414]">
                          Wells Fargo Business Checking Statements
                        </h3>
                      </div>
                      <p className="text-[12.5px] text-[#665E5C] mt-0.5">
                        Download official PDF and Word (.docx) statements for A1 Retail Company LLC (909 1st Ave Ste 100, Seattle, WA 98104-1066) from {ACCOUNT_OPEN_DATE_LABEL} through {todayLongLabel}.
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          handleOpenPreview(
                            stmtMode,
                            stmtSingleMonth,
                            stmtStartMonth,
                            stmtEndMonth
                          )
                        }
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-[12px] font-semibold rounded-full bg-[#D71E28] hover:bg-[#B31B24] text-white transition-colors cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        Full 4-Page Preview &amp; Edit
                      </button>
                      <button
                        type="button"
                        onClick={handleApplyToPresent}
                        className={`px-3 py-1.5 text-[12px] font-semibold rounded border transition-colors cursor-pointer ${
                          stmtMode === 'range' &&
                          stmtStartMonth === ACCOUNT_OPEN_MONTH_KEY &&
                          stmtEndMonth === currentMonthKey
                            ? 'bg-[#3B3331] text-white border-[#3B3331]'
                            : 'bg-white text-[#3B3331] border-[#D7D2CE] hover:bg-[#F6F4F2]'
                        }`}
                      >
                        {ACCOUNT_OPEN_DATE_LABEL} – Present
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
                    <div className="md:col-span-3">
                      <label className="block text-[12px] font-semibold text-[#3B3331] mb-1">
                        Account
                      </label>
                      <select
                        value={stmtAccountId === 'all' ? 'all' : String(stmtAccountId)}
                        onChange={(e) =>
                          setStmtAccountId(
                            e.target.value === 'all' ? 'all' : Number(e.target.value)
                          )
                        }
                        className="w-full px-2.5 py-2 text-[13px] border border-[#C7C2BF] rounded bg-white text-[#141414]"
                      >
                        {checkingAccounts.map((acc) => (
                          <option key={acc.id} value={acc.id}>
                            {acc.name} ({acc.mask})
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="md:col-span-2">
                      <label className="block text-[12px] font-semibold text-[#3B3331] mb-1">
                        Mode
                      </label>
                      <div className="flex p-0.5 bg-[#F4F0ED] rounded border border-[#E5E0DC]">
                        <button
                          type="button"
                          onClick={() => setStmtMode('range')}
                          className={`flex-1 py-1.5 text-[12px] font-semibold rounded-xs cursor-pointer transition-colors ${
                            stmtMode === 'range'
                              ? 'bg-white text-[#141414] shadow-xs'
                              : 'text-[#665E5C]'
                          }`}
                        >
                          To Date
                        </button>
                        <button
                          type="button"
                          onClick={() => setStmtMode('monthly')}
                          className={`flex-1 py-1.5 text-[12px] font-semibold rounded-xs cursor-pointer transition-colors ${
                            stmtMode === 'monthly'
                              ? 'bg-white text-[#141414] shadow-xs'
                              : 'text-[#665E5C]'
                          }`}
                        >
                          Month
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
                          className="w-full px-2.5 py-2 text-[13px] border border-[#C7C2BF] rounded bg-white text-[#141414]"
                        >
                          {monthOptionsDesc.map((m) => (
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
                            From
                          </label>
                          <select
                            value={stmtStartMonth}
                            onChange={(e) => setStmtStartMonth(e.target.value)}
                            className="w-full px-2 py-2 text-[13px] border border-[#C7C2BF] rounded bg-white text-[#141414]"
                          >
                            {monthOptionsAsc.map((m) => (
                              <option key={m.monthKey} value={m.monthKey}>
                                {m.shortLabel}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div className="md:col-span-2">
                          <label className="block text-[12px] font-semibold text-[#3B3331] mb-1">
                            Through
                          </label>
                          <select
                            value={stmtEndMonth}
                            onChange={(e) => setStmtEndMonth(e.target.value)}
                            className="w-full px-2 py-2 text-[13px] border border-[#C7C2BF] rounded bg-white text-[#141414]"
                          >
                            {monthOptionsDesc.map((m) => (
                              <option key={m.monthKey} value={m.monthKey}>
                                {m.shortLabel}
                              </option>
                            ))}
                          </select>
                        </div>
                      </>
                    )}

                    <div
                      className={
                        stmtMode === 'monthly'
                          ? 'md:col-span-4 flex flex-wrap gap-2'
                          : 'md:col-span-3 flex flex-wrap gap-2'
                      }
                    >
                      <button
                        type="button"
                        disabled={loading || exportingFormat !== null}
                        onClick={handleExportPdf}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 bg-[#D71E28] hover:bg-[#B31B24] disabled:opacity-60 text-white text-[12.5px] font-semibold px-3.5 py-2 rounded-full transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <Download className="w-3.5 h-3.5" />
                        {exportingFormat === 'pdf' ? 'PDF...' : 'Export PDF'}
                      </button>
                      <button
                        type="button"
                        disabled={loading || exportingFormat !== null}
                        onClick={() => void handleExportDocx()}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 bg-[#3B3331] hover:bg-[#141414] disabled:opacity-60 text-white text-[12.5px] font-semibold px-3.5 py-2 rounded-full transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <FileText className="w-3.5 h-3.5" />
                        {exportingFormat === 'docx' ? 'DOCX...' : 'Export DOCX'}
                      </button>
                    </div>
                  </div>

                  {/* Preview, Edit & Financial CSV Export Bar */}
                  <div className="mt-3 pt-3 border-t border-[#F0ECE9] flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={loading}
                        onClick={() =>
                          handleOpenPreview(
                            stmtMode,
                            stmtSingleMonth,
                            stmtStartMonth,
                            stmtEndMonth
                          )
                        }
                        className="inline-flex items-center gap-1.5 bg-white hover:bg-[#FAF8F7] border border-[#141414] text-[#141414] text-[12.5px] font-semibold px-4 py-1.5 rounded-full transition-colors cursor-pointer disabled:opacity-50"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        Preview &amp; Edit Statement
                      </button>
                      <button
                        type="button"
                        disabled={loading || depositAccounts.length === 0}
                        onClick={() => {
                          setVoidedCheckAccountId(
                            stmtAccountId === 'all' ? routingAccount?.id : stmtAccountId
                          );
                          setVoidedCheckOpen(true);
                        }}
                        className="inline-flex items-center gap-1.5 bg-[#FFF8F8] hover:bg-[#D71E28] border border-[#D71E28]/40 text-[#B31B24] hover:text-white text-[12.5px] font-semibold px-4 py-1.5 rounded-full transition-colors cursor-pointer disabled:opacity-50"
                      >
                        <ShieldCheck className="w-3.5 h-3.5" />
                        Voided Check
                      </button>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={loading}
                        onClick={handleExportPLCsv}
                        className="inline-flex items-center gap-1.5 bg-white hover:bg-[#F3F8F4] border border-emerald-700/40 text-emerald-800 text-[12px] font-semibold px-3.5 py-1.5 rounded-full transition-colors cursor-pointer disabled:opacity-50"
                      >
                        <FileSpreadsheet className="w-3.5 h-3.5" />
                        Profit &amp; Loss (CSV)
                      </button>
                      <button
                        type="button"
                        disabled={loading}
                        onClick={handleExportBSCsv}
                        className="inline-flex items-center gap-1.5 bg-white hover:bg-[#F5F3FA] border border-[#5A469B]/40 text-[#493685] text-[12px] font-semibold px-3.5 py-1.5 rounded-full transition-colors cursor-pointer disabled:opacity-50"
                      >
                        <FileSpreadsheet className="w-3.5 h-3.5" />
                        Balance Sheet (CSV)
                      </button>
                      <button
                        type="button"
                        disabled={loading || exportingFormat !== null}
                        onClick={() => handleExportInternalMtdPdf('2026-12')}
                        className="inline-flex items-center gap-1.5 bg-slate-50 hover:bg-slate-800 border border-slate-400 text-slate-800 hover:text-white text-[12px] font-semibold px-3.5 py-1.5 rounded-full transition-colors cursor-pointer disabled:opacity-50"
                      >
                        <FileText className="w-3.5 h-3.5" />
                        Dec MTD Report (PDF)
                      </button>
                      <button
                        type="button"
                        disabled={loading || exportingFormat !== null}
                        onClick={() => void handleExportInternalMtdDocx('2026-12')}
                        className="inline-flex items-center gap-1.5 bg-slate-50 hover:bg-slate-800 border border-slate-400 text-slate-800 hover:text-white text-[12px] font-semibold px-3.5 py-1.5 rounded-full transition-colors cursor-pointer disabled:opacity-50"
                      >
                        <FileSpreadsheet className="w-3.5 h-3.5" />
                        Dec MTD Report (DOCX)
                      </button>
                    </div>
                  </div>

                  {/* Statement Summary Strip */}
                  <div className="mt-4 pt-4 border-t border-[#F0ECE9] grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                    <div className="bg-[#FAF8F7] rounded px-3 py-2 border border-[#EFEAE6]">
                      <div className="text-[11px] font-semibold uppercase tracking-wide text-[#665E5C]">
                        Beginning Bal.
                      </div>
                      <div className="text-[15px] font-bold text-[#141414] mt-0.5 tabular-nums">
                        {formatCurrencyCents(statementModel.beginningBalanceCents)}
                      </div>
                    </div>
                    <div className="bg-[#FAF8F7] rounded px-3 py-2 border border-[#EFEAE6]">
                      <div className="text-[11px] font-semibold uppercase tracking-wide text-[#665E5C]">
                        Deposits ({statementModel.depositCount})
                      </div>
                      <div className="text-[15px] font-bold text-emerald-700 mt-0.5 tabular-nums">
                        +{formatCurrencyCents(statementModel.totalDepositsCents)}
                      </div>
                    </div>
                    <div className="bg-[#FAF8F7] rounded px-3 py-2 border border-[#EFEAE6]">
                      <div className="text-[11px] font-semibold uppercase tracking-wide text-[#665E5C]">
                        Withdrawals ({statementModel.withdrawalCount})
                      </div>
                      <div className="text-[15px] font-bold text-[#141414] mt-0.5 tabular-nums">
                        -{formatCurrencyCents(statementModel.totalWithdrawalsCents)}
                      </div>
                    </div>
                    <div className="bg-[#FAF8F7] rounded px-3 py-2 border border-[#EFEAE6]">
                      <div className="text-[11px] font-semibold uppercase tracking-wide text-[#665E5C]">
                        Ending Balance
                      </div>
                      <div className="text-[15px] font-bold text-[#B31B24] mt-0.5 tabular-nums">
                        {formatCurrencyCents(statementModel.endingBalanceCents)}
                      </div>
                    </div>
                    <div className="bg-[#FAF8F7] rounded px-3 py-2 border border-[#EFEAE6] col-span-2 sm:col-span-1">
                      <div className="text-[11px] font-semibold uppercase tracking-wide text-[#665E5C]">
                        Period Covered
                      </div>
                      <div className="text-[12px] font-semibold text-[#3B3331] mt-1 leading-tight tabular-nums">
                        {statementModel.periodLabel}
                      </div>
                    </div>
                  </div>

                  {/* Statement Mailing Address & Verification Barcode Strip */}
                  <div className="mt-3 px-3.5 py-2.5 rounded border border-[#E5E0DC] bg-white flex flex-wrap items-center justify-between gap-3">
                    <div className="text-[12px] text-[#3B3331] leading-snug">
                      <div className="text-[10.5px] font-semibold uppercase tracking-wide text-[#665E5C]">
                        Statement Business Address
                      </div>
                      <div className="font-semibold text-[#141414] mt-0.5">
                        {statementModel.businessName}
                      </div>
                      <div className="text-[#57534E]">
                        {statementModel.businessStreetLine}, {statementModel.businessLocationLine}
                      </div>
                    </div>
                    <div className="flex flex-col items-end">
                      <span className="text-[10.5px] font-semibold uppercase tracking-wide text-[#665E5C] mb-1">
                        Statement Verification Barcode
                      </span>
                      <VerificationBarcodeSvg code={statementModel.verificationBarcodeValue} />
                    </div>
                  </div>

                  {exportNotice && (
                    <div className="mt-3 p-2.5 rounded bg-emerald-50 border border-emerald-200 text-emerald-800 text-[12.5px] flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                      <span>{exportNotice}</span>
                    </div>
                  )}

                  {/* Monthly Statements Schedule (January – December) */}
                  <div className="mt-5 pt-4 border-t border-[#E5E0DC]">
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
                      <div>
                        <h4 className="text-[14px] font-semibold text-[#141414]">
                          Monthly Statements (January – December 2026)
                        </h4>
                        <p className="text-[12px] text-[#665E5C]">
                          View daily balances and verification barcodes for each month, or download January through December statements in PDF or Word (.docx).
                        </p>
                      </div>
                      <span className="text-[11.5px] font-semibold text-[#3B3331] bg-[#F4F0ED] px-2.5 py-1 rounded tabular-nums">
                        {fullYearStatementModel.monthlyRollup.length} statements available
                      </span>
                    </div>

                    <div className="border border-[#E5E0DC] rounded-md overflow-hidden overflow-x-auto">
                      <table className="w-full min-w-[740px] text-left border-collapse text-[12.5px]">
                        <thead>
                          <tr className="bg-[#FAF8F7] border-b border-[#E5E0DC] text-[11.5px] text-[#665E5C]">
                            <th className="py-2 px-3 font-semibold">Statement Period</th>
                            <th className="py-2 px-3 font-semibold">Verification Barcode</th>
                            <th className="py-2 px-3 font-semibold text-right">Deposits</th>
                            <th className="py-2 px-3 font-semibold text-right">Withdrawals</th>
                            <th className="py-2 px-3 font-semibold text-right">Ending Balance</th>
                            <th className="py-2 px-3 font-semibold text-right">Download</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#F0ECE9]">
                          {fullYearStatementModel.monthlyRollup.map((m) => {
                            const isExpanded = expandedMonthKey === m.monthKey;
                            return (
                              <React.Fragment key={m.monthKey}>
                                <tr className={isExpanded ? 'bg-[#FAF8F7]' : 'hover:bg-[#FAF8F7]'}>
                                  <td className="py-2 px-3 font-medium text-[#141414] whitespace-nowrap align-middle">
                                    <div>{m.monthLabel}</div>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setExpandedMonthKey((prev) =>
                                          prev === m.monthKey ? null : m.monthKey
                                        )
                                      }
                                      aria-expanded={isExpanded}
                                      className="mt-0.5 inline-flex items-center gap-0.5 text-[11px] font-semibold text-[#5A469B] hover:underline cursor-pointer"
                                    >
                                      <ChevronRight
                                        className={`w-3 h-3 transition-transform ${
                                          isExpanded ? 'rotate-90' : ''
                                        }`}
                                      />
                                      Daily balances ({m.dailyBalances.length})
                                    </button>
                                  </td>
                                  <td className="py-2 px-3 align-middle whitespace-nowrap">
                                    <VerificationBarcodeSvg code={m.verificationCode} compact />
                                  </td>
                                  <td className="py-2 px-3 text-right text-emerald-700 font-medium tabular-nums whitespace-nowrap align-middle">
                                    +{formatCurrencyCents(m.depositsCents)}
                                  </td>
                                  <td className="py-2 px-3 text-right text-[#3B3331] tabular-nums whitespace-nowrap align-middle">
                                    -{formatCurrencyCents(m.withdrawalsCents)}
                                  </td>
                                  <td className="py-2 px-3 text-right font-semibold text-[#141414] tabular-nums whitespace-nowrap align-middle">
                                    {formatCurrencyCents(m.endingBalanceCents)}
                                  </td>
                                  <td className="py-2 px-3 text-right whitespace-nowrap align-middle">
                                    <div className="inline-flex items-center gap-1.5">
                                      <button
                                        type="button"
                                        disabled={loading}
                                        onClick={() => handleOpenPreview('monthly', m.monthKey)}
                                        className="px-2.5 py-1 rounded border border-[#141414]/25 bg-white hover:bg-[#141414] hover:text-white text-[#141414] text-[11.5px] font-semibold transition-colors cursor-pointer disabled:opacity-50"
                                      >
                                        Preview
                                      </button>
                                      <button
                                        type="button"
                                        disabled={loading || exportingFormat !== null}
                                        onClick={() => void handleExportMonth(m.monthKey, 'pdf')}
                                        className="px-2.5 py-1 rounded border border-[#D71E28]/30 bg-[#FFF8F8] hover:bg-[#D71E28] hover:text-white text-[#B31B24] text-[11.5px] font-semibold transition-colors cursor-pointer disabled:opacity-50"
                                      >
                                        PDF
                                      </button>
                                      <button
                                        type="button"
                                        disabled={loading || exportingFormat !== null}
                                        onClick={() => void handleExportMonth(m.monthKey, 'docx')}
                                        className="px-2.5 py-1 rounded border border-[#CFC9C4] bg-white hover:bg-[#3B3331] hover:text-white text-[#3B3331] text-[11.5px] font-semibold transition-colors cursor-pointer disabled:opacity-50"
                                      >
                                        DOCX
                                      </button>
                                    </div>
                                  </td>
                                </tr>
                                {isExpanded && (
                                  <tr className="bg-[#FCFBFA]">
                                    <td colSpan={6} className="px-4 py-3 border-t border-[#ECE7E3]">
                                      <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
                                        <div>
                                          <div className="text-[12px] font-semibold text-[#141414]">
                                            {m.monthLabel} — Daily Balances Schedule
                                          </div>
                                          <div className="text-[11px] text-[#665E5C]">
                                            909 1st Ave Ste 100, Seattle, WA 98104-1066 · Beginning:{' '}
                                            <span className="font-semibold text-[#3B3331] tabular-nums">
                                              {formatCurrencyCents(m.beginningBalanceCents)}
                                            </span>{' '}
                                            · Ending:{' '}
                                            <span className="font-semibold text-[#141414] tabular-nums">
                                              {formatCurrencyCents(m.endingBalanceCents)}
                                            </span>
                                          </div>
                                        </div>
                                        <VerificationBarcodeSvg code={m.verificationCode} />
                                      </div>
                                      {m.dailyBalances.length === 0 ? (
                                        <div className="text-[12px] text-[#665E5C] italic py-1">
                                          No daily activity recorded for this statement month.
                                        </div>
                                      ) : (
                                        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-1.5">
                                          {m.dailyBalances.map((day) => (
                                            <div
                                              key={day.isoDate}
                                              className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded border border-[#E8E3DF] bg-white text-[11.5px]"
                                            >
                                              <span className="font-medium text-[#57534E] tabular-nums">
                                                {day.shortSlashDate}
                                              </span>
                                              <span className="font-semibold text-[#141414] tabular-nums">
                                                {formatCurrencyCents(day.endingBalanceCents)}
                                              </span>
                                            </div>
                                          ))}
                                        </div>
                                      )}
                                    </td>
                                  </tr>
                                )}
                              </React.Fragment>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              ) : (
                routingAccount && (
                  <div className="space-y-4">
                    <div className="bg-[#FAF9F8] rounded-md border border-[#E5E0DC] divide-y divide-[#EFEAE6]">
                      <div className="px-4 py-3.5 flex flex-wrap items-center justify-between gap-3">
                        <span className="text-[14px] font-semibold text-[#141414]">
                          Account number
                        </span>
                        <div className="flex items-center gap-2">
                          <span className="text-[14.5px] font-semibold text-[#141414] tabular-nums tracking-wide">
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
                                aria-label={
                                  showFullAccountNum ? 'Hide account number' : 'Show account number'
                                }
                                className="p-1.5 rounded text-[#665E5C] hover:text-[#141414] hover:bg-white cursor-pointer"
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
                                  void handleCopyDetail('overlay-acct', routingAccount.accountNumber!)
                                }
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-[#E5E0DC] bg-white text-[12px] font-semibold text-[#3B3331] hover:bg-[#F4F0ED] cursor-pointer"
                              >
                                {copiedField === 'overlay-acct' ? (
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

                      <div className="px-4 py-3.5 space-y-2.5 text-[13.5px]">
                        <div className="flex items-center justify-between gap-3">
                          <span className="text-[#3B3331]">Direct deposit &amp; electronic payments</span>
                          <span className="font-medium text-[#141414] tabular-nums">
                            {routingAccount.achRoutingNumber || 'Unavailable'}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-3">
                          <span className="text-[#3B3331]">Domestic wire transfers</span>
                          <span className="font-medium text-[#141414] tabular-nums">
                            {routingAccount.domesticWireRoutingNumber || 'Unavailable'}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-3">
                          <span className="text-[#3B3331]">International wire transfers (SWIFT)</span>
                          <span className="font-medium text-[#141414] tabular-nums">
                            {routingAccount.internationalSwiftCode || 'Unavailable'}
                          </span>
                        </div>
                      </div>

                      <div className="px-4 py-3.5 flex items-center justify-between text-[14px]">
                        <span className="font-semibold text-[#141414]">Available balance</span>
                        <span className="font-bold text-[#141414] tabular-nums">
                          ${formatDollars(routingAccount.availableCents)}
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          setAccountOverlayOpen(false);
                          setDashboardTab('routing-balance');
                        }}
                        className="text-[13px] font-semibold text-[#5A469B] hover:underline cursor-pointer"
                      >
                        Open full Routing &amp; balance view ›
                      </button>
                      <div className="flex flex-wrap items-center gap-3">
                        <button
                          type="button"
                          onClick={() => {
                            setVoidedCheckAccountId(routingAccount.id);
                            setVoidedCheckOpen(true);
                          }}
                          className="inline-flex items-center gap-1.5 bg-[#D71E28] hover:bg-[#B31B24] text-white text-[12.5px] font-semibold px-3.5 py-1.5 rounded-full transition-colors cursor-pointer"
                        >
                          <ShieldCheck className="w-3.5 h-3.5" />
                          View Voided Check
                        </button>
                        <button
                          type="button"
                          onClick={() => setAccountOverlayTab('statements')}
                          className="text-[13px] font-semibold text-[#B31B24] hover:underline cursor-pointer"
                        >
                          Go to Statements &amp; Documents →
                        </button>
                      </div>
                    </div>
                  </div>
                )
              )}
            </div>
          </div>
        </div>
      )}

      <StatementPreviewModal
        open={previewOpen}
        onClose={() => setPreviewOpen(false)}
        accounts={checkingAccounts}
        selectedAccountId={stmtAccountId}
        transactions={transactions}
        initialMode={previewInitMode}
        initialSingleMonth={previewInitSingleMonth}
        initialStartMonth={previewInitStartMonth}
        initialEndMonth={previewInitEndMonth}
        accountHolder={username}
        referenceDate={sessionDate}
      />

      <VoidedCheckModal
        open={voidedCheckOpen}
        onClose={() => setVoidedCheckOpen(false)}
        accounts={depositAccounts}
        initialAccountId={voidedCheckAccountId ?? routingAccount?.id}
        referenceDate={sessionDate}
      />
    </div>
  );
};

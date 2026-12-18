import React, { useState, useEffect } from 'react';
import {
  X,
  CheckCircle2,
  ChevronRight,
  ChevronLeft,
  ShieldCheck,
  KeyRound,
  Building2,
  MapPin,
  Phone,
  CreditCard,
  Calculator,
  Users,
  Search,
} from 'lucide-react';
import {
  BRANCH_LOCATIONS,
  CHECKING_TIERS,
  ENTITY_DOCUMENTS,
  ModalType,
} from '../data/businessData';
import { useAuth } from '../context/AuthContext';
import { submitAppointment, submitBusinessApplication } from '../lib/api';

interface InteractiveModalsProps {
  activeModal: ModalType;
  onClose: () => void;
  onOpenModal: (modal: ModalType) => void;
  onGoogleSignIn: () => Promise<void>;
  onRecordSaved: () => void;
}

export const InteractiveModals: React.FC<InteractiveModalsProps> = ({
  activeModal,
  onClose,
  onOpenModal,
  onGoogleSignIn,
  onRecordSaved,
}) => {
  const { user, getIdToken } = useAuth();
  // Checking Bonus & Application state
  const [selectedCheckingId, setSelectedCheckingId] = useState('navigate');
  const [checkingStep, setCheckingStep] = useState<'compare' | 'apply' | 'done'>('compare');
  const [bizName, setBizName] = useState('');
  const [bizEntity, setBizEntity] = useState('LLC');
  const [bizEmail, setBizEmail] = useState('');
  const [offerCode] = useState('WFBIZ-825-2026');
  const [savedRefCode, setSavedRefCode] = useState('WF-BIZ-2026-88419');
  const [savingRecord, setSavingRecord] = useState(false);

  // Credit Card Rewards Calculator
  const [monthlyCardSpend, setMonthlyCardSpend] = useState(6500);
  const [cardApplied, setCardApplied] = useState(false);

  // Merchant Services Estimator
  const [monthlyCardSales, setMonthlyCardSales] = useState(32000);
  const [selectedPos, setSelectedPos] = useState<'flex' | 'mini' | 'duo'>('mini');
  const [merchantRequested, setMerchantRequested] = useState(false);

  // Lines & Loans Calculator
  const [loanAmount, setLoanAmount] = useState(75000);
  const [loanTermMonths, setLoanTermMonths] = useState(60);
  const [loanApr, setLoanApr] = useState(8.75);
  const [loanApplied, setLoanApplied] = useState(false);

  // Savings & CDs Calculator
  const [depositAmount, setDepositAmount] = useState(50000);
  const [savingsTier, setSavingsTier] = useState<'market' | 'platinum' | 'cd'>('platinum');

  // Payroll Estimator
  const [employeeCount, setEmployeeCount] = useState(12);
  const [payrollPlan, setPayrollPlan] = useState<'essential' | 'complete' | 'hrpro'>('complete');
  const [payrollQuoteSent, setPayrollQuoteSent] = useState(false);

  // Product Selector Wizard
  const [selectorStep, setSelectorStep] = useState<1 | 2 | 3 | 4>(1);
  const [stage, setStage] = useState<'starting' | 'growing' | 'established'>('growing');
  const [revenue, setRevenue] = useState<'under100k' | '100k-500k' | '500k-2m' | 'over2m'>('100k-500k');
  const [priorities, setPriorities] = useState<string[]>(['checking', 'credit-card']);

  // Document Checklist
  const [entityKey, setEntityKey] = useState<string>('llc');
  const [checkedDocs, setCheckedDocs] = useState<Record<string, boolean>>({});

  // Locations & Appointment
  const [locQuery, setLocQuery] = useState('');
  const [apptForm, setApptForm] = useState({
    name: '',
    business: '',
    email: '',
    topic: 'Open Business Checking ($825 Offer)',
    mode: 'In-branch visit',
    date: '2026-12-10',
    time: '10:30 AM',
  });
  const [apptDone, setApptDone] = useState(false);

  // Auth Helpers
  const [enrollSubmitted, setEnrollSubmitted] = useState(false);
  const [forgotSubmitted, setForgotSubmitted] = useState(false);
  const [passkeyVerifying, setPasskeyVerifying] = useState(false);

  // Resource Hub Filter
  const [resourceFilter, setResourceFilter] = useState<'all' | 'cashflow' | 'startup' | 'security'>('all');

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    if (activeModal) {
      document.addEventListener('keydown', onKeyDown);
      document.body.style.overflow = 'hidden';
    }
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = '';
    };
  }, [activeModal, onClose]);

  useEffect(() => {
    // Reset transient modal steps on modal switch
    setCheckingStep('compare');
    setCardApplied(false);
    setMerchantRequested(false);
    setLoanApplied(false);
    setPayrollQuoteSent(false);
    setApptDone(false);
    setEnrollSubmitted(false);
    setForgotSubmitted(false);
    setPasskeyVerifying(false);
    if (activeModal === 'product-selector') {
      setSelectorStep(1);
    }
  }, [activeModal]);

  if (!activeModal) return null;

  const monthlyRate = loanApr / 100 / 12;
  const estMonthlyPayment =
    monthlyRate > 0
      ? (loanAmount * monthlyRate * Math.pow(1 + monthlyRate, loanTermMonths)) /
        (Math.pow(1 + monthlyRate, loanTermMonths) - 1)
      : loanAmount / loanTermMonths;

  const savingsApyMap = { market: 0.025, platinum: 0.0375, cd: 0.0435 };
  const estAnnualInterest = depositAmount * savingsApyMap[savingsTier];

  const payrollBase = { essential: 49, complete: 79, hrpro: 129 }[payrollPlan];
  const payrollPerEmp = { essential: 6, complete: 8, hrpro: 11 }[payrollPlan];
  const estPayrollMonthly = payrollBase + employeeCount * payrollPerEmp;

  const togglePriority = (id: string) => {
    setPriorities((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const currentEntity = ENTITY_DOCUMENTS[entityKey];
  const completedCount = currentEntity.docs.filter((d) => checkedDocs[d.id]).length;

  const filteredBranches = locQuery.trim()
    ? BRANCH_LOCATIONS.filter(
        (b) =>
          b.name.toLowerCase().includes(locQuery.toLowerCase()) ||
          b.city.toLowerCase().includes(locQuery.toLowerCase()) ||
          b.state.toLowerCase().includes(locQuery.toLowerCase()) ||
          b.zip.includes(locQuery.trim())
      )
    : BRANCH_LOCATIONS;

  const resourcesList = [
    {
      title: 'Building a 13-Week Business Cash Flow Forecast',
      cat: 'cashflow',
      readTime: '6 min read',
      summary: 'Map receivables, recurring payroll, and supplier payables to eliminate seasonal cash gaps.',
    },
    {
      title: 'Separating Personal and Business Finances from Day One',
      cat: 'startup',
      readTime: '5 min read',
      summary: 'Protect LLC liability, simplify tax deductions, and build business credit history early.',
    },
    {
      title: 'Preventing Business Email Compromise & Wire Fraud',
      cat: 'security',
      readTime: '4 min read',
      summary: 'Dual-control approval workflows and out-of-band verification steps for every outgoing wire.',
    },
    {
      title: 'How to Prepare Financial Statements for an SBA 7(a) Loan',
      cat: 'cashflow',
      readTime: '7 min read',
      summary: 'Key debt-service coverage ratios, balance sheet norms, and underwriting expectations.',
    },
    {
      title: 'Choosing the Right Entity Structure: LLC vs. S-Corp',
      cat: 'startup',
      readTime: '6 min read',
      summary: 'Compare self-employment tax implications, compliance filings, and banking account requirements.',
    },
    {
      title: 'Safeguarding Trademarks, Copyrights, and Patents',
      cat: 'security',
      readTime: '5 min read',
      summary: 'Protect your brand name, product designs, and original content before scaling nationally.',
      action: () => onOpenModal('protect-business'),
    },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-[820px] bg-white rounded-2xl shadow-2xl overflow-hidden my-auto max-h-[90vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Top Crimson Accent */}
        <div className="h-[4px] bg-[#D71E28] w-full shrink-0" />
        <button
          type="button"
          onClick={onClose}
          aria-label="Close dialog"
          className="absolute top-4 right-4 z-10 p-2 rounded-full text-[#3B3331] hover:bg-[#F4F0ED] hover:text-[#141414] transition-colors cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="p-6 sm:p-8 overflow-y-auto">
          {/* 1. CHECKING BONUS & APPLICATION */}
          {activeModal === 'checking-bonus' && (
            <div>
              <div className="text-[12.5px] font-semibold text-[#B31B24] mb-1">
                Wells Fargo Business Checking Offer
              </div>
              <h2 className="text-[26px] sm:text-[30px] font-normal text-[#141414] leading-tight pr-8">
                Earn up to an $825 cash bonus with business checking
              </h2>
              <p className="text-[14.5px] text-[#3B3331] mt-2">
                Choose the business checking account that matches your monthly activity and apply online or reserve your offer code for a branch visit.
              </p>

              {checkingStep === 'compare' && (
                <>
                  <div className="mt-6 grid grid-cols-1 md:grid-cols-3 gap-4">
                    {CHECKING_TIERS.map((tier) => {
                      const active = selectedCheckingId === tier.id;
                      return (
                        <button
                          key={tier.id}
                          type="button"
                          onClick={() => setSelectedCheckingId(tier.id)}
                          className={`text-left p-4 rounded-xl border transition-all cursor-pointer flex flex-col justify-between ${
                            active
                              ? 'border-[#D71E28] bg-[#FFFDFC] ring-2 ring-[#D71E28]/15'
                              : 'border-[#DDD7D3] hover:border-[#B5AEA9]'
                          }`}
                        >
                          <div>
                            <div className="text-[12px] font-semibold text-[#9E1B24]">
                              {tier.bonus}
                            </div>
                            <h3 className="text-[16px] font-semibold text-[#141414] mt-1">
                              {tier.name}
                            </h3>
                            <div className="mt-2.5 flex items-baseline gap-1">
                              <span className="text-[24px] font-bold text-[#141414] tabular-nums">
                                {tier.monthlyFee}
                              </span>
                              <span className="text-[12.5px] text-[#665E5C]">/ mo service fee</span>
                            </div>
                            <p className="text-[12.5px] text-[#3B3331] mt-2 leading-snug">
                              <strong>Waive fee:</strong> {tier.waiver}
                            </p>
                            <ul className="mt-3 space-y-1.5 text-[12px] text-[#3B3331]">
                              <li>• {tier.transactions}</li>
                              <li>• {tier.cashDeposits}</li>
                            </ul>
                          </div>
                          <div className="mt-4 pt-3 border-t border-[#ECE8E5] text-[11.5px] text-[#665E5C]">
                            {tier.minDepositForBonus}
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  <div className="mt-6 p-4 rounded-xl bg-[#F8F6F4] border border-[#E5E0DC] flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <div className="text-[12px] text-[#665E5C]">Your Reserved Promotional Offer Code</div>
                      <div className="text-[18px] font-bold text-[#9E1B24] tracking-wide tabular-nums">
                        {offerCode}
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-3">
                      <button
                        type="button"
                        onClick={() => onOpenModal('prepare-apply')}
                        className="text-[13.5px] font-semibold text-[#5A469B] hover:underline cursor-pointer"
                      >
                        Check required documents ›
                      </button>
                      <button
                        type="button"
                        onClick={() => setCheckingStep('apply')}
                        className="bg-[#D71E28] hover:bg-[#B31B24] text-white text-[14px] font-semibold px-7 py-2.5 rounded-full transition-colors cursor-pointer"
                      >
                        Start online application
                      </button>
                    </div>
                  </div>
                </>
              )}

              {checkingStep === 'apply' && (
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    setSavingRecord(true);
                    try {
                      if (user) {
                        const token = await getIdToken();
                        if (token) {
                          const tierName =
                            CHECKING_TIERS.find((c) => c.id === selectedCheckingId)?.name ||
                            'Business Checking';
                          const saved = await submitBusinessApplication(token, {
                            productType: tierName,
                            businessName: bizName,
                            entityType: bizEntity,
                            contactEmail: bizEmail,
                            offerCode,
                          });
                          setSavedRefCode(saved.referenceCode);
                          onRecordSaved();
                        }
                      }
                    } catch (err) {
                      console.error('Could not save application:', err);
                    } finally {
                      setSavingRecord(false);
                      setCheckingStep('done');
                    }
                  }}
                  className="mt-6 space-y-4"
                >
                  <div className="p-3.5 rounded-lg bg-[#FAF8F7] border border-[#E5E0DC] flex items-center justify-between text-[13.5px]">
                    <span>
                      Selected Account:{' '}
                      <strong>
                        {CHECKING_TIERS.find((c) => c.id === selectedCheckingId)?.name}
                      </strong>{' '}
                      ({CHECKING_TIERS.find((c) => c.id === selectedCheckingId)?.bonus})
                    </span>
                    <button
                      type="button"
                      onClick={() => setCheckingStep('compare')}
                      className="text-[#5A469B] font-semibold hover:underline cursor-pointer"
                    >
                      Change
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-[13px] font-semibold text-[#141414] mb-1">
                        Legal Business Name
                      </label>
                      <input
                        type="text"
                        required
                        value={bizName}
                        onChange={(e) => setBizName(e.target.value)}
                        placeholder="e.g., Pacific Roasters LLC"
                        className="w-full px-3.5 py-2.5 text-[14px] border border-[#C7C2BF] rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-[13px] font-semibold text-[#141414] mb-1">
                        Business Entity Structure
                      </label>
                      <select
                        value={bizEntity}
                        onChange={(e) => setBizEntity(e.target.value)}
                        className="w-full px-3.5 py-2.5 text-[14px] border border-[#C7C2BF] rounded-lg bg-white"
                      >
                        <option>LLC</option>
                        <option>Sole Proprietorship</option>
                        <option>Corporation (S-Corp / C-Corp)</option>
                        <option>Partnership</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[13px] font-semibold text-[#141414] mb-1">
                        Business Contact Email
                      </label>
                      <input
                        type="email"
                        required
                        value={bizEmail}
                        onChange={(e) => setBizEmail(e.target.value)}
                        placeholder="founder@pacificroasters.com"
                        className="w-full px-3.5 py-2.5 text-[14px] border border-[#C7C2BF] rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-[13px] font-semibold text-[#141414] mb-1">
                        Promotional Offer Code
                      </label>
                      <input
                        type="text"
                        readOnly
                        value={offerCode}
                        className="w-full px-3.5 py-2.5 text-[14px] border border-[#DDD7D3] rounded-lg bg-[#F8F7F6] text-[#9E1B24] font-semibold"
                      />
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-3">
                    <button
                      type="button"
                      onClick={() => setCheckingStep('compare')}
                      className="inline-flex items-center gap-1 text-[14px] text-[#3B3331] hover:text-[#141414] cursor-pointer"
                    >
                      <ChevronLeft className="w-4 h-4" />
                      Back to comparison
                    </button>
                    <button
                      type="submit"
                      disabled={savingRecord}
                      className="bg-[#D71E28] hover:bg-[#B31B24] disabled:opacity-70 text-white text-[14px] font-semibold px-8 py-2.5 rounded-full cursor-pointer"
                    >
                      {savingRecord ? 'Submitting...' : 'Submit Application Request'}
                    </button>
                  </div>
                </form>
              )}

              {checkingStep === 'done' && (
                <div className="mt-6 p-6 rounded-xl bg-[#F8F7F6] border border-[#E2DDD9] text-center">
                  <CheckCircle2 className="w-11 h-11 text-emerald-700 mx-auto mb-3" />
                  <h3 className="text-[22px] font-semibold text-[#141414]">
                    Application Started for {bizName || 'Your Business'}
                  </h3>
                  <p className="text-[14.5px] text-[#3B3331] mt-2 max-w-md mx-auto">
                    Your {CHECKING_TIERS.find((c) => c.id === selectedCheckingId)?.name} request with offer code{' '}
                    <strong>{offerCode}</strong> has been logged. Verification steps were sent to{' '}
                    <strong>{bizEmail}</strong>.
                  </p>
                  <div className="mt-4 text-[13px] text-[#665E5C] tabular-nums">
                    Reference ID: {savedRefCode}
                  </div>
                  <div className="mt-6 flex justify-center gap-3">
                    <button
                      type="button"
                      onClick={() => onOpenModal('prepare-apply')}
                      className="border border-[#3B3331] bg-white hover:bg-[#F4F0ED] text-[#141414] text-[13.5px] font-semibold px-6 py-2 rounded-full cursor-pointer"
                    >
                      Review Document Checklist
                    </button>
                    <button
                      type="button"
                      onClick={onClose}
                      className="bg-[#D71E28] hover:bg-[#B31B24] text-white text-[13.5px] font-semibold px-6 py-2 rounded-full cursor-pointer"
                    >
                      Done
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* 2. SIGNIFY BUSINESS CASH CARD */}
          {activeModal === 'credit-card' && (
            <div>
              <div className="text-[12.5px] font-semibold text-[#5A469B] mb-1">
                Wells Fargo Business Credit Cards
              </div>
              <h2 className="text-[26px] sm:text-[30px] font-normal text-[#141414] pr-8">
                Signify Business Cash® Card
              </h2>
              <p className="text-[14.5px] text-[#3B3331] mt-2">
                Earn unlimited 2% cash rewards on purchases for your business with no categories to track and a $0 annual fee.
              </p>

              <div className="mt-6 grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
                {/* Visual Card Preview */}
                <div className="md:col-span-5 bg-gradient-to-br from-[#231F20] via-[#3A3537] to-[#1A1718] text-white rounded-xl p-5 shadow-lg aspect-[1.58/1] flex flex-col justify-between">
                  <div className="flex items-center justify-between">
                    <span className="font-serif text-[14px] font-bold tracking-wider">WELLS FARGO</span>
                    <span className="text-[11px] uppercase tracking-widest text-[#FFCD41]">Business</span>
                  </div>
                  <div className="my-2">
                    <div className="w-10 h-7 rounded bg-gradient-to-br from-[#E7C66A] to-[#C29A34]" />
                  </div>
                  <div className="flex items-end justify-between">
                    <div>
                      <div className="text-[15px] font-semibold tracking-tight">Signify Business Cash®</div>
                      <div className="text-[11px] text-white/75">Unlimited 2% Cash Rewards</div>
                    </div>
                    <CreditCard className="w-6 h-6 text-white/80" />
                  </div>
                </div>

                {/* Key Highlights */}
                <div className="md:col-span-7 space-y-3 text-[14px]">
                  <div className="p-3.5 rounded-lg bg-[#FAF8F7] border border-[#EAE5E1]">
                    <div className="font-semibold text-[#141414]">$500 Cash Rewards Bonus</div>
                    <p className="text-[13px] text-[#3B3331] mt-0.5">
                      Earn a $500 cash rewards bonus when you spend $5,000 in purchases for your business in the first 3 months.
                    </p>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="p-3 rounded-lg border border-[#E5E0DC]">
                      <div className="text-[12px] text-[#665E5C]">Annual Fee</div>
                      <div className="text-[20px] font-bold text-[#141414] tabular-nums">$0</div>
                    </div>
                    <div className="p-3 rounded-lg border border-[#E5E0DC]">
                      <div className="text-[12px] text-[#665E5C]">Intro APR on Purchases</div>
                      <div className="text-[20px] font-bold text-[#141414] tabular-nums">0% for 12 mos</div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Cash Rewards Estimator */}
              <div className="mt-6 p-5 rounded-xl bg-[#F8F7F6] border border-[#E5E0DC]">
                <div className="flex items-center justify-between flex-wrap gap-2 mb-3">
                  <div className="flex items-center gap-2 font-semibold text-[#141414] text-[15px]">
                    <Calculator className="w-4 h-4 text-[#D71E28]" />
                    <span>First-Year Cash Rewards Estimator</span>
                  </div>
                  <div className="text-[14px] text-[#3B3331] tabular-nums">
                    Monthly business spend:{' '}
                    <strong className="text-[#141414]">${monthlyCardSpend.toLocaleString()}</strong>
                  </div>
                </div>
                <input
                  type="range"
                  min={1000}
                  max={50000}
                  step={500}
                  value={monthlyCardSpend}
                  onChange={(e) => setMonthlyCardSpend(Number(e.target.value))}
                  className="w-full accent-[#D71E28] cursor-pointer"
                />
                <div className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-4 text-center">
                  <div className="bg-white rounded-lg p-3 border border-[#EAE5E1]">
                    <div className="text-[12px] text-[#665E5C]">Annual 2% Cash Rewards</div>
                    <div className="text-[22px] font-bold text-[#141414] tabular-nums">
                      ${Math.round(monthlyCardSpend * 12 * 0.02).toLocaleString()}
                    </div>
                  </div>
                  <div className="bg-white rounded-lg p-3 border border-[#EAE5E1]">
                    <div className="text-[12px] text-[#665E5C]">Welcome Bonus (if $5k in 3 mos)</div>
                    <div className="text-[22px] font-bold text-[#141414] tabular-nums">
                      {monthlyCardSpend * 3 >= 5000 ? '$500' : '$0'}
                    </div>
                  </div>
                  <div className="bg-white rounded-lg p-3 border border-[#D71E28]/30">
                    <div className="text-[12px] text-[#B31B24] font-semibold">Est. Year-1 Total Value</div>
                    <div className="text-[22px] font-bold text-[#B31B24] tabular-nums">
                      $
                      {(
                        Math.round(monthlyCardSpend * 12 * 0.02) +
                        (monthlyCardSpend * 3 >= 5000 ? 500 : 0)
                      ).toLocaleString()}
                    </div>
                  </div>
                </div>
              </div>

              <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
                {cardApplied ? (
                  <div className="flex items-center gap-2 text-emerald-700 font-semibold text-[14.5px]">
                    <CheckCircle2 className="w-5 h-5" />
                    <span>Pre-qualification request started! Check your email for next steps.</span>
                  </div>
                ) : (
                  <span className="text-[12px] text-[#665E5C]">
                    Subject to credit approval. Employee cards available at no additional cost.
                  </span>
                )}
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => onOpenModal('appointment')}
                    className="border border-[#3B3331] text-[#141414] hover:bg-[#F4F0ED] text-[13.5px] font-semibold px-5 py-2 rounded-full cursor-pointer"
                  >
                    Talk to a Specialist
                  </button>
                  <button
                    type="button"
                    disabled={savingRecord || cardApplied}
                    onClick={async () => {
                      setSavingRecord(true);
                      try {
                        if (user) {
                          const token = await getIdToken();
                          if (token) {
                            await submitBusinessApplication(token, {
                              productType: 'Signify Business Cash® Card',
                              businessName: user.displayName ? `${user.displayName}'s Business` : 'My Business',
                              entityType: 'LLC',
                              contactEmail: user.email || 'owner@business.com',
                              details: { monthlyCardSpend },
                            });
                            onRecordSaved();
                          }
                        }
                      } catch (err) {
                        console.error('Could not save card request:', err);
                      } finally {
                        setSavingRecord(false);
                        setCardApplied(true);
                      }
                    }}
                    className="bg-[#D71E28] hover:bg-[#B31B24] disabled:opacity-70 text-white text-[13.5px] font-semibold px-7 py-2 rounded-full cursor-pointer"
                  >
                    {cardApplied ? 'Application Initiated' : savingRecord ? 'Submitting...' : 'Apply Now'}
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* 3. MERCHANT SERVICES */}
          {activeModal === 'merchant-services' && (
            <div>
              <div className="text-[12.5px] font-semibold text-[#5A469B] mb-1">
                Wells Fargo Merchant Services
              </div>
              <h2 className="text-[26px] sm:text-[30px] font-normal text-[#141414] pr-8">
                Take payments anytime, anywhere
              </h2>
              <p className="text-[14.5px] text-[#3B3331] mt-2">
                Accept contactless cards, mobile wallets, and online invoices with Clover® point-of-sale devices and next-business-day funding into your Wells Fargo business checking account.
              </p>

              <div className="mt-5 grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                {[
                  {
                    id: 'flex' as const,
                    name: 'Clover® Flex',
                    price: '$45/mo',
                    desc: 'Handheld Wi-Fi & LTE terminal for tableside, curbside, or field service payments.',
                  },
                  {
                    id: 'mini' as const,
                    name: 'Clover® Mini',
                    price: '$55/mo',
                    desc: 'Compact countertop POS with built-in receipt printer, barcode scan, and inventory.',
                  },
                  {
                    id: 'duo' as const,
                    name: 'Clover® Station Duo',
                    price: '$115/mo',
                    desc: 'Dual-screen full-service register with customer display, cash drawer, and staff tools.',
                  },
                ].map((hw) => (
                  <button
                    key={hw.id}
                    type="button"
                    onClick={() => setSelectedPos(hw.id)}
                    className={`text-left p-4 rounded-xl border transition-all cursor-pointer ${
                      selectedPos === hw.id
                        ? 'border-[#D71E28] bg-[#FFFDFC] ring-2 ring-[#D71E28]/15'
                        : 'border-[#DDD7D3] hover:border-[#B5AEA9]'
                    }`}
                  >
                    <div className="font-semibold text-[15.5px] text-[#141414]">{hw.name}</div>
                    <div className="text-[18px] font-bold text-[#B31B24] mt-1 tabular-nums">{hw.price}</div>
                    <p className="text-[12.5px] text-[#3B3331] mt-2 leading-snug">{hw.desc}</p>
                  </button>
                ))}
              </div>

              <div className="mt-5 p-4 rounded-xl bg-[#F8F7F6] border border-[#E5E0DC]">
                <div className="flex justify-between items-center mb-2 text-[14px]">
                  <span className="font-semibold text-[#141414]">Estimated Monthly Card Volume</span>
                  <span className="font-bold text-[#141414] tabular-nums">
                    ${monthlyCardSales.toLocaleString()} / mo
                  </span>
                </div>
                <input
                  type="range"
                  min={5000}
                  max={250000}
                  step={2500}
                  value={monthlyCardSales}
                  onChange={(e) => setMonthlyCardSales(Number(e.target.value))}
                  className="w-full accent-[#D71E28] cursor-pointer"
                />
                <div className="mt-3 flex flex-wrap justify-between gap-3 text-[13.5px] text-[#3B3331]">
                  <span>
                    Funding Speed: <strong className="text-emerald-700">Next Business Day</strong>
                  </span>
                  <span>
                    Est. Daily Settlement Deposit:{' '}
                    <strong className="text-[#141414] tabular-nums">
                      ${Math.round(monthlyCardSales / 30).toLocaleString()} / day
                    </strong>
                  </span>
                </div>
              </div>

              <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
                {merchantRequested ? (
                  <div className="flex items-center gap-2 text-emerald-700 font-semibold text-[14px]">
                    <CheckCircle2 className="w-5 h-5" />
                    <span>A Merchant Services Consultant will reach out with custom pricing.</span>
                  </div>
                ) : (
                  <span className="text-[12px] text-[#665E5C]">
                    24/7 U.S.-based merchant support included.
                  </span>
                )}
                <button
                  type="button"
                  disabled={savingRecord || merchantRequested}
                  onClick={async () => {
                    setSavingRecord(true);
                    try {
                      if (user) {
                        const token = await getIdToken();
                        if (token) {
                          await submitBusinessApplication(token, {
                            productType: `Merchant Services (${selectedPos.toUpperCase()})`,
                            businessName: user.displayName ? `${user.displayName}'s Business` : 'My Business',
                            entityType: 'LLC',
                            contactEmail: user.email || 'owner@business.com',
                            details: { selectedPos, monthlyCardSales },
                          });
                          onRecordSaved();
                        }
                      }
                    } catch (err) {
                      console.error('Could not save merchant quote:', err);
                    } finally {
                      setSavingRecord(false);
                      setMerchantRequested(true);
                    }
                  }}
                  className="bg-[#D71E28] hover:bg-[#B31B24] disabled:opacity-70 text-white text-[14px] font-semibold px-7 py-2.5 rounded-full cursor-pointer"
                >
                  {merchantRequested ? 'Consultation Requested' : savingRecord ? 'Submitting...' : 'Request Custom Rate Quote'}
                </button>
              </div>
            </div>
          )}

          {/* 4. BUSINESS LINES & LOANS */}
          {activeModal === 'lines-loans' && (
            <div>
              <div className="text-[12.5px] font-semibold text-[#5A469B] mb-1">
                Business Credit & Financing
              </div>
              <h2 className="text-[26px] sm:text-[30px] font-normal text-[#141414] pr-8">
                Funding for your business
              </h2>
              <p className="text-[14.5px] text-[#3B3331] mt-2">
                Explore revolving lines of credit, SBA 7(a) & 504 loans, and commercial real estate financing tailored to your growth stage.
              </p>

              <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="p-4 rounded-xl border border-[#DDD7D3]">
                  <div className="font-semibold text-[#141414]">BusinessLine® Line of Credit</div>
                  <div className="text-[13px] text-[#5A469B] font-semibold mt-0.5">$10,000 – $150,000 · Unsecured</div>
                  <p className="text-[12.5px] text-[#3B3331] mt-1.5">
                    Revolving working capital with no collateral required for established small businesses.
                  </p>
                </div>
                <div className="p-4 rounded-xl border border-[#DDD7D3]">
                  <div className="font-semibold text-[#141414]">SBA 7(a) & 504 Business Loans</div>
                  <div className="text-[13px] text-[#5A469B] font-semibold mt-0.5">Up to $5,000,000 · Long Terms</div>
                  <p className="text-[12.5px] text-[#3B3331] mt-1.5">
                    Finance equipment, business acquisitions, or owner-occupied real estate with lower down payments.
                  </p>
                </div>
              </div>

              {/* Interactive Loan Calculator */}
              <div className="mt-5 p-5 rounded-xl bg-[#F8F7F6] border border-[#E5E0DC]">
                <div className="font-semibold text-[15px] text-[#141414] mb-4 flex items-center gap-2">
                  <Calculator className="w-4 h-4 text-[#D71E28]" />
                  <span>Business Financing Payment Estimator</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-[12px] text-[#665E5C] mb-1">
                      Loan Amount: <strong className="text-[#141414]">${loanAmount.toLocaleString()}</strong>
                    </label>
                    <input
                      type="range"
                      min={10000}
                      max={500000}
                      step={5000}
                      value={loanAmount}
                      onChange={(e) => setLoanAmount(Number(e.target.value))}
                      className="w-full accent-[#D71E28]"
                    />
                  </div>
                  <div>
                    <label className="block text-[12px] text-[#665E5C] mb-1">Term Length</label>
                    <select
                      value={loanTermMonths}
                      onChange={(e) => setLoanTermMonths(Number(e.target.value))}
                      className="w-full px-3 py-1.5 text-[13.5px] border border-[#C7C2BF] rounded-lg bg-white"
                    >
                      <option value={24}>24 months (2 yrs)</option>
                      <option value={36}>36 months (3 yrs)</option>
                      <option value={60}>60 months (5 yrs)</option>
                      <option value={84}>84 months (7 yrs)</option>
                      <option value={120}>120 months (10 yrs)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[12px] text-[#665E5C] mb-1">Est. Interest Rate (%)</label>
                    <input
                      type="number"
                      step="0.25"
                      min="4"
                      max="18"
                      value={loanApr}
                      onChange={(e) => setLoanApr(Number(e.target.value))}
                      className="w-full px-3 py-1.5 text-[13.5px] border border-[#C7C2BF] rounded-lg bg-white tabular-nums"
                    />
                  </div>
                </div>

                <div className="mt-4 pt-4 border-t border-[#E0DAD6] flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <div className="text-[12px] text-[#665E5C]">Estimated Monthly Payment</div>
                    <div className="text-[28px] font-bold text-[#141414] tabular-nums">
                      ${Math.round(estMonthlyPayment).toLocaleString()}
                      <span className="text-[14px] font-normal text-[#665E5C]"> / mo</span>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-[12px] text-[#665E5C]">Total Est. Interest</div>
                    <div className="text-[18px] font-semibold text-[#3B3331] tabular-nums">
                      ${Math.round(estMonthlyPayment * loanTermMonths - loanAmount).toLocaleString()}
                    </div>
                  </div>
                </div>
              </div>

              <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
                {loanApplied ? (
                  <span className="inline-flex items-center gap-2 text-emerald-700 font-semibold text-[14px]">
                    <CheckCircle2 className="w-5 h-5" />
                    Financing inquiry received! A Wells Fargo lending specialist will contact you.
                  </span>
                ) : (
                  <span className="text-[12px] text-[#665E5C]">
                    Estimates are for illustrative purposes only.
                  </span>
                )}
                <button
                  type="button"
                  disabled={savingRecord || loanApplied}
                  onClick={async () => {
                    setSavingRecord(true);
                    try {
                      if (user) {
                        const token = await getIdToken();
                        if (token) {
                          await submitBusinessApplication(token, {
                            productType: 'Business Lines & Loans Inquiry',
                            businessName: user.displayName ? `${user.displayName}'s Business` : 'My Business',
                            entityType: 'LLC',
                            contactEmail: user.email || 'owner@business.com',
                            details: { loanAmount, loanTermMonths, loanApr },
                          });
                          onRecordSaved();
                        }
                      }
                    } catch (err) {
                      console.error('Could not save financing inquiry:', err);
                    } finally {
                      setSavingRecord(false);
                      setLoanApplied(true);
                    }
                  }}
                  className="bg-[#D71E28] hover:bg-[#B31B24] disabled:opacity-70 text-white text-[14px] font-semibold px-7 py-2.5 rounded-full cursor-pointer"
                >
                  {loanApplied ? 'Inquiry Submitted' : savingRecord ? 'Submitting...' : 'Check Financing Eligibility'}
                </button>
              </div>
            </div>
          )}

          {/* 5. SAVINGS & CDS */}
          {activeModal === 'savings-cds' && (
            <div>
              <div className="text-[12.5px] font-semibold text-[#5A469B] mb-1">
                Business Savings & Time Accounts
              </div>
              <h2 className="text-[26px] sm:text-[30px] font-normal text-[#141414] pr-8">
                Grow your business cash reserves
              </h2>
              <div className="mt-5 grid grid-cols-1 sm:grid-cols-3 gap-3">
                {[
                  { id: 'market' as const, name: 'Business Market Rate Savings', apy: '2.50% APY', note: 'Liquid everyday reserves' },
                  { id: 'platinum' as const, name: 'Business Platinum Savings', apy: '3.75% APY', note: 'Promo relationship tier' },
                  { id: 'cd' as const, name: 'Business 6-Month CD', apy: '4.35% APY', note: 'Fixed guaranteed yield' },
                ].map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setSavingsTier(s.id)}
                    className={`p-4 rounded-xl border text-left cursor-pointer ${
                      savingsTier === s.id
                        ? 'border-[#D71E28] bg-[#FFFDFC] ring-2 ring-[#D71E28]/15'
                        : 'border-[#DDD7D3]'
                    }`}
                  >
                    <div className="text-[14.5px] font-semibold text-[#141414]">{s.name}</div>
                    <div className="text-[22px] font-bold text-[#B31B24] mt-1 tabular-nums">{s.apy}</div>
                    <div className="text-[12px] text-[#665E5C] mt-1">{s.note}</div>
                  </button>
                ))}
              </div>
              <div className="mt-5 p-5 rounded-xl bg-[#F8F7F6] border border-[#E5E0DC]">
                <div className="flex justify-between text-[14px] mb-2">
                  <span>Reserve Deposit Amount</span>
                  <strong className="tabular-nums">${depositAmount.toLocaleString()}</strong>
                </div>
                <input
                  type="range"
                  min={5000}
                  max={500000}
                  step={5000}
                  value={depositAmount}
                  onChange={(e) => setDepositAmount(Number(e.target.value))}
                  className="w-full accent-[#D71E28]"
                />
                <div className="mt-4 flex justify-between items-center">
                  <span className="text-[13.5px] text-[#3B3331]">Estimated 12-Month Interest Earned</span>
                  <span className="text-[26px] font-bold text-emerald-700 tabular-nums">
                    +${Math.round(estAnnualInterest).toLocaleString()}
                  </span>
                </div>
              </div>
              <div className="mt-6 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => onOpenModal('appointment')}
                  className="bg-[#D71E28] hover:bg-[#B31B24] text-white text-[14px] font-semibold px-7 py-2.5 rounded-full cursor-pointer"
                >
                  Open with a Business Banker
                </button>
              </div>
            </div>
          )}

          {/* 6. PAYROLL SERVICES */}
          {activeModal === 'payroll' && (
            <div>
              <div className="text-[12.5px] font-semibold text-[#5A469B] mb-1">
                Wells Fargo Payroll Services
              </div>
              <h2 className="text-[26px] sm:text-[30px] font-normal text-[#141414] pr-8">
                Helping you meet your payroll and HR needs
              </h2>
              <p className="text-[14.5px] text-[#3B3331] mt-2">
                Automated payroll runs, W-2/1099 tax filings, direct deposit, and integrated HR compliance — connected directly to your Wells Fargo business checking account.
              </p>

              <div className="mt-5 grid grid-cols-1 sm:grid-cols-3 gap-3">
                {[
                  { id: 'essential' as const, name: 'Essential Payroll', base: '$49 + $6/emp', desc: 'Direct deposit, tax filing, W-2 & 1099' },
                  { id: 'complete' as const, name: 'Complete Payroll + HR', base: '$79 + $8/emp', desc: 'Adds onboarding, HR templates & state compliance' },
                  { id: 'hrpro' as const, name: 'HR Pro & Benefits', base: '$129 + $11/emp', desc: 'Dedicated HR advisor, time tracking & benefits sync' },
                ].map((plan) => (
                  <button
                    key={plan.id}
                    type="button"
                    onClick={() => setPayrollPlan(plan.id)}
                    className={`p-4 rounded-xl border text-left cursor-pointer ${
                      payrollPlan === plan.id
                        ? 'border-[#D71E28] bg-[#FFFDFC] ring-2 ring-[#D71E28]/15'
                        : 'border-[#DDD7D3]'
                    }`}
                  >
                    <div className="font-semibold text-[15px] text-[#141414]">{plan.name}</div>
                    <div className="text-[15px] font-bold text-[#B31B24] mt-1 tabular-nums">{plan.base}</div>
                    <p className="text-[12px] text-[#3B3331] mt-1.5">{plan.desc}</p>
                  </button>
                ))}
              </div>

              <div className="mt-5 p-5 rounded-xl bg-[#F8F7F6] border border-[#E5E0DC]">
                <div className="flex justify-between items-center text-[14px] mb-2">
                  <span className="inline-flex items-center gap-2 font-semibold text-[#141414]">
                    <Users className="w-4 h-4 text-[#D71E28]" />
                    Team Size (W-2 & 1099)
                  </span>
                  <span className="font-bold tabular-nums">{employeeCount} team members</span>
                </div>
                <input
                  type="range"
                  min={1}
                  max={100}
                  value={employeeCount}
                  onChange={(e) => setEmployeeCount(Number(e.target.value))}
                  className="w-full accent-[#D71E28]"
                />
                <div className="mt-3 flex justify-between items-baseline">
                  <span className="text-[13.5px] text-[#3B3331]">Estimated Monthly Payroll Platform Cost</span>
                  <span className="text-[26px] font-bold text-[#141414] tabular-nums">
                    ${estPayrollMonthly}
                    <span className="text-[13px] font-normal text-[#665E5C]"> / mo</span>
                  </span>
                </div>
              </div>

              <div className="mt-6 flex items-center justify-between flex-wrap gap-3">
                {payrollQuoteSent ? (
                  <span className="inline-flex items-center gap-2 text-emerald-700 font-semibold text-[14px]">
                    <CheckCircle2 className="w-5 h-5" />
                    Payroll specialist callback scheduled!
                  </span>
                ) : (
                  <span className="text-[12px] text-[#665E5C]">First 2 months promotional discount available for Wells Fargo Business Checking clients.</span>
                )}
                <button
                  type="button"
                  disabled={savingRecord || payrollQuoteSent}
                  onClick={async () => {
                    setSavingRecord(true);
                    try {
                      if (user) {
                        const token = await getIdToken();
                        if (token) {
                          await submitBusinessApplication(token, {
                            productType: `Payroll Services (${payrollPlan})`,
                            businessName: user.displayName ? `${user.displayName}'s Business` : 'My Business',
                            entityType: 'LLC',
                            contactEmail: user.email || 'owner@business.com',
                            details: { payrollPlan, employeeCount, estPayrollMonthly },
                          });
                          onRecordSaved();
                        }
                      }
                    } catch (err) {
                      console.error('Could not save payroll request:', err);
                    } finally {
                      setSavingRecord(false);
                      setPayrollQuoteSent(true);
                    }
                  }}
                  className="bg-[#D71E28] hover:bg-[#B31B24] disabled:opacity-70 text-white text-[14px] font-semibold px-7 py-2.5 rounded-full cursor-pointer"
                >
                  {payrollQuoteSent ? 'Demo Requested' : savingRecord ? 'Submitting...' : 'Request Payroll Demo'}
                </button>
              </div>
            </div>
          )}

          {/* 7. BUSINESS PRODUCT SELECTOR WIZARD */}
          {activeModal === 'product-selector' && (
            <div>
              <div className="text-[12.5px] font-semibold text-[#5A469B] mb-1">
                Wells Fargo Business Product Selector
              </div>
              <h2 className="text-[26px] sm:text-[30px] font-normal text-[#141414] pr-8">
                Find tailored products for your business
              </h2>

              {/* Progress indicator */}
              <div className="mt-4 flex items-center gap-2">
                {[1, 2, 3, 4].map((step) => (
                  <div
                    key={step}
                    className={`h-1.5 flex-1 rounded-full ${
                      selectorStep >= step ? 'bg-[#D71E28]' : 'bg-[#E5E0DC]'
                    }`}
                  />
                ))}
              </div>

              {selectorStep === 1 && (
                <div className="mt-6">
                  <h3 className="text-[18px] font-semibold text-[#141414] mb-3">
                    1. Which best describes your business stage?
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    {[
                      { id: 'starting' as const, label: 'Just starting out', sub: 'Under 1 year in operation' },
                      { id: 'growing' as const, label: 'Growing business', sub: '1 to 3 years in operation' },
                      { id: 'established' as const, label: 'Established company', sub: '3+ years with steady volume' },
                    ].map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setStage(opt.id)}
                        className={`p-4 rounded-xl border text-left cursor-pointer ${
                          stage === opt.id ? 'border-[#D71E28] bg-[#FFFDFC] ring-2 ring-[#D71E28]/15' : 'border-[#DDD7D3]'
                        }`}
                      >
                        <div className="font-semibold text-[#141414]">{opt.label}</div>
                        <div className="text-[12.5px] text-[#665E5C] mt-1">{opt.sub}</div>
                      </button>
                    ))}
                  </div>
                  <div className="mt-6 flex justify-end">
                    <button
                      type="button"
                      onClick={() => setSelectorStep(2)}
                      className="bg-[#D71E28] hover:bg-[#B31B24] text-white text-[14px] font-semibold px-7 py-2.5 rounded-full cursor-pointer inline-flex items-center gap-1"
                    >
                      Continue <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              )}

              {selectorStep === 2 && (
                <div className="mt-6">
                  <h3 className="text-[18px] font-semibold text-[#141414] mb-3">
                    2. What is your estimated annual gross revenue?
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {[
                      { id: 'under100k' as const, label: 'Under $100,000' },
                      { id: '100k-500k' as const, label: '$100,000 – $500,000' },
                      { id: '500k-2m' as const, label: '$500,000 – $2,000,000' },
                      { id: 'over2m' as const, label: 'Over $2,000,000' },
                    ].map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setRevenue(opt.id)}
                        className={`p-4 rounded-xl border text-left font-semibold cursor-pointer ${
                          revenue === opt.id ? 'border-[#D71E28] bg-[#FFFDFC] ring-2 ring-[#D71E28]/15' : 'border-[#DDD7D3]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                  <div className="mt-6 flex justify-between">
                    <button
                      type="button"
                      onClick={() => setSelectorStep(1)}
                      className="text-[14px] text-[#3B3331] inline-flex items-center gap-1 cursor-pointer"
                    >
                      <ChevronLeft className="w-4 h-4" /> Back
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectorStep(3)}
                      className="bg-[#D71E28] hover:bg-[#B31B24] text-white text-[14px] font-semibold px-7 py-2.5 rounded-full cursor-pointer inline-flex items-center gap-1"
                    >
                      Continue <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              )}

              {selectorStep === 3 && (
                <div className="mt-6">
                  <h3 className="text-[18px] font-semibold text-[#141414] mb-3">
                    3. Select your top priorities right now
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {[
                      { id: 'checking', label: 'Everyday business checking & $825 bonus' },
                      { id: 'credit-card', label: 'Unlimited 2% business cash rewards card' },
                      { id: 'merchant', label: 'Accepting card & mobile customer payments' },
                      { id: 'funding', label: 'Line of credit or SBA growth financing' },
                      { id: 'payroll', label: 'Automated payroll & tax filing' },
                    ].map((p) => {
                      const active = priorities.includes(p.id);
                      return (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => togglePriority(p.id)}
                          className={`p-3.5 rounded-xl border text-left text-[14px] font-medium flex items-center justify-between cursor-pointer ${
                            active ? 'border-[#D71E28] bg-[#FFFDFC]' : 'border-[#DDD7D3]'
                          }`}
                        >
                          <span>{p.label}</span>
                          <CheckCircle2
                            className={`w-5 h-5 shrink-0 ${active ? 'text-[#D71E28]' : 'text-[#D8D3CF]'}`}
                          />
                        </button>
                      );
                    })}
                  </div>
                  <div className="mt-6 flex justify-between">
                    <button
                      type="button"
                      onClick={() => setSelectorStep(2)}
                      className="text-[14px] text-[#3B3331] inline-flex items-center gap-1 cursor-pointer"
                    >
                      <ChevronLeft className="w-4 h-4" /> Back
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectorStep(4)}
                      className="bg-[#D71E28] hover:bg-[#B31B24] text-white text-[14px] font-semibold px-7 py-2.5 rounded-full cursor-pointer"
                    >
                      See My Recommendations
                    </button>
                  </div>
                </div>
              )}

              {selectorStep === 4 && (
                <div className="mt-6">
                  <div className="text-[14px] font-semibold text-emerald-700 mb-3">
                    Recommended Wells Fargo Business Suite for your profile
                  </div>
                  <div className="space-y-3">
                    <div className="p-4 rounded-xl border border-[#DDD7D3] flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <div className="font-semibold text-[#141414]">
                          {revenue === 'under100k'
                            ? 'Initiate Business Checking® ($400 Bonus)'
                            : revenue === 'over2m'
                            ? 'Optimize Business Checking® ($825 Bonus)'
                            : 'Navigate Business Checking® ($825 Bonus)'}
                        </div>
                        <p className="text-[13px] text-[#3B3331]">
                          Matched to your revenue tier with waivable monthly service fees and Zelle® for Business.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onOpenModal('checking-bonus')}
                        className="text-[13.5px] font-semibold text-[#5A469B] hover:underline cursor-pointer"
                      >
                        Explore ›
                      </button>
                    </div>

                    {priorities.includes('credit-card') && (
                      <div className="p-4 rounded-xl border border-[#DDD7D3] flex flex-wrap items-center justify-between gap-3">
                        <div>
                          <div className="font-semibold text-[#141414]">Signify Business Cash® Card</div>
                          <p className="text-[13px] text-[#3B3331]">
                            Unlimited 2% cash rewards + $500 cash rewards bonus and $0 annual fee.
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => onOpenModal('credit-card')}
                          className="text-[13.5px] font-semibold text-[#5A469B] hover:underline cursor-pointer"
                        >
                          Estimate rewards ›
                        </button>
                      </div>
                    )}

                    {priorities.includes('merchant') && (
                      <div className="p-4 rounded-xl border border-[#DDD7D3] flex flex-wrap items-center justify-between gap-3">
                        <div>
                          <div className="font-semibold text-[#141414]">Merchant Services with Clover®</div>
                          <p className="text-[13px] text-[#3B3331]">
                            Accept cards & mobile wallets with next-business-day funding.
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => onOpenModal('merchant-services')}
                          className="text-[13.5px] font-semibold text-[#5A469B] hover:underline cursor-pointer"
                        >
                          View hardware ›
                        </button>
                      </div>
                    )}

                    {priorities.includes('funding') && (
                      <div className="p-4 rounded-xl border border-[#DDD7D3] flex flex-wrap items-center justify-between gap-3">
                        <div>
                          <div className="font-semibold text-[#141414]">BusinessLine® Line of Credit</div>
                          <p className="text-[13px] text-[#3B3331]">
                            Flexible working capital from $10,000 to $150,000 for inventory and expansion.
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => onOpenModal('lines-loans')}
                          className="text-[13.5px] font-semibold text-[#5A469B] hover:underline cursor-pointer"
                        >
                          Calculate payments ›
                        </button>
                      </div>
                    )}

                    {priorities.includes('payroll') && (
                      <div className="p-4 rounded-xl border border-[#DDD7D3] flex flex-wrap items-center justify-between gap-3">
                        <div>
                          <div className="font-semibold text-[#141414]">Wells Fargo Payroll Services</div>
                          <p className="text-[13px] text-[#3B3331]">
                            Automated tax filings, direct deposit, and HR support.
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => onOpenModal('payroll')}
                          className="text-[13.5px] font-semibold text-[#5A469B] hover:underline cursor-pointer"
                        >
                          Estimate cost ›
                        </button>
                      </div>
                    )}
                  </div>

                  <div className="mt-6 flex justify-between items-center">
                    <button
                      type="button"
                      onClick={() => setSelectorStep(1)}
                      className="text-[13.5px] font-semibold text-[#5A469B] hover:underline cursor-pointer"
                    >
                      Start over
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenModal('appointment')}
                      className="bg-[#D71E28] hover:bg-[#B31B24] text-white text-[14px] font-semibold px-7 py-2.5 rounded-full cursor-pointer"
                    >
                      Review with a Banker
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* 8. PREPARE BEFORE YOU APPLY DOCUMENT CHECKLIST */}
          {activeModal === 'prepare-apply' && (
            <div>
              <div className="text-[12.5px] font-semibold text-[#5A469B] mb-1">
                Account Opening Readiness
              </div>
              <h2 className="text-[26px] sm:text-[30px] font-normal text-[#141414] pr-8">
                Prepare before you apply
              </h2>
              <p className="text-[14.5px] text-[#3B3331] mt-2">
                Select your business entity type and check off each document as you gather it.
              </p>

              <div className="mt-5 flex flex-wrap gap-2">
                {Object.entries(ENTITY_DOCUMENTS).map(([key, item]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setEntityKey(key)}
                    className={`px-4 py-2 rounded-full text-[13px] font-semibold transition-colors cursor-pointer ${
                      entityKey === key
                        ? 'bg-[#141414] text-white'
                        : 'bg-[#F4F0ED] text-[#3B3331] hover:bg-[#E7E1DD]'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              <div className="mt-5 p-4 rounded-xl bg-[#F8F7F6] border border-[#E5E0DC]">
                <div className="flex items-center justify-between text-[13.5px] mb-2">
                  <span className="font-semibold text-[#141414]">{currentEntity.label}</span>
                  <span className="text-[#5A469B] font-semibold tabular-nums">
                    {completedCount} of {currentEntity.docs.length} ready
                  </span>
                </div>
                <div className="w-full h-2 bg-[#E5E0DC] rounded-full overflow-hidden">
                  <div
                    className="h-full bg-[#D71E28] transition-all duration-200"
                    style={{ width: `${(completedCount / currentEntity.docs.length) * 100}%` }}
                  />
                </div>
              </div>

              <div className="mt-4 space-y-2.5">
                {currentEntity.docs.map((doc) => {
                  const checked = !!checkedDocs[doc.id];
                  return (
                    <label
                      key={doc.id}
                      className={`flex items-start gap-3 p-3.5 rounded-xl border cursor-pointer transition-colors ${
                        checked ? 'bg-emerald-50/50 border-emerald-300' : 'border-[#E5E0DC] hover:bg-[#FAF8F7]'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={(e) =>
                          setCheckedDocs((prev) => ({ ...prev, [doc.id]: e.target.checked }))
                        }
                        className="mt-1 w-4 h-4 accent-[#D71E28]"
                      />
                      <div>
                        <div className="text-[14.5px] font-semibold text-[#141414]">
                          {doc.title}{' '}
                          <span className="text-[12px] font-normal text-[#665E5C]">
                            · {doc.required ? 'Required' : 'If applicable'}
                          </span>
                        </div>
                        <p className="text-[13px] text-[#3B3331] mt-0.5">{doc.detail}</p>
                      </div>
                    </label>
                  );
                })}
              </div>

              <div className="mt-6 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => onOpenModal('checking-bonus')}
                  className="bg-[#D71E28] hover:bg-[#B31B24] text-white text-[14px] font-semibold px-7 py-2.5 rounded-full cursor-pointer"
                >
                  Apply for Business Checking
                </button>
              </div>
            </div>
          )}

          {/* 9. PROTECT YOUR BUSINESS (IP ARTICLE) */}
          {activeModal === 'protect-business' && (
            <div>
              <div className="text-[12.5px] font-semibold text-[#5A469B] mb-1">
                Business Resources · Legal & Brand Protection
              </div>
              <h2 className="text-[26px] sm:text-[30px] font-normal text-[#141414] pr-8">
                Help protect your business: Trademarks, copyrights, and patents
              </h2>
              <p className="text-[14.5px] text-[#3B3331] mt-3 leading-relaxed">
                Intellectual property (IP) is often one of a growing company&apos;s most valuable assets. Understanding which protection matches each element of your business prevents costly disputes as you expand.
              </p>

              <div className="mt-5 grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="p-4 rounded-xl bg-[#FAF8F7] border border-[#E5E0DC]">
                  <h3 className="text-[16px] font-semibold text-[#141414]">Trademarks (™ / ®)</h3>
                  <p className="text-[13px] text-[#3B3331] mt-1.5 leading-relaxed">
                    Protects brand names, logos, slogans, and product packaging that distinguish your business in commerce. Registered via the USPTO.
                  </p>
                </div>
                <div className="p-4 rounded-xl bg-[#FAF8F7] border border-[#E5E0DC]">
                  <h3 className="text-[16px] font-semibold text-[#141414]">Copyrights (©)</h3>
                  <p className="text-[13px] text-[#3B3331] mt-1.5 leading-relaxed">
                    Safeguards original creative works — website copy, product photography, marketing videos, software code, and training manuals.
                  </p>
                </div>
                <div className="p-4 rounded-xl bg-[#FAF8F7] border border-[#E5E0DC]">
                  <h3 className="text-[16px] font-semibold text-[#141414]">Patents</h3>
                  <p className="text-[13px] text-[#3B3331] mt-1.5 leading-relaxed">
                    Grants exclusive rights to inventions, novel manufacturing processes, or distinctive product designs (utility & design patents).
                  </p>
                </div>
              </div>

              <div className="mt-5 p-4 rounded-xl border border-[#E5E0DC] text-[13.5px] text-[#3B3331] space-y-2">
                <div className="font-semibold text-[#141414]">Recommended Action Steps for Small Business Owners</div>
                <p>1. Search the USPTO database before printing signage or registering domain names.</p>
                <p>2. Include IP ownership clauses in contractor and agency agreements so commissioned designs belong to your company.</p>
                <p>3. Monitor renewals — federal trademarks require maintenance filings between years 5 and 6.</p>
              </div>

              <div className="mt-6 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => onOpenModal('business-resources')}
                  className="border border-[#3B3331] text-[#141414] text-[13.5px] font-semibold px-6 py-2 rounded-full cursor-pointer"
                >
                  More Business Articles
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="bg-[#D71E28] text-white text-[13.5px] font-semibold px-6 py-2 rounded-full cursor-pointer"
                >
                  Close Article
                </button>
              </div>
            </div>
          )}

          {/* 10. BUSINESS RESOURCES HUB */}
          {activeModal === 'business-resources' && (
            <div>
              <div className="text-[12.5px] font-semibold text-[#5A469B] mb-1">
                Small Business Resource Center
              </div>
              <h2 className="text-[26px] sm:text-[30px] font-normal text-[#141414] pr-8">
                Get the right resources for right now
              </h2>

              <div className="mt-4 flex flex-wrap gap-2">
                {[
                  { id: 'all' as const, label: 'All Guides' },
                  { id: 'cashflow' as const, label: 'Cash Flow & Credit' },
                  { id: 'startup' as const, label: 'Starting Up' },
                  { id: 'security' as const, label: 'Security & IP' },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setResourceFilter(tab.id)}
                    className={`px-4 py-1.5 rounded-full text-[13px] font-semibold cursor-pointer ${
                      resourceFilter === tab.id ? 'bg-[#141414] text-white' : 'bg-[#F4F0ED] text-[#3B3331]'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
                {resourcesList
                  .filter((r) => resourceFilter === 'all' || r.cat === resourceFilter)
                  .map((r) => (
                    <div
                      key={r.title}
                      className="p-4 rounded-xl border border-[#E5E0DC] hover:border-[#5A469B]/40 flex flex-col justify-between"
                    >
                      <div>
                        <div className="text-[12px] text-[#665E5C]">{r.readTime}</div>
                        <h3 className="text-[15.5px] font-semibold text-[#141414] mt-1">{r.title}</h3>
                        <p className="text-[13px] text-[#3B3331] mt-1.5">{r.summary}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => (r.action ? r.action() : onOpenModal('prepare-apply'))}
                        className="mt-3 text-left text-[13px] font-semibold text-[#5A469B] hover:underline cursor-pointer"
                      >
                        Open guide ›
                      </button>
                    </div>
                  ))}
              </div>
            </div>
          )}

          {/* 11. BRANCH & ATM LOCATOR */}
          {activeModal === 'locations' && (
            <div>
              <h2 className="text-[26px] font-normal text-[#141414] pr-8">
                Find a Wells Fargo Branch or ATM
              </h2>
              <div className="relative mt-4">
                <Search className="w-4 h-4 text-[#665E5C] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={locQuery}
                  onChange={(e) => setLocQuery(e.target.value)}
                  placeholder="Search by city, state, or ZIP (e.g., San Francisco, New York, Austin, 28202)"
                  className="w-full pl-10 pr-4 py-2.5 text-[14.5px] border border-[#C7C2BF] rounded-lg"
                />
              </div>
              <div className="mt-4 space-y-3">
                {filteredBranches.map((b) => (
                  <div
                    key={b.id}
                    className="p-4 rounded-xl border border-[#E5E0DC] flex flex-wrap items-start justify-between gap-4"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <MapPin className="w-4 h-4 text-[#D71E28] shrink-0" />
                        <span className="font-semibold text-[#141414]">{b.name}</span>
                        <span className="text-[12px] text-[#665E5C] tabular-nums">· {b.distance}</span>
                      </div>
                      <div className="text-[13.5px] text-[#3B3331] mt-1">
                        {b.address}, {b.city}, {b.state} {b.zip} · {b.phone}
                      </div>
                      <div className="text-[12.5px] text-[#665E5C] mt-1">{b.hours}</div>
                      <div className="text-[12px] text-[#5A469B] mt-1.5">
                        {b.services.join(' · ')}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onOpenModal('appointment')}
                      className="border border-[#3B3331] hover:bg-[#F4F0ED] text-[#141414] text-[13px] font-semibold px-4 py-1.5 rounded-full cursor-pointer whitespace-nowrap"
                    >
                      Schedule Visit
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 12. MAKE AN APPOINTMENT */}
          {activeModal === 'appointment' && (
            <div>
              <h2 className="text-[26px] font-normal text-[#141414] pr-8">
                Schedule a Business Banker Appointment
              </h2>
              <p className="text-[14px] text-[#3B3331] mt-1">
                Meet in a branch, by phone, or via video with a dedicated Wells Fargo Small Business Banker.
              </p>

              {apptDone ? (
                <div className="mt-6 p-6 rounded-xl bg-[#F8F7F6] text-center">
                  <CheckCircle2 className="w-10 h-10 text-emerald-700 mx-auto mb-2" />
                  <h3 className="text-[20px] font-semibold text-[#141414]">Appointment Confirmed</h3>
                  <p className="text-[14px] text-[#3B3331] mt-1">
                    {apptForm.mode} on <strong>{apptForm.date}</strong> at <strong>{apptForm.time}</strong> for{' '}
                    <strong>{apptForm.topic}</strong>.
                  </p>
                  <button
                    type="button"
                    onClick={onClose}
                    className="mt-5 bg-[#D71E28] text-white text-[14px] font-semibold px-7 py-2 rounded-full cursor-pointer"
                  >
                    Done
                  </button>
                </div>
              ) : (
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    setSavingRecord(true);
                    try {
                      if (user) {
                        const token = await getIdToken();
                        if (token) {
                          await submitAppointment(token, {
                            contactName: apptForm.name,
                            businessName: apptForm.business,
                            contactEmail: apptForm.email,
                            topic: apptForm.topic,
                            meetingMode: apptForm.mode,
                            preferredDate: apptForm.date,
                            preferredTime: apptForm.time,
                          });
                          onRecordSaved();
                        }
                      }
                    } catch (err) {
                      console.error('Could not save appointment:', err);
                    } finally {
                      setSavingRecord(false);
                      setApptDone(true);
                    }
                  }}
                  className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-4"
                >
                  <div>
                    <label className="block text-[12.5px] font-semibold mb-1">Full Name</label>
                    <input
                      required
                      type="text"
                      value={apptForm.name}
                      onChange={(e) => setApptForm({ ...apptForm, name: e.target.value })}
                      placeholder="Jordan Rivera"
                      className="w-full px-3 py-2 text-[14px] border border-[#C7C2BF] rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-[12.5px] font-semibold mb-1">Business Name</label>
                    <input
                      required
                      type="text"
                      value={apptForm.business}
                      onChange={(e) => setApptForm({ ...apptForm, business: e.target.value })}
                      placeholder="Rivera Design Studio LLC"
                      className="w-full px-3 py-2 text-[14px] border border-[#C7C2BF] rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-[12.5px] font-semibold mb-1">Email</label>
                    <input
                      required
                      type="email"
                      value={apptForm.email}
                      onChange={(e) => setApptForm({ ...apptForm, email: e.target.value })}
                      placeholder="jordan@riveradesign.com"
                      className="w-full px-3 py-2 text-[14px] border border-[#C7C2BF] rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-[12.5px] font-semibold mb-1">Meeting Format</label>
                    <select
                      value={apptForm.mode}
                      onChange={(e) => setApptForm({ ...apptForm, mode: e.target.value })}
                      className="w-full px-3 py-2 text-[14px] border border-[#C7C2BF] rounded-lg bg-white"
                    >
                      <option>In-branch visit</option>
                      <option>Phone consultation</option>
                      <option>Video meeting</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[12.5px] font-semibold mb-1">Date</label>
                    <input
                      type="date"
                      value={apptForm.date}
                      onChange={(e) => setApptForm({ ...apptForm, date: e.target.value })}
                      className="w-full px-3 py-2 text-[14px] border border-[#C7C2BF] rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-[12.5px] font-semibold mb-1">Time</label>
                    <select
                      value={apptForm.time}
                      onChange={(e) => setApptForm({ ...apptForm, time: e.target.value })}
                      className="w-full px-3 py-2 text-[14px] border border-[#C7C2BF] rounded-lg bg-white"
                    >
                      <option>9:30 AM</option>
                      <option>10:30 AM</option>
                      <option>1:00 PM</option>
                      <option>3:00 PM</option>
                    </select>
                  </div>
                  <div className="sm:col-span-2 flex justify-end pt-2">
                    <button
                      type="submit"
                      className="bg-[#D71E28] hover:bg-[#B31B24] text-white text-[14px] font-semibold px-8 py-2.5 rounded-full cursor-pointer"
                    >
                      Book Appointment
                    </button>
                  </div>
                </form>
              )}
            </div>
          )}

          {/* 13. HELP CENTER */}
          {activeModal === 'help' && (
            <div>
              <h2 className="text-[26px] font-normal text-[#141414] pr-8">
                Business Banking Help Center
              </h2>
              <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="p-4 rounded-xl bg-[#FAF8F7] border border-[#E5E0DC]">
                  <div className="flex items-center gap-2 font-semibold text-[#141414]">
                    <Phone className="w-4 h-4 text-[#D71E28]" />
                    <span>National Business Banking</span>
                  </div>
                  <div className="text-[18px] font-bold text-[#5A469B] mt-1 tabular-nums">1-800-225-5935</div>
                  <div className="text-[12.5px] text-[#665E5C]">Available 24/7 for checking, cards, and wires</div>
                </div>
                <div className="p-4 rounded-xl bg-[#FAF8F7] border border-[#E5E0DC]">
                  <div className="flex items-center gap-2 font-semibold text-[#141414]">
                    <Building2 className="w-4 h-4 text-[#D71E28]" />
                    <span>Merchant Services Support</span>
                  </div>
                  <div className="text-[18px] font-bold text-[#5A469B] mt-1 tabular-nums">1-800-451-5817</div>
                  <div className="text-[12.5px] text-[#665E5C]">Clover® POS troubleshooting & settlements</div>
                </div>
              </div>
              <div className="mt-5 space-y-3 text-[13.5px]">
                <div className="p-3.5 rounded-lg border border-[#E5E0DC]">
                  <div className="font-semibold text-[#141414]">How do I qualify for the $825 business checking bonus?</div>
                  <p className="text-[#3B3331] mt-1">
                    Open a new Navigate or Optimize Business Checking account with your promo code, deposit $25,000+ in new funds within 30 days, and maintain the qualifying balance through day 60.
                  </p>
                </div>
                <div className="p-3.5 rounded-lg border border-[#E5E0DC]">
                  <div className="font-semibold text-[#141414]">Can I use Zelle® with my business checking account?</div>
                  <p className="text-[#3B3331] mt-1">
                    Yes. Eligible Wells Fargo Business Checking accounts can enroll via Wells Fargo Business Online® or the Wells Fargo Mobile® app to receive customer payments and pay suppliers.
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* 14. ENROLL / PASSKEY / FORGOT / SECURITY / ZELLE INFO */}
          {activeModal === 'enroll' && (
            <div>
              <h2 className="text-[26px] font-normal text-[#141414] pr-8">
                Enroll in Wells Fargo Business Online®
              </h2>
              {enrollSubmitted ? (
                <div className="mt-5 p-5 rounded-xl bg-[#F8F7F6] text-center">
                  <CheckCircle2 className="w-10 h-10 text-emerald-700 mx-auto mb-2" />
                  <p className="font-semibold text-[#141414]">Enrollment verification code sent!</p>
                  <p className="text-[13.5px] text-[#3B3331] mt-1">
                    Enter the one-time code sent to your business mobile device to activate your Business Online® username.
                  </p>
                </div>
              ) : (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    setEnrollSubmitted(true);
                  }}
                  className="mt-5 space-y-4"
                >
                  <p className="text-[14px] text-[#3B3331]">
                    Verify your business tax ID and account or debit card number to create online credentials.
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-[12.5px] font-semibold mb-1">EIN or SSN (Last 4 digits)</label>
                      <input required maxLength={9} placeholder="XX-XXXX891" className="w-full px-3 py-2 border border-[#C7C2BF] rounded-lg" />
                    </div>
                    <div>
                      <label className="block text-[12.5px] font-semibold mb-1">Business Account or Card Number</label>
                      <input required placeholder="Enter 10–16 digits" className="w-full px-3 py-2 border border-[#C7C2BF] rounded-lg" />
                    </div>
                  </div>
                  <button
                    type="submit"
                    className="bg-[#D71E28] hover:bg-[#B31B24] text-white text-[14px] font-semibold px-7 py-2.5 rounded-full cursor-pointer"
                  >
                    Continue Enrollment
                  </button>
                </form>
              )}
            </div>
          )}

          {activeModal === 'passkey' && (
            <div className="text-center py-4">
              <KeyRound className="w-11 h-11 text-[#5A469B] mx-auto mb-3" />
              <h2 className="text-[26px] font-normal text-[#141414]">Sign on with a passkey</h2>
              <p className="text-[14.5px] text-[#3B3331] mt-2 max-w-md mx-auto">
                Use Touch ID, Face ID, Windows Hello, or a hardware security key linked to your Wells Fargo Business Online® profile.
              </p>
              <div className="mt-6">
                <button
                  type="button"
                  disabled={passkeyVerifying}
                  onClick={async () => {
                    setPasskeyVerifying(true);
                    await onGoogleSignIn();
                    setPasskeyVerifying(false);
                  }}
                  className="bg-[#D71E28] hover:bg-[#B31B24] text-white text-[14.5px] font-semibold px-8 py-2.5 rounded-full cursor-pointer disabled:opacity-70"
                >
                  {passkeyVerifying ? 'Signing On...' : 'Continue with Google Sign-In'}
                </button>
              </div>
            </div>
          )}

          {activeModal === 'forgot' && (
            <div>
              <h2 className="text-[26px] font-normal text-[#141414] pr-8">
                Recover Username or Password
              </h2>
              {forgotSubmitted ? (
                <div className="mt-5 p-5 rounded-xl bg-[#F8F7F6] flex items-center gap-3">
                  <CheckCircle2 className="w-6 h-6 text-emerald-700 shrink-0" />
                  <p className="text-[14px] text-[#3B3331]">
                    Recovery instructions have been sent to your registered contact email on file.
                  </p>
                </div>
              ) : (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    setForgotSubmitted(true);
                  }}
                  className="mt-4 space-y-4"
                >
                  <p className="text-[14px] text-[#3B3331]">
                    Enter your business email or username to receive a secure reset link.
                  </p>
                  <input
                    required
                    type="text"
                    placeholder="Username or business email"
                    className="w-full px-3.5 py-2.5 border border-[#C7C2BF] rounded-lg"
                  />
                  <button
                    type="submit"
                    className="bg-[#D71E28] hover:bg-[#B31B24] text-white text-[14px] font-semibold px-7 py-2.5 rounded-full cursor-pointer"
                  >
                    Send Recovery Link
                  </button>
                </form>
              )}
            </div>
          )}

          {activeModal === 'security-center' && (
            <div>
              <div className="flex items-center gap-2 text-[#B31B24] font-semibold text-[13px] mb-1">
                <ShieldCheck className="w-4 h-4" />
                <span>Wells Fargo Business Security Center</span>
              </div>
              <h2 className="text-[26px] font-normal text-[#141414] pr-8">
                How we help protect your business accounts
              </h2>
              <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-4 text-[13.5px]">
                <div className="p-4 rounded-xl bg-[#FAF8F7] border border-[#E5E0DC]">
                  <div className="font-semibold text-[#141414]">24/7 Fraud Monitoring</div>
                  <p className="text-[#3B3331] mt-1">
                    Continuous transaction anomaly detection across business debit cards, ACH batches, and outgoing wires.
                  </p>
                </div>
                <div className="p-4 rounded-xl bg-[#FAF8F7] border border-[#E5E0DC]">
                  <div className="font-semibold text-[#141414]">Zero Liability Protection</div>
                  <p className="text-[#3B3331] mt-1">
                    You won&apos;t be held responsible for promptly reported unauthorized Wells Fargo business card transactions.
                  </p>
                </div>
                <div className="p-4 rounded-xl bg-[#FAF8F7] border border-[#E5E0DC]">
                  <div className="font-semibold text-[#141414]">Passkeys & Multi-Factor Auth</div>
                  <p className="text-[#3B3331] mt-1">
                    Phishing-resistant biometric passkeys and RSA SecurID® tokens for high-value treasury approvals.
                  </p>
                </div>
                <div className="p-4 rounded-xl bg-[#FAF8F7] border border-[#E5E0DC]">
                  <div className="font-semibold text-[#141414]">Report Suspicious Activity</div>
                  <p className="text-[#3B3331] mt-1">
                    Call <strong>1-800-225-5935</strong> immediately or forward phishing emails to reportphish@wellsfargo.com.
                  </p>
                </div>
              </div>
            </div>
          )}

          {activeModal === 'zelle-info' && (
            <div>
              <div className="text-[12.5px] font-semibold text-[#6D1ED4] mb-1">
                Wells Fargo Mobile® App
              </div>
              <h2 className="text-[26px] font-normal text-[#141414] pr-8">
                Get started with Zelle® for your business
              </h2>
              <p className="text-[14.5px] text-[#3B3331] mt-2 leading-relaxed">
                Send and receive money directly between eligible U.S. bank accounts — typically in minutes — using your business email address or U.S. mobile number.
              </p>
              <div className="mt-5 grid grid-cols-1 sm:grid-cols-3 gap-3 text-[13px]">
                <div className="p-4 rounded-xl bg-[#FAF8FC] border border-[#6D1ED4]/20">
                  <div className="font-semibold text-[#141414]">1. Sign On</div>
                  <p className="text-[#3B3331] mt-1">Open Wells Fargo Business Online® or the Mobile® app.</p>
                </div>
                <div className="p-4 rounded-xl bg-[#FAF8FC] border border-[#6D1ED4]/20">
                  <div className="font-semibold text-[#141414]">2. Enroll Business Email</div>
                  <p className="text-[#3B3331] mt-1">Link your business checking account and verify your email or phone.</p>
                </div>
                <div className="p-4 rounded-xl bg-[#FAF8FC] border border-[#6D1ED4]/20">
                  <div className="font-semibold text-[#141414]">3. Share QR Code</div>
                  <p className="text-[#3B3331] mt-1">Display your business QR code on invoices or at checkout to get paid fast.</p>
                </div>
              </div>
              <div className="mt-6 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => onOpenModal('checking-bonus')}
                  className="bg-[#D71E28] hover:bg-[#B31B24] text-white text-[14px] font-semibold px-7 py-2.5 rounded-full cursor-pointer"
                >
                  Open Eligible Business Checking
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

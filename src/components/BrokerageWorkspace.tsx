import React, { useState } from 'react';
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  ChevronLeft,
  Compass,
  Info,
  Layers,
  ShieldCheck,
  TrendingUp,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { SqlBusinessApplication, submitBusinessApplication } from '../lib/api';

interface BrokerageWorkspaceProps {
  username: string;
  userEmail: string;
  checkingMask?: string;
  checkingBalanceFormatted: string;
  applications: SqlBusinessApplication[];
  onBackToAccountSummary: () => void;
  onApplicationSaved: () => void;
}

interface BrokerageOption {
  id: 'wellstrade' | 'intuitive' | 'advisors';
  name: string;
  badge: string;
  minimum: string;
  feeSummary: string;
  description: string;
  highlights: string[];
}

const BROKERAGE_OPTIONS: BrokerageOption[] = [
  {
    id: 'wellstrade',
    name: 'WellsTrade® Business & Cash Brokerage',
    badge: 'Self-Directed',
    minimum: '$0 account minimum',
    feeSummary: '$0 online commissions on stocks & ETFs',
    description:
      'Manage surplus operating cash, U.S. Treasuries, money market funds, and self-directed equities alongside your Wells Fargo checking relationship.',
    highlights: [
      'Direct cash funding from Initiate Business Checking',
      'Treasury bills, CDs, mutual funds, and ETFs',
      'Unified sign-on between Accounts and Brokerage',
    ],
  },
  {
    id: 'intuitive',
    name: 'Intuitive Investor® Automated Portfolio',
    badge: 'Automated Investing',
    minimum: '$500 initial investment',
    feeSummary: '0.35% annual advisory fee',
    description:
      'Diversified ETF portfolio automatically rebalanced by Wells Fargo Advisors with optional dedicated advisor access.',
    highlights: [
      'Automated portfolio rebalancing & tax-loss harvesting',
      'Diversified low-cost index ETF allocations',
      'Consolidated view inside Wells Fargo Account Summary',
    ],
  },
  {
    id: 'advisors',
    name: 'Wells Fargo Advisors Full-Service',
    badge: 'Dedicated Advisor',
    minimum: 'Custom treasury & wealth tiers',
    feeSummary: 'Tailored advisory relationship',
    description:
      'Dedicated financial advisor guidance for Seattle-area business reserves, succession planning, and institutional cash management.',
    highlights: [
      'Dedicated Seattle-region financial advisor',
      'Corporate cash reserve laddering & yield strategy',
      'Coordinated banking and wealth planning',
    ],
  },
];

export const BrokerageWorkspace: React.FC<BrokerageWorkspaceProps> = ({
  username,
  userEmail,
  checkingMask,
  checkingBalanceFormatted,
  applications,
  onBackToAccountSummary,
  onApplicationSaved,
}) => {
  const { getIdToken } = useAuth();
  const [selectedId, setSelectedId] = useState<'wellstrade' | 'intuitive' | 'advisors'>('wellstrade');
  const [setupMode, setSetupMode] = useState<'landing' | 'setup' | 'submitted'>('landing');
  const [entityType, setEntityType] = useState('LLC');
  const [initialFunding, setInitialFunding] = useState('25000');
  const [objective, setObjective] = useState('Treasury Bills & Short-Term Liquidity');
  const [acknowledgedDisclosures, setAcknowledgedDisclosures] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submittedRef, setSubmittedRef] = useState<string | null>(null);

  const selectedPlan =
    BROKERAGE_OPTIONS.find((item) => item.id === selectedId) ?? BROKERAGE_OPTIONS[0];

  const brokerageApplications = applications.filter(
    (app) =>
      app.productType.includes('WellsTrade') ||
      app.productType.includes('Intuitive Investor') ||
      app.productType.includes('Wells Fargo Advisors')
  );

  const handleStartSetup = (planId?: 'wellstrade' | 'intuitive' | 'advisors') => {
    if (planId) setSelectedId(planId);
    setSubmitError(null);
    setSetupMode('setup');
  };

  const handleSubmitSetup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!acknowledgedDisclosures) {
      setSubmitError('Please review and acknowledge the brokerage investment disclosures.');
      return;
    }

    setSubmitting(true);
    setSubmitError(null);
    try {
      const token = await getIdToken();
      if (!token) {
        throw new Error('Your session has expired. Please sign on again.');
      }

      const saved = await submitBusinessApplication(token, {
        productType: selectedPlan.name,
        businessName: 'A1 Retail Sneaker Company',
        entityType,
        contactEmail: userEmail || 'companyaretail@gmail.com',
        offerCode: 'WF-BRKG-XSELL',
        details: {
          channel: 'brokeragexsell/setup',
          objective,
          initialFundingUsd: Number(initialFunding) || 0,
          linkedCheckingMask: checkingMask || 'checking',
          requestedBy: username,
        },
      });

      setSubmittedRef(saved.referenceCode);
      setSetupMode('submitted');
      onApplicationSaved();
    } catch (err: unknown) {
      setSubmitError(
        err instanceof Error ? err.message : 'Unable to submit brokerage setup request.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Top Breadcrumb Navigation */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBackToAccountSummary}
          className="inline-flex items-center gap-1.5 text-[13.5px] font-semibold text-[#3A2875] hover:underline cursor-pointer"
        >
          <ChevronLeft className="w-4 h-4" />
          Return to Account Summary
        </button>
        <div className="text-[12px] text-[#665E5C] tabular-nums">
          Linked Checking {checkingMask || ''} · Available Balance{' '}
          <strong className="text-[#141414]">${checkingBalanceFormatted}</strong>
        </div>
      </div>

      {/* Brokerage Header Banner */}
      <div className="bg-white border border-[#DED9D5] rounded-md p-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="max-w-2xl">
            <div className="text-[12px] font-semibold uppercase tracking-wide text-[#B31B24]">
              Wells Fargo Advisors · Brokerage Services
            </div>
            <h2 className="font-serif text-[24px] sm:text-[26px] font-normal text-[#141414] mt-1 leading-tight">
              Invest &amp; manage cash reserves alongside your business banking
            </h2>
            <p className="text-[13.5px] text-[#4A4542] mt-2 leading-relaxed">
              Link a WellsTrade® self-directed account, Intuitive Investor® automated portfolio, or dedicated Wells Fargo Advisors relationship to A1 Retail Sneaker Company (Seattle, WA) with unified sign-on.
            </p>
          </div>
          {setupMode === 'landing' && (
            <button
              type="button"
              onClick={() => handleStartSetup()}
              className="bg-[#D71E28] hover:bg-[#B31B24] text-white text-[13.5px] font-semibold px-6 py-2.5 rounded-full transition-colors cursor-pointer inline-flex items-center gap-2 whitespace-nowrap shrink-0"
            >
              Open a Brokerage Account
              <ArrowRight className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {setupMode === 'landing' && (
        <>
          {/* Three Brokerage Tiers */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {BROKERAGE_OPTIONS.map((opt) => {
              const isSelected = selectedId === opt.id;
              return (
                <div
                  key={opt.id}
                  className={`bg-white border rounded-md p-5 flex flex-col justify-between transition-colors ${
                    isSelected ? 'border-[#B31B24]' : 'border-[#DED9D5]'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11.5px] font-semibold uppercase tracking-wide text-[#5A469B]">
                        {opt.badge}
                      </span>
                      {opt.id === 'wellstrade' ? (
                        <TrendingUp className="w-4 h-4 text-[#D71E28]" />
                      ) : opt.id === 'intuitive' ? (
                        <Layers className="w-4 h-4 text-[#5A469B]" />
                      ) : (
                        <Compass className="w-4 h-4 text-[#3B3331]" />
                      )}
                    </div>
                    <h3 className="text-[16px] font-semibold text-[#141414] mt-2 leading-snug">
                      {opt.name}
                    </h3>
                    <div className="mt-2 text-[13px] font-semibold text-[#B31B24] tabular-nums">
                      {opt.feeSummary}
                    </div>
                    <div className="text-[12px] text-[#665E5C] mt-0.5 tabular-nums">
                      {opt.minimum}
                    </div>
                    <p className="text-[13px] text-[#3B3331] mt-3 leading-relaxed">
                      {opt.description}
                    </p>
                    <ul className="mt-3 space-y-1.5 text-[12px] text-[#4A4542]">
                      {opt.highlights.map((item) => (
                        <li key={item} className="flex items-start gap-1.5">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700 shrink-0 mt-0.5" />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleStartSetup(opt.id)}
                    className={`mt-5 w-full py-2 px-4 rounded-full text-[13px] font-semibold transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-[#D71E28] hover:bg-[#B31B24] text-white'
                        : 'border border-[#3B3331] text-[#141414] hover:bg-[#F4F0ED]'
                    }`}
                  >
                    Set Up {opt.badge}
                  </button>
                </div>
              );
            })}
          </div>

          {/* Existing Brokerage Requests */}
          {brokerageApplications.length > 0 && (
            <div className="bg-white border border-[#DED9D5] rounded-md p-5">
              <h3 className="text-[15.5px] font-semibold text-[#141414] mb-3">
                Brokerage Enrollment &amp; Setup Status
              </h3>
              <div className="space-y-2.5">
                {brokerageApplications.map((app) => (
                  <div
                    key={app.id}
                    className="p-3.5 rounded bg-[#FAF8F7] border border-[#E6E1DD] flex flex-wrap items-center justify-between gap-3 text-[13px]"
                  >
                    <div>
                      <div className="font-semibold text-[#141414]">{app.productType}</div>
                      <div className="text-[#4A4542] text-[12.5px]">
                        {app.businessName} ({app.entityType}) · {app.contactEmail}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="font-semibold text-emerald-700 text-[12px]">
                        Submitted for Review
                      </div>
                      <div className="text-[11.5px] text-[#5A469B] tabular-nums">
                        Ref: {app.referenceCode}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      )}

      {setupMode === 'setup' && (
        <form
          onSubmit={handleSubmitSetup}
          className="bg-white border border-[#DED9D5] rounded-md p-6 space-y-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EFEAE6] pb-3">
            <div>
              <div className="text-[12px] font-semibold text-[#5A469B]">
                Brokerage Account Setup · Express Cross-Link Enrollment
              </div>
              <h3 className="text-[19px] font-semibold text-[#141414] mt-0.5">
                {selectedPlan.name}
              </h3>
            </div>
            <button
              type="button"
              onClick={() => setSetupMode('landing')}
              className="text-[13px] font-semibold text-[#5A469B] hover:underline cursor-pointer"
            >
              Change account type
            </button>
          </div>

          {submitError && (
            <div className="p-3 rounded bg-red-50 border border-red-200 text-[#B31B24] text-[13px]">
              {submitError}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-[12.5px] font-semibold text-[#3B3331] mb-1">
                Business Entity
              </label>
              <input
                type="text"
                readOnly
                value="A1 Retail Sneaker Company (Seattle, WA)"
                className="w-full px-3 py-2 text-[13.5px] border border-[#DED9D5] rounded bg-[#FAF8F7] text-[#141414]"
              />
            </div>

            <div>
              <label className="block text-[12.5px] font-semibold text-[#3B3331] mb-1">
                Legal Entity Type
              </label>
              <select
                value={entityType}
                onChange={(e) => setEntityType(e.target.value)}
                className="w-full px-3 py-2 text-[13.5px] border border-[#C7C2BF] rounded bg-white text-[#141414]"
              >
                <option value="LLC">LLC</option>
                <option value="S-Corp">Corporation (S-Corp)</option>
                <option value="C-Corp">Corporation (C-Corp)</option>
                <option value="Sole Proprietorship">Sole Proprietorship</option>
              </select>
            </div>

            <div>
              <label className="block text-[12.5px] font-semibold text-[#3B3331] mb-1">
                Primary Investment Objective
              </label>
              <select
                value={objective}
                onChange={(e) => setObjective(e.target.value)}
                className="w-full px-3 py-2 text-[13.5px] border border-[#C7C2BF] rounded bg-white text-[#141414]"
              >
                <option>Treasury Bills &amp; Short-Term Liquidity</option>
                <option>Long-Term Capital Appreciation</option>
                <option>Balanced Income &amp; Reserve Growth</option>
                <option>Tax-Advantaged Business Reserves</option>
              </select>
            </div>

            <div>
              <label className="block text-[12.5px] font-semibold text-[#3B3331] mb-1">
                Planned Initial Funding from Checking ({checkingMask || ''})
              </label>
              <input
                type="number"
                min="0"
                step="100"
                value={initialFunding}
                onChange={(e) => setInitialFunding(e.target.value)}
                className="w-full px-3 py-2 text-[13.5px] border border-[#C7C2BF] rounded tabular-nums"
              />
            </div>
          </div>

          <div className="p-4 rounded bg-[#FAF8F7] border border-[#E6E1DD] space-y-2 text-[12.5px] text-[#3B3331]">
            <div className="flex items-center gap-2 font-semibold text-[#141414]">
              <ShieldCheck className="w-4 h-4 text-[#5A469B]" />
              <span>Important Brokerage Disclosures</span>
            </div>
            <p className="leading-relaxed">
              Investment and Insurance Products are: Not Insured by the FDIC or Any Federal Government Agency · Not a Deposit or Other Obligation of, or Guaranteed by, the Bank or Any Bank Affiliate · Subject to Investment Risks, Including Possible Loss of the Principal Amount Invested.
            </p>
            <label className="flex items-start gap-2 pt-1 cursor-pointer text-[#141414] font-medium">
              <input
                type="checkbox"
                checked={acknowledgedDisclosures}
                onChange={(e) => setAcknowledgedDisclosures(e.target.checked)}
                className="mt-0.5 accent-[#D71E28]"
              />
              <span>
                I acknowledge these brokerage disclosures and confirm authorization on behalf of A1 Retail Sneaker Company.
              </span>
            </label>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <button
              type="button"
              onClick={() => setSetupMode('landing')}
              className="px-5 py-2 rounded-full border border-[#C7C2BF] text-[13px] font-semibold text-[#3B3331] hover:bg-[#F4F0ED] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="bg-[#D71E28] hover:bg-[#B31B24] disabled:opacity-60 text-white text-[13.5px] font-semibold px-7 py-2.5 rounded-full cursor-pointer"
            >
              {submitting ? 'Submitting Setup...' : 'Complete Brokerage Setup'}
            </button>
          </div>
        </form>
      )}

      {setupMode === 'submitted' && (
        <div className="bg-white border border-[#DED9D5] rounded-md p-6 text-center space-y-3">
          <CheckCircle2 className="w-11 h-11 text-emerald-700 mx-auto" />
          <h3 className="text-[21px] font-semibold text-[#141414]">
            Brokerage Setup Initiated
          </h3>
          <p className="text-[13.5px] text-[#3B3331] max-w-lg mx-auto">
            Your enrollment for <strong>{selectedPlan.name}</strong> has been recorded for{' '}
            <strong>A1 Retail Sneaker Company</strong> and linked to your Wells Fargo online profile.
          </p>
          {submittedRef && (
            <div className="text-[12.5px] font-semibold text-[#5A469B] tabular-nums">
              Reference Code: {submittedRef}
            </div>
          )}
          <div className="pt-3 flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={() => setSetupMode('landing')}
              className="px-5 py-2 rounded-full border border-[#C7C2BF] text-[13px] font-semibold text-[#3B3331] hover:bg-[#F4F0ED] cursor-pointer"
            >
              Back to Brokerage Overview
            </button>
            <button
              type="button"
              onClick={onBackToAccountSummary}
              className="bg-[#D71E28] hover:bg-[#B31B24] text-white text-[13px] font-semibold px-6 py-2 rounded-full cursor-pointer"
            >
              Go to Account Summary
            </button>
          </div>
        </div>
      )}

      {/* Brokerage Disclosures */}
      <div className="bg-[#FAF8F7] border border-[#E5E0DC] rounded-md p-4 text-[12px] text-[#595350] space-y-1.5">
        <div className="flex items-center gap-1.5 font-semibold text-[#3B3331]">
          <Info className="w-3.5 h-3.5 text-[#5A469B]" />
          <span>Brokerage &amp; Advisory Disclosures</span>
        </div>
        <p className="leading-relaxed">
          Brokerage products and services are offered through Wells Fargo Advisors, a trade name used by Wells Fargo Clearing Services, LLC (WFCS), Member SIPC, a registered broker-dealer and non-bank affiliate of Wells Fargo &amp; Company. Member FINRA/SIPC.
        </p>
        <div className="inline-flex items-center gap-1.5 pt-0.5 text-[#3B3331]">
          <Building2 className="w-3.5 h-3.5" />
          <span>Wells Fargo Bank, N.A. Member FDIC · Equal Housing Lender</span>
        </div>
      </div>
    </div>
  );
};

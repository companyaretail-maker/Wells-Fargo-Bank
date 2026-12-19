import React, { useState, useRef, useEffect } from 'react';
import { Search, X, ChevronRight, ChevronDown, Building2, CheckCircle2, Lock } from 'lucide-react';
import {
  BUSINESS_SUBNAV,
  COPY,
  Lang,
  ModalType,
  PRIMARY_DIVISIONS,
  SubNavItem,
} from '../data/businessData';

export type DashboardNavTarget =
  | {
      tab: 'overview';
      scrollTo?: 'activity';
      action?: 'zelle' | 'transfer' | 'card';
      openOverlay?: 'statements' | 'account-info';
    }
  | { tab: 'manage' }
  | { tab: 'routing-balance' }
  | { tab: 'brokerage' };

interface HeaderProps {
  lang: Lang;
  onToggleLang: () => void;
  onOpenModal: (modal: ModalType) => void;
  onFocusSignOn: () => void;
  isSignedIn: boolean;
  isDashboardView?: boolean;
  activeDashboardTab?: 'overview' | 'manage' | 'routing-balance' | 'brokerage';
  onDashboardNavigate?: (target: DashboardNavTarget) => void;
  username: string;
  onSignOff: () => void;
  onGoHome: () => void;
}

const SEARCH_ITEMS: { title: string; category: string; modal: ModalType }[] = [
  { title: 'Switch to Wells Fargo Business Checking ($825 Bonus)', category: 'Checking', modal: 'checking-bonus' },
  { title: 'Signify Business Cash® Card (Unlimited 2% Cash Rewards)', category: 'Credit Cards', modal: 'credit-card' },
  { title: 'Clover® POS & Merchant Services', category: 'Merchant Services', modal: 'merchant-services' },
  { title: 'BusinessLine® Line of Credit & SBA Loans', category: 'Lines & Loans', modal: 'lines-loans' },
  { title: 'Business Product Selector Tool', category: 'Tools', modal: 'product-selector' },
  { title: 'Zelle® for Your Business', category: 'Payments', modal: 'zelle-info' },
  { title: 'Prepare Before You Apply – Document Checklist', category: 'Resources', modal: 'prepare-apply' },
  { title: 'Payroll Services & HR Cost Estimator', category: 'Payroll', modal: 'payroll' },
  { title: 'Business Market Rate Savings & CDs', category: 'Savings', modal: 'savings-cds' },
  { title: 'Protect Your Business: Trademarks, Copyrights & Patents', category: 'Resources', modal: 'protect-business' },
  { title: 'Find a Branch or ATM Near You', category: 'Support', modal: 'locations' },
  { title: 'Schedule a Small Business Banker Appointment', category: 'Support', modal: 'appointment' },
];

type AuthNavMenuId = 'accounts' | 'transfer' | 'plan' | 'security' | 'profile';

export const Header: React.FC<HeaderProps> = ({
  lang,
  onToggleLang,
  onOpenModal,
  onFocusSignOn,
  isSignedIn,
  isDashboardView = false,
  activeDashboardTab = 'overview',
  onDashboardNavigate,
  username,
  onSignOff,
  onGoHome,
}) => {
  const t = COPY[lang];
  const [activeDivision, setActiveDivision] = useState<string>('business');
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [openAuthMenu, setOpenAuthMenu] = useState<AuthNavMenuId | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const headerRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (headerRef.current && !headerRef.current.contains(e.target as Node)) {
        setOpenMenuId(null);
        setOpenAuthMenu(null);
        setSearchOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const activeSubNav: SubNavItem | undefined = BUSINESS_SUBNAV.find((item) => item.id === openMenuId);

  const filteredSearch = searchQuery.trim()
    ? SEARCH_ITEMS.filter(
        (item) =>
          item.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
          item.category.toLowerCase().includes(searchQuery.toLowerCase())
      )
    : SEARCH_ITEMS.slice(0, 6);

  const handleAuthNav = (target: DashboardNavTarget) => {
    setOpenAuthMenu(null);
    setSearchOpen(false);
    onDashboardNavigate?.(target);
  };

  if (isDashboardView && isSignedIn) {
    return (
      <header ref={headerRef} className="w-full relative z-40 bg-white">
        {/* Tier 1: Authentic Wells Fargo Online Crimson Masthead + Gold Border */}
        <div className="bg-[#D71E28] border-b-[4px] border-[#FFCD41]">
          <div className="max-w-[1080px] mx-auto px-4 sm:px-6 h-[64px] flex items-center justify-between gap-4">
            {/* Wordmark */}
            <button
              type="button"
              onClick={() => handleAuthNav({ tab: 'overview' })}
              className="font-serif text-[22px] sm:text-[25px] font-bold tracking-[0.04em] leading-none text-white whitespace-nowrap shrink-0 cursor-pointer hover:opacity-95 transition-opacity"
              aria-label="Wells Fargo Online Account Summary"
            >
              WELLS FARGO
            </button>

            {/* Right Masthead Utilities: Search | Sign Off | Avatar Welcome */}
            <div className="flex items-center shrink-0 text-white">
              <button
                type="button"
                onClick={() => {
                  setSearchOpen((prev) => !prev);
                  setOpenAuthMenu(null);
                }}
                aria-label="Search Wells Fargo Online"
                className="p-2 rounded-full text-white hover:bg-white/15 transition-colors cursor-pointer shrink-0"
              >
                {searchOpen ? <X className="w-[18px] h-[18px]" /> : <Search className="w-[18px] h-[18px]" />}
              </button>

              <span aria-hidden="true" className="h-5 w-px bg-white/35 mx-2.5 sm:mx-3.5" />

              <button
                type="button"
                onClick={onSignOff}
                className="inline-flex items-center gap-1.5 text-[13px] font-normal text-white hover:underline whitespace-nowrap shrink-0 cursor-pointer px-1.5 py-1 rounded hover:bg-white/10 transition-colors"
              >
                <Lock className="w-3.5 h-3.5 text-white" />
                <span>{t.signOff}</span>
              </button>

              <span aria-hidden="true" className="h-5 w-px bg-white/35 mx-2.5 sm:mx-3.5" />

              {/* Avatar Welcome Menu */}
              <div className="relative">
                <button
                  type="button"
                  aria-expanded={openAuthMenu === 'profile'}
                  onClick={() => {
                    setOpenAuthMenu((curr) => (curr === 'profile' ? null : 'profile'));
                    setSearchOpen(false);
                  }}
                  className="inline-flex items-center gap-2.5 text-left cursor-pointer hover:opacity-95 py-1"
                >
                  <span
                    className="w-9 h-9 rounded-full border-[1.5px] border-white bg-[#D71E28] flex items-center justify-center shrink-0"
                    aria-hidden="true"
                  >
                    <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
                      <circle cx="12" cy="8.5" r="3.4" stroke="#FFFFFF" strokeWidth="1.7" />
                      <path
                        d="M5.5 19.2C5.9 15.8 8.6 13.8 12 13.8C15.4 13.8 18.1 15.8 18.5 19.2"
                        stroke="#FFFFFF"
                        strokeWidth="1.7"
                        strokeLinecap="round"
                      />
                    </svg>
                  </span>
                  <span className="hidden sm:inline-flex items-center gap-6 text-[13px] font-normal text-white whitespace-nowrap">
                    <span>Welcome</span>
                    <ChevronDown
                      className={`w-3.5 h-3.5 transition-transform ${
                        openAuthMenu === 'profile' ? 'rotate-180' : ''
                      }`}
                    />
                  </span>
                </button>

                {openAuthMenu === 'profile' && (
                  <div className="absolute right-0 top-full mt-2 w-64 bg-white text-[#141414] border border-[#DDD8D4] rounded-md shadow-xl py-2 z-50 text-[13px]">
                    <div className="px-4 py-2 border-b border-[#EFEAE6]">
                      <div className="font-semibold text-[#141414] truncate">{username}</div>
                      <div className="text-[11.5px] text-[#665E5C]">
                        A1 RETAIL COMPANY, LLC · Seattle, WA
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleAuthNav({ tab: 'overview' })}
                      className="w-full text-left px-4 py-2 hover:bg-[#F4F0ED] cursor-pointer"
                    >
                      Account Summary
                    </button>
                    <button
                      type="button"
                      onClick={() => handleAuthNav({ tab: 'overview', openOverlay: 'statements' })}
                      className="w-full text-left px-4 py-2 hover:bg-[#F4F0ED] cursor-pointer"
                    >
                      Statements &amp; Documents
                    </button>
                    <button
                      type="button"
                      onClick={() => handleAuthNav({ tab: 'routing-balance' })}
                      className="w-full text-left px-4 py-2 hover:bg-[#F4F0ED] cursor-pointer"
                    >
                      Routing &amp; Balance Info
                    </button>
                    <button
                      type="button"
                      onClick={() => handleAuthNav({ tab: 'manage' })}
                      className="w-full text-left px-4 py-2 hover:bg-[#F4F0ED] cursor-pointer"
                    >
                      Manage Alerts &amp; Preferences
                    </button>
                    <button
                      type="button"
                      onClick={() => handleAuthNav({ tab: 'overview' })}
                      className="w-full text-left px-4 py-2 hover:bg-[#F4F0ED] cursor-pointer text-[#5A469B]"
                    >
                      Dashboard Home
                    </button>
                    <div className="mt-1 pt-1 border-t border-[#EFEAE6]">
                      <button
                        type="button"
                        onClick={() => {
                          setOpenAuthMenu(null);
                          onSignOff();
                        }}
                        className="w-full text-left px-4 py-2 font-semibold text-[#B31B24] hover:bg-[#F4F0ED] cursor-pointer"
                      >
                        Sign Off
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Search Overlay inside Crimson Masthead */}
          {searchOpen && (
            <div className="bg-white border-t border-[#E5E1DE] shadow-xl text-[#141414]">
              <div className="max-w-[1080px] mx-auto px-4 sm:px-6 py-5">
                <div className="relative max-w-2xl">
                  <Search className="w-4 h-4 text-[#665E5C] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    autoFocus
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search business accounts, Zelle®, statements, brokerage, or products..."
                    className="w-full pl-10 pr-10 py-2.5 text-[15px] text-[#141414] border border-[#C7C2BF] rounded-lg focus:border-[#5A469B] focus:outline-none"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-[#665E5C] hover:text-[#141414] cursor-pointer"
                      aria-label="Clear search"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>
                <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                  {filteredSearch.map((item) => (
                    <button
                      key={item.title}
                      type="button"
                      onClick={() => {
                        setSearchOpen(false);
                        onOpenModal(item.modal);
                      }}
                      className="text-left p-2.5 rounded-lg hover:bg-[#F4F0ED] transition-colors flex items-start justify-between gap-2 group cursor-pointer"
                    >
                      <div>
                        <div className="text-[12px] text-[#665E5C]">{item.category}</div>
                        <div className="text-[14px] font-medium text-[#141414] group-hover:text-[#5A469B]">
                          {item.title}
                        </div>
                      </div>
                      <ChevronRight className="w-4 h-4 text-[#5A469B] shrink-0 mt-1" />
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Tier 2: Authentic 5-Tab Wells Fargo Online Navigation Bar with vertical dividers */}
        <div className="bg-white border-b border-[#E3DFDC]">
          <div className="max-w-[1080px] mx-auto px-2 sm:px-6">
            <nav aria-label="Wells Fargo Online Navigation" className="grid grid-cols-5">
              {/* 1. Accounts */}
              <div className="relative flex items-center">
                <button
                  type="button"
                  aria-expanded={openAuthMenu === 'accounts'}
                  onClick={() => setOpenAuthMenu((curr) => (curr === 'accounts' ? null : 'accounts'))}
                  className={`w-full h-[46px] px-2 flex items-center justify-center gap-1.5 text-[12.5px] sm:text-[13.5px] transition-colors cursor-pointer ${
                    activeDashboardTab !== 'brokerage'
                      ? 'font-medium text-[#141414]'
                      : 'font-normal text-[#3B3331] hover:text-[#141414]'
                  }`}
                >
                  <span className="truncate">Accounts</span>
                  <ChevronDown
                    className={`w-3.5 h-3.5 shrink-0 text-[#665E5C] transition-transform ${
                      openAuthMenu === 'accounts' ? 'rotate-180' : ''
                    }`}
                  />
                </button>
                <span aria-hidden="true" className="h-5 w-px bg-[#D9D4D0] shrink-0" />
                {openAuthMenu === 'accounts' && (
                  <div className="absolute left-0 top-full w-60 bg-white border border-[#DDD8D4] shadow-lg py-1.5 z-50 text-[13px]">
                    <button
                      type="button"
                      onClick={() => handleAuthNav({ tab: 'overview' })}
                      className="w-full text-left px-4 py-2 hover:bg-[#F4F0ED] text-[#141414] font-medium cursor-pointer"
                    >
                      Account Summary
                    </button>
                    <button
                      type="button"
                      onClick={() => handleAuthNav({ tab: 'overview', openOverlay: 'statements' })}
                      className="w-full text-left px-4 py-2 hover:bg-[#F4F0ED] text-[#141414] cursor-pointer"
                    >
                      View Statements &amp; Documents
                    </button>
                    <button
                      type="button"
                      onClick={() => handleAuthNav({ tab: 'overview', scrollTo: 'activity' })}
                      className="w-full text-left px-4 py-2 hover:bg-[#F4F0ED] text-[#141414] cursor-pointer"
                    >
                      Download Account Activity
                    </button>
                    <button
                      type="button"
                      onClick={() => handleAuthNav({ tab: 'routing-balance' })}
                      className="w-full text-left px-4 py-2 hover:bg-[#F4F0ED] text-[#141414] cursor-pointer"
                    >
                      Direct Deposit &amp; Routing Info
                    </button>
                    <button
                      type="button"
                      onClick={() => handleAuthNav({ tab: 'manage' })}
                      className="w-full text-left px-4 py-2 hover:bg-[#F4F0ED] text-[#141414] cursor-pointer"
                    >
                      Manage Alerts &amp; Controls
                    </button>
                  </div>
                )}
              </div>

              {/* 2. Brokerage (Direct Link) */}
              <div className="relative flex items-center">
                <button
                  type="button"
                  onClick={() => handleAuthNav({ tab: 'brokerage' })}
                  className={`w-full h-[46px] px-2 flex items-center justify-center text-[12.5px] sm:text-[13.5px] transition-colors cursor-pointer ${
                    activeDashboardTab === 'brokerage'
                      ? 'font-semibold text-[#141414] border-b-[2px] border-[#D71E28]'
                      : 'font-normal text-[#3B3331] hover:text-[#141414]'
                  }`}
                >
                  <span className="truncate">Brokerage</span>
                </button>
                <span aria-hidden="true" className="h-5 w-px bg-[#D9D4D0] shrink-0" />
              </div>

              {/* 3. Transfer & Pay */}
              <div className="relative flex items-center">
                <button
                  type="button"
                  aria-expanded={openAuthMenu === 'transfer'}
                  onClick={() => setOpenAuthMenu((curr) => (curr === 'transfer' ? null : 'transfer'))}
                  className="w-full h-[46px] px-2 flex items-center justify-center gap-1.5 text-[12.5px] sm:text-[13.5px] text-[#3B3331] hover:text-[#141414] cursor-pointer transition-colors"
                >
                  <span className="truncate">Transfer &amp; Pay</span>
                  <ChevronDown
                    className={`w-3.5 h-3.5 shrink-0 text-[#665E5C] transition-transform ${
                      openAuthMenu === 'transfer' ? 'rotate-180' : ''
                    }`}
                  />
                </button>
                <span aria-hidden="true" className="h-5 w-px bg-[#D9D4D0] shrink-0" />
                {openAuthMenu === 'transfer' && (
                  <div className="absolute left-0 top-full w-60 bg-white border border-[#DDD8D4] shadow-lg py-1.5 z-50 text-[13px]">
                    <button
                      type="button"
                      onClick={() => handleAuthNav({ tab: 'overview', action: 'zelle' })}
                      className="w-full text-left px-4 py-2 hover:bg-[#F4F0ED] text-[#141414] font-medium cursor-pointer"
                    >
                      Send Money with Zelle®
                    </button>
                    <button
                      type="button"
                      onClick={() => handleAuthNav({ tab: 'routing-balance' })}
                      className="w-full text-left px-4 py-2 hover:bg-[#F4F0ED] text-[#141414] cursor-pointer"
                    >
                      Wire &amp; ACH Instructions
                    </button>
                  </div>
                )}
              </div>

              {/* 4. Plan & Learn */}
              <div className="relative flex items-center">
                <button
                  type="button"
                  aria-expanded={openAuthMenu === 'plan'}
                  onClick={() => setOpenAuthMenu((curr) => (curr === 'plan' ? null : 'plan'))}
                  className="w-full h-[46px] px-2 flex items-center justify-center gap-1.5 text-[12.5px] sm:text-[13.5px] text-[#3B3331] hover:text-[#141414] cursor-pointer transition-colors"
                >
                  <span className="truncate">Plan &amp; Learn</span>
                  <ChevronDown
                    className={`w-3.5 h-3.5 shrink-0 text-[#665E5C] transition-transform ${
                      openAuthMenu === 'plan' ? 'rotate-180' : ''
                    }`}
                  />
                </button>
                <span aria-hidden="true" className="h-5 w-px bg-[#D9D4D0] shrink-0" />
                {openAuthMenu === 'plan' && (
                  <div className="absolute right-0 sm:left-0 top-full w-60 bg-white border border-[#DDD8D4] shadow-lg py-1.5 z-50 text-[13px]">
                    <button
                      type="button"
                      onClick={() => {
                        setOpenAuthMenu(null);
                        onOpenModal('product-selector');
                      }}
                      className="w-full text-left px-4 py-2 hover:bg-[#F4F0ED] text-[#141414] font-medium cursor-pointer"
                    >
                      Products &amp; Offers
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setOpenAuthMenu(null);
                        onOpenModal('prepare-apply');
                      }}
                      className="w-full text-left px-4 py-2 hover:bg-[#F4F0ED] text-[#141414] cursor-pointer"
                    >
                      Prepare Before You Apply
                    </button>
                    <button
                      type="button"
                      onClick={() => handleAuthNav({ tab: 'overview' })}
                      className="w-full text-left px-4 py-2 hover:bg-[#F4F0ED] text-[#5A469B] cursor-pointer"
                    >
                      Dashboard Home
                    </button>
                  </div>
                )}
              </div>

              {/* 5. Security & Support */}
              <div className="relative">
                <button
                  type="button"
                  aria-expanded={openAuthMenu === 'security'}
                  onClick={() => setOpenAuthMenu((curr) => (curr === 'security' ? null : 'security'))}
                  className="w-full h-[46px] px-2 flex items-center justify-center gap-1.5 text-[12.5px] sm:text-[13.5px] text-[#3B3331] hover:text-[#141414] border-b-[3px] border-transparent cursor-pointer transition-colors"
                >
                  <span className="truncate">Security &amp; Support</span>
                  <ChevronDown
                    className={`w-3.5 h-3.5 shrink-0 transition-transform ${
                      openAuthMenu === 'security' ? 'rotate-180' : ''
                    }`}
                  />
                </button>
                {openAuthMenu === 'security' && (
                  <div className="absolute right-0 top-full w-64 bg-white border border-[#DDD8D4] shadow-lg py-1.5 z-50 text-[13px]">
                    <button
                      type="button"
                      onClick={() => {
                        setOpenAuthMenu(null);
                        onOpenModal('security-center');
                      }}
                      className="w-full text-left px-4 py-2 hover:bg-[#F4F0ED] text-[#141414] font-medium cursor-pointer"
                    >
                      Security Center
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setOpenAuthMenu(null);
                        onOpenModal('appointment');
                      }}
                      className="w-full text-left px-4 py-2 hover:bg-[#F4F0ED] text-[#141414] cursor-pointer"
                    >
                      Make an Appointment With a Banker
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setOpenAuthMenu(null);
                        onOpenModal('locations');
                      }}
                      className="w-full text-left px-4 py-2 hover:bg-[#F4F0ED] text-[#141414] cursor-pointer"
                    >
                      Find a Branch or ATM
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setOpenAuthMenu(null);
                        onOpenModal('help');
                      }}
                      className="w-full text-left px-4 py-2 hover:bg-[#F4F0ED] text-[#141414] cursor-pointer"
                    >
                      Contact Us &amp; Help
                    </button>
                  </div>
                )}
              </div>
            </nav>
          </div>
        </div>

        {/* Tier 3: ControlBar (House Icon + Account Summary + Business View Label) */}
        <div className="bg-[#EFECE9] border-b border-[#DDD8D4]">
          <div className="max-w-[1080px] mx-auto px-4 sm:px-6 h-[38px] flex items-center justify-between gap-4 text-[12.5px]">
            <div className="flex items-center gap-2 min-w-0">
              <button
                type="button"
                onClick={() => handleAuthNav({ tab: 'overview' })}
                className="inline-flex items-center gap-2 text-[#44464A] hover:text-[#141414] font-medium hover:underline cursor-pointer"
              >
                <svg width="15" height="14" viewBox="0 0 17 16" aria-hidden="true" focusable="false">
                  <path
                    fill="currentColor"
                    d="M13.218 4.709V.265h-2.522v1.943L8.5.03 8.499 0 0 8.46h2.5v7.565h4.414v-5.044h3.151v5.044h4.414V8.46H17z"
                  />
                </svg>
                <span>Account Summary</span>
              </button>
              {activeDashboardTab === 'brokerage' && (
                <span className="text-[#665E5C] flex items-center gap-1.5">
                  <ChevronRight className="w-3.5 h-3.5" />
                  <span className="font-semibold text-[#141414]">Brokerage</span>
                </span>
              )}
              {activeDashboardTab === 'routing-balance' && (
                <span className="text-[#665E5C] flex items-center gap-1.5">
                  <ChevronRight className="w-3.5 h-3.5" />
                  <span className="font-semibold text-[#141414]">Routing &amp; Balance Info</span>
                </span>
              )}
              {activeDashboardTab === 'manage' && (
                <span className="text-[#665E5C] flex items-center gap-1.5">
                  <ChevronRight className="w-3.5 h-3.5" />
                  <span className="font-semibold text-[#141414]">Manage</span>
                </span>
              )}
            </div>

            <div className="hidden sm:block text-[12px] font-medium text-[#595350] truncate">
              A1 RETAIL COMPANY, LLC Accounts
            </div>
          </div>
        </div>
      </header>
    );
  }

  return (
    <header ref={headerRef} className="w-full relative z-40 bg-white">
      {/* Tier 1: Wells Fargo Masthead + Gold Bottom Border */}
      <div className="bg-[#D71E28] border-b-[4px] border-[#FFCD41]">
        <div className="max-w-[1160px] mx-auto px-4 sm:px-6 h-[64px] flex items-center justify-between gap-6">
          {/* Wordmark */}
          <button
            type="button"
            onClick={() => {
              setActiveDivision('business');
              setOpenMenuId(null);
              onGoHome();
            }}
            className="font-serif text-[22px] sm:text-[24px] font-bold tracking-[0.04em] leading-none whitespace-nowrap shrink-0 cursor-pointer hover:opacity-90 transition-opacity text-white"
            aria-label="Wells Fargo Business Banking Home"
          >
            WELLS FARGO
          </button>

          {/* Right Utility Controls */}
          <div className="flex items-center gap-4 sm:gap-5 shrink-0">
            <button
              type="button"
              onClick={() => onOpenModal('locations')}
              className="hidden md:inline-block text-[13px] font-normal hover:underline whitespace-nowrap shrink-0 cursor-pointer text-white"
            >
              {t.atms}
            </button>
            <button
              type="button"
              onClick={() => onOpenModal('help')}
              className="hidden sm:inline-block text-[13px] font-normal hover:underline whitespace-nowrap shrink-0 cursor-pointer text-white"
            >
              {t.help}
            </button>
            <button
              type="button"
              onClick={onToggleLang}
              className="text-white text-[13px] font-normal hover:underline whitespace-nowrap shrink-0 cursor-pointer"
            >
              {t.langToggle}
            </button>

            <button
              type="button"
              onClick={() => {
                setSearchOpen((prev) => !prev);
                setOpenMenuId(null);
              }}
              aria-label="Search Wells Fargo Business"
              className="p-1.5 rounded-full transition-colors cursor-pointer shrink-0 text-white hover:bg-white/15"
            >
              {searchOpen ? <X className="w-[18px] h-[18px]" /> : <Search className="w-[18px] h-[18px]" />}
            </button>

            {isSignedIn ? (
              <div className="flex items-center gap-2.5 shrink-0">
                <button
                  type="button"
                  onClick={onFocusSignOn}
                  className="bg-white text-[#141414] hover:bg-[#F4F0ED] text-[13px] font-semibold px-4 py-1.5 rounded-full transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-xs"
                >
                  Account Summary
                </button>
                <button
                  type="button"
                  onClick={onSignOff}
                  className="text-white text-[13px] font-medium hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {t.signOff}
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={onFocusSignOn}
                className="bg-white text-[#141414] hover:bg-[#F4F0ED] text-[13px] font-semibold px-5 py-1.5 rounded-full transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-xs"
              >
                {t.signOn}
              </button>
            )}
          </div>
        </div>

        {/* Search Dropdown Overlay */}
        {searchOpen && (
          <div className="bg-white border-t border-[#E5E1DE] shadow-xl">
            <div className="max-w-[1160px] mx-auto px-4 sm:px-6 py-5">
              <div className="relative max-w-2xl">
                <Search className="w-4 h-4 text-[#665E5C] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  autoFocus
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search business checking, credit cards, SBA loans, Clover POS, payroll..."
                  className="w-full pl-10 pr-10 py-2.5 text-[15px] text-[#141414] border border-[#C7C2BF] rounded-lg focus:border-[#5A469B] focus:outline-none"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#665E5C] hover:text-[#141414] cursor-pointer"
                    aria-label="Clear search"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>
              <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                {filteredSearch.map((item) => (
                  <button
                    key={item.title}
                    type="button"
                    onClick={() => {
                      setSearchOpen(false);
                      onOpenModal(item.modal);
                    }}
                    className="text-left p-2.5 rounded-lg hover:bg-[#F4F0ED] transition-colors flex items-start justify-between gap-2 group cursor-pointer"
                  >
                    <div>
                      <div className="text-[12px] text-[#665E5C]">{item.category}</div>
                      <div className="text-[14px] font-medium text-[#141414] group-hover:text-[#5A469B]">
                        {item.title}
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-[#5A469B] shrink-0 mt-1" />
                  </button>
                ))}
                {filteredSearch.length === 0 && (
                  <p className="text-[14px] text-[#665E5C] col-span-full py-2">
                    No matching business products found for "{searchQuery}". Try "checking", "Zelle", or "loans".
                  </p>
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Tier 2: Primary Segment Navigation Bar (Warm Off-White #F4F0ED) */}
      {!isSignedIn && (
        <>
          <div className="bg-[#F4F0ED] border-b border-[#E5E0DC]">
            <div className="max-w-[1160px] mx-auto px-4 sm:px-6 overflow-x-auto">
              <nav aria-label="Wells Fargo Divisions" className="flex items-center gap-6 sm:gap-7 h-[46px]">
                {PRIMARY_DIVISIONS.map((div) => {
                  const isActive = activeDivision === div.id;
                  return (
                    <button
                      key={div.id}
                      type="button"
                      onClick={() => {
                        setActiveDivision(div.id);
                        setOpenMenuId(null);
                      }}
                      className={`relative h-full flex items-center text-[13.5px] whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                        isActive
                          ? 'font-bold text-[#141414]'
                          : 'font-normal text-[#3B3331] hover:text-[#141414]'
                      }`}
                    >
                      {lang === 'en' ? div.en : div.es}
                      {isActive && (
                        <span
                          aria-hidden="true"
                          className="absolute bottom-0 left-0 right-0 h-[3px] bg-[#D71E28]"
                        />
                      )}
                    </button>
                  );
                })}
              </nav>
            </div>
          </div>

          {/* Contextual Division Info Banner if user explores another tab */}
          {activeDivision !== 'business' && (
            <div className="bg-[#FFFDF5] border-b border-[#EFE3B6]">
              <div className="max-w-[1160px] mx-auto px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3 text-[14px]">
                <div className="flex items-center gap-2.5 text-[#3B3331]">
                  <Building2 className="w-4 h-4 text-[#D71E28] shrink-0" />
                  <span>
                    You are previewing{' '}
                    <strong className="text-[#141414]">
                      {PRIMARY_DIVISIONS.find((d) => d.id === activeDivision)?.en}
                    </strong>
                    . Explore our dedicated Small Business solutions or schedule a specialist consultation.
                  </span>
                </div>
                <div className="flex items-center gap-4 shrink-0">
                  <button
                    type="button"
                    onClick={() => onOpenModal('appointment')}
                    className="text-[#5A469B] font-semibold hover:underline cursor-pointer whitespace-nowrap"
                  >
                    Speak with a banker ›
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveDivision('business')}
                    className="text-[13px] font-semibold text-[#141414] bg-white border border-[#C7C2BF] px-3 py-1 rounded-full hover:bg-[#F4F0ED] cursor-pointer whitespace-nowrap"
                  >
                    Return to Business Banking
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Tier 3: Business Banking Sub-Navigation Bar */}
          <div className="bg-white border-b border-[#E6E2DF] relative">
            <div className="max-w-[1160px] mx-auto px-4 sm:px-6 overflow-x-auto">
              <nav aria-label="Business Banking Products" className="flex items-center gap-6 sm:gap-7 h-[44px]">
                {BUSINESS_SUBNAV.map((item) => {
                  const isOpen = openMenuId === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setOpenMenuId(isOpen ? null : item.id)}
                      aria-expanded={isOpen}
                      className={`h-full flex items-center text-[13px] whitespace-nowrap shrink-0 transition-colors cursor-pointer border-b-2 ${
                        isOpen
                          ? 'border-[#5A469B] text-[#5A469B] font-semibold'
                          : 'border-transparent text-[#3B3331] hover:text-[#141414] hover:border-[#C7C2BF]'
                      }`}
                    >
                      {lang === 'en' ? item.en : item.es}
                    </button>
                  );
                })}
              </nav>
            </div>

            {/* Interactive Mega Menu Dropdown */}
            {activeSubNav && (
              <div className="absolute left-0 right-0 top-full bg-white border-b border-[#DDD8D4] shadow-xl z-50">
                <div className="max-w-[1160px] mx-auto px-4 sm:px-6 py-7 grid grid-cols-1 lg:grid-cols-12 gap-8">
                  <div className="lg:col-span-8">
                    <div className="flex items-center justify-between mb-4">
                      <div>
                        <h3 className="text-[18px] font-semibold text-[#141414]">
                          {lang === 'en' ? activeSubNav.en : activeSubNav.es}
                        </h3>
                        <p className="text-[13.5px] text-[#665E5C]">{activeSubNav.tagline}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setOpenMenuId(null)}
                        className="p-1.5 text-[#665E5C] hover:text-[#141414] rounded-full hover:bg-[#F4F0ED] cursor-pointer"
                        aria-label="Close menu"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {activeSubNav.links.map((link) => (
                        <button
                          key={link.label}
                          type="button"
                          onClick={() => {
                            setOpenMenuId(null);
                            onOpenModal(link.modal);
                          }}
                          className="text-left p-3.5 rounded-lg border border-[#ECE8E5] hover:border-[#5A469B]/40 hover:bg-[#FAF8FC] transition-colors group cursor-pointer"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[14.5px] font-semibold text-[#5A469B] group-hover:underline">
                              {link.label}
                            </span>
                            <ChevronRight className="w-4 h-4 text-[#5A469B] shrink-0" />
                          </div>
                          <p className="text-[13px] text-[#665E5C] mt-1 leading-snug">
                            {link.description}
                          </p>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Featured Offer Callout */}
                  <div className="lg:col-span-4 bg-[#F8F6F4] rounded-xl p-5 flex flex-col justify-between border border-[#EAE5E1]">
                    <div>
                      <div className="flex items-center gap-1.5 text-[12px] font-semibold text-[#B31B24] mb-1.5">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Featured for your business</span>
                      </div>
                      <h4 className="text-[17px] font-semibold text-[#141414] leading-snug">
                        {activeSubNav.featured.title}
                      </h4>
                      <p className="text-[13.5px] text-[#3B3331] mt-2 leading-relaxed">
                        {activeSubNav.featured.subtitle}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setOpenMenuId(null);
                        onOpenModal(activeSubNav.featured.modal);
                      }}
                      className="mt-5 inline-flex items-center justify-center bg-[#D71E28] hover:bg-[#B31B24] text-white text-[13.5px] font-semibold px-5 py-2.5 rounded-full transition-colors cursor-pointer whitespace-nowrap"
                    >
                      {activeSubNav.featured.cta}
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </>
      )}
    </header>
  );
};

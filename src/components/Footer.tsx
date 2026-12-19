import React, { useState } from 'react';
import { MapPin, Calendar, HelpCircle, ChevronDown, Phone, CheckCircle2, Search } from 'lucide-react';
import { BRANCH_LOCATIONS, COPY, Lang, ModalType } from '../data/businessData';
import { useAuth } from '../context/AuthContext';
import { submitAppointment } from '../lib/api';

interface FooterProps {
  lang: Lang;
  onOpenModal: (modal: ModalType) => void;
  onRecordSaved?: () => void;
  isDashboardView?: boolean;
  onSignOff?: () => void;
}

type HelpDrawer = null | 'location' | 'appointment' | 'quickhelp';

export const Footer: React.FC<FooterProps> = ({
  lang,
  onOpenModal,
  onRecordSaved,
  isDashboardView = false,
  onSignOff,
}) => {
  const t = COPY[lang];
  const { user, getIdToken } = useAuth();
  const [openDrawer, setOpenDrawer] = useState<HelpDrawer>(null);
  const [zipQuery, setZipQuery] = useState('');
  const [apptTopic, setApptTopic] = useState('Open a Business Checking Account');
  const [apptDate, setApptDate] = useState('2026-12-09');
  const [apptEmail, setApptEmail] = useState('');
  const [apptBooked, setApptBooked] = useState(false);
  const [apptSaving, setApptSaving] = useState(false);

  const toggleDrawer = (drawer: HelpDrawer) => {
    setOpenDrawer((prev) => (prev === drawer ? null : drawer));
  };

  const matchedBranches = zipQuery.trim()
    ? BRANCH_LOCATIONS.filter(
        (b) =>
          b.city.toLowerCase().includes(zipQuery.toLowerCase()) ||
          b.state.toLowerCase().includes(zipQuery.toLowerCase()) ||
          b.zip.includes(zipQuery.trim()) ||
          b.name.toLowerCase().includes(zipQuery.toLowerCase())
      )
    : BRANCH_LOCATIONS.slice(0, 3);

  const handleQuickBook = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!apptEmail.trim()) return;
    setApptSaving(true);
    try {
      if (user) {
        const token = await getIdToken();
        if (token) {
          await submitAppointment(token, {
            contactName: user.displayName || 'Business Owner',
            businessName: user.displayName ? `${user.displayName}'s Business` : 'My Business',
            contactEmail: apptEmail.trim(),
            topic: apptTopic,
            meetingMode: 'In-branch visit',
            preferredDate: apptDate,
            preferredTime: '10:30 AM',
          });
          onRecordSaved?.();
        }
      }
    } catch (err) {
      console.error('Could not save quick appointment:', err);
    } finally {
      setApptSaving(false);
      setApptBooked(true);
    }
  };

  const footerLinks = [
    'Privacy, Cookies, Security & Legal',
    'Do Not Sell or Share My Personal Information',
    'Notice of Data Collection',
    'General Terms of Use',
    'Online Access Agreement',
    'Report Fraud',
    'About Wells Fargo',
    'Careers',
    'Inclusion & Accessibility',
    'Sitemap',
  ];

  if (isDashboardView) {
    const leftAuthLinks = [
      { label: 'Privacy, Cookies, Security & Legal', modal: 'security-center' as ModalType },
      { label: 'Notice of Data Collection', modal: 'help' as ModalType },
      { label: 'Do Not Sell or Share My Personal Information', modal: 'help' as ModalType },
    ];
    const rightAuthLinks = [
      { label: 'Online Access Agreement', modal: 'help' as ModalType },
      { label: 'Give Us Feedback', modal: 'appointment' as ModalType },
      { label: 'Contact Us', modal: 'help' as ModalType },
      { label: 'Locations', modal: 'locations' as ModalType },
    ];

    return (
      <footer
        role="contentinfo"
        className="bg-[#F4F0ED] border-t border-[#DCD6D2] text-[#3B3331] py-5"
      >
        <div className="max-w-[1080px] mx-auto px-4 sm:px-6">
          <div className="text-[12.5px] font-semibold text-[#141414] mb-2.5">
            Wells Fargo Online<sup>®</sup>
          </div>

          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 text-[11.5px] text-[#3B3331]">
            <ul className="flex flex-wrap items-center gap-y-1.5">
              {leftAuthLinks.map((item, idx) => (
                <li key={item.label} className="inline-flex items-center">
                  <button
                    type="button"
                    onClick={() => onOpenModal(item.modal)}
                    className="hover:underline hover:text-[#141414] cursor-pointer"
                  >
                    {item.label}
                  </button>
                  {idx < leftAuthLinks.length - 1 && (
                    <span aria-hidden="true" className="mx-2.5 text-[#B5AEA9]">
                      |
                    </span>
                  )}
                </li>
              ))}
            </ul>

            <ul className="flex flex-wrap items-center gap-y-1.5">
              {rightAuthLinks.map((item) => (
                <li key={item.label} className="inline-flex items-center">
                  <button
                    type="button"
                    onClick={() => onOpenModal(item.modal)}
                    className="hover:underline hover:text-[#141414] cursor-pointer"
                  >
                    {item.label}
                  </button>
                  <span aria-hidden="true" className="mx-2.5 text-[#B5AEA9]">
                    |
                  </span>
                </li>
              ))}
              <li className="inline-flex items-center">
                <button
                  type="button"
                  onClick={onSignOff}
                  className="inline-flex items-center gap-1.5 font-semibold text-[#141414] hover:underline cursor-pointer"
                >
                  <svg width="11" height="15" viewBox="0 0 15 21" aria-hidden="true" focusable="false">
                    <path
                      fill="currentColor"
                      d="M7.3 19.2c-3 0-5.5-2.5-5.5-5.5 0-3 2.5-5.5 5.5-5.5s5.5 2.5 5.5 5.5C12.8 16.7 10.3 19.2 7.3 19.2zM4.1 5c0-1.8 1.4-3.2 3.2-3.2 1.8 0 3.2 1.4 3.2 3.2v2.1C9.5 6.6 8.5 6.4 7.3 6.4c-1.1 0-2.2 0.3-3.2 0.7V5zM12.4 8.5V5.1C12.4 2.3 10.1 0 7.3 0 4.5 0 2.2 2.3 2.2 5.1v3.4C0.8 9.8 0 11.6 0 13.7 0 17.7 3.3 21 7.3 21s7.3-3.3 7.3-7.3C14.6 11.6 13.8 9.8 12.4 8.5z"
                    />
                  </svg>
                  <span>Sign Off</span>
                </button>
              </li>
            </ul>
          </div>

          <p className="text-[11px] text-[#665E5C] mt-3">
            © 1999 - 2026 Wells Fargo. NMLSR ID 399801
          </p>
        </div>
      </footer>
    );
  }

  return (
    <footer className="bg-[#F4F0ED] border-t border-[#E2DDD9] text-[#3B3331]">
      <div className="max-w-[1160px] mx-auto px-4 sm:px-6 pt-10 pb-8">
        {/* How can we help? */}
        <h2 className="text-[20px] font-semibold text-[#141414] mb-5">{t.howCanWeHelp}</h2>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pb-6 border-b border-[#DCD6D2]">
          {/* Find a location */}
          <button
            type="button"
            onClick={() => toggleDrawer('location')}
            aria-expanded={openDrawer === 'location'}
            className="flex items-center gap-3 text-left group cursor-pointer py-1"
          >
            <span className="w-9 h-9 rounded-full bg-[#6B6360] text-white flex items-center justify-center shrink-0 group-hover:bg-[#141414] transition-colors">
              <MapPin className="w-4 h-4" />
            </span>
            <span className="inline-flex items-center gap-1.5 text-[14.5px] font-semibold text-[#141414] group-hover:underline">
              <span>{t.findLocation}</span>
              <ChevronDown
                className={`w-4 h-4 transition-transform ${openDrawer === 'location' ? 'rotate-180' : ''}`}
              />
            </span>
          </button>

          {/* Make an appointment */}
          <button
            type="button"
            onClick={() => toggleDrawer('appointment')}
            aria-expanded={openDrawer === 'appointment'}
            className="flex items-center gap-3 text-left group cursor-pointer py-1"
          >
            <span className="w-9 h-9 rounded-full bg-[#6B6360] text-white flex items-center justify-center shrink-0 group-hover:bg-[#141414] transition-colors">
              <Calendar className="w-4 h-4" />
            </span>
            <span className="inline-flex items-center gap-1.5 text-[14.5px] font-semibold text-[#5A469B] underline group-hover:text-[#3F2F75]">
              <span>{t.makeAppointment}</span>
              <ChevronDown
                className={`w-4 h-4 transition-transform ${openDrawer === 'appointment' ? 'rotate-180' : ''}`}
              />
            </span>
          </button>

          {/* Quick help */}
          <button
            type="button"
            onClick={() => toggleDrawer('quickhelp')}
            aria-expanded={openDrawer === 'quickhelp'}
            className="flex items-center gap-3 text-left group cursor-pointer py-1"
          >
            <span className="w-9 h-9 rounded-full bg-[#6B6360] text-white flex items-center justify-center shrink-0 group-hover:bg-[#141414] transition-colors">
              <HelpCircle className="w-4 h-4" />
            </span>
            <span className="inline-flex items-center gap-1.5 text-[14.5px] font-semibold text-[#141414] group-hover:underline">
              <span>{t.quickHelp}</span>
              <ChevronDown
                className={`w-4 h-4 transition-transform ${openDrawer === 'quickhelp' ? 'rotate-180' : ''}`}
              />
            </span>
          </button>
        </div>

        {/* Expandable Inline Utility Panel */}
        {openDrawer === 'location' && (
          <div className="bg-white rounded-xl p-5 my-5 border border-[#DDD7D3]">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <div className="relative flex-1 min-w-[240px] max-w-md">
                <Search className="w-4 h-4 text-[#665E5C] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={zipQuery}
                  onChange={(e) => setZipQuery(e.target.value)}
                  placeholder="Enter City, State, or ZIP (e.g., 94104, Austin, New York)"
                  className="w-full pl-9 pr-3 py-2 text-[14px] border border-[#C7C2BF] rounded-lg"
                />
              </div>
              <button
                type="button"
                onClick={() => onOpenModal('locations')}
                className="text-[13.5px] font-semibold text-[#5A469B] hover:underline cursor-pointer"
              >
                Open full branch locator ›
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {matchedBranches.map((branch) => (
                <div key={branch.id} className="p-3.5 rounded-lg bg-[#FAF8F7] border border-[#EAE5E1]">
                  <div className="flex items-start justify-between gap-2">
                    <div className="text-[14px] font-semibold text-[#141414]">{branch.name}</div>
                    <span className="text-[12px] text-[#665E5C] tabular-nums shrink-0">{branch.distance}</span>
                  </div>
                  <div className="text-[13px] text-[#3B3331] mt-1">
                    {branch.address}, {branch.city}, {branch.state} {branch.zip}
                  </div>
                  <div className="text-[12px] text-[#665E5C] mt-1">{branch.hours}</div>
                  <button
                    type="button"
                    onClick={() => onOpenModal('appointment')}
                    className="mt-2.5 text-[12.5px] font-semibold text-[#5A469B] hover:underline cursor-pointer"
                  >
                    Book banker visit ›
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {openDrawer === 'appointment' && (
          <div className="bg-white rounded-xl p-5 my-5 border border-[#DDD7D3]">
            {apptBooked ? (
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <CheckCircle2 className="w-6 h-6 text-emerald-700 shrink-0" />
                  <div>
                    <div className="text-[15px] font-semibold text-[#141414]">
                      Appointment request confirmed for {apptDate}
                    </div>
                    <div className="text-[13.5px] text-[#3B3331]">
                      Topic: {apptTopic} · Confirmation sent to {apptEmail}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setApptBooked(false)}
                  className="text-[13px] font-semibold text-[#5A469B] hover:underline cursor-pointer"
                >
                  Schedule another
                </button>
              </div>
            ) : (
              <form onSubmit={handleQuickBook} className="grid grid-cols-1 md:grid-cols-4 gap-3 items-end">
                <div>
                  <label className="block text-[12px] font-semibold text-[#3B3331] mb-1">Topic</label>
                  <select
                    value={apptTopic}
                    onChange={(e) => setApptTopic(e.target.value)}
                    className="w-full px-3 py-2 text-[13.5px] border border-[#C7C2BF] rounded-lg bg-white"
                  >
                    <option>Open a Business Checking Account</option>
                    <option>Business Line of Credit / SBA Loan</option>
                    <option>Merchant Services & Clover® POS</option>
                    <option>Payroll & Treasury Review</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[12px] font-semibold text-[#3B3331] mb-1">Preferred Date</label>
                  <input
                    type="date"
                    value={apptDate}
                    onChange={(e) => setApptDate(e.target.value)}
                    className="w-full px-3 py-2 text-[13.5px] border border-[#C7C2BF] rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-[12px] font-semibold text-[#3B3331] mb-1">Business Email</label>
                  <input
                    type="email"
                    required
                    value={apptEmail}
                    onChange={(e) => setApptEmail(e.target.value)}
                    placeholder="owner@company.com"
                    className="w-full px-3 py-2 text-[13.5px] border border-[#C7C2BF] rounded-lg"
                  />
                </div>
                <button
                  type="submit"
                  disabled={apptSaving}
                  className="bg-[#D71E28] hover:bg-[#B31B24] disabled:opacity-70 text-white text-[13.5px] font-semibold px-5 py-2.5 rounded-full transition-colors cursor-pointer whitespace-nowrap"
                >
                  {apptSaving ? 'Confirming...' : 'Confirm appointment'}
                </button>
              </form>
            )}
          </div>
        )}

        {openDrawer === 'quickhelp' && (
          <div className="bg-white rounded-xl p-5 my-5 border border-[#DDD7D3] grid grid-cols-1 md:grid-cols-3 gap-5">
            <div>
              <div className="flex items-center gap-2 text-[14px] font-semibold text-[#141414]">
                <Phone className="w-4 h-4 text-[#D71E28]" />
                <span>National Business Banking Center</span>
              </div>
              <p className="text-[15px] font-semibold text-[#5A469B] mt-1 tabular-nums">1-800-225-5935</p>
              <p className="text-[12.5px] text-[#665E5C] mt-0.5">24 hours a day, 7 days a week</p>
            </div>
            <div>
              <div className="text-[14px] font-semibold text-[#141414]">Popular Quick Actions</div>
              <div className="mt-1.5 flex flex-col gap-1 text-[13px] text-[#5A469B]">
                <button type="button" onClick={() => onOpenModal('prepare-apply')} className="text-left hover:underline cursor-pointer">
                  Documents needed to open business checking ›
                </button>
                <button type="button" onClick={() => onOpenModal('security-center')} className="text-left hover:underline cursor-pointer">
                  Report unauthorized business card activity ›
                </button>
              </div>
            </div>
            <div className="flex items-center md:justify-end">
              <button
                type="button"
                onClick={() => onOpenModal('help')}
                className="bg-white hover:bg-[#F4F0ED] text-[#141414] text-[13.5px] font-semibold px-6 py-2 rounded-full border border-[#3B3331] cursor-pointer whitespace-nowrap"
              >
                Open Help Center
              </button>
            </div>
          </div>
        )}

        {/* Disclosures & Regulatory Footnotes (Authentic Wells Fargo styling) */}
        <div className="pt-6 space-y-3.5 text-[11.5px] text-[#3B3331] leading-[1.55]">
          <p>
            1. Enrollment with Zelle® through Wells Fargo Online® or Wells Fargo Business Online® is required. Terms and conditions apply. To send or receive money with Zelle®, both parties must have an eligible checking or savings account enrolled with Zelle® through their bank. Transactions between enrolled users typically occur in minutes. For your protection, Zelle® should only be used for sending money to friends, family, or others you trust. Neither Wells Fargo nor Zelle® offers purchase protection for payments made with Zelle® — for example, if you do not receive the item you paid for or the item is not as described or as you expected. Payment requests must be sent to enrolled Zelle® users. For more information, view the{' '}
            <button
              type="button"
              onClick={() => onOpenModal('zelle-info')}
              className="text-[#5A469B] underline cursor-pointer"
            >
              Zelle® Transfer Service Addendum to the Wells Fargo Online Access Agreement
            </button>
            . Your mobile carrier&apos;s message and data rates may apply. Account fees (e.g., monthly service, overdraft, Business Account Analysis fees) may apply to Wells Fargo account(s) with which you use Zelle®.
          </p>
          <p>Android, Google Play, Chrome, Pixel and other marks are trademarks of Google LLC.</p>
          <p>
            Apple, the Apple logo, Apple Pay, Apple Watch, Face ID, iCloud Keychain, iPad, iPad Pro, iPhone, iTunes, Mac, Safari, and Touch ID are trademarks of Apple Inc., registered in the U.S. and other countries. Apple Wallet is a trademark of Apple Inc. App Store is a service mark of Apple Inc.
          </p>
          <p>
            Merchant Services are provided by Wells Fargo Bank, N.A., subject to review and approval, and are not deposit products. For next business day funding you must use a Wells Fargo business or commercial deposit account.
          </p>
          <p>
            Zelle® and the Zelle® related marks are wholly owned by Early Warning Services, LLC and are used herein under license.
          </p>
          <p>Deposit products offered by Wells Fargo Bank, N.A. Member FDIC.</p>

          {/* Equal Housing Lender */}
          <div className="flex items-center gap-2 pt-1 text-[#141414] font-semibold">
            <svg width="16" height="14" viewBox="0 0 16 14" fill="none" aria-hidden="true">
              <path d="M8 1L1 5.5H2.5V13H13.5V5.5H15L8 1Z" stroke="#141414" strokeWidth="1.2" />
              <line x1="5.2" y1="7.8" x2="10.8" y2="7.8" stroke="#141414" strokeWidth="1.2" />
              <line x1="5.2" y1="10.2" x2="10.8" y2="10.2" stroke="#141414" strokeWidth="1.2" />
            </svg>
            <span>Equal Housing Lender</span>
          </div>

          <p className="text-[11px] text-[#665E5C] pt-1">DT1-10012026-12-8613332-1.1</p>
        </div>

        {/* Bottom Legal Links Bar */}
        <div className="mt-6 pt-5 border-t border-[#DCD6D2]">
          <div className="flex flex-wrap items-center gap-y-2 text-[11.5px] text-[#3B3331]">
            {footerLinks.map((link, idx) => (
              <React.Fragment key={link}>
                <button
                  type="button"
                  onClick={() => onOpenModal(link.includes('Fraud') || link.includes('Security') ? 'security-center' : 'help')}
                  className="hover:underline hover:text-[#141414] cursor-pointer"
                >
                  {link}
                </button>
                {idx < footerLinks.length - 1 && (
                  <span aria-hidden="true" className="mx-3 text-[#B5AEA9]">
                    |
                  </span>
                )}
              </React.Fragment>
            ))}
          </div>
          <p className="text-[11.5px] text-[#3B3331] mt-4">
            © 1999 - 2026 Wells Fargo. NMLSR ID 399801
          </p>
        </div>
      </div>
    </footer>
  );
};

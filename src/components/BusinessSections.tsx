import React, { useState } from 'react';
import {
  ChevronRight,
  ChevronLeft,
  MessageSquare,
  Bell,
  Lock,
  Send,
  ArrowDownLeft,
  QrCode,
  CheckCircle2,
} from 'lucide-react';
import { COPY, IMAGES, Lang, ModalType } from '../data/businessData';

interface BusinessSectionsProps {
  lang: Lang;
  onOpenModal: (modal: ModalType) => void;
}

type ZelleScreen = 'home' | 'send' | 'request' | 'qr' | 'activity' | 'recipients' | 'preferences' | 'help';

/* Custom thin-stroke Wells Fargo outline SVG icons matching screenshot */
const CardOutlineIcon = () => (
  <svg width="42" height="32" viewBox="0 0 42 32" fill="none" aria-hidden="true">
    <rect x="1.5" y="2.5" width="39" height="27" rx="3.5" stroke="#3B3331" strokeWidth="1.4" />
    <line x1="1.5" y1="10" x2="40.5" y2="10" stroke="#3B3331" strokeWidth="1.4" />
    <rect x="6.5" y="16" width="8" height="5" rx="1" stroke="#3B3331" strokeWidth="1.2" />
    <line x1="18" y1="19" x2="34" y2="19" stroke="#3B3331" strokeWidth="1.2" strokeLinecap="round" />
  </svg>
);

const MobilePayOutlineIcon = () => (
  <svg width="38" height="38" viewBox="0 0 38 38" fill="none" aria-hidden="true">
    <rect x="8" y="6" width="18" height="28" rx="3" stroke="#3B3331" strokeWidth="1.4" />
    <line x1="8" y1="11.5" x2="26" y2="11.5" stroke="#3B3331" strokeWidth="1.2" />
    <line x1="8" y1="28.5" x2="26" y2="28.5" stroke="#3B3331" strokeWidth="1.2" />
    <line x1="14.5" y1="31.2" x2="19.5" y2="31.2" stroke="#3B3331" strokeWidth="1.3" strokeLinecap="round" />
    <path d="M13 18.5H21M13 22H18.5" stroke="#3B3331" strokeWidth="1.3" strokeLinecap="round" />
    <path d="M27.5 3.5C30.8 5.2 32.5 8.2 32.5 11.5" stroke="#3B3331" strokeWidth="1.3" strokeLinecap="round" />
    <path d="M26 7C28 8 29.2 9.8 29.2 11.8" stroke="#3B3331" strokeWidth="1.3" strokeLinecap="round" />
  </svg>
);

const FundingHandOutlineIcon = () => (
  <svg width="42" height="38" viewBox="0 0 42 38" fill="none" aria-hidden="true">
    <circle cx="22" cy="11.5" r="8" stroke="#3B3331" strokeWidth="1.4" />
    <path
      d="M22 7.5V15.5M24.2 9.5C24.2 8.6 23.2 8 22 8C20.8 8 19.8 8.6 19.8 9.5C19.8 10.4 20.8 10.9 22 11.2C23.2 11.5 24.3 12 24.3 13C24.3 14 23.3 14.6 22 14.6C20.7 14.6 19.7 14 19.7 13"
      stroke="#3B3331"
      strokeWidth="1.25"
      strokeLinecap="round"
    />
    <path
      d="M7 25.5L13.5 23.5C15.2 23 17 23.3 18.4 24.3L22.5 26.5H27.5C29 26.5 30 27.5 29.7 28.8C29.4 29.9 28.4 30.5 27 30.5H19.5"
      stroke="#3B3331"
      strokeWidth="1.4"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M7 31.5L17.2 33.8C18.8 34.1 20.5 33.9 22 33.3L33.5 28.5C34.8 27.9 35.3 26.5 34.7 25.4C34.1 24.3 32.8 24 31.6 24.5L27 26.5"
      stroke="#3B3331"
      strokeWidth="1.4"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

const CheckOutlineIcon = () => (
  <svg width="42" height="32" viewBox="0 0 42 32" fill="none" aria-hidden="true">
    <rect x="1.5" y="4.5" width="39" height="23" rx="2.5" stroke="#3B3331" strokeWidth="1.4" />
    <path
      d="M11 11V21M13 13C13 12.1 12.1 11.5 11 11.5C9.9 11.5 9 12.1 9 13C9 13.9 9.9 14.4 11 14.7C12.1 15 13.1 15.5 13.1 16.5C13.1 17.5 12.2 18.1 11 18.1C9.8 18.1 8.9 17.5 8.9 16.5"
      stroke="#3B3331"
      strokeWidth="1.25"
      strokeLinecap="round"
    />
    <line x1="18" y1="13" x2="34" y2="13" stroke="#3B3331" strokeWidth="1.3" strokeLinecap="round" />
    <line x1="18" y1="18.5" x2="30" y2="18.5" stroke="#3B3331" strokeWidth="1.3" strokeLinecap="round" />
  </svg>
);

export const BusinessSections: React.FC<BusinessSectionsProps> = ({ lang, onOpenModal }) => {
  const t = COPY[lang];
  const [zelleScreen, setZelleScreen] = useState<ZelleScreen>('home');
  const [zelleRecipient, setZelleRecipient] = useState('Pacific Packaging Co.');
  const [zelleAmount, setZelleAmount] = useState('450.00');
  const [zelleSubmitted, setZelleSubmitted] = useState(false);

  const bankingCards: {
    icon: React.ReactNode;
    title: string;
    body: string;
    cta: string;
    modal: ModalType;
  }[] = [
    {
      icon: <CardOutlineIcon />,
      title: 'Signify Business Cash® Card',
      body: 'Earn a $500 cash rewards bonus. Terms apply.',
      cta: 'Learn more',
      modal: 'credit-card',
    },
    {
      icon: <MobilePayOutlineIcon />,
      title: 'Take payments anytime, anywhere',
      body: 'Get paid. Manage operations. Drive growth. All with one connected platform.',
      cta: 'Merchant Services',
      modal: 'merchant-services',
    },
    {
      icon: <FundingHandOutlineIcon />,
      title: 'Funding for your business',
      body: 'Access funds for growth and cash flow when you need them',
      cta: 'Business lines and loans',
      modal: 'lines-loans',
    },
    {
      icon: <CheckOutlineIcon />,
      title: 'Banking services evolved',
      body: 'Explore business checking accounts that work for you today and tomorrow',
      cta: 'Business checking',
      modal: 'checking-bonus',
    },
  ];

  const whyCards = [
    {
      title: 'Tailored',
      body: 'We provide personalized options by working with you to develop a deep, long-term understanding of your business.',
      image: IMAGES.whyTailored,
      alt: 'Small business plant nursery owner smiling among potted plants',
      modal: 'product-selector' as ModalType,
    },
    {
      title: 'Supportive',
      body: 'Our bankers have the knowledge to help you move your business forward — now and in the future.',
      image: IMAGES.whySupportive,
      alt: 'Two smiling bakery co-owners reviewing plans together in their shop',
      modal: 'appointment' as ModalType,
    },
    {
      title: 'Simple',
      body: 'We provide easy-to-use products, tools, and resources for businesses to help simplify your financial life.',
      image: IMAGES.whySimple,
      alt: 'Restaurant owner and chef collaborating over a tablet in a commercial kitchen',
      modal: 'checking-bonus' as ModalType,
    },
  ];

  const resourceCards = [
    {
      title: 'Get the right resources for right now',
      body: "We're here to support you with tips, tools, and guidance to help your business thrive.",
      cta: 'Explore now',
      image: IMAGES.resourceRightNow,
      alt: 'Small business shop owner smiling while checking business tools on a tablet',
      modal: 'business-resources' as ModalType,
    },
    {
      title: 'Prepare before you apply',
      body: "Gather the documents you'll need to open a business checking account.",
      cta: 'Get started',
      image: IMAGES.resourcePrepare,
      alt: 'Small business owner reviewing business documents beside a laptop',
      modal: 'prepare-apply' as ModalType,
    },
    {
      title: 'Help protect your business',
      body: 'Learn more about trademarks, copyrights, and patents.',
      cta: 'Read the article',
      image: IMAGES.resourceProtect,
      alt: 'Two small business co-owners discussing brand protection in their workshop',
      modal: 'protect-business' as ModalType,
    },
    {
      title: 'Payroll Services',
      body: 'Helping you meet your payroll and HR needs.',
      cta: 'Learn more',
      image: IMAGES.resourcePayroll,
      alt: 'Ceramics studio owner managing payroll and paperwork at her desk',
      modal: 'payroll' as ModalType,
    },
  ];

  const handleSimulatedZelleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setZelleSubmitted(true);
    setTimeout(() => {
      setZelleSubmitted(false);
      setZelleScreen('activity');
    }, 1100);
  };

  return (
    <main>
      {/* SECTION 1: Wells Fargo Business Banking (4-Card Grid) */}
      <section className="bg-white py-14 md:py-16">
        <div className="max-w-[1160px] mx-auto px-4 sm:px-6">
          <div className="wf-gold-bar mb-5" />
          <h2 className="text-center text-[32px] sm:text-[38px] font-light text-[#141414] tracking-[-0.015em] mb-11">
            {t.sectionBankingTitle}
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {bankingCards.map((card) => (
              <div
                key={card.title}
                onClick={() => onOpenModal(card.modal)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onOpenModal(card.modal);
                  }
                }}
                className="wf-feature-card rounded-[12px] p-6 flex flex-col justify-between cursor-pointer text-left group min-h-[250px]"
              >
                <div>
                  <div className="h-[46px] flex items-center justify-center mb-4">
                    {card.icon}
                  </div>
                  <h3 className="text-[19px] font-normal text-[#141414] leading-[1.28]">
                    {card.title}
                  </h3>
                  <p className="text-[14px] text-[#3B3331] mt-2.5 leading-[1.48]">
                    {card.body}
                  </p>
                </div>
                <div className="mt-6 pt-1 inline-flex items-center gap-1 text-[14.5px] font-semibold text-[#5A469B] group-hover:text-[#3F2F75] group-hover:underline">
                  <span>{card.cta}</span>
                  <ChevronRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* SECTION 2: Product Selector Split Editorial Banner */}
      <section className="bg-white pb-14 md:pb-16">
        <div className="max-w-[1160px] mx-auto px-4 sm:px-6">
          <div className="relative overflow-hidden bg-white min-h-[380px] md:min-h-[420px] grid grid-cols-1 md:grid-cols-12 items-center">
            {/* Full-bleed right-aligned photo on desktop */}
            <div className="hidden md:block absolute inset-y-0 right-0 w-[68%] pointer-events-none">
              <img
                src={IMAGES.productSelectorDesigner}
                alt="Small business fashion studio owner using a tablet"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover object-center"
              />
              {/* Smooth white fade blending the photo into the left white copy area */}
              <div
                aria-hidden="true"
                className="absolute inset-y-0 left-0 w-[44%] bg-gradient-to-r from-white via-white/85 to-transparent"
              />
            </div>

            {/* Left Copy Column */}
            <div className="md:col-span-6 relative z-10 py-8 md:py-12 md:pr-8">
              <h2 className="text-[32px] sm:text-[40px] font-light text-[#141414] leading-[1.16] tracking-[-0.015em] max-w-[420px] text-balance">
                {t.selectorTitle}
              </h2>
              <p className="text-[16.5px] text-[#2B2523] mt-4 max-w-[380px] leading-[1.45]">
                {t.selectorSubtitle}
              </p>
              <div className="mt-7">
                <button
                  type="button"
                  onClick={() => onOpenModal('product-selector')}
                  className="bg-white hover:bg-[#F4F0ED] text-[#141414] text-[14.5px] font-semibold px-10 py-2.5 rounded-full border border-[#3B3331] transition-colors cursor-pointer whitespace-nowrap"
                >
                  {t.getStarted}
                </button>
              </div>
            </div>

            {/* Mobile Photo */}
            <div className="md:hidden mt-4 rounded-xl overflow-hidden">
              <img
                src={IMAGES.productSelectorDesigner}
                alt="Small business fashion studio owner using a tablet"
                referrerPolicy="no-referrer"
                className="w-full aspect-[16/10] object-cover"
              />
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 3: Why choose Wells Fargo? */}
      <section className="bg-[#F8F7F6] py-14 md:py-16 border-t border-[#ECE9E6]">
        <div className="max-w-[1160px] mx-auto px-4 sm:px-6">
          <div className="wf-gold-bar mb-5" />
          <h2 className="text-center text-[32px] sm:text-[38px] font-light text-[#141414] tracking-[-0.015em] mb-11">
            {t.whyTitle}
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {whyCards.map((card) => (
              <article
                key={card.title}
                onClick={() => onOpenModal(card.modal)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onOpenModal(card.modal);
                  }
                }}
                className="bg-white rounded-[10px] overflow-hidden shadow-[0_2px_12px_rgba(0,0,0,0.06)] hover:shadow-[0_8px_22px_rgba(0,0,0,0.1)] transition-all duration-150 hover:-translate-y-0.5 cursor-pointer flex flex-col border border-[#EAE6E3]/80"
              >
                <div className="aspect-[16/10] w-full overflow-hidden bg-[#EAE6E3]">
                  <img
                    src={card.image}
                    alt={card.alt}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="p-6 pb-8 flex-1">
                  <h3 className="text-[22px] font-normal text-[#141414] leading-snug">
                    {card.title}
                  </h3>
                  <p className="text-[14.5px] text-[#3B3331] mt-3 leading-[1.52]">
                    {card.body}
                  </p>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* SECTION 4: Zelle® for your business (Deep Teal Banner + Interactive Mobile Mockup) */}
      <section className="wf-zelle-bg text-white py-14 md:py-16">
        <div className="max-w-[1160px] mx-auto px-4 sm:px-6">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-10 items-center">
            {/* Left: Interactive Wells Fargo Mobile Zelle® Simulator */}
            <div className="md:col-span-5 flex justify-center md:justify-end md:pr-6">
              <div className="w-[264px] bg-white text-[#141414] rounded-[28px] shadow-[0_18px_48px_rgba(0,0,0,0.34)] border-[5px] border-[#E8EDF0] overflow-hidden select-none">
                {/* Simulated App Top Bar */}
                <div className="px-4 pt-4 pb-2 flex items-center justify-between text-[#3B3331]">
                  <button
                    type="button"
                    onClick={() => setZelleScreen('home')}
                    aria-label="Back to Zelle home"
                    className={`p-1 rounded-full hover:bg-[#F4F0ED] cursor-pointer ${
                      zelleScreen === 'home' ? 'opacity-60' : 'opacity-100 text-[#5A469B]'
                    }`}
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <div className="flex items-center gap-3 text-[11px]">
                    <MessageSquare className="w-3.5 h-3.5 text-[#5A469B]" />
                    <Bell className="w-3.5 h-3.5 text-[#3B3331]" />
                    <span className="inline-flex items-center gap-1 text-[10.5px] text-[#3B3331]">
                      <Lock className="w-3 h-3" />
                      Sign off
                    </span>
                  </div>
                </div>

                {/* Phone Screen Content */}
                <div className="px-4 pb-5 min-h-[372px] flex flex-col justify-between">
                  {zelleScreen === 'home' && (
                    <>
                      <div>
                        <div className="text-[14.5px] font-normal text-[#3B3331] mt-1 mb-5">
                          Send Money with{' '}
                          <span className="font-bold text-[#6D1ED4] tracking-tight">Zelle®</span>
                        </div>

                        {/* 3 Purple Action Circles */}
                        <div className="grid grid-cols-3 gap-2 mb-6 text-center">
                          <button
                            type="button"
                            onClick={() => setZelleScreen('send')}
                            className="flex flex-col items-center gap-1.5 group cursor-pointer"
                          >
                            <span className="w-11 h-11 rounded-full bg-[#6D1ED4] group-hover:bg-[#5714B0] text-white flex items-center justify-center shadow-sm transition-colors">
                              <Send className="w-4 h-4" />
                            </span>
                            <span className="text-[11px] font-medium text-[#3B3331]">Send</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setZelleScreen('request')}
                            className="flex flex-col items-center gap-1.5 group cursor-pointer"
                          >
                            <span className="w-11 h-11 rounded-full bg-[#6D1ED4] group-hover:bg-[#5714B0] text-white flex items-center justify-center shadow-sm transition-colors">
                              <ArrowDownLeft className="w-4 h-4" />
                            </span>
                            <span className="text-[11px] font-medium text-[#3B3331]">Request</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setZelleScreen('qr')}
                            className="flex flex-col items-center gap-1.5 group cursor-pointer"
                          >
                            <span className="w-11 h-11 rounded-full bg-[#6D1ED4] group-hover:bg-[#5714B0] text-white flex items-center justify-center shadow-sm transition-colors">
                              <QrCode className="w-4 h-4" />
                            </span>
                            <span className="text-[11px] font-medium text-[#3B3331]">QR code</span>
                          </button>
                        </div>

                        {/* Interactive Menu List */}
                        <div className="divide-y divide-[#ECE8E5] border-t border-b border-[#ECE8E5]">
                          {[
                            { label: 'Activity', screen: 'activity' as ZelleScreen },
                            { label: 'Recipients', screen: 'recipients' as ZelleScreen },
                            { label: 'Zelle® Preferences', screen: 'preferences' as ZelleScreen },
                            { label: 'Help', screen: 'help' as ZelleScreen },
                          ].map((row) => (
                            <button
                              key={row.label}
                              type="button"
                              onClick={() => setZelleScreen(row.screen)}
                              className="w-full py-3 px-1 flex items-center justify-between text-[12.5px] text-[#141414] hover:bg-[#F8F6FA] transition-colors cursor-pointer"
                            >
                              <span>{row.label}</span>
                              <ChevronRight className="w-3.5 h-3.5 text-[#665E5C]" />
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="text-[9.5px] text-[#665E5C] pt-4">
                        Wells Fargo Bank, N.A. Member FDIC.
                      </div>
                    </>
                  )}

                  {(zelleScreen === 'send' || zelleScreen === 'request') && (
                    <form onSubmit={handleSimulatedZelleSubmit} className="flex flex-col justify-between flex-1">
                      <div>
                        <div className="text-[14px] font-semibold text-[#141414] mb-1">
                          {zelleScreen === 'send' ? 'Send with Zelle®' : 'Request with Zelle®'}
                        </div>
                        <p className="text-[11px] text-[#665E5C] mb-3">
                          {zelleScreen === 'send'
                            ? 'Pay suppliers or reimburse staff in minutes.'
                            : 'Request instant payment from a customer.'}
                        </p>
                        <label className="block text-[10.5px] text-[#665E5C] mb-1">Recipient</label>
                        <select
                          value={zelleRecipient}
                          onChange={(e) => setZelleRecipient(e.target.value)}
                          className="w-full text-[12px] border border-[#C7C2BF] rounded-md px-2 py-1.5 mb-3 bg-white"
                        >
                          <option>Pacific Packaging Co.</option>
                          <option>Harborview Retail LLC</option>
                          <option>Maya Chen (Employee)</option>
                        </select>
                        <label className="block text-[10.5px] text-[#665E5C] mb-1">Amount (USD)</label>
                        <input
                          type="number"
                          step="0.01"
                          min="1"
                          value={zelleAmount}
                          onChange={(e) => setZelleAmount(e.target.value)}
                          className="w-full text-[16px] font-semibold border border-[#C7C2BF] rounded-md px-2.5 py-1.5 tabular-nums mb-3"
                        />
                        {zelleSubmitted && (
                          <div className="flex items-center gap-1.5 text-[11.5px] text-emerald-700 font-medium mb-2">
                            <CheckCircle2 className="w-4 h-4" />
                            <span>
                              {zelleScreen === 'send' ? 'Payment sent!' : 'Request delivered!'}
                            </span>
                          </div>
                        )}
                      </div>
                      <button
                        type="submit"
                        className="w-full bg-[#6D1ED4] hover:bg-[#5714B0] text-white text-[12.5px] font-semibold py-2 rounded-full cursor-pointer"
                      >
                        {zelleScreen === 'send' ? `Send $${zelleAmount}` : `Request $${zelleAmount}`}
                      </button>
                    </form>
                  )}

                  {zelleScreen === 'qr' && (
                    <div className="flex flex-col items-center justify-between flex-1 text-center py-2">
                      <div>
                        <div className="text-[14px] font-semibold text-[#141414]">Business QR Code</div>
                        <p className="text-[11px] text-[#665E5C] mt-1">
                          Customers scan to pay your enrolled business account directly.
                        </p>
                      </div>
                      <div className="p-4 border-2 border-[#6D1ED4]/25 rounded-xl bg-[#FAF8FD]">
                        <QrCode className="w-24 h-24 text-[#141414]" />
                      </div>
                      <div className="text-[11px] text-[#3B3331] font-medium">
                        payments@yourbusiness.com
                      </div>
                    </div>
                  )}

                  {zelleScreen === 'activity' && (
                    <div className="flex flex-col justify-between flex-1">
                      <div>
                        <div className="text-[14px] font-semibold text-[#141414] mb-3">Recent Activity</div>
                        <div className="space-y-2.5 text-[11.5px]">
                          <div className="flex justify-between pb-2 border-b border-[#ECE8E5]">
                            <div>
                              <div className="font-medium text-[#141414]">Harborview Retail</div>
                              <div className="text-[10px] text-[#665E5C]">Received · Dec 4</div>
                            </div>
                            <div className="font-semibold text-emerald-700 tabular-nums">+$2,650.00</div>
                          </div>
                          <div className="flex justify-between pb-2 border-b border-[#ECE8E5]">
                            <div>
                              <div className="font-medium text-[#141414]">Pacific Packaging</div>
                              <div className="text-[10px] text-[#665E5C]">Sent · Dec 2</div>
                            </div>
                            <div className="font-semibold text-[#141414] tabular-nums">-$1,340.00</div>
                          </div>
                          <div className="flex justify-between">
                            <div>
                              <div className="font-medium text-[#141414]">Maya Chen</div>
                              <div className="text-[10px] text-[#665E5C]">Reimbursement · Nov 29</div>
                            </div>
                            <div className="font-semibold text-[#141414] tabular-nums">-$218.50</div>
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setZelleScreen('home')}
                        className="w-full border border-[#6D1ED4] text-[#6D1ED4] text-[12px] font-semibold py-1.5 rounded-full cursor-pointer"
                      >
                        Back to Zelle®
                      </button>
                    </div>
                  )}

                  {(zelleScreen === 'recipients' || zelleScreen === 'preferences' || zelleScreen === 'help') && (
                    <div className="flex flex-col justify-between flex-1">
                      <div>
                        <div className="text-[14px] font-semibold text-[#141414] mb-2 capitalize">
                          {zelleScreen === 'preferences' ? 'Zelle® Preferences' : zelleScreen}
                        </div>
                        {zelleScreen === 'recipients' && (
                          <ul className="space-y-2 text-[12px] text-[#3B3331]">
                            <li className="p-2 rounded bg-[#F8F6FA]">Pacific Packaging Co. · Supplier</li>
                            <li className="p-2 rounded bg-[#F8F6FA]">Harborview Retail LLC · Customer</li>
                            <li className="p-2 rounded bg-[#F8F6FA]">Maya Chen · Employee</li>
                          </ul>
                        )}
                        {zelleScreen === 'preferences' && (
                          <div className="space-y-2 text-[11.5px] text-[#3B3331]">
                            <p>
                              <strong>Deposit Account:</strong> Navigate Business Checking ...4821
                            </p>
                            <p>
                              <strong>Enrolled Email:</strong> billing@yourbusiness.com
                            </p>
                            <p>
                              <strong>Daily Send Limit:</strong> $7,500 (eligible business accounts)
                            </p>
                          </div>
                        )}
                        {zelleScreen === 'help' && (
                          <p className="text-[11.5px] text-[#3B3331] leading-relaxed">
                            Only send money to customers, suppliers, and staff you know and trust. Enrolled transfers typically complete in minutes with $0 Wells Fargo transfer fee.
                          </p>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => setZelleScreen('home')}
                        className="w-full border border-[#6D1ED4] text-[#6D1ED4] text-[12px] font-semibold py-1.5 rounded-full cursor-pointer"
                      >
                        Done
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Right: Zelle® for Business Value Prop & Store Badges */}
            <div className="md:col-span-7 text-left max-w-[520px]">
              <h2 className="text-[32px] sm:text-[38px] font-semibold text-white leading-[1.15] tracking-[-0.01em]">
                {t.zelleTitle}
              </h2>
              <p className="text-[22px] sm:text-[26px] font-light text-white/95 mt-1.5">
                {t.zelleSubtitle}
              </p>

              <ul className="mt-6 space-y-3 text-[18px] font-semibold text-white">
                <li>
                  Get paid by your customers<sup className="text-[12px] ml-0.5">1</sup>
                </li>
                <li>
                  Pay your suppliers<sup className="text-[12px] ml-0.5">1</sup>
                </li>
                <li>
                  Issue reimbursements<sup className="text-[12px] ml-0.5">1</sup>
                </li>
              </ul>

              {/* App Store & Google Play Buttons */}
              <div className="mt-7 flex flex-wrap items-center gap-3.5">
                <button
                  type="button"
                  onClick={() => onOpenModal('zelle-info')}
                  className="bg-black hover:bg-[#1E1E1E] text-white border border-white/40 rounded-[7px] px-4 py-2 flex items-center gap-2.5 transition-colors cursor-pointer"
                >
                  <svg width="20" height="24" viewBox="0 0 20 24" fill="currentColor" aria-hidden="true">
                    <path d="M16.52 12.68c-.03-2.55 2.08-3.78 2.18-3.84-1.19-1.74-3.04-1.97-3.69-2-1.56-.16-3.07.93-3.87.93-.8 0-2.03-.91-3.34-.88-1.72.03-3.31 1-4.19 2.54-1.8 3.12-.46 7.73 1.28 10.26.86 1.24 1.88 2.63 3.22 2.58 1.29-.05 1.78-.83 3.35-.83 1.56 0 2 .83 3.36.8 1.39-.02 2.27-1.26 3.12-2.5.99-1.44 1.39-2.84 1.41-2.91-.03-.01-2.7-1.04-2.73-4.15zM13.99 5.01c.71-.86 1.19-2.05 1.06-3.24-1.02.04-2.26.68-2.99 1.54-.65.75-1.23 1.97-1.07 3.13 1.14.09 2.3-.58 3-1.43z" />
                  </svg>
                  <div className="text-left leading-tight">
                    <div className="text-[9.5px] font-normal opacity-90">Download on the</div>
                    <div className="text-[15px] font-semibold -mt-0.5">App Store</div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => onOpenModal('zelle-info')}
                  className="bg-black hover:bg-[#1E1E1E] text-white border border-white/40 rounded-[7px] px-4 py-2 flex items-center gap-2.5 transition-colors cursor-pointer"
                >
                  <svg width="20" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                    <path d="M3 2.5L14 12L3 21.5V2.5Z" fill="#00D2FF" />
                    <path d="M14 12L17.8 8.2L5.2 1.2L14 12Z" fill="#00F076" />
                    <path d="M14 12L5.2 22.8L17.8 15.8L14 12Z" fill="#FF3A44" />
                    <path d="M17.8 8.2L14 12L17.8 15.8L21.5 13.7C22.4 13.2 22.4 10.8 21.5 10.3L17.8 8.2Z" fill="#FFC900" />
                  </svg>
                  <div className="text-left leading-tight">
                    <div className="text-[9px] font-normal uppercase tracking-wider opacity-90">GET IT ON</div>
                    <div className="text-[15px] font-semibold -mt-0.5">Google Play</div>
                  </div>
                </button>
              </div>

              <div className="mt-6 space-y-2.5 text-[11.5px] text-white/85 leading-relaxed">
                <p>Screen image is simulated</p>
                <p>
                  Zelle® and the Zelle® related marks are owned by Early Warning Services, LLC and used under license.
                </p>
                <p>Terms apply.</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 5: Business resources (2x2 Grid) */}
      <section className="bg-white py-14 md:py-16">
        <div className="max-w-[1160px] mx-auto px-4 sm:px-6">
          <div className="wf-gold-bar mb-5" />
          <h2 className="text-center text-[32px] sm:text-[38px] font-light text-[#141414] tracking-[-0.015em] mb-12">
            {t.resourcesTitle}
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-12">
            {resourceCards.map((item) => (
              <article key={item.title} className="flex flex-col">
                <div
                  onClick={() => onOpenModal(item.modal)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onOpenModal(item.modal);
                    }
                  }}
                  className="aspect-[16/9] w-full rounded-[12px] overflow-hidden bg-[#EAE6E3] cursor-pointer group"
                >
                  <img
                    src={item.image}
                    alt={item.alt}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                  />
                </div>
                <h3 className="text-[22px] sm:text-[24px] font-semibold text-[#141414] mt-5 leading-snug">
                  {item.title}
                </h3>
                <p className="text-[15px] text-[#3B3331] mt-2 leading-[1.5]">
                  {item.body}
                </p>
                <div className="mt-5">
                  <button
                    type="button"
                    onClick={() => onOpenModal(item.modal)}
                    className="bg-white hover:bg-[#F4F0ED] text-[#141414] text-[14px] font-semibold px-7 py-2 rounded-full border border-[#3B3331] transition-colors cursor-pointer whitespace-nowrap"
                  >
                    {item.cta}
                  </button>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>
    </main>
  );
};

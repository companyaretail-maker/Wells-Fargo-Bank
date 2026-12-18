export type Lang = 'en' | 'es';

export type ModalType =
  | null
  | 'checking-bonus'
  | 'credit-card'
  | 'merchant-services'
  | 'lines-loans'
  | 'savings-cds'
  | 'payroll'
  | 'product-selector'
  | 'prepare-apply'
  | 'protect-business'
  | 'business-resources'
  | 'enroll'
  | 'passkey'
  | 'forgot'
  | 'security-center'
  | 'locations'
  | 'appointment'
  | 'help'
  | 'zelle-info';

export const IMAGES = {
  productSelectorDesigner: '/src/assets/images/product_selector_designer_1796523858240.jpg',
  whyTailored: '/src/assets/images/why_tailored_nursery_1796523867893.jpg',
  whySupportive: '/src/assets/images/why_supportive_bakery_1796523860623.jpg',
  whySimple: '/src/assets/images/why_simple_kitchen_1796523868715.jpg',
  resourceRightNow: '/src/assets/images/resource_shop_tablet_1796523870999.jpg',
  resourcePrepare: '/src/assets/images/resource_apply_laptop_1796523870328.jpg',
  resourceProtect: '/assets/images/resource_protect.jpg',
  resourcePayroll: '/assets/images/resource_payroll.jpg',
};

export const PRIMARY_DIVISIONS = [
  { id: 'personal', en: 'Personal', es: 'Personal' },
  { id: 'investing', en: 'Investing & Wealth Management', es: 'Inversiones y Patrimonio' },
  { id: 'business', en: 'Business Banking', es: 'Banca Comercial' },
  { id: 'commercial', en: 'Commercial Banking', es: 'Banca Corporativa Media' },
  { id: 'corporate', en: 'Corporate & Investment Banking', es: 'Banca Corporativa y de Inversión' },
  { id: 'about', en: 'About Wells Fargo', es: 'Acerca de Wells Fargo' },
] as const;

export interface SubNavItem {
  id: string;
  en: string;
  es: string;
  modal: ModalType;
  tagline: string;
  links: { label: string; description: string; modal: ModalType }[];
  featured: { title: string; subtitle: string; cta: string; modal: ModalType };
}

export const BUSINESS_SUBNAV: SubNavItem[] = [
  {
    id: 'checking',
    en: 'Checking',
    es: 'Cuentas de cheques',
    modal: 'checking-bonus',
    tagline: 'Business checking designed to grow with your company',
    links: [
      {
        label: 'Initiate Business Checking®',
        description: 'Essential everyday banking for new and growing businesses ($10/mo, waivable).',
        modal: 'checking-bonus',
      },
      {
        label: 'Navigate Business Checking®',
        description: 'More transactions, higher cash deposit limits, and earnings credit ($25/mo, waivable).',
        modal: 'checking-bonus',
      },
      {
        label: 'Optimize Business Checking®',
        description: 'Treasury management and dedicated support for complex business operations.',
        modal: 'checking-bonus',
      },
      {
        label: 'Prepare Before You Apply',
        description: 'Interactive document checklist by entity structure (LLC, Corp, Sole Prop).',
        modal: 'prepare-apply',
      },
    ],
    featured: {
      title: 'Earn up to an $825 cash bonus',
      subtitle: 'Open a qualifying Wells Fargo business checking account and complete qualifying deposits.',
      cta: 'View offer details',
      modal: 'checking-bonus',
    },
  },
  {
    id: 'savings',
    en: 'Savings & CDs',
    es: 'Ahorros y CDs',
    modal: 'savings-cds',
    tagline: 'Put idle business reserves to work with competitive yields',
    links: [
      {
        label: 'Business Market Rate Savings',
        description: 'Flexible liquidity with tiered interest rates and easy transfers.',
        modal: 'savings-cds',
      },
      {
        label: 'Business Platinum Savings',
        description: 'Higher promotional relationship rates for larger cash reserves.',
        modal: 'savings-cds',
      },
      {
        label: 'Business Time Accounts (CDs)',
        description: 'Fixed-rate terms from 3 to 12 months with guaranteed returns.',
        modal: 'savings-cds',
      },
    ],
    featured: {
      title: 'Business Savings & CD Calculator',
      subtitle: 'Estimate your annual interest earnings across Wells Fargo reserve accounts.',
      cta: 'Calculate earnings',
      modal: 'savings-cds',
    },
  },
  {
    id: 'credit-cards',
    en: 'Credit Cards',
    es: 'Tarjetas de crédito',
    modal: 'credit-card',
    tagline: 'Unlimited cash rewards built for business spending',
    links: [
      {
        label: 'Signify Business Cash® Card',
        description: 'Earn unlimited 2% cash rewards on business purchases with a $0 annual fee.',
        modal: 'credit-card',
      },
      {
        label: '$500 Cash Rewards Bonus',
        description: 'Earn $500 cash rewards when you spend $5,000 in the first 3 months.',
        modal: 'credit-card',
      },
      {
        label: 'Employee Cards & Spend Controls',
        description: 'Issue employee cards at no extra cost and track expenses in real time.',
        modal: 'credit-card',
      },
    ],
    featured: {
      title: 'Signify Business Cash® Card',
      subtitle: 'Unlimited 2% cash rewards on purchases for your business. $0 annual fee.',
      cta: 'Estimate your rewards',
      modal: 'credit-card',
    },
  },
  {
    id: 'merchant',
    en: 'Merchant Services',
    es: 'Servicios para comercios',
    modal: 'merchant-services',
    tagline: 'Accept payments in person, online, and on the go',
    links: [
      {
        label: 'Clover® Point-of-Sale Systems',
        description: 'All-in-one countertop, handheld, and mobile hardware to run operations.',
        modal: 'merchant-services',
      },
      {
        label: 'Next-Business-Day Funding',
        description: 'Faster access to settled card sales with a Wells Fargo business checking account.',
        modal: 'merchant-services',
      },
      {
        label: 'Online & Mobile Invoicing',
        description: 'Accept contactless cards, Apple Pay®, Google Pay™, and digital invoices.',
        modal: 'merchant-services',
      },
    ],
    featured: {
      title: 'One connected payments platform',
      subtitle: 'Get paid, manage inventory, and track daily sales from one unified dashboard.',
      cta: 'Explore Merchant Services',
      modal: 'merchant-services',
    },
  },
  {
    id: 'lines-loans',
    en: 'Lines & Loans',
    es: 'Líneas y préstamos',
    modal: 'lines-loans',
    tagline: 'Flexible capital for cash flow, inventory, and expansion',
    links: [
      {
        label: 'BusinessLine® Line of Credit',
        description: 'Unsecured revolving credit lines from $10,000 to $150,000.',
        modal: 'lines-loans',
      },
      {
        label: 'Prime Line of Credit',
        description: 'Secured credit lines from $100,000 to $1,000,000+ for established businesses.',
        modal: 'lines-loans',
      },
      {
        label: 'SBA 7(a) & 504 Loans',
        description: 'Longer repayment terms and lower down payments for real estate and equipment.',
        modal: 'lines-loans',
      },
      {
        label: 'Commercial Real Estate Financing',
        description: 'Purchase, refinance, or renovate owner-occupied business properties.',
        modal: 'lines-loans',
      },
    ],
    featured: {
      title: 'Business Loan & Line Calculator',
      subtitle: 'Estimate monthly payments and compare financing structures for your growth plan.',
      cta: 'Estimate payments',
      modal: 'lines-loans',
    },
  },
  {
    id: 'payroll',
    en: 'Payroll Services',
    es: 'Servicios de nómina',
    modal: 'payroll',
    tagline: 'Simplified payroll, tax filing, and HR support',
    links: [
      {
        label: 'Automated Payroll & Direct Deposit',
        description: 'Pay W-2 employees and 1099 contractors in minutes from desktop or mobile.',
        modal: 'payroll',
      },
      {
        label: 'Tax Filing & Compliance',
        description: 'Automatic calculation, deduction, and filing of federal, state, and local payroll taxes.',
        modal: 'payroll',
      },
      {
        label: 'HR, Benefits & Time Tracking',
        description: 'Integrated onboarding, workers’ comp, and employee self-service portals.',
        modal: 'payroll',
      },
    ],
    featured: {
      title: 'Payroll Services Cost Estimator',
      subtitle: 'See tailored monthly pricing based on your team size and HR needs.',
      cta: 'Get an estimate',
      modal: 'payroll',
    },
  },
  {
    id: 'resources',
    en: 'Business Resources',
    es: 'Recursos comerciales',
    modal: 'business-resources',
    tagline: 'Practical guidance, tools, and calculators for every business stage',
    links: [
      {
        label: 'Business Product Selector',
        description: 'Answer 3 quick questions to get tailored product recommendations.',
        modal: 'product-selector',
      },
      {
        label: 'Prepare Before You Apply',
        description: 'Required documentation checklist for opening your business account.',
        modal: 'prepare-apply',
      },
      {
        label: 'Help Protect Your Business',
        description: 'Understand trademarks, copyrights, and patents to safeguard your brand.',
        modal: 'protect-business',
      },
      {
        label: 'Small Business Resource Center',
        description: 'Cash flow planning, growth playbooks, and fraud prevention guides.',
        modal: 'business-resources',
      },
    ],
    featured: {
      title: 'Not sure which products fit best?',
      subtitle: 'Use our Product Selector to match your revenue and goals with Wells Fargo solutions.',
      cta: 'Launch Product Selector',
      modal: 'product-selector',
    },
  },
];

export const COPY: Record<
  Lang,
  {
    atms: string;
    help: string;
    langToggle: string;
    signOn: string;
    signOff: string;
    greeting: string;
    signOnSubtitle: string;
    username: string;
    password: string;
    show: string;
    hide: string;
    saveUsername: string;
    enroll: string;
    passkey: string;
    forgot: string;
    securityCenter: string;
    heroTitle: string;
    heroSubtitle: string;
    getStarted: string;
    earnUpTo: string;
    cashBonus: string;
    sectionBankingTitle: string;
    selectorTitle: string;
    selectorSubtitle: string;
    whyTitle: string;
    zelleTitle: string;
    zelleSubtitle: string;
    resourcesTitle: string;
    howCanWeHelp: string;
    findLocation: string;
    makeAppointment: string;
    quickHelp: string;
  }
> = {
  en: {
    atms: 'ATMs/Locations',
    help: 'Help',
    langToggle: 'Español',
    signOn: 'Sign On',
    signOff: 'Sign Off',
    greeting: 'Good evening',
    signOnSubtitle: 'Sign on to manage your accounts.',
    username: 'Username',
    password: 'Password',
    show: 'Show',
    hide: 'Hide',
    saveUsername: 'Save username',
    enroll: 'Enroll',
    passkey: 'Sign on with a passkey',
    forgot: 'Forgot username or password?',
    securityCenter: 'Security Center',
    heroTitle: 'Switch to Wells Fargo business checking',
    heroSubtitle: 'Earn a bonus for your business after completing qualifying activities',
    getStarted: 'Get started',
    earnUpTo: 'Earn up to an',
    cashBonus: 'cash bonus',
    sectionBankingTitle: 'Wells Fargo Business Banking',
    selectorTitle: 'Get help finding products and services for your business',
    selectorSubtitle: 'Use our Product Selector to find options for your business needs',
    whyTitle: 'Why choose Wells Fargo?',
    zelleTitle: 'Zelle® for your business',
    zelleSubtitle: 'Speed up your business with Zelle®',
    resourcesTitle: 'Business resources',
    howCanWeHelp: 'How can we help?',
    findLocation: 'Find a location',
    makeAppointment: 'Make an appointment',
    quickHelp: 'Quick help',
  },
  es: {
    atms: 'Cajeros/Sucursales',
    help: 'Ayuda',
    langToggle: 'English',
    signOn: 'Iniciar sesión',
    signOff: 'Cerrar sesión',
    greeting: 'Buenas noches',
    signOnSubtitle: 'Inicie sesión para administrar sus cuentas.',
    username: 'Usuario',
    password: 'Contraseña',
    show: 'Mostrar',
    hide: 'Ocultar',
    saveUsername: 'Guardar usuario',
    enroll: 'Inscribirse',
    passkey: 'Iniciar sesión con clave de acceso',
    forgot: '¿Olvidó su usuario o contraseña?',
    securityCenter: 'Centro de seguridad',
    heroTitle: 'Cámbiate a cuentas de cheques comerciales de Wells Fargo',
    heroSubtitle: 'Gana una bonificación para tu negocio al completar actividades elegibles',
    getStarted: 'Comenzar',
    earnUpTo: 'Gana hasta un bono de',
    cashBonus: 'en efectivo',
    sectionBankingTitle: 'Banca Comercial de Wells Fargo',
    selectorTitle: 'Obtén ayuda para encontrar productos y servicios para tu negocio',
    selectorSubtitle: 'Usa nuestro Selector de Productos para encontrar opciones según tus necesidades',
    whyTitle: '¿Por qué elegir Wells Fargo?',
    zelleTitle: 'Zelle® para tu negocio',
    zelleSubtitle: 'Acelera tu negocio con Zelle®',
    resourcesTitle: 'Recursos comerciales',
    howCanWeHelp: '¿Cómo podemos ayudarte?',
    findLocation: 'Buscar una sucursal',
    makeAppointment: 'Programar una cita',
    quickHelp: 'Ayuda rápida',
  },
};

export interface CheckingTier {
  id: string;
  name: string;
  monthlyFee: string;
  waiver: string;
  bonus: string;
  minDepositForBonus: string;
  transactions: string;
  cashDeposits: string;
  bestFor: string;
  recommended?: boolean;
}

export const CHECKING_TIERS: CheckingTier[] = [
  {
    id: 'initiate',
    name: 'Initiate Business Checking®',
    monthlyFee: '$10',
    waiver: '$500 minimum daily balance or $1,000 average ledger balance',
    bonus: '$400 cash bonus',
    minDepositForBonus: 'Deposit $2,500+ in new money within 30 days & maintain for 60 days',
    transactions: '100 free transactions / fee period',
    cashDeposits: '$5,000 fee-free cash deposits / fee period',
    bestFor: 'Startups, sole proprietors, and growing small businesses',
  },
  {
    id: 'navigate',
    name: 'Navigate Business Checking®',
    monthlyFee: '$25',
    waiver: '$10,000 minimum daily balance or $15,000 combined balances',
    bonus: '$825 cash bonus',
    minDepositForBonus: 'Deposit $25,000+ in new money within 30 days & maintain for 60 days',
    transactions: '250 free transactions / fee period',
    cashDeposits: '$20,000 fee-free cash deposits / fee period',
    bestFor: 'Established businesses with higher monthly transaction volume',
    recommended: true,
  },
  {
    id: 'optimize',
    name: 'Optimize Business Checking®',
    monthlyFee: '$75',
    waiver: 'Offset fees with Earnings Credit Rate on qualifying balances',
    bonus: '$825 cash bonus',
    minDepositForBonus: 'Deposit $25,000+ in new money within 30 days & maintain for 60 days',
    transactions: 'High-volume treasury & ACH processing',
    cashDeposits: 'Custom armored & branch cash vaults',
    bestFor: 'Multi-location companies needing treasury management & wires',
  },
];

export interface BranchLocation {
  id: string;
  name: string;
  address: string;
  city: string;
  state: string;
  zip: string;
  distance: string;
  phone: string;
  hours: string;
  services: string[];
}

export const BRANCH_LOCATIONS: BranchLocation[] = [
  {
    id: 'sf-montgomery',
    name: 'Wells Fargo Financial District – Montgomery St',
    address: '420 Montgomery St',
    city: 'San Francisco',
    state: 'CA',
    zip: '94104',
    distance: '0.4 mi',
    phone: '(415) 396-2481',
    hours: 'Mon–Fri 9:00 AM – 5:00 PM · Sat 9:00 AM – 2:00 PM',
    services: ['Small Business Banker', '24-Hour ATM', 'Notary Service', 'Night Depository'],
  },
  {
    id: 'ny-hudson',
    name: 'Wells Fargo Midtown Business Center',
    address: '30 Hudson Yards, Ground Fl',
    city: 'New York',
    state: 'NY',
    zip: '10001',
    distance: '1.1 mi',
    phone: '(212) 214-7010',
    hours: 'Mon–Fri 8:30 AM – 5:30 PM · Sat 9:00 AM – 1:00 PM',
    services: ['Small Business Banker', 'Commercial Vault', '24-Hour ATM', 'Notary Service'],
  },
  {
    id: 'tx-austin',
    name: 'Wells Fargo Congress Ave Business Branch',
    address: '111 Congress Ave, Ste 100',
    city: 'Austin',
    state: 'TX',
    zip: '78701',
    distance: '1.8 mi',
    phone: '(512) 344-7000',
    hours: 'Mon–Fri 9:00 AM – 5:00 PM · Sat 9:00 AM – 2:00 PM',
    services: ['Small Business Banker', 'Drive-Up ATM', 'Merchant Services Specialist'],
  },
  {
    id: 'nc-charlotte',
    name: 'Wells Fargo Tryon Street Commercial Hub',
    address: '301 S Tryon St',
    city: 'Charlotte',
    state: 'NC',
    zip: '28202',
    distance: '2.3 mi',
    phone: '(704) 374-6161',
    hours: 'Mon–Fri 9:00 AM – 5:00 PM · Sat 9:00 AM – 1:00 PM',
    services: ['Small Business Banker', 'SBA Lending Desk', '24-Hour ATM', 'Notary Service'],
  },
  {
    id: 'il-chicago',
    name: 'Wells Fargo West Loop Business Branch',
    address: '10 S Wacker Dr',
    city: 'Chicago',
    state: 'IL',
    zip: '60606',
    distance: '2.9 mi',
    phone: '(312) 920-4500',
    hours: 'Mon–Fri 9:00 AM – 5:00 PM',
    services: ['Small Business Banker', '24-Hour ATM', 'Night Depository'],
  },
];

export const ENTITY_DOCUMENTS: Record<
  string,
  {
    label: string;
    summary: string;
    docs: { id: string; title: string; detail: string; required: boolean }[];
  }
> = {
  llc: {
    label: 'Limited Liability Company (LLC)',
    summary: 'Required documents for Single-Member or Multi-Member LLCs opening a Wells Fargo Business Checking account.',
    docs: [
      { id: 'ein', title: 'Employer Identification Number (EIN)', detail: 'IRS Letter CP 575 or 147C confirming your federal tax ID (or SSN for eligible single-member LLCs).', required: true },
      { id: 'articles', title: 'Articles of Organization', detail: 'State-filed and stamped formation filing listing your legal LLC name.', required: true },
      { id: 'operating', title: 'LLC Operating Agreement', detail: 'Signed agreement detailing member ownership percentages (25%+) and authorized signers.', required: true },
      { id: 'ids', title: 'Two Forms of ID for Authorized Signers', detail: 'One government-issued photo ID (Driver’s License or Passport) plus one secondary ID.', required: true },
      { id: 'dba', title: 'Fictitious Business Name / DBA Filing', detail: 'Required only if operating under a trade name different from your legal LLC name.', required: false },
    ],
  },
  sole: {
    label: 'Sole Proprietorship',
    summary: 'Streamlined checklist for independent owners and freelancers operating as a sole proprietor.',
    docs: [
      { id: 'ssn-ein', title: 'Social Security Number (SSN) or EIN', detail: 'Your SSN or IRS-issued Employer Identification Number.', required: true },
      { id: 'dba-sole', title: 'Assumed Name / DBA Certificate', detail: 'County or state trade name registration if your business name differs from your legal name.', required: true },
      { id: 'license', title: 'Business License or Permit', detail: 'Current city, county, or state business operating license if applicable to your industry.', required: false },
      { id: 'ids-sole', title: 'Two Forms of Personal Identification', detail: 'Unexpired government photo ID plus a secondary ID (credit card, utility bill, or second gov ID).', required: true },
    ],
  },
  corp: {
    label: 'Corporation (C-Corp / S-Corp)',
    summary: 'Documentation for incorporated businesses establishing checking, treasury, or credit relationships.',
    docs: [
      { id: 'ein-corp', title: 'Federal EIN Confirmation Letter', detail: 'IRS Form CP 575 or 147C showing corporate tax identification.', required: true },
      { id: 'inc', title: 'Articles of Incorporation', detail: 'Certified state filing confirming active corporate status.', required: true },
      { id: 'bylaws', title: 'Corporate Bylaws & Board Resolution', detail: 'Identifies officers authorized to open accounts and beneficial owners with ≥25% equity.', required: true },
      { id: 'ids-corp', title: 'Government Photo IDs for Signers & Controlling Officer', detail: 'Required for all signers present and beneficial owner verification.', required: true },
    ],
  },
  partnership: {
    label: 'Partnership (GP / LP / LLP)',
    summary: 'Documents verifying partner authority and entity registration.',
    docs: [
      { id: 'ein-part', title: 'Partnership EIN', detail: 'Federal Employer Identification Number assigned by the IRS.', required: true },
      { id: 'agreement', title: 'Written Partnership Agreement', detail: 'Signed agreement naming all general partners and authorized signers.', required: true },
      { id: 'cert', title: 'Certificate of Partnership / State Filing', detail: 'State registration for Limited Partnerships (LP) or LLPs.', required: true },
      { id: 'ids-part', title: 'Identification for Managing Partners', detail: 'Two valid forms of ID per signer and beneficial owner details.', required: true },
    ],
  },
};

export interface DemoAccount {
  id: string;
  name: string;
  mask: string;
  type: 'checking' | 'savings' | 'credit' | 'loc';
  balance: number;
  available: number;
  detailLabel: string;
  detailValue: string;
}

export interface DemoTransaction {
  id: string;
  date: string;
  description: string;
  accountId: string;
  category: string;
  amount: number;
  status: 'Posted' | 'Pending';
}

export const INITIAL_ACCOUNTS: DemoAccount[] = [
  {
    id: 'chk-4821',
    name: 'Navigate Business Checking',
    mask: '...4821',
    type: 'checking',
    balance: 48620.45,
    available: 48620.45,
    detailLabel: 'Bonus Tracker',
    detailValue: '$825 offer · Qualifying balance met',
  },
  {
    id: 'sav-9104',
    name: 'Business Market Rate Savings',
    mask: '...9104',
    type: 'savings',
    balance: 124500.0,
    available: 124500.0,
    detailLabel: 'Relationship Rate',
    detailValue: '2.50% APY',
  },
  {
    id: 'cc-3318',
    name: 'Signify Business Cash® Card',
    mask: '...3318',
    type: 'credit',
    balance: 3412.8,
    available: 21587.2,
    detailLabel: 'Cash Rewards',
    detailValue: '$842.50 redeemable (2% unlimited)',
  },
  {
    id: 'loc-7702',
    name: 'BusinessLine® Line of Credit',
    mask: '...7702',
    type: 'loc',
    balance: 0.0,
    available: 50000.0,
    detailLabel: 'Credit Limit',
    detailValue: '$50,000 available',
  },
];

export const INITIAL_TRANSACTIONS: DemoTransaction[] = [
  {
    id: 'tx-1',
    date: 'Dec 05, 2026',
    description: 'Clover® Merchant Settlement Batch #8412',
    accountId: 'chk-4821',
    category: 'Merchant Deposit',
    amount: 4820.65,
    status: 'Posted',
  },
  {
    id: 'tx-2',
    date: 'Dec 04, 2026',
    description: 'Zelle® Payment from Harborview Retail LLC',
    accountId: 'chk-4821',
    category: 'Zelle® Received',
    amount: 2650.0,
    status: 'Posted',
  },
  {
    id: 'tx-3',
    date: 'Dec 03, 2026',
    description: 'ADP® Bi-Weekly Payroll Debit',
    accountId: 'chk-4821',
    category: 'Payroll',
    amount: -9480.2,
    status: 'Posted',
  },
  {
    id: 'tx-4',
    date: 'Dec 02, 2026',
    description: 'Zelle® Supplier Payment – Pacific Packaging Co.',
    accountId: 'chk-4821',
    category: 'Zelle® Sent',
    amount: -1340.0,
    status: 'Posted',
  },
  {
    id: 'tx-5',
    date: 'Dec 01, 2026',
    description: 'Uline Shipping Supplies',
    accountId: 'cc-3318',
    category: 'Office & Supplies (2% back)',
    amount: -684.5,
    status: 'Posted',
  },
  {
    id: 'tx-6',
    date: 'Nov 30, 2026',
    description: 'Monthly Interest Paid',
    accountId: 'sav-9104',
    category: 'Interest',
    amount: 256.42,
    status: 'Posted',
  },
];

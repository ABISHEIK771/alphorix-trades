import type { Course, Lesson, MentorshipSettings, PaymentSettings } from '../types/academy';
import {
  STARTER_COMPLETE_BUNDLE_ID,
  STARTER_COMPLETE_BUNDLE_PRICE_INR,
} from './baselinePricing';

export const HERO_IMAGE_URL = '/src/assets/images/hero_trading_desk_1796716933799.jpg';

export const CONTACT_EMAIL = 'alphorix.trade@gmail.com';
export const INSTAGRAM_HANDLE = '@alphorix.trades';
export const INSTAGRAM_URL = 'https://www.instagram.com/alphorix.trades/';

export interface CountryCodeOption {
  code: string;
  label: string;
}

export const COUNTRY_CODE_OPTIONS: CountryCodeOption[] = [
  { code: '+91', label: 'India (+91)' },
  { code: '+1', label: 'United States / Canada (+1)' },
  { code: '+44', label: 'United Kingdom (+44)' },
  { code: '+971', label: 'UAE (+971)' },
  { code: '+65', label: 'Singapore (+65)' },
  { code: '+61', label: 'Australia (+61)' },
  { code: '+49', label: 'Germany (+49)' },
  { code: '+60', label: 'Malaysia (+60)' },
  { code: '+966', label: 'Saudi Arabia (+966)' },
  { code: '+41', label: 'Switzerland (+41)' },
  { code: '+81', label: 'Japan (+81)' },
  { code: '+33', label: 'France (+33)' },
];

export interface PromoVideoItem {
  id: string;
  tag: string;
  title: string;
  durationLabel: string;
  summary: string;
  quote: string;
  videoUrl: string;
  posterUrl: string;
}

export interface AcademySpotlightAd {
  id: string;
  eyebrow: string;
  headline: string;
  priceHighlight: string;
  body: string;
  ctaLabel: string;
  target: 'stages' | 'simulator' | 'about' | 'mentorship';
}

export const ACADEMY_SPOTLIGHT_ADS: AcademySpotlightAd[] = [
  {
    id: 'ad-scratch-to-mastery',
    eyebrow: 'Full Curriculum & Combo Offer',
    headline: 'Starter ₹299 · Complete Course ₹499 · Buy Both for ₹699 Only',
    priceHighlight: 'Save ₹99 on Combo',
    body: 'Start with Starter (₹299) or Complete Course (₹499)—or unlock BOTH Starter + Complete Course together in one combo for ₹699 only (instead of ₹798).',
    ctaLabel: 'Compare Stages & Combo',
    target: 'stages',
  },
  {
    id: 'ad-direct-mentorship',
    eyebrow: 'Limited Cohort Spotlight',
    headline: '10-Seat Direct Mentorship With Official Mentorship Bill',
    priceHighlight: 'Stage 3 · ₹1,999',
    body: 'Small ten-student batches designed for personal chart reviews, direct study accountability, private batch group access, and an official downloadable Mentorship Bill.',
    ctaLabel: 'View Mentorship Seats',
    target: 'mentorship',
  },
  {
    id: 'ad-trading-simulator',
    eyebrow: 'Beginner Practice Mode',
    headline: 'Try the Buy or Sell Market Simulation Before Enrolling',
    priceHighlight: 'Open Access · Zero Risk Practice',
    body: 'New to trading? Pick Buy or Sell from a simple chart clue, watch the simulated candles move across the screen, and see how structured rules build clarity.',
    ctaLabel: 'Try Trading Simulator',
    target: 'simulator',
  },
];

export const PROMO_VIDEOS: PromoVideoItem[] = [
  {
    id: 'promo-academy-overview',
    tag: 'Official Academy Overview · Audio & Music',
    title: 'Inside alphorix Trading Academy: Scratch to Mastery & All 3 Stages',
    durationLabel: '01:15',
    summary:
      'Our official narrated briefing with background music introducing alphorix Trading Academy, ICT market structure, capital protection, Starter (₹299), Complete Course (₹499), the Starter + Complete Course Combo (₹699 only), and 10-Seat Direct Mentorship (₹1,999).',
    quote: 'Every consistent skill begins with patience, observation, and respect for structure.',
    videoUrl: '/videos/alphorix_academy_overview.mp4',
    posterUrl: '/src/assets/images/hero_trading_desk_1796716933799.jpg',
  },
];

export interface MentorshipReelChapter {
  id: string;
  label: string;
  title: string;
  summary: string;
  startTimeSec: number;
}

export const MENTORSHIP_REEL_CONFIG = {
  title: 'Stage 3 Direct Mentorship Briefing Reel',
  subtitle: 'One-on-One · Weekly Classes · Doubt Clearance · Private WhatsApp Group',
  durationLabel: '00:49',
  videoUrl: '/videos/alphorix_mentorship_reel.mp4',
  posterUrl: '/src/assets/images/course_options_derivatives_1796716933568.jpg',
  chapters: [
    {
      id: 'intro',
      label: '00:00',
      title: '10-Seat Cohort Overview',
      summary: 'Focused small-batch mentorship limited strictly to 10 learners per cohort.',
      startTimeSec: 0,
    },
    {
      id: 'one_on_one',
      label: '00:07',
      title: 'One-on-One Personal Guidance',
      summary: 'Dedicated individual chart feedback, journal audits, and risk limit reviews.',
      startTimeSec: 7.35,
    },
    {
      id: 'weekly_classes',
      label: '00:16',
      title: 'Weekly Structured Classes',
      summary: 'Weekly cohort sessions studying ICT liquidity, Killzone timing, and discipline.',
      startTimeSec: 16.23,
    },
    {
      id: 'doubt_clearance',
      label: '00:24',
      title: 'Direct Doubt Clearance',
      summary: 'Fast clarification on chart structure, invalidation, and study gaps.',
      startTimeSec: 23.89,
    },
    {
      id: 'whatsapp_bill',
      label: '00:31',
      title: 'Private WhatsApp Group & Official Bill',
      summary: 'Exclusive 10-seat batch WhatsApp group plus an official downloadable Mentorship Bill.',
      startTimeSec: 30.55,
    },
    {
      id: 'reserve',
      label: '00:39',
      title: 'How to Join Stage 3 (₹1,999)',
      summary: 'Register your student account, verify seats, and join the active cohort.',
      startTimeSec: 38.8,
    },
  ] as MentorshipReelChapter[],
};

export const DEFAULT_PAYMENT_SETTINGS: PaymentSettings = {
  id: 'payment',
  payeeName: 'alphorix',
  upiId: 'alphorix@okaxis',
  bankName: '',
  accountNumber: '',
  ifscCode: '',
  instructions:
    'Send the exact INR total via UPI, enter your UPI ID and UTR / Transaction ID below, and await administrative verification to unlock stage materials.',
  qrCodeUrl: '',
};

export const DEFAULT_MENTORSHIP_SETTINGS: MentorshipSettings = {
  id: 'mentorship',
  batchNumber: 1,
  batchSlotSize: 10,
  totalCapacity: 10,
  filledSlots: 0,
  manuallyClosed: false,
  whatsappGroupLink: '',
};

export interface StageDetailContent {
  stageLabel: string;
  tagline: string;
  summary: string;
  highlights: string[];
  exploreSections: Array<{
    title: string;
    description: string;
  }>;
  includesBill?: boolean;
}

export const COURSE_STAGE_DETAILS: Record<string, StageDetailContent> = {
  starter: {
    stageLabel: 'Stage 1',
    tagline: 'Foundational Structure & Capital Discipline',
    summary:
      'An introductory curriculum designed to establish objective chart literacy, risk boundaries, and disciplined market habits prior to live capital exposure.',
    highlights: [
      'Structured foundation for new market participants',
      'Self-paced uploaded video lessons with clear chart breakdowns',
      'Emphasis on risk management, patience, and invalidation rules',
    ],
    exploreSections: [
      {
        title: 'Stage 1 Uploaded Video Lessons',
        description:
          'Core instructional video lessons covering market orientation and analytical discipline will appear here once uploaded.',
      },
      {
        title: 'Foundational Chart Walkthroughs',
        description:
          'Focused chart reading videos designed to build structured observation from scratch.',
      },
    ],
  },
  'complete-course': {
    stageLabel: 'Stage 2',
    tagline: 'Comprehensive ICT Framework',
    summary:
      'The complete self-paced curriculum designed to study ICT market concepts from foundational structure through liquidity mapping, session timing, and disciplined risk management.',
    highlights: [
      'End-to-end analytical framework organized into sequential video modules',
      'Detailed uploaded video walkthroughs across all core ICT concepts',
      'Establishes a repeatable daily preparation and review process',
    ],
    exploreSections: [
      {
        title: 'Stage 2 Complete Video Library',
        description:
          'Full library of uploaded ICT liquidity delivery, session timing, and chart structure videos.',
      },
      {
        title: 'Session Timing & Structure Videos',
        description:
          'Step-by-step video lessons accessible inside your Student Portal upon verification.',
      },
    ],
  },
  mentorship: {
    stageLabel: 'Stage 3',
    tagline: '10-Seat Direct Mentorship & Official Bill',
    summary:
      'A focused ten-seat mentorship cohort structured for committed learners seeking direct educational chart reviews, study accountability, and an official Mentorship Bill.',
    highlights: [
      'One-on-one personal guidance & direct doubt clearance on chart concepts',
      'Weekly structured classes strictly capped at 10 seats per batch',
      'Includes Private Batch WhatsApp Group access & official downloadable Mentorship Bill',
    ],
    exploreSections: [
      {
        title: 'Stage 3 Mentorship Videos',
        description:
          'Dedicated cohort recordings, educational chart reviews, and uploaded mentorship videos.',
      },
      {
        title: 'Cohort Channel & Official Mentorship Bill',
        description:
          'Stage 3 participants receive an official Mentorship Bill and private batch group access.',
      },
    ],
    includesBill: true,
  },
  [STARTER_COMPLETE_BUNDLE_ID]: {
    stageLabel: 'Stages 1 + 2 Combo',
    tagline: 'Starter (₹299) + Complete Course (₹499) Together for ₹699 Only',
    summary:
      'Get both Stage 1 Starter (₹299) and Stage 2 Complete Course (₹499) together in one combined enrollment for ₹699 only—saving ₹99 compared to buying separately (₹798).',
    highlights: [
      'Unlocks ALL Stage 1 Starter videos AND ALL Stage 2 Complete Course ICT videos together',
      'Combo price is ₹699 only (regular separate total ₹798 — instant ₹99 savings)',
      'Seamless progression from candlestick & risk foundations into full ICT liquidity & Killzone timing',
    ],
    exploreSections: [
      {
        title: 'Stage 1 Starter Videos Included',
        description:
          'All foundational chart literacy, break-of-structure basics, and 1% risk discipline lessons unlocked automatically.',
      },
      {
        title: 'Stage 2 Complete Course Videos Included',
        description:
          'Full library of uploaded ICT liquidity sweeps, Fair Value Gaps, Order Blocks, and Killzone session timing videos.',
      },
    ],
  },
};

export const ACADEMY_OVERVIEW = {
  eyebrow: 'About the Academy',
  headline: 'Learn & Read Trading Concepts From Scratch to Mastery',
  experienceBadge: 'Scratch to Mastery · 3-Stage Curriculum',
  summary:
    'alphorix Trading Academy is an independent educational platform built to help learners study and read trading concepts progressively from foundational basics to mastery. All courses focus strictly on theoretical ICT market structure, liquidity concepts, and disciplined risk management for educational purposes only.',
  pillars: [
    'Progressive three-stage learning path covering trading concepts from absolute scratch to structured mastery.',
    'Strictly educational curriculum—we never issue buy/sell tips, trade signals, investment advice, or return guarantees.',
    'Built around objective chart reading, capital preservation principles, and disciplined study habits.',
  ],
};

export const TRADING_QUOTES = [
  {
    quote:
      'Price is always seeking two things: internal range liquidity or external range liquidity.',
    label: 'Liquidity Draw',
  },
  {
    quote:
      'Time and price work together—patience inside active sessions outperforms constant market activity.',
    label: 'Time & Patience',
  },
  {
    quote:
      'Preserve capital first. Consistent discipline follows fixed risk limits and emotional neutrality.',
    label: 'Risk Discipline',
  },
];

export const BASELINE_COURSES: Course[] = [
  {
    id: 'starter',
    title: 'Starter',
    subtitle: 'Stage 1 · Foundational Structure & Capital Discipline',
    category: 'Stage 1',
    description:
      'An introductory educational stage structured to build chart reading literacy, risk boundaries, and disciplined study habits from scratch.',
    difficulty: 'Beginner',
    durationHours: 0,
    lessonCount: 0,
    priceInr: 299,
    originalPriceInr: 0,
    thumbnailUrl: '/src/assets/images/course_fundamentals_equity_1796716933414.jpg',
    svgMotif: 'equity-bars',
    instructorName: 'alphorix Academy',
    instructorTitle: 'alphorix Trading Academy',
    instructorBio: '',
    curriculumPreview: [],
    outcomes: [],
    published: true,
    featured: true,
  },
  {
    id: 'complete-course',
    title: 'Complete Course',
    subtitle: 'Stage 2 · Comprehensive ICT Framework',
    category: 'Stage 2',
    description:
      'The complete self-paced educational curriculum guiding learners from foundational structure to advanced liquidity mapping, session timing, and study discipline.',
    difficulty: 'All Levels',
    durationHours: 0,
    lessonCount: 0,
    priceInr: 499,
    originalPriceInr: 0,
    thumbnailUrl: '/src/assets/images/course_technical_charts_1796716933363.jpg',
    svgMotif: 'trend-grid',
    instructorName: 'alphorix Academy',
    instructorTitle: 'alphorix Trading Academy',
    instructorBio: '',
    curriculumPreview: [],
    outcomes: [],
    published: true,
    featured: true,
  },
  {
    id: 'mentorship',
    title: 'Mentorship',
    subtitle: 'Stage 3 · 10-Seat Direct Mentorship & Official Bill',
    category: 'Stage 3',
    description:
      'Focused ten-seat educational cohort featuring structured chart study reviews, an official Mentorship Bill, and WhatsApp group access.',
    difficulty: 'All Levels',
    durationHours: 0,
    lessonCount: 0,
    priceInr: 1999,
    originalPriceInr: 0,
    thumbnailUrl: '/src/assets/images/course_options_derivatives_1796716933568.jpg',
    svgMotif: 'volatility-mesh',
    instructorName: 'alphorix Academy',
    instructorTitle: 'alphorix Trading Academy',
    instructorBio: '',
    curriculumPreview: [],
    outcomes: [],
    published: true,
    featured: true,
  },
];

export const STARTER_COMPLETE_BUNDLE_COURSE: Course = {
  id: STARTER_COMPLETE_BUNDLE_ID,
  title: 'Starter + Complete Course Combo',
  subtitle: 'Stages 1 & 2 Bundle · ₹699 Only (Save ₹99 vs ₹798)',
  category: 'Combo · Stages 1 & 2',
  description:
    'Enroll in both Stage 1 Starter (₹299) and Stage 2 Complete Course (₹499) together for ₹699 only. Unlocks every uploaded Starter foundation video and every Complete Course ICT module inside My Learning.',
  difficulty: 'All Levels',
  durationHours: 0,
  lessonCount: 0,
  priceInr: STARTER_COMPLETE_BUNDLE_PRICE_INR,
  originalPriceInr: 798,
  thumbnailUrl: '/src/assets/images/course_technical_charts_1796716933363.jpg',
  svgMotif: 'trend-grid',
  instructorName: 'alphorix Academy',
  instructorTitle: 'alphorix Trading Academy',
  instructorBio: '',
  curriculumPreview: [],
  outcomes: [
    'Full access to Stage 1 Starter (₹299 value) + Stage 2 Complete Course (₹499 value)',
    'Combined bundle price is ₹699 only — save ₹99 compared to ₹798 separate purchase',
    'Unified progress tracking & single payment receipt inside My Learning',
  ],
  published: true,
  featured: true,
};

export const BASELINE_LESSONS_BY_COURSE: Record<string, Lesson[]> = {
  starter: [],
  'complete-course': [],
  mentorship: [],
};

export interface StageSpecificationTab {
  id: string;
  stageLabel: string;
  title: string;
  priceLabel: string;
  audience: string;
  formatSummary: string;
  specs: Array<{
    label: string;
    value: string;
  }>;
  conceptsCovered: string[];
  deliverables: string[];
}

export const STAGE_SPECIFICATIONS: StageSpecificationTab[] = [
  {
    id: 'starter',
    stageLabel: 'Stage 1',
    title: 'Starter — Foundational Literacy & Risk Rules',
    priceLabel: '₹299 · One-Time',
    audience: 'Absolute beginners entering market structure study from scratch',
    formatSummary: 'Self-paced uploaded video modules inside your protected My Learning portal.',
    specs: [
      { label: 'Prerequisites', value: 'None required — starts from zero' },
      { label: 'Video Access', value: 'Self-paced HD portal playback' },
      { label: 'Risk Policy', value: 'Fixed 1% max risk study rule' },
      { label: 'Account Requirement', value: 'Registered Student Profile + Verified Payment' },
      { label: 'Proof Document', value: 'Downloadable Portal Payment Receipt' },
      { label: 'Advisory Policy', value: 'Zero buy/sell tips or trade signals' },
    ],
    conceptsCovered: [
      'Candlestick Anatomy & Session Open / Close Logic',
      'Swing High / Swing Low Structure & Break of Structure Basics',
      'Equal Highs / Equal Lows & Why Liquidity Accumulates',
      'Capital Preservation Sizing & Avoiding Emotional Over-Trading',
    ],
    deliverables: [
      'Uploaded Stage 1 Foundation Videos in My Learning',
      'Structured Self-Study Checklist & Lesson Progress Tracking',
      'Verified Receipt & Direct Student Portal Support',
    ],
  },
  {
    id: 'complete-course',
    stageLabel: 'Stage 2',
    title: 'Complete Course — Full ICT Framework',
    priceLabel: '₹499 · One-Time',
    audience: 'Learners building an end-to-end daily chart preparation process',
    formatSummary: 'Complete self-paced library of uploaded ICT framework walkthroughs.',
    specs: [
      { label: 'Prerequisites', value: 'Covers Basics to Full ICT Framework' },
      { label: 'Video Access', value: 'Full Stage 2 Uploaded Video Library' },
      { label: 'Session Timing', value: 'London Open & NY AM Killzone Windows' },
      { label: 'Core Liquidity', value: 'Internal Range (FVG) vs External Range Draws' },
      { label: 'Proof Document', value: 'Downloadable Portal Payment Receipt' },
      { label: 'Advisory Policy', value: '100% Independent Study Methodology' },
    ],
    conceptsCovered: [
      'Buy-Side & Sell-Side Liquidity Pools (BSL / SSL)',
      'Fair Value Gaps (FVG), Order Blocks & Displacement Criteria',
      'Market Structure Shifts (MSS) Following Liquidity Sweeps',
      'Killzone Session Timing (IST & EST) + Multi-Timeframe Alignment',
    ],
    deliverables: [
      'Complete Stage 2 Video Curriculum Unlocked in My Learning',
      'End-to-End Daily Pre-Session Preparation Blueprint',
      'Downloadable Payment Receipt & Portal Admin Messaging',
    ],
  },
  {
    id: 'mentorship',
    stageLabel: 'Stage 3',
    title: 'Direct Mentorship — 10-Seat Cohort & Official Bill',
    priceLabel: '₹1,999 · Batch Seat',
    audience: 'Committed learners wanting personal chart review and direct guidance',
    formatSummary: 'Strictly capped 10-student cohort with live weekly sessions & 1-on-1 feedback.',
    specs: [
      { label: 'Batch Size Cap', value: 'Strictly 10 Seats Maximum per Cohort' },
      { label: 'Personal Coaching', value: 'One-on-One Chart & Journal Audits' },
      { label: 'Live Schedule', value: 'Weekly Structured Cohort Classes' },
      { label: 'Doubt Clearance', value: 'Direct Cohort + 1-on-1 Q&A Support' },
      { label: 'Community Access', value: 'Private 10-Seat Batch WhatsApp Group' },
      { label: 'Official Invoice', value: 'Official Downloadable Mentorship Bill (SVG & TXT)' },
    ],
    conceptsCovered: [
      'Personalized Audit of Your Marked Charts & Study Mistakes',
      'Weekly Structured Execution & Invalidation Walkthroughs',
      'Direct Doubt Clearance on Liquidity Draws, FVG Selection & Patience',
      'Psychological Neutrality & Drawdown Guardrail Accountability',
    ],
    deliverables: [
      'Private Batch WhatsApp Group Link Inside Student Portal',
      'Weekly Structured Classes + Uploaded Cohort Recordings',
      'Official Mentorship Bill Automatically Issued Upon Verification',
    ],
  },
];

export const ACADEMY_FAQ_ITEMS = [
  {
    q: 'Can I buy both Starter (₹299) and Complete Course (₹499) together for a combo price?',
    a: 'Yes. Individually, Starter is ₹299 and Complete Course is ₹499 (₹798 total). If you buy Starter + Complete Course together as our Combo Plan, the total price is ₹699 only (you save ₹99) and both Stage 1 and Stage 2 videos unlock inside My Learning.',
  },
  {
    q: 'Do any alphorix stages provide live buy/sell calls or trade signals?',
    a: 'No. Every stage at alphorix Trading Academy is strictly educational. We teach objective ICT market structure, liquidity logic, session timing, and capital risk discipline so you can analyze charts independently.',
  },
  {
    q: 'How are uploaded videos unlocked after payment?',
    a: 'After signing into your student account, submitting your UPI/payment reference, and receiving admin confirmation, your stage unlocks automatically inside My Learning with full video playback.',
  },
  {
    q: 'What makes Stage 3 Mentorship different from Stage 2 Complete Course?',
    a: 'Stage 2 gives you the complete self-paced video curriculum for ₹499 (or ₹699 when bundled with Starter ₹299). Stage 3 Mentorship (₹1,999) caps each batch at strictly 10 seats and adds one-on-one personal guidance, weekly structured classes, direct doubt clearance, private batch WhatsApp access, and an Official Mentorship Bill.',
  },
  {
    q: 'How can I message the administrator about payment verification or doubts?',
    a: 'You can send a direct message anytime from the Messages to Admin page inside your Student Portal (where you also read replies) or use the Support & Join Desk message form on the homepage Contact section.',
  },
];

export type DifficultyLevel = 'Beginner' | 'Intermediate' | 'Advanced' | 'All Levels';

export type PaymentMethod = 'UPI' | 'Card' | 'NetBanking' | 'Wallet';

export interface Course {
  id: string;
  title: string;
  subtitle: string;
  category: string;
  description: string;
  difficulty: DifficultyLevel;
  durationHours: number;
  lessonCount: number;
  priceInr: number;
  originalPriceInr: number;
  thumbnailUrl: string;
  svgMotif: string;
  instructorName: string;
  instructorTitle: string;
  instructorBio: string;
  curriculumPreview: string[];
  outcomes: string[];
  published: boolean;
  featured: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Lesson {
  id: string;
  courseId: string;
  moduleTitle: string;
  title: string;
  orderIndex: number;
  durationMinutes: number;
  summary: string;
  keyPoints: string[];
  videoUrl: string;
  resourceTitle: string;
  resourceContent: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  countryCode?: string;
  phone: string;
  city: string;
  address?: string;
  experienceLevel: 'Beginner' | 'Intermediate' | 'Advanced';
  role: 'student' | 'admin';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Coupon {
  code: string;
  discountType: 'percent' | 'flat';
  discountValue: number;
  minOrderInr: number;
  maxDiscountInr: number;
  active: boolean;
  description: string;
  usedCount: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface OrderRecord {
  orderId: string;
  userId: string;
  userEmail: string;
  userName: string;
  courseId: string;
  courseTitle: string;
  subtotalInr: number;
  discountInr: number;
  gstInr: number;
  totalInr: number;
  couponCode: string;
  paymentMethod: PaymentMethod;
  paymentGateway: 'razorpay' | 'sandbox_hmac' | 'manual_upi';
  gatewayOrderId: string;
  gatewayPaymentId: string;
  payerUpiId?: string;
  proofHash?: string;
  verificationSignature: string;
  status: 'pending' | 'paid' | 'refunded' | 'rejected';
  receiptNumber: string;
  createdAt?: unknown;
}

export interface Enrollment {
  enrollmentId: string;
  userId: string;
  userName: string;
  userEmail: string;
  courseId: string;
  courseTitle: string;
  orderId: string;
  completedLessonIds: string[];
  progressPercent: number;
  status: 'pending' | 'active' | 'completed' | 'revoked';
  certificateId: string;
  enrolledAt?: unknown;
  updatedAt?: unknown;
}

export interface CertificateRecord {
  certificateId: string;
  userId: string;
  studentName: string;
  courseId: string;
  courseTitle: string;
  instructorName: string;
  certificateType?: 'completion' | 'mentorship_joining' | 'mentorship_bill';
  issuedAt?: unknown;
}

export interface LeadInquiry {
  id?: string;
  name: string;
  email: string;
  phone: string;
  topic: string;
  message: string;
  createdAt?: unknown;
}

export interface PaymentSettings {
  id: 'payment';
  payeeName: string;
  upiId: string;
  bankName: string;
  accountNumber: string;
  ifscCode: string;
  instructions: string;
  qrCodeUrl?: string;
  updatedAt?: unknown;
}

export interface MentorshipSettings {
  id: 'mentorship';
  batchNumber: number;
  batchSlotSize: number;
  totalCapacity: number;
  filledSlots: number;
  manuallyClosed: boolean;
  whatsappGroupLink: string;
  updatedAt?: unknown;
}

export interface FreeVideo {
  id: string;
  title: string;
  description: string;
  videoUrl: string;
  durationLabel: string;
  published: boolean;
  orderIndex: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AdminDevice {
  deviceId: string;
  adminUid: string;
  adminEmail: string;
  deviceLabel: string;
  registeredAt?: unknown;
  lastActiveAt?: unknown;
}

export interface SupportMessage {
  id: string;
  userId: string;
  userName: string;
  userEmail: string;
  countryCode: string;
  phone: string;
  courseId: string;
  topic: string;
  subject: string;
  message: string;
  status: 'new' | 'replied' | 'resolved';
  adminReply: string;
  repliedAt?: unknown;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type JournalOutcome = 'Win' | 'Loss' | 'Breakeven' | 'Study';
export type JournalDirection = 'Long' | 'Short' | 'Study';
export type JournalCurrency = 'INR' | 'USD';

export interface TradingJournalEntry {
  id: string;
  userId: string;
  tradeDate: string;
  symbol: string;
  session: string;
  direction: JournalDirection;
  setupConcept: string;
  entryPrice: string;
  stopLoss: string;
  takeProfit: string;
  rMultiple: number;
  pnlAmount: number;
  currency: JournalCurrency;
  outcome: JournalOutcome;
  followedRules: boolean;
  emotion: string;
  notes: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

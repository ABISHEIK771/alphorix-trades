import React from 'react';
import {
  Building2,
  Check,
  Clock,
  Copy,
  CreditCard,
  Download,
  Eye,
  EyeOff,
  Lock,
  Mail,
  QrCode,
  ShieldCheck,
  Smartphone,
  Tag,
  Wallet,
  X,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import { DEFAULT_MENTORSHIP_SETTINGS, DEFAULT_PAYMENT_SETTINGS } from '../data/catalogBaseline';
import { resolveFirebaseUserEmail } from '../firebase';
import {
  commitVerifiedOrderAndEnrollment,
  fetchPaymentSettings,
} from '../services/academyService';
import type {
  Course,
  Enrollment,
  MentorshipSettings,
  OrderRecord,
  PaymentMethod,
  PaymentSettings,
  UserProfile,
} from '../types/academy';
import {
  downloadTextFile,
  formatInr,
  maskAccountNumber,
  maskEmail,
  maskIfsc,
  maskUpiId,
  maskUtr,
} from '../utils/formatters';
import { getSafeImageUrl } from '../utils/mediaSource';

interface CheckoutModalProps {
  course: Course | null;
  user: User | null;
  profile?: UserProfile | null;
  mentorshipSettings?: MentorshipSettings;
  existingEnrollmentStatus?: Enrollment['status'];
  onSignIn: () => Promise<User | null>;
  onClose: () => void;
  onSuccess: (order: OrderRecord) => void;
}

interface OrderInitResponse {
  mode: 'razorpay' | 'manual_upi';
  keyId: string | null;
  orderId: string;
  receiptNumber: string;
  gatewayOrderId: string;
  amountPaise: number;
  courseId: string;
  courseTitle: string;
  subtotalInr: number;
  discountInr: number;
  gstInr: number;
  totalInr: number;
  couponCode: string;
  orderToken: string;
}

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => { open: () => void };
  }
}

function loadRazorpayScript(): Promise<boolean> {
  return new Promise((resolve) => {
    if (window.Razorpay) {
      resolve(true);
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

async function parseJsonSafely<T>(
  res: Response,
  fallbackError: string
): Promise<T> {
  const rawText = await res.text();
  try {
    return JSON.parse(rawText) as T;
  } catch {
    if (res.status === 404) {
      throw new Error(
        'Backend payment API (/api/*) is not deployed or reachable on this domain yet.'
      );
    }
    if (res.status >= 502 && res.status <= 504) {
      throw new Error(
        'Server timed out or is temporarily unavailable. Please try again in a moment.'
      );
    }
    if (res.status >= 500) {
      throw new Error(
        `Backend API error (HTTP ${res.status}). Make sure the latest backend code is pushed and deployed.`
      );
    }
    throw new Error(fallbackError);
  }
}

export const CheckoutModal: React.FC<CheckoutModalProps> = ({
  course,
  user,
  profile,
  mentorshipSettings = DEFAULT_MENTORSHIP_SETTINGS,
  existingEnrollmentStatus,
  onSignIn,
  onClose,
  onSuccess,
}) => {
  const [paymentSettings, setPaymentSettings] = React.useState<PaymentSettings>(
    DEFAULT_PAYMENT_SETTINGS
  );
  const [paymentMethod, setPaymentMethod] = React.useState<PaymentMethod>('UPI');
  const [couponInput, setCouponInput] = React.useState('');
  const [appliedCoupon, setAppliedCoupon] = React.useState<{
    code: string;
    discountInr: number;
    description: string;
  } | null>(null);
  const [couponMsg, setCouponMsg] = React.useState<string>('');
  const [payerUpiId, setPayerUpiId] = React.useState('');
  const [transactionRef, setTransactionRef] = React.useState('');
  const [copiedField, setCopiedField] = React.useState<string | null>(null);
  const [gatewayOrder, setGatewayOrder] = React.useState<OrderInitResponse | null>(null);
  const [submittedOrder, setSubmittedOrder] = React.useState<OrderRecord | null>(null);
  const [emailSentNotice, setEmailSentNotice] = React.useState(false);
  const [showBankDetails, setShowBankDetails] = React.useState(false);
  const [showSubmittedProof, setShowSubmittedProof] = React.useState(false);
  const [busy, setBusy] = React.useState(false);
  const [errorMsg, setErrorMsg] = React.useState('');

  React.useEffect(() => {
    if (!course) return;
    setCouponInput('');
    setAppliedCoupon(null);
    setCouponMsg('');
    setPayerUpiId('');
    setTransactionRef('');
    setGatewayOrder(null);
    setSubmittedOrder(null);
    setEmailSentNotice(false);
    setShowBankDetails(false);
    setShowSubmittedProof(false);
    setErrorMsg('');
    if (user) {
      void fetchPaymentSettings().then(setPaymentSettings);
    }
  }, [course, user]);

  if (!course) return null;

  const isMentorship = course.id === 'mentorship';
  const remainingMentorshipSlots = Math.max(
    0,
    mentorshipSettings.totalCapacity - mentorshipSettings.filledSlots
  );
  const isMentorshipClosed =
    isMentorship && (mentorshipSettings.manuallyClosed || remainingMentorshipSlots <= 0);

  const subtotalInr = course.priceInr;
  const discountInr = appliedCoupon ? appliedCoupon.discountInr : 0;
  const totalInr = Math.max(1, subtotalInr - discountInr);

  const handleCopy = async (label: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedField(label);
      window.setTimeout(() => setCopiedField(null), 1800);
    } catch {
      // Ignore clipboard permission errors
    }
  };

  const handleApplyCoupon = async () => {
    setErrorMsg('');
    setCouponMsg('');
    if (!couponInput.trim()) return;

    let activeUser = user;
    if (!activeUser) {
      activeUser = await onSignIn();
      if (!activeUser) return;
    }

    setBusy(true);
    try {
      const idToken = await activeUser.getIdToken();
      const res = await fetch('/api/payments/validate-coupon', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          courseId: course.id,
          couponCode: couponInput.trim().toUpperCase(),
        }),
      });
      const data = await parseJsonSafely<{
        valid?: boolean;
        code?: string;
        discountInr?: number;
        description?: string;
        error?: string;
      }>(res, 'Unable to validate coupon right now.');
      if (!res.ok || !data.valid) {
        setAppliedCoupon(null);
        setCouponMsg(data.description || data.error || 'Coupon is not valid for this course.');
      } else {
        setAppliedCoupon({
          code: data.code || '',
          discountInr: data.discountInr || 0,
          description: data.description || '',
        });
        setCouponMsg(`Applied ${data.code}: saved ${formatInr(data.discountInr || 0)}`);
      }
    } catch {
      setCouponMsg('Unable to validate coupon right now.');
    } finally {
      setBusy(false);
    }
  };

  const finalizePendingSubmission = async (
    activeUser: User,
    verifyBody: Record<string, unknown>
  ) => {
    const idToken = await activeUser.getIdToken();
    const verifyRes = await fetch('/api/payments/verify', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${idToken}`,
      },
      body: JSON.stringify(verifyBody),
    });
    const verified = await parseJsonSafely<{
      verified?: boolean;
      error?: string;
      courseId: string;
      courseTitle: string;
      orderId: string;
      receiptNumber: string;
      subtotalInr: number;
      discountInr: number;
      gstInr: number;
      totalInr: number;
      couponCode?: string;
      paymentMethod: PaymentMethod;
      paymentGateway: 'razorpay' | 'manual_upi';
      gatewayOrderId: string;
      gatewayPaymentId: string;
      payerUpiId?: string;
      proofHash?: string;
      verificationSignature: string;
      emailSent?: boolean;
    }>(verifyRes, 'Payment submission could not be processed.');
    if (!verifyRes.ok || !verified.verified) {
      throw new Error(verified.error || 'Payment submission could not be processed.');
    }

    const resolvedEmail = resolveFirebaseUserEmail(activeUser);
    const resolvedStudentName =
      (profile?.displayName || '').trim() ||
      (typeof verifyBody.studentName === 'string' ? verifyBody.studentName.trim() : '') ||
      activeUser.displayName ||
      resolvedEmail.split('@')[0] ||
      'Student';
    const { order } = await commitVerifiedOrderAndEnrollment({
      userId: activeUser.uid,
      userName: resolvedStudentName,
      userEmail: resolvedEmail,
      courseId: verified.courseId,
      courseTitle: verified.courseTitle,
      orderId: verified.orderId,
      receiptNumber: verified.receiptNumber,
      subtotalInr: verified.subtotalInr,
      discountInr: verified.discountInr,
      gstInr: verified.gstInr,
      totalInr: verified.totalInr,
      couponCode: verified.couponCode || '',
      paymentMethod: verified.paymentMethod,
      paymentGateway: verified.paymentGateway,
      gatewayOrderId: verified.gatewayOrderId,
      gatewayPaymentId: verified.gatewayPaymentId,
      payerUpiId: verified.payerUpiId || payerUpiId.trim(),
      proofHash: verified.proofHash,
      verificationSignature: verified.verificationSignature,
    });

    setEmailSentNotice(Boolean(verified.emailSent));
    setSubmittedOrder(order);
    onSuccess(order);
  };

  const handleProceedToPaymentDetails = async () => {
    setErrorMsg('');
    let activeUser = user;
    if (!activeUser) {
      activeUser = await onSignIn();
      if (!activeUser) return;
    }

    setBusy(true);
    try {
      const idToken = await activeUser.getIdToken();
      const res = await fetch('/api/payments/create-order', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          courseId: course.id,
          couponCode: appliedCoupon?.code || '',
          paymentMethod,
        }),
      });
      const orderInit = await parseJsonSafely<OrderInitResponse & { error?: string }>(
        res,
        'Could not initialize payment order.'
      );
      if (!res.ok) {
        throw new Error(orderInit.error || 'Could not initialize payment order.');
      }

      if (orderInit.mode === 'razorpay' && orderInit.keyId) {
        const loaded = await loadRazorpayScript();
        if (!loaded || !window.Razorpay) {
          throw new Error('Could not load Razorpay Checkout script.');
        }

        const rzp = new window.Razorpay({
          key: orderInit.keyId,
          amount: orderInit.amountPaise,
          currency: 'INR',
          name: 'alphorix',
          description: orderInit.courseTitle,
          order_id: orderInit.gatewayOrderId,
          prefill: {
            name: (profile?.displayName || '').trim() || activeUser.displayName || '',
            email: resolveFirebaseUserEmail(activeUser),
          },
          theme: { color: '#059669' },
          handler: async (response: {
            razorpay_order_id: string;
            razorpay_payment_id: string;
            razorpay_signature: string;
          }) => {
            setBusy(true);
            try {
              const resolvedEmail = resolveFirebaseUserEmail(activeUser);
              await finalizePendingSubmission(activeUser!, {
                orderToken: orderInit.orderToken,
                studentName:
                  (profile?.displayName || '').trim() ||
                  activeUser.displayName ||
                  resolvedEmail.split('@')[0] ||
                  'Student',
                studentEmail: resolvedEmail,
                ...response,
              });
            } catch (err) {
              setErrorMsg(err instanceof Error ? err.message : 'Verification failed.');
            } finally {
              setBusy(false);
            }
          },
        });
        rzp.open();
        setBusy(false);
        return;
      }

      setGatewayOrder(orderInit);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to initiate checkout.');
    } finally {
      setBusy(false);
    }
  };

  const handleSubmitPaymentProof = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!gatewayOrder || !user) return;
    setErrorMsg('');

    const cleanUpi = payerUpiId.trim();
    const cleanRef = transactionRef.trim().replace(/\s+/g, '');
    if (cleanUpi.length < 2) {
      setErrorMsg('Please enter your UPI ID or sender name used for payment.');
      return;
    }
    if (cleanUpi.includes('@') && !/^[a-zA-Z0-9._-]{2,64}@[a-zA-Z0-9.-]{2,32}$/.test(cleanUpi)) {
      setErrorMsg('Please enter a valid UPI ID (e.g. yourname@okaxis) or sender name.');
      return;
    }
    if (!/^[a-zA-Z0-9_-]{6,60}$/.test(cleanRef)) {
      setErrorMsg('Please enter a valid 6–60 character UTR / Transaction Reference ID (letters, numbers, hyphens, or underscores).');
      return;
    }

    setBusy(true);
    try {
      const resolvedEmail = resolveFirebaseUserEmail(user);
      await finalizePendingSubmission(user, {
        orderToken: gatewayOrder.orderToken,
        transactionRef: cleanRef,
        payerUpiId: cleanUpi,
        studentName:
          (profile?.displayName || '').trim() ||
          user.displayName ||
          resolvedEmail.split('@')[0] ||
          'Student',
        studentEmail: resolvedEmail,
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not submit payment confirmation.');
    } finally {
      setBusy(false);
    }
  };

  const handleDownloadReceipt = () => {
    if (!submittedOrder) return;
    const text = [
      'ALPHORIX TRADING ACADEMY - PAYMENT SUBMISSION RECEIPT',
      '-------------------------------------------------------',
      `Receipt Number   : ${submittedOrder.receiptNumber}`,
      `Order ID         : ${submittedOrder.orderId}`,
      `Transaction Ref  : ${maskUtr(submittedOrder.gatewayPaymentId)}`,
      `Student Name     : ${submittedOrder.userName}`,
      `Student Email    : ${maskEmail(submittedOrder.userEmail)}`,
      `Course Requested : ${submittedOrder.courseTitle}`,
      `Payment Method   : ${submittedOrder.paymentMethod}`,
      `Course Tuition   : Rs. ${submittedOrder.subtotalInr.toLocaleString('en-IN')}`,
      `Coupon Discount  : -Rs. ${submittedOrder.discountInr.toLocaleString('en-IN')} ${submittedOrder.couponCode ? `(${submittedOrder.couponCode})` : ''}`,
      `Total Amount     : Rs. ${submittedOrder.totalInr.toLocaleString('en-IN')}`,
      `Status           : WAITING FOR ADMIN CONFIRMATION`,
    ].join('\n');
    downloadTextFile(`${submittedOrder.receiptNumber}_receipt.txt`, text);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="checkout-modal-title"
    >
      <div className="relative w-full max-w-xl bg-[#0B1222] border border-white/10 rounded-xl overflow-hidden my-8">
        <div className="px-6 py-4 border-b border-white/10 flex items-center justify-between">
          <div>
            <h2 id="checkout-modal-title" className="font-display text-lg font-semibold text-white">
              {submittedOrder ? 'Waiting for Confirmation' : 'Complete Stage Payment'}
            </h2>
            <p className="text-xs text-slate-400">
              {submittedOrder
                ? `Receipt ${submittedOrder.receiptNumber}`
                : 'Your stage videos unlock once admin confirms payment receipt'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close checkout"
            className="w-9 h-9 rounded-lg border border-white/10 text-slate-300 hover:text-white flex items-center justify-center"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {isMentorshipClosed && !existingEnrollmentStatus && !submittedOrder ? (
          <div className="p-6 space-y-5">
            <div className="flex items-start gap-3 p-4 rounded-lg bg-red-500/10 border border-red-500/30">
              <Lock className="w-5 h-5 text-red-400 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <div className="text-sm font-semibold text-white">
                  Mentorship Batch #{mentorshipSettings.batchNumber} Closed (10/10 Slots Filled)
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">
                  All 10 seats for this cohort have been filled. Mentorship reopens once the academy releases the next 10-seat batch.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="w-full py-2.5 px-4 border border-white/15 hover:bg-white/5 text-white text-sm font-medium rounded-lg"
            >
              Back to Courses
            </button>
          </div>
        ) : existingEnrollmentStatus === 'pending' && !submittedOrder ? (
          <div className="p-6 space-y-5">
            <div className="flex items-start gap-3 p-4 rounded-lg bg-amber-500/10 border border-amber-500/30">
              <Clock className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <div className="text-sm font-semibold text-white">
                  Payment Already Submitted — Waiting for Confirmation
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">
                  You already submitted payment for <span className="text-white font-medium">{course.title}</span>. Please wait while the administrator confirms receipt of funds and grants access to the course videos.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="w-full py-2.5 px-4 bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-medium rounded-lg"
            >
              View Status in My Learning
            </button>
          </div>
        ) : submittedOrder ? (
          <div className="p-6 space-y-6">
            <div className="flex items-start gap-3 p-4 rounded-lg bg-amber-500/10 border border-amber-500/30">
              <Clock className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
              <div className="space-y-1.5">
                <div className="text-sm font-semibold text-white">
                  Payment Submitted · Waiting for Admin Confirmation
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">
                  Your enrollment request for <span className="font-medium text-white">{submittedOrder.courseTitle}</span> is queued for verification. Once the admin clicks Give Access, your course videos will unlock inside My Learning.
                </p>
                <div className="flex items-center gap-1.5 text-xs text-emerald-300 pt-1">
                  <Mail className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    {emailSentNotice
                      ? 'Your automated purchase & wait-for-confirmation email has been sent to your inbox, and the admin has been notified.'
                      : 'Your order is saved and queued for admin confirmation.'}
                  </span>
                </div>
              </div>
            </div>

            <div className="border border-white/10 rounded-lg bg-[#080D1A] p-4 space-y-2.5 text-xs">
              <div className="flex items-center justify-between gap-2 pb-1">
                <span className="text-[11px] font-medium text-emerald-400">Protected Payment Summary</span>
                <button
                  type="button"
                  onClick={() => setShowSubmittedProof((prev) => !prev)}
                  className="px-2 py-1 rounded border border-white/15 hover:bg-white/5 text-[11px] text-slate-300 inline-flex items-center gap-1"
                >
                  {showSubmittedProof ? (
                    <>
                      <EyeOff className="w-3 h-3" />
                      Mask Proof
                    </>
                  ) : (
                    <>
                      <Eye className="w-3 h-3" />
                      Show Proof
                    </>
                  )}
                </button>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Receipt Number</span>
                <span className="font-mono text-white">{submittedOrder.receiptNumber}</span>
              </div>
              {submittedOrder.payerUpiId && (
                <div className="flex justify-between">
                  <span className="text-slate-400">Your UPI ID</span>
                  <span className="font-mono text-slate-200">
                    {showSubmittedProof ? submittedOrder.payerUpiId : maskUpiId(submittedOrder.payerUpiId)}
                  </span>
                </div>
              )}
              <div className="flex justify-between">
                <span className="text-slate-400">Submitted UTR / Ref</span>
                <span className="font-mono text-slate-200">
                  {showSubmittedProof ? submittedOrder.gatewayPaymentId : maskUtr(submittedOrder.gatewayPaymentId)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Payment Mode</span>
                <span className="text-slate-200">{submittedOrder.paymentMethod}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Status</span>
                <span className="text-amber-300 font-medium">Waiting for Confirmation</span>
              </div>
              <div className="flex justify-between pt-2 border-t border-white/10 text-sm font-semibold">
                <span className="text-white">Amount Submitted</span>
                <span className="font-mono tabular-nums text-emerald-400">
                  {formatInr(submittedOrder.totalInr)}
                </span>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-3">
              <button
                type="button"
                onClick={handleDownloadReceipt}
                className="flex-1 py-2.5 px-4 border border-white/15 hover:bg-white/5 text-slate-200 text-sm font-medium rounded-lg transition-colors flex items-center justify-center gap-2"
              >
                <Download className="w-4 h-4" />
                Download Receipt
              </button>
              <button
                type="button"
                onClick={onClose}
                className="flex-1 py-2.5 px-4 bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-medium rounded-lg transition-colors"
              >
                View Status in My Learning
              </button>
            </div>
          </div>
        ) : gatewayOrder ? (
          <form onSubmit={handleSubmitPaymentProof} className="p-6 space-y-5">
            {/* Official Admin Payment Details + QR Code Gap */}
            <div className="p-4 rounded-lg bg-[#080D1A] border border-emerald-500/30 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="text-xs font-medium text-emerald-400">
                  Step 2 · Send {formatInr(gatewayOrder.totalInr)} to alphorix
                </div>
                <span className="font-mono text-[11px] text-slate-400">
                  {gatewayOrder.receiptNumber}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center">
                <div className="sm:col-span-7 space-y-2 text-xs">
                  <div className="flex items-center justify-between gap-2 py-1.5 border-b border-white/10">
                    <span className="text-slate-400">Account / Payee</span>
                    <span className="font-medium text-white">{paymentSettings.payeeName}</span>
                  </div>

                  {paymentSettings.upiId && (
                    <div className="flex items-center justify-between gap-2 py-1.5 border-b border-white/10">
                      <span className="text-slate-400">UPI ID</span>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-emerald-300 font-semibold">
                          {paymentSettings.upiId}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleCopy('upi', paymentSettings.upiId)}
                          className="px-2 py-1 rounded border border-white/15 hover:bg-white/5 text-[11px] text-slate-200 inline-flex items-center gap-1"
                        >
                          {copiedField === 'upi' ? (
                            <>
                              <Check className="w-3 h-3 text-emerald-400" />
                              Copied
                            </>
                          ) : (
                            <>
                              <Copy className="w-3 h-3" />
                              Copy
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  )}

                  {paymentSettings.accountNumber && (
                    <div className="space-y-1.5 pt-1">
                      <div className="flex justify-between items-center">
                        <span className="text-slate-400">Bank</span>
                        <div className="flex items-center gap-2">
                          <span className="text-white">{paymentSettings.bankName}</span>
                          <button
                            type="button"
                            onClick={() => setShowBankDetails((prev) => !prev)}
                            className="px-2 py-0.5 rounded border border-white/15 hover:bg-white/5 text-[10px] text-slate-300 inline-flex items-center gap-1"
                          >
                            {showBankDetails ? (
                              <>
                                <EyeOff className="w-3 h-3" />
                                Mask
                              </>
                            ) : (
                              <>
                                <Eye className="w-3 h-3" />
                                View
                              </>
                            )}
                          </button>
                        </div>
                      </div>
                      <div className="flex justify-between items-center gap-2">
                        <span className="text-slate-400">Account No.</span>
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono text-white">
                            {showBankDetails
                              ? paymentSettings.accountNumber
                              : maskAccountNumber(paymentSettings.accountNumber)}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleCopy('acct', paymentSettings.accountNumber)}
                            className="px-2 py-0.5 rounded border border-white/15 hover:bg-white/5 text-[10px] text-slate-200 inline-flex items-center gap-1"
                          >
                            {copiedField === 'acct' ? (
                              <>
                                <Check className="w-2.5 h-2.5 text-emerald-400" />
                                Copied
                              </>
                            ) : (
                              <>
                                <Copy className="w-2.5 h-2.5" />
                                Copy
                              </>
                            )}
                          </button>
                        </div>
                      </div>
                      {paymentSettings.ifscCode && (
                        <div className="flex justify-between items-center gap-2">
                          <span className="text-slate-400">IFSC</span>
                          <div className="flex items-center gap-1.5">
                            <span className="font-mono text-white">
                              {showBankDetails ? paymentSettings.ifscCode : maskIfsc(paymentSettings.ifscCode)}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleCopy('ifsc', paymentSettings.ifscCode)}
                              className="px-2 py-0.5 rounded border border-white/15 hover:bg-white/5 text-[10px] text-slate-200 inline-flex items-center gap-1"
                            >
                              {copiedField === 'ifsc' ? (
                                <>
                                  <Check className="w-2.5 h-2.5 text-emerald-400" />
                                  Copied
                                </>
                              ) : (
                                <>
                                  <Copy className="w-2.5 h-2.5" />
                                  Copy
                                </>
                              )}
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                <div className="sm:col-span-5 flex flex-col items-center justify-center">
                  {(() => {
                    const safeQrUrl = getSafeImageUrl(paymentSettings.qrCodeUrl || '');
                    return safeQrUrl ? (
                      <div className="p-2 rounded-lg bg-white border border-white/20">
                        <img
                          src={safeQrUrl}
                          alt="Payment QR Code"
                          className="w-32 h-32 object-contain"
                        />
                      </div>
                    ) : (
                    <div className="w-32 h-32 rounded-lg border border-dashed border-white/20 bg-[#060911] flex flex-col items-center justify-center p-2 text-center gap-1.5">
                      <QrCode className="w-6 h-6 text-slate-500" />
                      <span className="text-[10px] text-slate-500 leading-tight">
                        QR Code area
                      </span>
                    </div>
                    );
                  })()}
                </div>
              </div>

              {paymentSettings.instructions && (
                <p className="text-[11px] text-slate-300 leading-relaxed pt-1">
                  {paymentSettings.instructions}
                </p>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-slate-300">
                  Your UPI ID / Sender Name
                </label>
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={100}
                  value={payerUpiId}
                  onChange={(e) => setPayerUpiId(e.target.value)}
                  placeholder="e.g. yourname@okaxis"
                  className="w-full px-3 py-2.5 bg-[#060911] border border-white/15 rounded-lg text-sm text-white font-mono"
                />
              </div>
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-slate-300">
                  UTR / Transaction Reference ID
                </label>
                <input
                  type="text"
                  required
                  minLength={4}
                  maxLength={70}
                  value={transactionRef}
                  onChange={(e) => setTransactionRef(e.target.value)}
                  placeholder="e.g. 434219876543"
                  className="w-full px-3 py-2.5 bg-[#060911] border border-white/15 rounded-lg text-sm text-white font-mono"
                />
              </div>
            </div>

            <p className="text-[11px] text-slate-400">
              After submitting, your UPI ID, Name, Selected Plan, and Payment Paid will be sent for admin verification. Course videos unlock once admin clicks Give Access.
            </p>

            {errorMsg && (
              <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-xs text-red-300">
                {errorMsg}
              </div>
            )}

            <div className="flex gap-3">
              <button
                type="button"
                disabled={busy}
                onClick={() => setGatewayOrder(null)}
                className="px-4 py-2.5 border border-white/15 rounded-lg text-sm text-slate-300 hover:bg-white/5"
              >
                Back
              </button>
              <button
                type="submit"
                disabled={busy}
                className="flex-1 py-2.5 px-5 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white text-sm font-medium rounded-lg transition-colors flex items-center justify-center gap-2"
              >
                <ShieldCheck className="w-4 h-4" />
                {busy ? 'Submitting Confirmation...' : 'I Have Paid · Request Access'}
              </button>
            </div>
          </form>
        ) : (
          <div className="p-6 space-y-5">
            <div className="p-4 rounded-lg bg-[#080D1A] border border-white/10 flex items-center justify-between gap-4">
              <div>
                <div className="text-xs text-slate-400">
                  {course.category} · {course.difficulty}
                </div>
                <div className="text-sm font-semibold text-white mt-0.5">{course.title}</div>
              </div>
              <div className="text-right shrink-0">
                {course.originalPriceInr > course.priceInr && (
                  <div className="font-mono text-xs text-slate-400 line-through tabular-nums">
                    {formatInr(course.originalPriceInr)}
                  </div>
                )}
                <div className="font-mono text-lg font-semibold text-white tabular-nums">
                  {formatInr(course.priceInr)}
                </div>
                {course.originalPriceInr > course.priceInr && (
                  <div className="font-mono text-[11px] text-emerald-400 tabular-nums">
                    Combo Save {formatInr(course.originalPriceInr - course.priceInr)}
                  </div>
                )}
              </div>
            </div>

            {!user && (
              <div className="p-4 rounded-lg bg-emerald-500/5 border border-emerald-500/25 flex items-center justify-between gap-4">
                <div className="text-xs text-slate-300">
                  Sign in with your Gmail so we can send payment wait confirmation and unlock your videos.
                </div>
                <button
                  type="button"
                  onClick={() => void onSignIn()}
                  className="px-3.5 py-2 bg-white text-slate-950 text-xs font-semibold rounded-lg whitespace-nowrap shrink-0 hover:bg-slate-200 transition-colors"
                >
                  Google Sign In
                </button>
              </div>
            )}

            {/* Coupon Input */}
            <div className="space-y-2">
              <label className="block text-xs font-medium text-slate-300">
                Promotional Coupon Code
              </label>
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <Tag className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={couponInput}
                    onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                    placeholder="Try ALPHA15 or WELCOME50"
                    className="w-full pl-9 pr-3 py-2 bg-[#060911] border border-white/15 rounded-lg text-sm text-white font-mono uppercase placeholder:normal-case placeholder:font-sans"
                  />
                </div>
                <button
                  type="button"
                  disabled={busy || !couponInput.trim()}
                  onClick={handleApplyCoupon}
                  className="px-4 py-2 border border-white/15 hover:bg-white/5 disabled:opacity-50 text-sm text-white rounded-lg transition-colors whitespace-nowrap shrink-0"
                >
                  Apply
                </button>
              </div>
              {couponMsg && (
                <p className={`text-xs ${appliedCoupon ? 'text-emerald-400' : 'text-amber-400'}`}>
                  {couponMsg}
                </p>
              )}
            </div>

            {/* Payment Method Selector */}
            <div className="space-y-2">
              <div className="text-xs font-medium text-slate-300">Select Payment Method</div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {(
                  [
                    { id: 'UPI', label: 'UPI', Icon: Smartphone },
                    { id: 'NetBanking', label: 'Bank', Icon: Building2 },
                    { id: 'Card', label: 'Cards', Icon: CreditCard },
                    { id: 'Wallet', label: 'Wallets', Icon: Wallet },
                  ] as const
                ).map(({ id, label, Icon }) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setPaymentMethod(id)}
                    className={`px-3 py-2.5 rounded-lg border text-xs font-medium flex items-center justify-center gap-1.5 transition-colors ${
                      paymentMethod === id
                        ? 'bg-emerald-600/15 border-emerald-500 text-emerald-300'
                        : 'bg-[#080D1A] border-white/10 text-slate-300 hover:border-white/25'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{label}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Totals Breakdown */}
            <div className="border-t border-white/10 pt-4 space-y-2 text-xs">
              <div className="flex justify-between text-slate-300">
                <span>Stage Fee</span>
                <span className="font-mono tabular-nums">{formatInr(subtotalInr)}</span>
              </div>
              {discountInr > 0 && (
                <div className="flex justify-between text-emerald-400">
                  <span>Coupon Discount ({appliedCoupon?.code})</span>
                  <span className="font-mono tabular-nums">-{formatInr(discountInr)}</span>
                </div>
              )}
              <div className="flex justify-between text-base font-semibold text-white pt-2 border-t border-white/10">
                <span>Total Payable</span>
                <span className="font-mono tabular-nums text-emerald-400">{formatInr(totalInr)}</span>
              </div>
            </div>

            {errorMsg && (
              <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-xs text-red-300">
                {errorMsg}
              </div>
            )}

            <button
              type="button"
              disabled={busy}
              onClick={handleProceedToPaymentDetails}
              className="w-full py-3 px-5 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white text-sm font-medium rounded-lg transition-colors flex items-center justify-center gap-2"
            >
              <Lock className="w-4 h-4" />
              {busy ? 'Loading Payment Details...' : `Show Payment Details · ${formatInr(totalInr)}`}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

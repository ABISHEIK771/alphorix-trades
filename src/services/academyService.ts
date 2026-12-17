import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { BASELINE_COUPONS, STARTER_COMPLETE_BUNDLE_ID } from '../data/baselinePricing';
import {
  BASELINE_COURSES,
  BASELINE_LESSONS_BY_COURSE,
  DEFAULT_MENTORSHIP_SETTINGS,
  DEFAULT_PAYMENT_SETTINGS,
} from '../data/catalogBaseline';
import { auth, db, handleFirestoreError, isBootstrapAdminEmail, MAX_ADMIN_DEVICES, OperationType } from '../firebase';
import type {
  AdminDevice,
  CertificateRecord,
  Coupon,
  Course,
  Enrollment,
  FreeVideo,
  LeadInquiry,
  Lesson,
  MentorshipSettings,
  OrderRecord,
  PaymentMethod,
  PaymentSettings,
  SupportMessage,
  TradingJournalEntry,
  UserProfile,
} from '../types/academy';

async function parseJsonResponseSafely<T>(
  res: Response,
  fallbackError: string
): Promise<T | null> {
  const rawText = await res.text();
  if (!rawText) return null;
  try {
    return JSON.parse(rawText) as T;
  } catch {
    if (res.status === 413) {
      throw new Error('Uploaded file exceeds the server request size limit.');
    }
    if (res.status === 404) {
      throw new Error('Backend API (/api/*) is unreachable on this domain.');
    }
    if (res.status >= 500) {
      throw new Error(
        `Backend API error (HTTP ${res.status}). Make sure the latest backend code is deployed.`
      );
    }
    throw new Error(fallbackError);
  }
}

export interface RegistrationFormValues {
  displayName: string;
  countryCode: string;
  phone: string;
  city: string;
  address: string;
  experienceLevel: 'Beginner' | 'Intermediate' | 'Advanced';
}

export function isStudentProfileComplete(profile: UserProfile | null): boolean {
  if (!profile) return false;
  if (profile.role === 'admin' || isBootstrapAdminEmail(profile.email)) return true;
  const phoneDigits = (profile.phone || '').replace(/\D/g, '').length;
  return (
    (profile.displayName || '').trim().length >= 2 &&
    phoneDigits >= 7 &&
    (profile.city || '').trim().length >= 2 &&
    (profile.address || '').trim().length >= 8
  );
}

export async function ensureUserProfile(
  uid: string,
  email: string,
  displayName: string,
  initialDetails?: RegistrationFormValues
): Promise<UserProfile> {
  const path = `users/${uid}`;
  try {
    const ref = doc(db, 'users', uid);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const existingProfile = snap.data() as UserProfile;
      if (initialDetails) {
        await updateStudentProfile(uid, initialDetails);
        const updatedSnap = await getDoc(ref);
        return (updatedSnap.exists() ? updatedSnap.data() : { ...existingProfile, ...initialDetails }) as UserProfile;
      }
      return existingProfile;
    }

    const cleanName =
      ((initialDetails?.displayName || displayName || email.split('@')[0] || 'Student').trim().slice(0, 80)) ||
      'Student';
    const cleanEmail = (email.trim() || `${uid.slice(0, 8)}@alphorix.local`).slice(0, 120);
    const newProfile: UserProfile = {
      uid,
      displayName: cleanName,
      email: cleanEmail,
      countryCode: (initialDetails?.countryCode || '+91').trim().slice(0, 10),
      phone: (initialDetails?.phone || '').trim().slice(0, 20),
      city: (initialDetails?.city || '').trim().slice(0, 60),
      address: (initialDetails?.address || '').trim().slice(0, 240),
      experienceLevel: initialDetails?.experienceLevel || 'Beginner',
      role: 'student',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    await setDoc(ref, newProfile);
    const createdSnap = await getDoc(ref);
    return (createdSnap.exists() ? createdSnap.data() : newProfile) as UserProfile;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function completeAcademyRegistration(params: {
  uid: string;
  email: string;
  details: RegistrationFormValues;
  isExplicitSignup?: boolean;
}): Promise<{
  profile: UserProfile;
  welcomeEmail: { sent: boolean; alreadySent?: boolean; reason?: string | null; recipientHint?: string };
}> {
  const profile = await ensureUserProfile(
    params.uid,
    params.email,
    params.details.displayName,
    params.details
  );

  if (isBootstrapAdminEmail(params.email)) {
    return {
      profile,
      welcomeEmail: { sent: false, reason: 'admin_skipped' },
    };
  }

  const welcomeEmail = await triggerAutomatedWelcomeEmail(
    params.details.displayName.trim() || profile.displayName,
    Boolean(params.isExplicitSignup)
  );
  if ((welcomeEmail.sent || welcomeEmail.alreadySent) && typeof window !== 'undefined') {
    window.localStorage.setItem(`alphorix_welcome_sent_${params.uid}`, '1');
  }
  return { profile, welcomeEmail };
}

export async function updateStudentProfile(
  uid: string,
  updates: Pick<UserProfile, 'displayName' | 'countryCode' | 'phone' | 'city' | 'address' | 'experienceLevel'>
): Promise<void> {
  const path = `users/${uid}`;
  const cleanName = updates.displayName.trim().slice(0, 80);
  if (cleanName.length < 2) {
    throw new Error('Full name must be at least 2 characters.');
  }
  try {
    await updateDoc(doc(db, 'users', uid), {
      displayName: cleanName,
      countryCode: (updates.countryCode || '+91').trim().slice(0, 10),
      phone: updates.phone.trim().slice(0, 20),
      city: updates.city.trim().slice(0, 60),
      address: (updates.address || '').trim().slice(0, 240),
      experienceLevel: updates.experienceLevel,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function checkIsAdmin(_uid: string, email: string | null): Promise<boolean> {
  return isBootstrapAdminEmail(email);
}

export async function ensureAdminMarker(uid: string, email: string): Promise<void> {
  if (!isBootstrapAdminEmail(email)) return;
  try {
    const ref = doc(db, 'admins', uid);
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        uid,
        email: email.trim().toLowerCase().slice(0, 120),
        grantedAt: serverTimestamp(),
      });
    }
  } catch {
    // Bootstrap admin email rules remain active even if marker write fails
  }
}

export async function fetchPublishedCourses(includeUnpublished = false): Promise<Course[]> {
  try {
    const q = includeUnpublished
      ? query(collection(db, 'courses'), limit(50))
      : query(collection(db, 'courses'), where('published', '==', true), limit(50));
    const snap = await getDocs(q);
    if (snap.empty) {
      return includeUnpublished ? BASELINE_COURSES : BASELINE_COURSES.filter((c) => c.published);
    }
    const fsCourses = snap.docs.map((d) => d.data() as Course);
    const seen = new Set(fsCourses.map((c) => c.id));
    const missing = BASELINE_COURSES.filter((c) => !seen.has(c.id) && (includeUnpublished || c.published));
    return [...fsCourses, ...missing].sort((a, b) => a.priceInr - b.priceInr);
  } catch (error) {
    // Public fallback only if Firestore has not been seeded yet or offline
    if (error instanceof Error && error.message.includes('permission')) {
      handleFirestoreError(error, OperationType.LIST, 'courses');
    }
    return BASELINE_COURSES;
  }
}

export async function fetchCourseLessons(courseId: string): Promise<Lesson[]> {
  if (courseId === STARTER_COMPLETE_BUNDLE_ID) {
    try {
      const [starterSnap, completeSnap] = await Promise.all([
        getDocs(query(collection(db, 'courses', 'starter', 'lessons'), orderBy('orderIndex', 'asc'), limit(100))),
        getDocs(query(collection(db, 'courses', 'complete-course', 'lessons'), orderBy('orderIndex', 'asc'), limit(100))),
      ]);
      const starterLessons = (
        !starterSnap.empty
          ? starterSnap.docs.map((d) => d.data() as Lesson)
          : BASELINE_LESSONS_BY_COURSE.starter || []
      ).map((l) => ({
        ...l,
        moduleTitle: l.moduleTitle?.startsWith('Stage 1')
          ? l.moduleTitle
          : `Stage 1 · ${l.moduleTitle || 'Starter'}`,
      }));
      const completeLessons = (
        !completeSnap.empty
          ? completeSnap.docs.map((d) => d.data() as Lesson)
          : BASELINE_LESSONS_BY_COURSE['complete-course'] || []
      ).map((l) => ({
        ...l,
        moduleTitle: l.moduleTitle?.startsWith('Stage 2')
          ? l.moduleTitle
          : `Stage 2 · ${l.moduleTitle || 'Complete Course'}`,
      }));
      return [...starterLessons, ...completeLessons];
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'courses/starter/lessons');
    }
  }
  const path = `courses/${courseId}/lessons`;
  try {
    const q = query(collection(db, 'courses', courseId, 'lessons'), orderBy('orderIndex', 'asc'), limit(100));
    const snap = await getDocs(q);
    if (!snap.empty) {
      return snap.docs.map((d) => d.data() as Lesson);
    }
    return BASELINE_LESSONS_BY_COURSE[courseId] || [];
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchStudentEnrollments(uid: string): Promise<Enrollment[]> {
  const path = 'enrollments';
  try {
    const q = query(collection(db, 'enrollments'), where('userId', '==', uid), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as Enrollment);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchStudentOrders(uid: string): Promise<OrderRecord[]> {
  const path = 'orders';
  try {
    const q = query(collection(db, 'orders'), where('userId', '==', uid), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as OrderRecord);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchStudentCertificates(uid: string): Promise<CertificateRecord[]> {
  const path = 'certificates';
  try {
    const q = query(collection(db, 'certificates'), where('userId', '==', uid), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as CertificateRecord);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function verifyCertificateById(certificateId: string): Promise<CertificateRecord | null> {
  const clean = certificateId.trim();
  if (!/^[a-zA-Z0-9_-]{4,128}$/.test(clean)) return null;
  const path = `certificates/${clean}`;
  try {
    const snap = await getDoc(doc(db, 'certificates', clean));
    return snap.exists() ? (snap.data() as CertificateRecord) : null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function fetchPaymentSettings(): Promise<PaymentSettings> {
  const path = 'settings/payment';
  try {
    const snap = await getDoc(doc(db, 'settings', 'payment'));
    if (snap.exists()) {
      return {
        ...DEFAULT_PAYMENT_SETTINGS,
        ...(snap.data() as PaymentSettings),
      };
    }
    return DEFAULT_PAYMENT_SETTINGS;
  } catch (error) {
    if (error instanceof Error && error.message.includes('permission')) {
      handleFirestoreError(error, OperationType.GET, path);
    }
    return DEFAULT_PAYMENT_SETTINGS;
  }
}

export async function adminSavePaymentSettings(
  settings: Omit<PaymentSettings, 'id' | 'updatedAt'>
): Promise<void> {
  const path = 'settings/payment';
  try {
    await setDoc(doc(db, 'settings', 'payment'), {
      id: 'payment',
      payeeName: settings.payeeName.trim().slice(0, 80) || 'alphorix',
      upiId: settings.upiId.trim().slice(0, 100),
      bankName: settings.bankName.trim().slice(0, 80),
      accountNumber: settings.accountNumber.trim().slice(0, 40),
      ifscCode: settings.ifscCode.trim().slice(0, 20),
      instructions: settings.instructions.trim().slice(0, 500),
      qrCodeUrl: (settings.qrCodeUrl || '').trim().slice(0, 1000),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export interface AdminUploadConfig {
  isVercel: boolean;
  hasBlobStorage: boolean;
  blobMode: 'presigned_oidc' | 'client_token' | 'none';
  maxVideoBytes: number;
  maxImageBytes: number;
  maxDirectServerBytes: number;
}

export async function fetchAdminUploadConfig(): Promise<AdminUploadConfig> {
  const fallback: AdminUploadConfig = {
    isVercel: false,
    hasBlobStorage: false,
    blobMode: 'none',
    maxVideoBytes: 150 * 1024 * 1024,
    maxImageBytes: 5 * 1024 * 1024,
    maxDirectServerBytes: 150 * 1024 * 1024,
  };
  const currentUser = auth.currentUser;
  if (!currentUser) return fallback;
  try {
    const idToken = await currentUser.getIdToken();
    const res = await fetch('/api/admin/upload-config', {
      headers: { Authorization: `Bearer ${idToken}` },
    });
    if (!res.ok) return fallback;
    const data = await parseJsonResponseSafely<Partial<AdminUploadConfig>>(
      res,
      'Could not read upload settings.'
    );
    return {
      isVercel: Boolean(data?.isVercel),
      hasBlobStorage: Boolean(data?.hasBlobStorage),
      blobMode:
        data?.blobMode === 'presigned_oidc' || data?.blobMode === 'client_token'
          ? data.blobMode
          : data?.hasBlobStorage
            ? 'client_token'
            : 'none',
      maxVideoBytes: Number(data?.maxVideoBytes) || fallback.maxVideoBytes,
      maxImageBytes: Number(data?.maxImageBytes) || fallback.maxImageBytes,
      maxDirectServerBytes: Number(data?.maxDirectServerBytes) || fallback.maxDirectServerBytes,
    };
  } catch {
    return fallback;
  }
}

function resolveSafeClientImageExt(file: File): '.png' | '.jpg' | '.webp' | null {
  const type = (file.type || '').toLowerCase();
  if (type === 'image/png') return '.png';
  if (type === 'image/jpeg' || type === 'image/jpg') return '.jpg';
  if (type === 'image/webp') return '.webp';
  const name = file.name.toLowerCase();
  if (name.endsWith('.png')) return '.png';
  if (name.endsWith('.jpg') || name.endsWith('.jpeg')) return '.jpg';
  if (name.endsWith('.webp')) return '.webp';
  return null;
}

async function verifyClientImageSignature(file: File, ext: '.png' | '.jpg' | '.webp'): Promise<boolean> {
  const bytes = new Uint8Array(await file.slice(0, 16).arrayBuffer());
  if (bytes.length < 12) return false;
  if (ext === '.png') {
    return (
      bytes[0] === 0x89 &&
      bytes[1] === 0x50 &&
      bytes[2] === 0x4e &&
      bytes[3] === 0x47 &&
      bytes[4] === 0x0d &&
      bytes[5] === 0x0a &&
      bytes[6] === 0x1a &&
      bytes[7] === 0x0a
    );
  }
  if (ext === '.jpg') {
    return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  }
  const riff = String.fromCharCode(bytes[0], bytes[1], bytes[2], bytes[3]);
  const webp = String.fromCharCode(bytes[8], bytes[9], bytes[10], bytes[11]);
  return riff === 'RIFF' && webp === 'WEBP';
}

function resolveSafeClientVideoExt(file: File): '.mp4' | '.webm' | '.mov' | '.m4v' | null {
  const type = (file.type || '').toLowerCase();
  if (type === 'video/mp4') return '.mp4';
  if (type === 'video/webm') return '.webm';
  if (type === 'video/quicktime') return '.mov';
  if (type === 'video/x-m4v') return '.m4v';
  const name = file.name.toLowerCase();
  if (name.endsWith('.mp4')) return '.mp4';
  if (name.endsWith('.webm')) return '.webm';
  if (name.endsWith('.mov')) return '.mov';
  if (name.endsWith('.m4v')) return '.m4v';
  return null;
}

async function verifyClientVideoSignature(
  file: File,
  ext: '.mp4' | '.webm' | '.mov' | '.m4v'
): Promise<boolean> {
  const bytes = new Uint8Array(await file.slice(0, 16).arrayBuffer());
  if (bytes.length < 12) return false;
  if (ext === '.webm') {
    return bytes[0] === 0x1a && bytes[1] === 0x45 && bytes[2] === 0xdf && bytes[3] === 0xa3;
  }
  const box = String.fromCharCode(bytes[4], bytes[5], bytes[6], bytes[7]);
  return box === 'ftyp' || box === 'moov' || box === 'mdat' || box === 'wide';
}

export async function uploadPaymentQrImage(file: File): Promise<string> {
  const currentUser = auth.currentUser;
  if (!currentUser) {
    throw new Error('Please sign in with your administrator account before uploading a QR image.');
  }
  const ext = resolveSafeClientImageExt(file);
  if (!ext) {
    throw new Error('Unsupported image format. Upload a PNG, JPG, or WebP QR code image.');
  }
  if (file.size > 5 * 1024 * 1024) {
    throw new Error('QR image exceeds the 5 MB upload limit.');
  }
  const validSig = await verifyClientImageSignature(file, ext);
  if (!validSig) {
    throw new Error('Invalid image file signature. Only PNG, JPG, or WebP files are accepted.');
  }

  const idToken = await currentUser.getIdToken();
  const uploadConfig = await fetchAdminUploadConfig();

  if (uploadConfig.hasBlobStorage) {
    const { upload, uploadPresigned } = await import('@vercel/blob/client');
    const cleanSlug = file.name
      .replace(/\.[^.]+$/, '')
      .replace(/[^\w\-]/g, '_')
      .slice(0, 48) || 'payment_qr';
    const blobPath = `qr-images/qr_${Date.now()}_${cleanSlug}${ext}`;
    const uploader = uploadConfig.blobMode === 'presigned_oidc' ? uploadPresigned : upload;
    const result = await uploader(blobPath, file, {
      access: 'public',
      handleUploadUrl: '/api/admin/blob-upload',
      headers: { Authorization: `Bearer ${idToken}` },
      contentType: file.type || (ext === '.png' ? 'image/png' : ext === '.webp' ? 'image/webp' : 'image/jpeg'),
    });
    return result.url;
  }

  const res = await fetch('/api/admin/upload-image', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${idToken}`,
      'Content-Type': file.type || 'application/octet-stream',
      'X-Filename': file.name.replace(/[^\w.\-]/g, '_').slice(0, 120),
    },
    body: file,
  });
  const data = await parseJsonResponseSafely<{ url?: string; error?: string }>(
    res,
    'Failed to upload QR code image.'
  );
  if (!res.ok || !data?.url) {
    throw new Error(data?.error || 'Failed to upload QR code image.');
  }
  return data.url;
}

export async function fetchMentorshipSettings(canReadPrivateLink = false): Promise<MentorshipSettings> {
  const path = 'settings/mentorship';
  try {
    const snap = await getDoc(doc(db, 'settings', 'mentorship'));
    const publicData = snap.exists()
      ? {
          ...DEFAULT_MENTORSHIP_SETTINGS,
          ...(snap.data() as MentorshipSettings),
        }
      : { ...DEFAULT_MENTORSHIP_SETTINGS };

    if (!canReadPrivateLink) {
      return {
        ...publicData,
        whatsappGroupLink: '',
      };
    }

    try {
      const privateSnap = await getDoc(doc(db, 'settings', 'mentorshipPrivate'));
      if (privateSnap.exists()) {
        const priv = privateSnap.data() as { whatsappGroupLink?: string };
        return {
          ...publicData,
          whatsappGroupLink: (priv.whatsappGroupLink || '').trim(),
        };
      }
    } catch {
      // Only entitled mentorship students and admin can read mentorshipPrivate
    }

    return publicData;
  } catch (error) {
    if (error instanceof Error && error.message.includes('permission')) {
      handleFirestoreError(error, OperationType.GET, path);
    }
    return {
      ...DEFAULT_MENTORSHIP_SETTINGS,
      whatsappGroupLink: '',
    };
  }
}

export async function adminSaveMentorshipSettings(
  settings: Omit<MentorshipSettings, 'id' | 'updatedAt'>
): Promise<void> {
  const path = 'settings/mentorship';
  try {
    const cleanLink = (settings.whatsappGroupLink || '').trim().slice(0, 300);
    const batch = writeBatch(db);
    batch.set(doc(db, 'settings', 'mentorship'), {
      id: 'mentorship',
      batchNumber: Math.max(1, Math.round(Number(settings.batchNumber) || 1)),
      batchSlotSize: Math.max(1, Math.round(Number(settings.batchSlotSize) || 10)),
      totalCapacity: Math.max(0, Math.round(Number(settings.totalCapacity) || 0)),
      filledSlots: Math.max(0, Math.round(Number(settings.filledSlots) || 0)),
      manuallyClosed: Boolean(settings.manuallyClosed),
      whatsappGroupLink: '',
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'settings', 'mentorshipPrivate'), {
      id: 'mentorshipPrivate',
      whatsappGroupLink: cleanLink,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function syncMentorshipFilledSlotsFromEnrollments(): Promise<number> {
  const path = 'settings/mentorship';
  try {
    const [enrSnap, mentorSnap] = await Promise.all([
      getDocs(query(collection(db, 'enrollments'), where('courseId', '==', 'mentorship'), limit(500))),
      getDoc(doc(db, 'settings', 'mentorship')),
    ]);
    const activeCount = enrSnap.docs.filter((d) => {
      const status = (d.data() as Enrollment).status;
      return status === 'pending' || status === 'active' || status === 'completed';
    }).length;
    const current = mentorSnap.exists()
      ? (mentorSnap.data() as MentorshipSettings)
      : DEFAULT_MENTORSHIP_SETTINGS;

    await setDoc(doc(db, 'settings', 'mentorship'), {
      id: 'mentorship',
      batchNumber: Math.max(1, current.batchNumber || 1),
      batchSlotSize: Math.max(1, current.batchSlotSize || 10),
      totalCapacity: Math.max(10, current.totalCapacity ?? 10),
      filledSlots: activeCount,
      manuallyClosed: Boolean(current.manuallyClosed),
      whatsappGroupLink: '',
      updatedAt: serverTimestamp(),
    });
    return activeCount;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function adminLaunchNextMentorshipBatch(
  current: MentorshipSettings
): Promise<MentorshipSettings> {
  const slotSize = Math.max(1, Math.round(current.batchSlotSize || 10));
  const nextBatchNumber = Math.max(1, Math.round(current.batchNumber || 1)) + 1;
  const baseCapacity = Math.max(current.totalCapacity || 0, current.filledSlots || 0);
  const nextTotalCapacity = baseCapacity + slotSize;

  await adminSaveMentorshipSettings({
    batchNumber: nextBatchNumber,
    batchSlotSize: slotSize,
    totalCapacity: nextTotalCapacity,
    filledSlots: current.filledSlots,
    manuallyClosed: false,
    whatsappGroupLink: current.whatsappGroupLink || '',
  });

  return {
    id: 'mentorship',
    batchNumber: nextBatchNumber,
    batchSlotSize: slotSize,
    totalCapacity: nextTotalCapacity,
    filledSlots: current.filledSlots,
    manuallyClosed: false,
    whatsappGroupLink: current.whatsappGroupLink || '',
  };
}

export async function commitVerifiedOrderAndEnrollment(params: {
  userId: string;
  userName: string;
  userEmail: string;
  courseId: string;
  courseTitle: string;
  orderId: string;
  receiptNumber: string;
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
}): Promise<{ order: OrderRecord; enrollment: Enrollment }> {
  const enrollmentId = `${params.userId}_${params.courseId}`;
  const path = `orders/${params.orderId}`;
  const cleanProofHash =
    typeof params.proofHash === 'string' && /^[a-f0-9]{64}$/.test(params.proofHash)
      ? params.proofHash
      : '';

  if (!cleanProofHash) {
    throw new Error('Payment proof verification hash is missing. Please retry checkout.');
  }

  try {
    const batch = writeBatch(db);
    const orderDoc: OrderRecord = {
      orderId: params.orderId,
      userId: params.userId,
      userEmail: params.userEmail.slice(0, 120),
      userName: params.userName.slice(0, 80) || 'Student',
      courseId: params.courseId,
      courseTitle: params.courseTitle.slice(0, 120),
      subtotalInr: Math.round(params.subtotalInr),
      discountInr: Math.round(params.discountInr),
      gstInr: Math.round(params.gstInr),
      totalInr: Math.round(params.totalInr),
      couponCode: params.couponCode.slice(0, 24),
      paymentMethod: params.paymentMethod,
      paymentGateway: params.paymentGateway,
      gatewayOrderId: params.gatewayOrderId.slice(0, 80),
      gatewayPaymentId: params.gatewayPaymentId.slice(0, 80),
      payerUpiId: (params.payerUpiId || '').trim().slice(0, 100),
      proofHash: cleanProofHash,
      verificationSignature: params.verificationSignature.slice(0, 128),
      status: 'pending',
      receiptNumber: params.receiptNumber.slice(0, 40),
      createdAt: serverTimestamp(),
    };

    const enrollmentDoc: Enrollment = {
      enrollmentId,
      userId: params.userId,
      userName: params.userName.slice(0, 80) || 'Student',
      userEmail: params.userEmail.slice(0, 120),
      courseId: params.courseId,
      courseTitle: params.courseTitle.slice(0, 120),
      orderId: params.orderId,
      completedLessonIds: [],
      progressPercent: 0,
      status: 'pending',
      certificateId: '',
      enrolledAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    batch.set(doc(db, 'orders', params.orderId), orderDoc);
    batch.set(doc(db, 'paymentProofClaims', cleanProofHash), {
      claimId: cleanProofHash,
      orderId: params.orderId,
      userId: params.userId,
      createdAt: serverTimestamp(),
    });
    batch.set(doc(db, 'enrollments', enrollmentId), enrollmentDoc);

    if (params.courseId === 'mentorship') {
      const mentorRef = doc(db, 'settings', 'mentorship');
      const mentorSnap = await getDoc(mentorRef);
      if (mentorSnap.exists()) {
        const m = mentorSnap.data() as MentorshipSettings;
        if (m.manuallyClosed || m.filledSlots >= m.totalCapacity) {
          throw new Error(
            `Mentorship Batch ${m.batchNumber} (${m.totalCapacity} slots) is full and closed.`
          );
        }
        batch.update(mentorRef, {
          filledSlots: m.filledSlots + 1,
          updatedAt: serverTimestamp(),
        });
      } else {
        batch.set(mentorRef, {
          id: 'mentorship',
          batchNumber: 1,
          batchSlotSize: 10,
          totalCapacity: 10,
          filledSlots: 1,
          manuallyClosed: false,
          whatsappGroupLink: '',
          updatedAt: serverTimestamp(),
        });
      }
    }

    await batch.commit();

    return { order: orderDoc, enrollment: enrollmentDoc };
  } catch (error) {
    const errMsg = error instanceof Error ? error.message.toLowerCase() : '';
    if (errMsg.includes('permission-denied') || errMsg.includes('already-exists') || errMsg.includes('missing or insufficient permissions')) {
      throw new Error(
        'This UTR / Transaction Reference ID has already been submitted or cannot be verified right now. Please enter a unique UTR from your payment app.'
      );
    }
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function toggleLessonProgress(params: {
  enrollment: Enrollment;
  lessonId: string;
  totalLessons: number;
  studentName?: string;
  instructorName?: string;
}): Promise<{ progressPercent: number; status: 'active' | 'completed'; certificateId: string }> {
  const { enrollment, lessonId, totalLessons } = params;
  const exists = enrollment.completedLessonIds.includes(lessonId);
  const nextIds = exists
    ? enrollment.completedLessonIds.filter((id) => id !== lessonId)
    : [...enrollment.completedLessonIds, lessonId];

  const count = Math.max(1, totalLessons);
  const progressPercent = Math.min(100, Math.round((nextIds.length / count) * 100));
  const isNowCompleted = progressPercent === 100;
  const nextStatus: 'active' | 'completed' =
    enrollment.status === 'completed' || isNowCompleted ? 'completed' : 'active';

  const enrollmentPath = `enrollments/${enrollment.enrollmentId}`;

  try {
    await updateDoc(doc(db, 'enrollments', enrollment.enrollmentId), {
      completedLessonIds: nextIds.slice(0, 100),
      progressPercent,
      status: nextStatus,
      updatedAt: serverTimestamp(),
    });

    return { progressPercent, status: nextStatus, certificateId: enrollment.certificateId };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, enrollmentPath);
  }
}

export async function submitLeadInquiry(lead: Omit<LeadInquiry, 'createdAt' | 'id'>): Promise<void> {
  const leadId = `lead_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const path = `leads/${leadId}`;
  try {
    await setDoc(doc(db, 'leads', leadId), {
      name: lead.name.trim().slice(0, 80),
      email: lead.email.trim().slice(0, 120),
      phone: lead.phone.trim().slice(0, 20),
      topic: lead.topic.trim().slice(0, 80),
      message: lead.message.trim().slice(0, 600),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

// --- Admin Operations ---

export async function adminSyncBaselineCatalog(): Promise<{ coursesSynced: number; couponsSynced: number }> {
  try {
    const batch = writeBatch(db);
    let coursesSynced = 0;

    for (const course of BASELINE_COURSES) {
      const ref = doc(db, 'courses', course.id);
      const snap = await getDoc(ref);
      if (!snap.exists()) {
        batch.set(ref, {
          ...course,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        coursesSynced += 1;
      }
    }

    let couponsSynced = 0;
    for (const coupon of Object.values(BASELINE_COUPONS)) {
      const ref = doc(db, 'coupons', coupon.code);
      const snap = await getDoc(ref);
      if (!snap.exists()) {
        batch.set(ref, {
          ...coupon,
          usedCount: 0,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        couponsSynced += 1;
      }
    }

    await batch.commit();

    // Sync lessons per course in smaller batches to respect Firestore 500-op limits cleanly
    for (const course of BASELINE_COURSES) {
      const lessons = BASELINE_LESSONS_BY_COURSE[course.id] || [];
      if (lessons.length === 0) continue;
      const lessonBatch = writeBatch(db);
      for (const lesson of lessons) {
        const lRef = doc(db, 'courses', course.id, 'lessons', lesson.id);
        lessonBatch.set(lRef, {
          ...lesson,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      await lessonBatch.commit();
    }

    return { coursesSynced, couponsSynced };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'courses');
  }
}

export async function adminSaveCourse(course: Course, isNew: boolean): Promise<void> {
  const path = `courses/${course.id}`;
  const cleanTitle = course.title.trim().slice(0, 120);
  const cleanSubtitle = course.subtitle.trim().slice(0, 220);
  const cleanCategory = course.category.trim().slice(0, 60);
  const cleanDescription = course.description.trim().slice(0, 2000);
  const rawInstructorBio = (course.instructorBio || '').trim();
  const cleanInstructorBio =
    rawInstructorBio.length >= 10
      ? rawInstructorBio.slice(0, 600)
      : 'Structured ICT & institutional liquidity trading education at alphorix Trading Academy.';

  if (cleanTitle.length < 3) {
    throw new Error('Course title must be at least 3 characters.');
  }
  if (cleanSubtitle.length < 3) {
    throw new Error('Course subtitle must be at least 3 characters.');
  }
  if (cleanCategory.length < 2) {
    throw new Error('Course category must be at least 2 characters.');
  }
  if (cleanDescription.length < 10) {
    throw new Error('Course full description must be at least 10 characters.');
  }

  const safeDurationHours = Math.max(0.5, Math.min(500, Number(course.durationHours) || 1));
  const safeLessonCount = Math.max(0, Math.min(200, Math.round(Number(course.lessonCount) || 0)));
  const safePriceInr = Math.max(0, Math.min(500000, Math.round(Number(course.priceInr) || 0)));
  const safeOriginalPriceInr = Math.max(
    0,
    Math.min(500000, Math.round(Number(course.originalPriceInr) || 0))
  );

  try {
    const ref = doc(db, 'courses', course.id);
    const existingSnap = isNew ? null : await getDoc(ref);
    if (isNew || !existingSnap?.exists()) {
      await setDoc(ref, {
        ...course,
        title: cleanTitle,
        subtitle: cleanSubtitle,
        category: cleanCategory,
        description: cleanDescription,
        durationHours: safeDurationHours,
        lessonCount: safeLessonCount,
        priceInr: safePriceInr,
        originalPriceInr: safeOriginalPriceInr,
        thumbnailUrl: (course.thumbnailUrl || '').slice(0, 300),
        svgMotif: (course.svgMotif || 'trend-grid').slice(0, 40),
        instructorName: (course.instructorName || 'alphorix Academy').trim().slice(0, 80),
        instructorTitle: (course.instructorTitle || 'alphorix Trading Academy').trim().slice(0, 100),
        instructorBio: cleanInstructorBio,
        curriculumPreview: (course.curriculumPreview || []).slice(0, 20),
        outcomes: (course.outcomes || []).slice(0, 10),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        title: cleanTitle,
        subtitle: cleanSubtitle,
        category: cleanCategory,
        description: cleanDescription,
        difficulty: course.difficulty,
        durationHours: safeDurationHours,
        lessonCount: safeLessonCount,
        priceInr: safePriceInr,
        originalPriceInr: safeOriginalPriceInr,
        thumbnailUrl: (course.thumbnailUrl || '').slice(0, 300),
        svgMotif: (course.svgMotif || 'trend-grid').slice(0, 40),
        instructorName: (course.instructorName || 'alphorix Academy').trim().slice(0, 80),
        instructorTitle: (course.instructorTitle || 'alphorix Trading Academy').trim().slice(0, 100),
        instructorBio: cleanInstructorBio,
        curriculumPreview: (course.curriculumPreview || []).slice(0, 20),
        outcomes: (course.outcomes || []).slice(0, 10),
        published: Boolean(course.published),
        featured: Boolean(course.featured),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function adminDeleteCourse(courseId: string): Promise<void> {
  const path = `courses/${courseId}`;
  try {
    await deleteDoc(doc(db, 'courses', courseId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

async function ensureCourseLessonsSeeded(courseId: string): Promise<void> {
  const baseline = BASELINE_LESSONS_BY_COURSE[courseId] || [];
  if (baseline.length === 0) return;

  const existingSnap = await getDocs(query(collection(db, 'courses', courseId, 'lessons'), limit(1)));
  if (!existingSnap.empty) return;

  const batch = writeBatch(db);
  for (const l of baseline) {
    batch.set(doc(db, 'courses', courseId, 'lessons', l.id), {
      ...l,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }
  await batch.commit();
}

export async function adminSaveLesson(courseId: string, lesson: Lesson, isNew: boolean): Promise<void> {
  const path = `courses/${courseId}/lessons/${lesson.id}`;
  const cleanTitle = lesson.title.trim().slice(0, 140);
  const cleanModule = lesson.moduleTitle.trim().slice(0, 100) || 'Module 01';
  const rawSummary = lesson.summary.trim();
  const cleanSummary =
    rawSummary.length >= 10
      ? rawSummary.slice(0, 1500)
      : `${cleanTitle || 'Lesson'} — stage training module.`.slice(0, 1500);
  const safeOrderIndex = Math.max(0, Math.min(200, Math.round(Number(lesson.orderIndex) || 0)));
  const safeDurationMinutes = Math.max(1, Math.min(600, Math.round(Number(lesson.durationMinutes) || 1)));

  try {
    await ensureCourseLessonsSeeded(courseId);
    const ref = doc(db, 'courses', courseId, 'lessons', lesson.id);
    const existingSnap = isNew ? null : await getDoc(ref);
    if (isNew || !existingSnap?.exists()) {
      await setDoc(ref, {
        ...lesson,
        courseId,
        moduleTitle: cleanModule,
        title: cleanTitle,
        orderIndex: safeOrderIndex,
        durationMinutes: safeDurationMinutes,
        summary: cleanSummary,
        keyPoints: (lesson.keyPoints || []).slice(0, 12),
        videoUrl: lesson.videoUrl.trim().slice(0, 1000),
        resourceTitle: lesson.resourceTitle.trim().slice(0, 120),
        resourceContent: lesson.resourceContent.slice(0, 8000),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        moduleTitle: cleanModule,
        title: cleanTitle,
        orderIndex: safeOrderIndex,
        durationMinutes: safeDurationMinutes,
        summary: cleanSummary,
        keyPoints: (lesson.keyPoints || []).slice(0, 12),
        videoUrl: lesson.videoUrl.trim().slice(0, 1000),
        resourceTitle: lesson.resourceTitle.trim().slice(0, 120),
        resourceContent: lesson.resourceContent.slice(0, 8000),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function adminDeleteLesson(courseId: string, lessonId: string): Promise<void> {
  const path = `courses/${courseId}/lessons/${lessonId}`;
  try {
    await ensureCourseLessonsSeeded(courseId);
    await deleteDoc(doc(db, 'courses', courseId, 'lessons', lessonId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function uploadLessonVideo(
  file: File,
  onProgress?: (percent: number) => void
): Promise<string> {
  const currentUser = auth.currentUser;
  if (!currentUser) {
    throw new Error('Please sign in with your administrator account before uploading videos.');
  }
  const ext = resolveSafeClientVideoExt(file);
  if (!ext) {
    throw new Error('Unsupported video format. Please upload an MP4, WebM, MOV, or M4V video.');
  }
  if (file.size > 150 * 1024 * 1024) {
    throw new Error('Video file exceeds the 150 MB upload limit.');
  }
  const validSig = await verifyClientVideoSignature(file, ext);
  if (!validSig) {
    throw new Error('Invalid video file signature. Only genuine MP4, WebM, MOV, or M4V files are accepted.');
  }

  const idToken = await currentUser.getIdToken();
  const uploadConfig = await fetchAdminUploadConfig();

  // Preferred persistent cloud upload (bypasses Vercel's 4.5 MB serverless limit via direct multipart upload)
  if (uploadConfig.hasBlobStorage) {
    const { upload, uploadPresigned } = await import('@vercel/blob/client');
    const cleanSlug = file.name
      .replace(/\.[^.]+$/, '')
      .replace(/[^\w\-]/g, '_')
      .slice(0, 48) || 'lesson_video';
    const blobPath = `lesson-videos/vid_${Date.now()}_${cleanSlug}${ext}`;
    const uploader = uploadConfig.blobMode === 'presigned_oidc' ? uploadPresigned : upload;
    const blobResult = await uploader(blobPath, file, {
      access: 'public',
      handleUploadUrl: '/api/admin/blob-upload',
      headers: { Authorization: `Bearer ${idToken}` },
      contentType: file.type || (ext === '.webm' ? 'video/webm' : ext === '.mov' ? 'video/quicktime' : 'video/mp4'),
      multipart: file.size > 4 * 1024 * 1024,
      onUploadProgress: (progressEvent) => {
        if (onProgress) {
          onProgress(Math.min(100, Math.round(progressEvent.percentage || 0)));
        }
      },
    });
    if (onProgress) onProgress(100);
    return blobResult.url;
  }

  if (uploadConfig.isVercel && file.size > uploadConfig.maxDirectServerBytes) {
    throw new Error(
      'Direct uploads over 4 MB on Vercel require Vercel Blob Storage. Connect Vercel Storage -> Blob (free 1 GB tier) and redeploy for 150 MB direct uploads, or switch to "Hosted Video Link" to attach a Google Drive / YouTube Unlisted / MP4 URL now.'
    );
  }

  return await new Promise<string>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', '/api/admin/upload-video', true);
    xhr.setRequestHeader('Authorization', `Bearer ${idToken}`);
    xhr.setRequestHeader('Content-Type', file.type || 'application/octet-stream');
    xhr.setRequestHeader('X-Filename', file.name.replace(/[^\w.\-]/g, '_').slice(0, 120));

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && onProgress) {
        onProgress(Math.min(100, Math.round((event.loaded / event.total) * 100)));
      }
    };

    xhr.onload = () => {
      if (xhr.status === 413) {
        reject(
          new Error(
            'Upload rejected at 4.5 MB hosting gateway limit. Enable Vercel Blob Storage for 150 MB direct uploads, or switch to "Hosted Video Link".'
          )
        );
        return;
      }
      try {
        const data = JSON.parse(xhr.responseText || '{}') as { url?: string; error?: string };
        if (xhr.status >= 200 && xhr.status < 300 && data.url) {
          resolve(data.url);
          return;
        }
        reject(new Error(data.error || `Upload failed (${xhr.status}).`));
      } catch {
        reject(new Error(`Upload failed (${xhr.status}).`));
      }
    };

    xhr.onerror = () => {
      reject(new Error('Network error while uploading video file.'));
    };

    xhr.send(file);
  });
}

export async function adminFetchAllStudents(): Promise<UserProfile[]> {
  try {
    const snap = await getDocs(query(collection(db, 'users'), limit(100)));
    return snap.docs.map((d) => d.data() as UserProfile);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'users');
  }
}

export async function adminFetchAllOrders(): Promise<OrderRecord[]> {
  try {
    const snap = await getDocs(query(collection(db, 'orders'), limit(100)));
    return snap.docs.map((d) => d.data() as OrderRecord);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'orders');
  }
}

export async function adminFetchAllEnrollments(): Promise<Enrollment[]> {
  try {
    const snap = await getDocs(query(collection(db, 'enrollments'), limit(100)));
    return snap.docs.map((d) => d.data() as Enrollment);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'enrollments');
  }
}

export async function adminFetchAllCoupons(): Promise<Coupon[]> {
  try {
    const snap = await getDocs(query(collection(db, 'coupons'), limit(50)));
    return snap.docs.map((d) => d.data() as Coupon);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'coupons');
  }
}

export async function adminSaveCoupon(coupon: Omit<Coupon, 'createdAt' | 'updatedAt' | 'usedCount'>, isNew: boolean): Promise<void> {
  const code = coupon.code.trim().toUpperCase();
  if (!/^[A-Z0-9_-]{3,24}$/.test(code)) {
    throw new Error('Coupon code must be 3–24 uppercase letters, numbers, underscores, or hyphens.');
  }
  const safeDiscountValue = Math.max(1, Math.min(100000, Math.round(Number(coupon.discountValue) || 1)));
  if (coupon.discountType === 'percent' && safeDiscountValue > 100) {
    throw new Error('Percentage discount cannot exceed 100%.');
  }
  const safeMinOrder = Math.max(0, Math.min(500000, Math.round(Number(coupon.minOrderInr) || 0)));
  const safeMaxDiscount = Math.max(0, Math.min(500000, Math.round(Number(coupon.maxDiscountInr) || 0)));
  const path = `coupons/${code}`;
  try {
    const ref = doc(db, 'coupons', code);
    if (isNew) {
      await setDoc(ref, {
        ...coupon,
        code,
        discountValue: safeDiscountValue,
        minOrderInr: safeMinOrder,
        maxDiscountInr: safeMaxDiscount,
        active: Boolean(coupon.active),
        description: (coupon.description || '').slice(0, 160),
        usedCount: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        discountType: coupon.discountType,
        discountValue: safeDiscountValue,
        minOrderInr: safeMinOrder,
        maxDiscountInr: safeMaxDiscount,
        active: Boolean(coupon.active),
        description: (coupon.description || '').slice(0, 160),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function adminDeleteCoupon(code: string): Promise<void> {
  const normalized = code.trim().toUpperCase();
  const path = `coupons/${normalized}`;
  try {
    await deleteDoc(doc(db, 'coupons', normalized));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function adminFetchLeads(): Promise<LeadInquiry[]> {
  try {
    const snap = await getDocs(query(collection(db, 'leads'), limit(50)));
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as LeadInquiry) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'leads');
  }
}

export async function adminUpdateOrderStatus(
  orderId: string,
  status: 'pending' | 'paid' | 'refunded' | 'rejected'
): Promise<void> {
  const path = `orders/${orderId}`;
  try {
    await updateDoc(doc(db, 'orders', orderId), { status });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function adminUpdatePaymentDecision(params: {
  orderId: string;
  userId: string;
  courseId: string;
  studentName?: string;
  courseTitle?: string;
  orderStatus: 'paid' | 'rejected' | 'refunded' | 'pending';
  enrollmentStatus: 'active' | 'revoked' | 'pending';
}): Promise<void> {
  const enrollmentId = `${params.userId}_${params.courseId}`;
  const path = `orders/${params.orderId}`;
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'orders', params.orderId), { status: params.orderStatus });
    const enrRef = doc(db, 'enrollments', enrollmentId);
    const enrSnap = await getDoc(enrRef);

    let issuedBillId = '';
    if (enrSnap.exists()) {
      const enrData = enrSnap.data() as Enrollment;
      if (
        params.courseId === 'mentorship' &&
        params.enrollmentStatus === 'active' &&
        !enrData.certificateId
      ) {
        const candidateBillId = `BILL-MENTOR-${params.userId.slice(0, 6).toUpperCase()}`;
        const existingBill = await getDoc(doc(db, 'certificates', candidateBillId));
        if (!existingBill.exists()) {
          batch.set(doc(db, 'certificates', candidateBillId), {
            certificateId: candidateBillId,
            userId: params.userId,
            studentName: (params.studentName || enrData.userName || 'Student').slice(0, 80),
            courseId: params.courseId,
            courseTitle: (params.courseTitle || enrData.courseTitle || 'Mentorship').slice(0, 120),
            instructorName: 'alphorix Academy',
            certificateType: 'mentorship_bill',
            issuedAt: serverTimestamp(),
          });
        }
        issuedBillId = candidateBillId;
      }

      batch.update(enrRef, {
        status: params.enrollmentStatus,
        ...(issuedBillId ? { certificateId: issuedBillId } : {}),
        updatedAt: serverTimestamp(),
      });
    }

    await batch.commit();

    if (params.courseId === 'mentorship') {
      await syncMentorshipFilledSlotsFromEnrollments();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function adminPermanentDeleteOrder(order: OrderRecord): Promise<void> {
  const path = `orders/${order.orderId}`;
  try {
    const enrollmentId = `${order.userId}_${order.courseId}`;
    const enrRef = doc(db, 'enrollments', enrollmentId);
    const enrSnap = await getDoc(enrRef);

    const batch = writeBatch(db);
    batch.delete(doc(db, 'orders', order.orderId));
    if (order.proofHash && /^[a-f0-9]{64}$/.test(order.proofHash)) {
      batch.delete(doc(db, 'paymentProofClaims', order.proofHash));
    }
    if (enrSnap.exists() && (enrSnap.data() as Enrollment).orderId === order.orderId) {
      batch.delete(enrRef);
    }
    await batch.commit();

    if (order.courseId === 'mentorship') {
      await syncMentorshipFilledSlotsFromEnrollments();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function adminLaunchResetWebsite(): Promise<{
  deletedUsers: number;
  deletedOrders: number;
  deletedEnrollments: number;
  deletedCertificates: number;
  deletedLeads: number;
}> {
  try {
    const [
      usersSnap,
      ordersSnap,
      claimsSnap,
      enrSnap,
      certSnap,
      leadsSnap,
      mentorSnap,
      mentorPrivateSnap,
    ] = await Promise.all([
      getDocs(query(collection(db, 'users'), limit(500))),
      getDocs(query(collection(db, 'orders'), limit(500))),
      getDocs(query(collection(db, 'paymentProofClaims'), limit(500))),
      getDocs(query(collection(db, 'enrollments'), limit(500))),
      getDocs(query(collection(db, 'certificates'), limit(500))),
      getDocs(query(collection(db, 'leads'), limit(500))),
      getDoc(doc(db, 'settings', 'mentorship')),
      getDoc(doc(db, 'settings', 'mentorshipPrivate')),
    ]);

    const targets: Array<{ col: string; id: string }> = [];
    let deletedUsers = 0;
    for (const d of usersSnap.docs) {
      const u = d.data() as UserProfile;
      const isBootstrapAdmin = isBootstrapAdminEmail(u.email);
      if (!isBootstrapAdmin && u.role !== 'admin') {
        targets.push({ col: 'users', id: d.id });
        deletedUsers += 1;
      }
    }
    for (const d of ordersSnap.docs) targets.push({ col: 'orders', id: d.id });
    for (const d of claimsSnap.docs) targets.push({ col: 'paymentProofClaims', id: d.id });
    for (const d of enrSnap.docs) targets.push({ col: 'enrollments', id: d.id });
    for (const d of certSnap.docs) targets.push({ col: 'certificates', id: d.id });
    for (const d of leadsSnap.docs) targets.push({ col: 'leads', id: d.id });

    for (let i = 0; i < targets.length; i += 400) {
      const chunk = targets.slice(i, i + 400);
      const batch = writeBatch(db);
      for (const item of chunk) {
        batch.delete(doc(db, item.col, item.id));
      }
      await batch.commit();
    }

    const existingMentor = mentorSnap.exists()
      ? (mentorSnap.data() as MentorshipSettings)
      : DEFAULT_MENTORSHIP_SETTINGS;
    const existingPrivateLink = mentorPrivateSnap.exists()
      ? ((mentorPrivateSnap.data() as { whatsappGroupLink?: string }).whatsappGroupLink || '')
      : '';

    await adminSaveMentorshipSettings({
      batchNumber: 1,
      batchSlotSize: 10,
      totalCapacity: 10,
      filledSlots: 0,
      manuallyClosed: false,
      whatsappGroupLink: existingPrivateLink || existingMentor.whatsappGroupLink || '',
    });

    return {
      deletedUsers,
      deletedOrders: ordersSnap.size,
      deletedEnrollments: enrSnap.size,
      deletedCertificates: certSnap.size,
      deletedLeads: leadsSnap.size,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, 'users');
  }
}

export type PaymentEmailStatus = 'unconfigured' | 'ready' | 'auth_failed';

export interface AdminEmailDiagnostics {
  emailStatus: PaymentEmailStatus;
  hasGmailUser: boolean;
  gmailUserHint: string;
  gmailPassLength: number;
  hasResend: boolean;
  lastError: string | null;
  welcomeSentCount?: number;
  recentLogs?: Array<{
    timestamp: string;
    emailType: string;
    toHint: string;
    sent: boolean;
    detail: string;
  }>;
}

export async function fetchPaymentEmailStatus(): Promise<PaymentEmailStatus> {
  try {
    const res = await fetch('/api/payments/config');
    if (!res.ok) return 'unconfigured';
    const data = await parseJsonResponseSafely<{ emailStatus?: PaymentEmailStatus }>(
      res,
      'Could not read payment config.'
    );
    return data?.emailStatus || 'unconfigured';
  } catch {
    return 'unconfigured';
  }
}

export async function fetchAdminEmailDiagnostics(): Promise<AdminEmailDiagnostics | null> {
  const currentUser = auth.currentUser;
  if (!currentUser) return null;
  try {
    const idToken = await currentUser.getIdToken();
    const res = await fetch('/api/admin/email-diagnostics', {
      headers: { Authorization: `Bearer ${idToken}` },
    });
    if (!res.ok) return null;
    return await parseJsonResponseSafely<AdminEmailDiagnostics>(
      res,
      'Could not read email diagnostics.'
    );
  } catch {
    return null;
  }
}

export async function adminSendTestEmail(toEmail: string): Promise<{
  sent: boolean;
  reason?: string | null;
  detail?: string;
  emailStatus?: PaymentEmailStatus;
}> {
  const currentUser = auth.currentUser;
  if (!currentUser) {
    return { sent: false, detail: 'Please sign in as admin first.' };
  }
  try {
    const idToken = await currentUser.getIdToken();
    const res = await fetch('/api/admin/test-email', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${idToken}`,
      },
      body: JSON.stringify({ toEmail }),
    });
    const data = await parseJsonResponseSafely<{
      sent?: boolean;
      reason?: string | null;
      detail?: string;
      error?: string;
      emailStatus?: PaymentEmailStatus;
    }>(res, 'Could not run email test.');
    if (!res.ok) {
      return { sent: false, detail: data?.error || 'Could not run email test.' };
    }
    return {
      sent: Boolean(data?.sent),
      reason: data?.reason,
      detail: data?.detail,
      emailStatus: data?.emailStatus,
    };
  } catch (err) {
    return {
      sent: false,
      detail: err instanceof Error ? err.message : 'Network error while testing email delivery.',
    };
  }
}

export async function triggerAutomatedWelcomeEmail(
  studentName: string,
  isExplicitSignup = false
): Promise<{
  sent: boolean;
  alreadySent?: boolean;
  reason?: string | null;
  recipientHint?: string;
}> {
  const currentUser = auth.currentUser;
  if (!currentUser) {
    return { sent: false, reason: 'not_signed_in' };
  }
  try {
    const idToken = await currentUser.getIdToken();
    const res = await fetch('/api/email/welcome', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${idToken}`,
      },
      body: JSON.stringify({ studentName, isExplicitSignup }),
    });
    if (!res.ok) return { sent: false, reason: 'request_failed' };
    const data = await parseJsonResponseSafely<{
      sent: boolean;
      alreadySent?: boolean;
      reason?: string | null;
      recipientHint?: string;
    }>(res, 'Welcome email response error.');
    return data || { sent: false, reason: 'empty_response' };
  } catch {
    return { sent: false, reason: 'network_error' };
  }
}

export async function adminSendPaymentEmail(params: {
  toEmail: string;
  studentName: string;
  courseTitle: string;
  receiptNumber: string;
  totalInr: number;
  statusType: 'wait' | 'approved' | 'rejected';
}): Promise<{ sent: boolean; mode: 'gmail_smtp' | 'manual_gmail'; reason?: string | null }> {
  const currentUser = auth.currentUser;
  if (!currentUser) {
    return { sent: false, mode: 'manual_gmail', reason: 'not_signed_in' };
  }
  try {
    const idToken = await currentUser.getIdToken();
    const res = await fetch('/api/admin/notify-payment', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${idToken}`,
      },
      body: JSON.stringify(params),
    });
    if (!res.ok) return { sent: false, mode: 'manual_gmail', reason: 'request_failed' };
    const data = await parseJsonResponseSafely<{
      sent: boolean;
      mode: 'gmail_smtp' | 'manual_gmail';
      reason?: string | null;
    }>(res, 'Payment notification error.');
    return data || { sent: false, mode: 'manual_gmail', reason: 'empty_response' };
  } catch {
    return { sent: false, mode: 'manual_gmail', reason: 'network_error' };
  }
}

export async function fetchFreeVideos(includeUnpublished = false): Promise<FreeVideo[]> {
  try {
    const q = includeUnpublished
      ? query(collection(db, 'freeVideos'), limit(30))
      : query(collection(db, 'freeVideos'), where('published', '==', true), limit(30));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => d.data() as FreeVideo)
      .sort((a, b) => (a.orderIndex ?? 0) - (b.orderIndex ?? 0));
  } catch (error) {
    if (error instanceof Error && error.message.includes('permission')) {
      handleFirestoreError(error, OperationType.LIST, 'freeVideos');
    }
    return [];
  }
}

export async function adminSaveFreeVideo(video: FreeVideo, isNew: boolean): Promise<void> {
  const path = `freeVideos/${video.id}`;
  try {
    const ref = doc(db, 'freeVideos', video.id);
    const existingSnap = isNew ? null : await getDoc(ref);
    if (isNew || !existingSnap?.exists()) {
      await setDoc(ref, {
        id: video.id,
        title: video.title.trim().slice(0, 140),
        description: video.description.trim().slice(0, 600),
        videoUrl: video.videoUrl.trim().slice(0, 1000),
        durationLabel: video.durationLabel.trim().slice(0, 40),
        published: Boolean(video.published),
        orderIndex: Math.max(0, Math.min(200, Math.round(video.orderIndex))),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        title: video.title.trim().slice(0, 140),
        description: video.description.trim().slice(0, 600),
        videoUrl: video.videoUrl.trim().slice(0, 1000),
        durationLabel: video.durationLabel.trim().slice(0, 40),
        published: Boolean(video.published),
        orderIndex: Math.max(0, Math.min(200, Math.round(video.orderIndex))),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function adminDeleteFreeVideo(videoId: string): Promise<void> {
  const path = `freeVideos/${videoId}`;
  try {
    await deleteDoc(doc(db, 'freeVideos', videoId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

const ADMIN_DEVICE_STORAGE_KEY = 'alphorix_admin_device_id';

export function getOrCreateAdminDeviceId(): string {
  try {
    const existing = window.localStorage.getItem(ADMIN_DEVICE_STORAGE_KEY);
    if (existing && /^[a-zA-Z0-9_-]{8,128}$/.test(existing)) {
      return existing;
    }
    const randomPart =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID().replace(/-/g, '')
        : `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
    const nextId = `DEV_${randomPart}`.slice(0, 64);
    window.localStorage.setItem(ADMIN_DEVICE_STORAGE_KEY, nextId);
    return nextId;
  } catch {
    return `DEV_${Date.now().toString(36)}`;
  }
}

function detectDeviceLabel(): string {
  if (typeof navigator === 'undefined') return 'Browser Device';
  const ua = navigator.userAgent || '';
  const browser = ua.includes('Edg/')
    ? 'Edge'
    : ua.includes('Chrome/')
      ? 'Chrome'
      : ua.includes('Firefox/')
        ? 'Firefox'
        : ua.includes('Safari/')
          ? 'Safari'
          : 'Browser';
  const os = /Android/i.test(ua)
    ? 'Android'
    : /iPhone|iPad|iPod/i.test(ua)
      ? 'iOS'
      : /Windows/i.test(ua)
        ? 'Windows'
        : /Mac OS/i.test(ua)
          ? 'macOS'
          : /Linux/i.test(ua)
            ? 'Linux'
            : 'Device';
  return `${browser} · ${os}`.slice(0, 100);
}

export async function fetchAdminDevices(): Promise<AdminDevice[]> {
  try {
    const snap = await getDocs(query(collection(db, 'adminDevices'), limit(20)));
    return snap.docs.map((d) => d.data() as AdminDevice);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'adminDevices');
  }
}

export async function registerOrCheckAdminDevice(
  uid: string,
  email: string
): Promise<{
  allowed: boolean;
  currentDeviceId: string;
  devices: AdminDevice[];
  maxDevices: number;
}> {
  const currentDeviceId = getOrCreateAdminDeviceId();
  if (!isBootstrapAdminEmail(email)) {
    return {
      allowed: false,
      currentDeviceId,
      devices: [],
      maxDevices: MAX_ADMIN_DEVICES,
    };
  }

  const devices = await fetchAdminDevices();
  const existing = devices.find((d) => d.deviceId === currentDeviceId);
  const label = detectDeviceLabel();
  const normalizedEmail = email.trim().toLowerCase().slice(0, 120);

  if (existing) {
    try {
      await updateDoc(doc(db, 'adminDevices', currentDeviceId), {
        adminUid: uid,
        deviceLabel: label,
        lastActiveAt: serverTimestamp(),
      });
    } catch {
      // Non-fatal refresh error if offline
    }
    const updatedDevices = await fetchAdminDevices();
    return {
      allowed: true,
      currentDeviceId,
      devices: updatedDevices,
      maxDevices: MAX_ADMIN_DEVICES,
    };
  }

  if (devices.length >= MAX_ADMIN_DEVICES) {
    return {
      allowed: false,
      currentDeviceId,
      devices,
      maxDevices: MAX_ADMIN_DEVICES,
    };
  }

  try {
    await setDoc(doc(db, 'adminDevices', currentDeviceId), {
      deviceId: currentDeviceId,
      adminUid: uid,
      adminEmail: normalizedEmail,
      deviceLabel: label,
      registeredAt: serverTimestamp(),
      lastActiveAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `adminDevices/${currentDeviceId}`);
  }

  const updatedDevices = await fetchAdminDevices();
  return {
    allowed: true,
    currentDeviceId,
    devices: updatedDevices,
    maxDevices: MAX_ADMIN_DEVICES,
  };
}

export async function removeAdminDevice(deviceId: string): Promise<void> {
  const path = `adminDevices/${deviceId}`;
  try {
    await deleteDoc(doc(db, 'adminDevices', deviceId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

function toTimestampMs(ts: unknown): number {
  if (!ts) return 0;
  if (typeof ts === 'object' && ts !== null && 'seconds' in ts) {
    return Number((ts as { seconds: number }).seconds) * 1000;
  }
  if (ts instanceof Date) return ts.getTime();
  return 0;
}

export async function sendStudentSupportMessage(params: {
  userId: string;
  userName: string;
  userEmail: string;
  countryCode?: string;
  phone?: string;
  courseId?: string;
  topic: string;
  subject: string;
  message: string;
}): Promise<SupportMessage> {
  const id = `msg_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
  const path = `supportMessages/${id}`;
  const cleanSubject = params.subject.trim().slice(0, 120);
  const cleanMessage = params.message.trim().slice(0, 1500);
  const cleanTopic = params.topic.trim().slice(0, 80) || 'General Support';

  if (cleanSubject.length < 2) {
    throw new Error('Please enter a brief subject (at least 2 characters).');
  }
  if (cleanMessage.length < 2) {
    throw new Error('Please write your message before sending.');
  }

  const docPayload: SupportMessage = {
    id,
    userId: params.userId,
    userName: (params.userName.trim() || 'Student').slice(0, 80),
    userEmail: (params.userEmail.trim() || 'student@alphorix.local').slice(0, 120),
    countryCode: (params.countryCode || '+91').trim().slice(0, 10),
    phone: (params.phone || '').trim().slice(0, 20),
    courseId: (params.courseId || '').trim().slice(0, 60),
    topic: cleanTopic,
    subject: cleanSubject,
    message: cleanMessage,
    status: 'new',
    adminReply: '',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'supportMessages', id), docPayload);
    return docPayload;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function fetchStudentSupportMessages(uid: string): Promise<SupportMessage[]> {
  try {
    const snap = await getDocs(
      query(collection(db, 'supportMessages'), where('userId', '==', uid), limit(50))
    );
    return snap.docs
      .map((d) => d.data() as SupportMessage)
      .sort((a, b) => toTimestampMs(b.createdAt) - toTimestampMs(a.createdAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'supportMessages');
  }
}

export async function studentResolveSupportMessage(messageId: string): Promise<void> {
  const path = `supportMessages/${messageId}`;
  try {
    await updateDoc(doc(db, 'supportMessages', messageId), {
      status: 'resolved',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function adminFetchAllSupportMessages(): Promise<SupportMessage[]> {
  try {
    const snap = await getDocs(query(collection(db, 'supportMessages'), limit(100)));
    return snap.docs
      .map((d) => d.data() as SupportMessage)
      .sort((a, b) => toTimestampMs(b.createdAt) - toTimestampMs(a.createdAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'supportMessages');
  }
}

export async function adminReplyToSupportMessage(params: {
  messageId: string;
  adminReply: string;
  status: 'replied' | 'resolved';
}): Promise<void> {
  const path = `supportMessages/${params.messageId}`;
  try {
    await updateDoc(doc(db, 'supportMessages', params.messageId), {
      adminReply: params.adminReply.trim().slice(0, 1500),
      status: params.status,
      repliedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function adminDeleteSupportMessage(messageId: string): Promise<void> {
  const path = `supportMessages/${messageId}`;
  try {
    await deleteDoc(doc(db, 'supportMessages', messageId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchStudentJournalEntries(uid: string): Promise<TradingJournalEntry[]> {
  try {
    const snap = await getDocs(
      query(collection(db, 'tradingJournal'), where('userId', '==', uid), limit(300))
    );
    return snap.docs
      .map((d) => d.data() as TradingJournalEntry)
      .sort((a, b) => {
        const dateCmp = b.tradeDate.localeCompare(a.tradeDate);
        if (dateCmp !== 0) return dateCmp;
        return toTimestampMs(b.createdAt) - toTimestampMs(a.createdAt);
      });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'tradingJournal');
  }
}

export async function saveStudentJournalEntry(params: {
  id?: string;
  userId: string;
  tradeDate: string;
  symbol: string;
  session: string;
  direction: 'Long' | 'Short' | 'Study';
  setupConcept: string;
  entryPrice: string;
  stopLoss: string;
  takeProfit: string;
  rMultiple: number;
  pnlAmount: number;
  currency: 'INR' | 'USD';
  outcome: 'Win' | 'Loss' | 'Breakeven' | 'Study';
  followedRules: boolean;
  emotion: string;
  notes: string;
}): Promise<TradingJournalEntry> {
  const cleanDate = params.tradeDate.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(cleanDate)) {
    throw new Error('Please choose a valid trade date (YYYY-MM-DD).');
  }
  const cleanSymbol = params.symbol.trim().toUpperCase().slice(0, 32);
  if (!cleanSymbol) {
    throw new Error('Please enter a market or instrument symbol.');
  }
  const cleanSession = params.session.trim().slice(0, 40) || 'NY AM';
  const cleanSetup = params.setupConcept.trim().slice(0, 80) || 'Liquidity Sweep + FVG';
  const cleanEmotion = params.emotion.trim().slice(0, 32) || 'Disciplined';

  const safeR = Number.isFinite(params.rMultiple)
    ? Math.max(-50, Math.min(100, Math.round(params.rMultiple * 100) / 100))
    : 0;
  const safePnl = Number.isFinite(params.pnlAmount)
    ? Math.max(-100000000, Math.min(100000000, Math.round(params.pnlAmount * 100) / 100))
    : 0;

  const isEdit = Boolean(params.id && /^[a-zA-Z0-9_-]{4,128}$/.test(params.id));
  const id = isEdit
    ? (params.id as string)
    : `tj_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
  const path = `tradingJournal/${id}`;

  const fields = {
    tradeDate: cleanDate,
    symbol: cleanSymbol,
    session: cleanSession,
    direction: params.direction,
    setupConcept: cleanSetup,
    entryPrice: params.entryPrice.trim().slice(0, 24),
    stopLoss: params.stopLoss.trim().slice(0, 24),
    takeProfit: params.takeProfit.trim().slice(0, 24),
    rMultiple: safeR,
    pnlAmount: safePnl,
    currency: params.currency,
    outcome: params.outcome,
    followedRules: Boolean(params.followedRules),
    emotion: cleanEmotion,
    notes: params.notes.trim().slice(0, 1500),
    updatedAt: serverTimestamp(),
  };

  try {
    if (isEdit) {
      await updateDoc(doc(db, 'tradingJournal', id), fields);
      return {
        id,
        userId: params.userId,
        ...fields,
      };
    }

    const createPayload: TradingJournalEntry = {
      id,
      userId: params.userId,
      ...fields,
      createdAt: serverTimestamp(),
    };
    await setDoc(doc(db, 'tradingJournal', id), createPayload);
    return createPayload;
  } catch (error) {
    handleFirestoreError(error, isEdit ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function deleteStudentJournalEntry(entryId: string): Promise<void> {
  const path = `tradingJournal/${entryId}`;
  try {
    await deleteDoc(doc(db, 'tradingJournal', entryId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

import React from 'react';
import {
  AlertTriangle,
  BarChart3,
  BookOpen,
  CheckCircle2,
  Clock,
  CreditCard,
  Database,
  Edit3,
  Eye,
  EyeOff,
  Laptop,
  MessageSquare,
  Plus,
  QrCode,
  RotateCcw,
  Search,
  Send,
  ShieldCheck,
  Trash2,
  Upload,
  Users,
  Video,
  X,
  XCircle,
} from 'lucide-react';
import { MAX_ADMIN_DEVICES } from '../firebase';
import {
  DEFAULT_MENTORSHIP_SETTINGS,
  DEFAULT_PAYMENT_SETTINGS,
  STARTER_COMPLETE_BUNDLE_COURSE,
} from '../data/catalogBaseline';
import {
  adminDeleteCoupon,
  adminDeleteCourse,
  adminDeleteFreeVideo,
  adminDeleteLesson,
  adminDeleteSupportMessage,
  adminFetchAllCoupons,
  adminFetchAllEnrollments,
  adminFetchAllOrders,
  adminFetchAllStudents,
  adminFetchAllSupportMessages,
  adminFetchLeads,
  adminLaunchNextMentorshipBatch,
  adminLaunchResetWebsite,
  adminPermanentDeleteOrder,
  adminReplyToSupportMessage,
  adminSaveCoupon,
  adminSaveCourse,
  adminSaveFreeVideo,
  adminSaveLesson,
  adminSaveMentorshipSettings,
  adminSavePaymentSettings,
  adminSendPaymentEmail,
  adminSyncBaselineCatalog,
  adminUpdatePaymentDecision,
  type AdminEmailDiagnostics,
  type AdminUploadConfig,
  fetchAdminDevices,
  fetchAdminEmailDiagnostics,
  fetchAdminUploadConfig,
  fetchCourseLessons,
  fetchFreeVideos,
  fetchMentorshipSettings,
  fetchPaymentEmailStatus,
  fetchPaymentSettings,
  type PaymentEmailStatus,
  registerOrCheckAdminDevice,
  removeAdminDevice,
  uploadLessonVideo,
  uploadPaymentQrImage,
} from '../services/academyService';
import type {
  AdminDevice,
  Coupon,
  Course,
  DifficultyLevel,
  Enrollment,
  FreeVideo,
  LeadInquiry,
  Lesson,
  MentorshipSettings,
  OrderRecord,
  PaymentSettings,
  SupportMessage,
  UserProfile,
} from '../types/academy';
import {
  formatDateIndia,
  formatInr,
  maskAddress,
  maskEmail,
  maskPhone,
  maskUpiId,
  maskUtr,
  sanitizeId,
} from '../utils/formatters';
import {
  getSafeHttpsUrl,
  getSafeImageUrl,
  isSupportedVideoInputUrl,
} from '../utils/mediaSource';

type AdminTab = 'analytics' | 'courses' | 'lessons' | 'students' | 'payments' | 'leads';

interface AdminDashboardProps {
  adminUid: string;
  adminEmail: string;
  courses: Course[];
  onRefreshCourses: () => Promise<void>;
}

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  adminUid,
  adminEmail,
  courses,
  onRefreshCourses,
}) => {
  const [activeTab, setActiveTab] = React.useState<AdminTab>('analytics');
  const [orders, setOrders] = React.useState<OrderRecord[]>([]);
  const [students, setStudents] = React.useState<UserProfile[]>([]);
  const [enrollments, setEnrollments] = React.useState<Enrollment[]>([]);
  const [coupons, setCoupons] = React.useState<Coupon[]>([]);
  const [leads, setLeads] = React.useState<LeadInquiry[]>([]);
  const [supportMessages, setSupportMessages] = React.useState<SupportMessage[]>([]);
  const [msgFilter, setMsgFilter] = React.useState<'all' | 'new' | 'replied' | 'resolved'>('all');
  const [replyDrafts, setReplyDrafts] = React.useState<Record<string, string>>({});
  const [msgBusyId, setMsgBusyId] = React.useState<string | null>(null);
  const [msgActionNotice, setMsgActionNotice] = React.useState('');
  const [loading, setLoading] = React.useState(true);
  const [syncMessage, setSyncMessage] = React.useState('');

  // Course Editor State
  const [editingCourse, setEditingCourse] = React.useState<Course | null>(null);
  const [isNewCourse, setIsNewCourse] = React.useState(false);
  const [courseBusy, setCourseBusy] = React.useState(false);
  const [courseActionError, setCourseActionError] = React.useState('');

  // Lesson Manager State
  const [selectedCourseForLessons, setSelectedCourseForLessons] = React.useState<string>(
    courses[0]?.id || 'starter'
  );
  const [lessons, setLessons] = React.useState<Lesson[]>([]);
  const [editingLesson, setEditingLesson] = React.useState<Lesson | null>(null);
  const [newLessonTitle, setNewLessonTitle] = React.useState('');
  const [newLessonModule, setNewLessonModule] = React.useState('Module 01');
  const [newLessonDuration, setNewLessonDuration] = React.useState(30);
  const [newLessonSummary, setNewLessonSummary] = React.useState('');
  const [newLessonVideo, setNewLessonVideo] = React.useState('');
  const [lessonVideoInputMode, setLessonVideoInputMode] = React.useState<'file' | 'link'>('file');
  const [videoUploading, setVideoUploading] = React.useState(false);
  const [videoUploadProgress, setVideoUploadProgress] = React.useState<number | null>(null);
  const [lessonStatusMessage, setLessonStatusMessage] = React.useState('');
  const [lessonError, setLessonError] = React.useState('');
  const [uploadConfig, setUploadConfig] = React.useState<AdminUploadConfig | null>(null);

  // Payment Settings & Approval Queue State
  const [paymentSettings, setPaymentSettings] = React.useState<PaymentSettings>(
    DEFAULT_PAYMENT_SETTINGS
  );
  const [savingPaymentSettings, setSavingPaymentSettings] = React.useState(false);
  const [paymentSettingsMsg, setPaymentSettingsMsg] = React.useState('');
  const [qrUploading, setQrUploading] = React.useState(false);
  const [paymentActionMsg, setPaymentActionMsg] = React.useState('');
  const [emailStatus, setEmailStatus] = React.useState<PaymentEmailStatus>('unconfigured');
  const [emailDiagnostics, setEmailDiagnostics] = React.useState<AdminEmailDiagnostics | null>(null);
  const [busyOrderId, setBusyOrderId] = React.useState<string | null>(null);
  const [busyEnrollmentId, setBusyEnrollmentId] = React.useState<string | null>(null);

  // Free Preview Videos Manager State
  const [freeVideos, setFreeVideos] = React.useState<FreeVideo[]>([]);
  const [editingFreeVideo, setEditingFreeVideo] = React.useState<FreeVideo | null>(null);
  const [freeVideoTitle, setFreeVideoTitle] = React.useState('');
  const [freeVideoDesc, setFreeVideoDesc] = React.useState('');
  const [freeVideoDuration, setFreeVideoDuration] = React.useState('10 min');
  const [freeVideoUrl, setFreeVideoUrl] = React.useState('');
  const [freeVideoInputMode, setFreeVideoInputMode] = React.useState<'file' | 'link'>('file');
  const [freeVideoPublished, setFreeVideoPublished] = React.useState(true);
  const [freeVideoUploading, setFreeVideoUploading] = React.useState(false);
  const [freeVideoUploadPct, setFreeVideoUploadPct] = React.useState<number | null>(null);
  const [freeVideoMsg, setFreeVideoMsg] = React.useState('');
  const [freeVideoErr, setFreeVideoErr] = React.useState('');

  // Search, Mentorship Batch, WhatsApp Group & Launch Reset State
  const [studentSearch, setStudentSearch] = React.useState('');
  const [paymentSearch, setPaymentSearch] = React.useState('');
  const [mentorshipSettings, setMentorshipSettings] = React.useState<MentorshipSettings>(
    DEFAULT_MENTORSHIP_SETTINGS
  );
  const [savingMentorship, setSavingMentorship] = React.useState(false);
  const [mentorshipMsg, setMentorshipMsg] = React.useState('');
  const [launchResetOpen, setLaunchResetOpen] = React.useState(false);
  const [launchResetBusy, setLaunchResetBusy] = React.useState(false);
  const [launchResetMsg, setLaunchResetMsg] = React.useState('');

  // 6-Device Admin Access Manager State
  const [adminDevices, setAdminDevices] = React.useState<AdminDevice[]>([]);
  const [currentDeviceId, setCurrentDeviceId] = React.useState('');
  const [deviceAllowed, setDeviceAllowed] = React.useState(true);
  const [deviceBusyId, setDeviceBusyId] = React.useState<string | null>(null);
  const [deviceMsg, setDeviceMsg] = React.useState('');

  // Coupon Form State
  const [couponCode, setCouponCode] = React.useState('');
  const [couponType, setCouponType] = React.useState<'percent' | 'flat'>('percent');
  const [couponValue, setCouponValue] = React.useState(15);
  const [couponMinOrder, setCouponMinOrder] = React.useState(2000);
  const [couponDesc, setCouponDesc] = React.useState('');
  const [couponBusyCode, setCouponBusyCode] = React.useState<string | null>(null);
  const [couponStatusMsg, setCouponStatusMsg] = React.useState('');

  // Privacy Shield (Masks sensitive student PII, UTRs, UPI IDs & bank credentials by default)
  const [privacyMasked, setPrivacyMasked] = React.useState(true);
  const [revealedItemIds, setRevealedItemIds] = React.useState<Record<string, boolean>>({});
  const [bankFieldsUnlocked, setBankFieldsUnlocked] = React.useState(false);

  const isRowRevealed = (rowKey: string): boolean =>
    !privacyMasked || Boolean(revealedItemIds[rowKey]);

  const toggleRowReveal = (rowKey: string) => {
    setRevealedItemIds((prev) => ({
      ...prev,
      [rowKey]: !prev[rowKey],
    }));
  };

  const syncAdminDeviceAccess = React.useCallback(async () => {
    try {
      const res = await registerOrCheckAdminDevice(adminUid, adminEmail);
      setAdminDevices(res.devices);
      setCurrentDeviceId(res.currentDeviceId);
      setDeviceAllowed(res.allowed);
    } catch {
      // Keep UI usable if device list call fails transiently
    }
  }, [adminUid, adminEmail]);

  const loadAdminData = React.useCallback(async () => {
    setLoading(true);
    try {
      const [
        ordList,
        stuList,
        enrList,
        cpnList,
        leadList,
        msgList,
        payCfg,
        mentorCfg,
        mailStatus,
        mailDiag,
        fvList,
        devList,
        upCfg,
      ] = await Promise.all([
        adminFetchAllOrders(),
        adminFetchAllStudents(),
        adminFetchAllEnrollments(),
        adminFetchAllCoupons(),
        adminFetchLeads(),
        adminFetchAllSupportMessages().catch(() => [] as SupportMessage[]),
        fetchPaymentSettings(),
        fetchMentorshipSettings(),
        fetchPaymentEmailStatus(),
        fetchAdminEmailDiagnostics().catch(() => null),
        fetchFreeVideos(true),
        fetchAdminDevices().catch(() => [] as AdminDevice[]),
        fetchAdminUploadConfig().catch(() => null),
      ]);
      setOrders(ordList);
      setStudents(stuList);
      setEnrollments(enrList);
      setCoupons(cpnList);
      setLeads(leadList);
      setSupportMessages(msgList);
      setPaymentSettings(payCfg);
      setMentorshipSettings(mentorCfg);
      setEmailStatus(mailStatus);
      setEmailDiagnostics(mailDiag);
      setFreeVideos(fvList);
      if (upCfg) {
        setUploadConfig(upCfg);
      }
      if (devList.length > 0) {
        setAdminDevices(devList);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  const unreadSupportCount = React.useMemo(
    () => supportMessages.filter((m) => m.status === 'new').length,
    [supportMessages]
  );

  const filteredSupportMessages = React.useMemo(
    () =>
      msgFilter === 'all'
        ? supportMessages
        : supportMessages.filter((m) => m.status === msgFilter),
    [supportMessages, msgFilter]
  );

  const handleReplySupportMessage = async (
    msg: SupportMessage,
    nextStatus: 'replied' | 'resolved'
  ) => {
    const draft = (replyDrafts[msg.id] ?? msg.adminReply ?? '').trim();
    if (nextStatus === 'replied' && draft.length < 2) {
      setMsgActionNotice('Write a short reply before clicking Send Reply.');
      return;
    }
    setMsgBusyId(msg.id);
    setMsgActionNotice('');
    try {
      await adminReplyToSupportMessage({
        messageId: msg.id,
        adminReply: draft,
        status: nextStatus,
      });
      setMsgActionNotice(
        nextStatus === 'resolved'
          ? `Marked "${msg.subject}" as resolved.`
          : `Reply sent to ${msg.userName} and visible inside their Student Portal.`
      );
      await loadAdminData();
    } catch (err) {
      setMsgActionNotice(
        err instanceof Error ? err.message : 'Unable to save reply right now.'
      );
    } finally {
      setMsgBusyId(null);
    }
  };

  const handleDeleteSupportMessage = async (messageId: string) => {
    setMsgBusyId(messageId);
    setMsgActionNotice('');
    try {
      await adminDeleteSupportMessage(messageId);
      setMsgActionNotice('Message thread deleted.');
      await loadAdminData();
    } catch (err) {
      setMsgActionNotice(
        err instanceof Error ? err.message : 'Unable to delete message thread.'
      );
    } finally {
      setMsgBusyId(null);
    }
  };

  React.useEffect(() => {
    void syncAdminDeviceAccess().then(() => loadAdminData());
  }, [syncAdminDeviceAccess, loadAdminData]);

  React.useEffect(() => {
    if (selectedCourseForLessons) {
      void fetchCourseLessons(selectedCourseForLessons).then(setLessons);
    }
  }, [selectedCourseForLessons]);

  const pendingOrders = orders.filter((o) => o.status === 'pending');
  const rejectedOrdersAll = orders.filter((o) => o.status === 'rejected');
  const paidOrders = orders.filter((o) => o.status === 'paid');
  const totalRevenueInr = paidOrders.reduce((sum, o) => sum + (o.totalInr || 0), 0);
  const comboOrders = paidOrders.filter(
    (o) => o.courseId === STARTER_COMPLETE_BUNDLE_COURSE.id
  );
  const comboRevenueInr = comboOrders.reduce((sum, o) => sum + (o.totalInr || 0), 0);
  const singleStageOrders = paidOrders.filter(
    (o) => o.courseId !== STARTER_COMPLETE_BUNDLE_COURSE.id
  );
  const singleStageRevenueInr = singleStageOrders.reduce(
    (sum, o) => sum + (o.totalInr || 0),
    0
  );
  const salesPerformanceCourses = React.useMemo(() => {
    const merged = courses.some((c) => c.id === STARTER_COMPLETE_BUNDLE_COURSE.id)
      ? courses
      : [...courses, STARTER_COMPLETE_BUNDLE_COURSE];
    return [...merged].sort((a, b) => a.priceInr - b.priceInr);
  }, [courses]);

  const normalizedStudentQuery = studentSearch.trim().toLowerCase();
  const filteredStudents = React.useMemo(() => {
    if (!normalizedStudentQuery) return students;
    return students.filter((s) => {
      const studentEnr = enrollments.filter((e) => e.userId === s.uid);
      const enrMatch = studentEnr.some(
        (e) =>
          e.courseTitle.toLowerCase().includes(normalizedStudentQuery) ||
          e.status.toLowerCase().includes(normalizedStudentQuery)
      );
      return (
        s.displayName.toLowerCase().includes(normalizedStudentQuery) ||
        s.email.toLowerCase().includes(normalizedStudentQuery) ||
        s.experienceLevel.toLowerCase().includes(normalizedStudentQuery) ||
        enrMatch
      );
    });
  }, [students, enrollments, normalizedStudentQuery]);

  const normalizedPaymentQuery = paymentSearch.trim().toLowerCase();
  const filteredOrders = React.useMemo(() => {
    if (!normalizedPaymentQuery) return orders;
    return orders.filter(
      (o) =>
        o.userName.toLowerCase().includes(normalizedPaymentQuery) ||
        o.userEmail.toLowerCase().includes(normalizedPaymentQuery) ||
        (o.payerUpiId || '').toLowerCase().includes(normalizedPaymentQuery) ||
        (o.gatewayPaymentId || '').toLowerCase().includes(normalizedPaymentQuery) ||
        o.receiptNumber.toLowerCase().includes(normalizedPaymentQuery) ||
        o.courseTitle.toLowerCase().includes(normalizedPaymentQuery) ||
        o.status.toLowerCase().includes(normalizedPaymentQuery)
    );
  }, [orders, normalizedPaymentQuery]);

  const visiblePendingOrders = filteredOrders.filter((o) => o.status === 'pending');
  const visibleRejectedOrders = filteredOrders.filter((o) => o.status === 'rejected');
  const visibleLedgerOrders = filteredOrders.filter((o) => o.status !== 'rejected');

  const mentorshipIsClosed =
    mentorshipSettings.manuallyClosed ||
    mentorshipSettings.filledSlots >= mentorshipSettings.totalCapacity;

  const handleSyncCatalog = async () => {
    setSyncMessage('Publishing 3 stages, lessons, and coupons...');
    try {
      const res = await adminSyncBaselineCatalog();
      await onRefreshCourses();
      await loadAdminData();
      setSyncMessage(
        `Catalog synced: ${res.coursesSynced} stages and ${res.couponsSynced} coupons added to Firestore.`
      );
    } catch (err) {
      setSyncMessage(err instanceof Error ? err.message : 'Sync failed.');
    }
  };

  const openNewCourseForm = () => {
    setCourseActionError('');
    setIsNewCourse(true);
    setEditingCourse({
      id: '',
      title: '',
      subtitle: '',
      category: 'Stage 1',
      description: '',
      difficulty: 'All Levels',
      durationHours: 0,
      lessonCount: 0,
      priceInr: 499,
      originalPriceInr: 0,
      thumbnailUrl: '',
      svgMotif: 'trend-grid',
      instructorName: 'alphorix Academy',
      instructorTitle: 'alphorix Trading Academy',
      instructorBio:
        'Structured price-action and disciplined trading instruction by alphorix Trading Academy.',
      curriculumPreview: [],
      outcomes: [],
      published: true,
      featured: false,
    });
  };

  const handleSaveCourseSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingCourse || courseBusy) return;
    setCourseActionError('');
    setCourseBusy(true);
    try {
      const courseToSave: Course = {
        ...editingCourse,
        id: isNewCourse ? sanitizeId(editingCourse.title || `course-${Date.now()}`) : editingCourse.id,
      };
      await adminSaveCourse(courseToSave, isNewCourse);
      setEditingCourse(null);
      await onRefreshCourses();
    } catch (err) {
      setCourseActionError(err instanceof Error ? err.message : 'Unable to save course.');
    } finally {
      setCourseBusy(false);
    }
  };

  const resetLessonForm = () => {
    setEditingLesson(null);
    setNewLessonTitle('');
    setNewLessonModule('Module 01');
    setNewLessonDuration(30);
    setNewLessonSummary('');
    setNewLessonVideo('');
    setLessonVideoInputMode('file');
    setVideoUploadProgress(null);
    setLessonError('');
  };

  const startEditLesson = (lesson: Lesson) => {
    setEditingLesson(lesson);
    setNewLessonTitle(lesson.title);
    setNewLessonModule(lesson.moduleTitle);
    setNewLessonDuration(lesson.durationMinutes);
    setNewLessonSummary(lesson.summary);
    setNewLessonVideo(lesson.videoUrl || '');
    const isExternalLink =
      /^https?:\/\//i.test(lesson.videoUrl || '') &&
      !(lesson.videoUrl || '').includes('blob.vercel-storage.com');
    setLessonVideoInputMode(isExternalLink ? 'link' : 'file');
    setLessonStatusMessage('');
    setLessonError('');
    setVideoUploadProgress(null);
  };

  const handleVideoFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setLessonError('');
    setLessonStatusMessage('');
    if (file.size > 150 * 1024 * 1024) {
      setLessonError('Video file exceeds the 150 MB upload limit.');
      return;
    }

    setVideoUploading(true);
    setVideoUploadProgress(0);
    try {
      const uploadedUrl = await uploadLessonVideo(file, (pct) => setVideoUploadProgress(pct));
      setNewLessonVideo(uploadedUrl);
      setLessonStatusMessage(
        `Video "${file.name}" uploaded. Click "${editingLesson ? 'Save Lesson Changes' : 'Publish Lesson to Course'}" below to attach it.`
      );
    } catch (err) {
      setLessonError(err instanceof Error ? err.message : 'Unable to upload video file.');
    } finally {
      setVideoUploading(false);
    }
  };

  const handleSaveLessonSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCourseForLessons || !newLessonTitle.trim()) return;
    setLessonError('');
    setLessonStatusMessage('');

    const trimmedVideo = newLessonVideo.trim();
    if (!trimmedVideo) {
      setLessonError('Please upload a lesson video file or paste a hosted video link before publishing.');
      return;
    }
    if (!isSupportedVideoInputUrl(trimmedVideo)) {
      setLessonError('Please upload a valid .mp4/.webm/.mov/.m4v file or paste an https:// video link (Google Drive, YouTube, Vimeo, or MP4).');
      return;
    }

    const isNew = !editingLesson;
    const lessonId = editingLesson
      ? editingLesson.id
      : `${selectedCourseForLessons}-${sanitizeId(newLessonTitle)}-${Date.now().toString(36)}`;

    const lesson: Lesson = {
      id: lessonId,
      courseId: selectedCourseForLessons,
      moduleTitle: newLessonModule,
      title: newLessonTitle,
      orderIndex: editingLesson ? editingLesson.orderIndex : lessons.length,
      durationMinutes: Number(newLessonDuration) || 30,
      summary: newLessonSummary.trim().length >= 10
        ? newLessonSummary.trim()
        : `${newLessonTitle.trim()} — uploaded stage video module.`.slice(0, 1500),
      keyPoints: [],
      videoUrl: trimmedVideo,
      resourceTitle: '',
      resourceContent: '',
    };

    try {
      await adminSaveLesson(selectedCourseForLessons, lesson, isNew);
      const updated = await fetchCourseLessons(selectedCourseForLessons);
      setLessons(updated);
      resetLessonForm();
      setLessonStatusMessage(
        isNew ? 'New lesson video published to course.' : 'Lesson video updated and saved.'
      );
    } catch (err) {
      setLessonError(err instanceof Error ? err.message : 'Failed to save lesson.');
    }
  };

  const resetFreeVideoForm = () => {
    setEditingFreeVideo(null);
    setFreeVideoTitle('');
    setFreeVideoDesc('');
    setFreeVideoDuration('10 min');
    setFreeVideoUrl('');
    setFreeVideoInputMode('file');
    setFreeVideoPublished(true);
    setFreeVideoUploadPct(null);
    setFreeVideoErr('');
  };

  const startEditFreeVideo = (vid: FreeVideo) => {
    setEditingFreeVideo(vid);
    setFreeVideoTitle(vid.title);
    setFreeVideoDesc(vid.description || '');
    setFreeVideoDuration(vid.durationLabel || '10 min');
    setFreeVideoUrl(vid.videoUrl);
    const isExternalLink =
      /^https?:\/\//i.test(vid.videoUrl || '') &&
      !(vid.videoUrl || '').includes('blob.vercel-storage.com');
    setFreeVideoInputMode(isExternalLink ? 'link' : 'file');
    setFreeVideoPublished(vid.published);
    setFreeVideoMsg('');
    setFreeVideoErr('');
    setFreeVideoUploadPct(null);
  };

  const handleFreeVideoFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setFreeVideoErr('');
    setFreeVideoMsg('');
    if (file.size > 150 * 1024 * 1024) {
      setFreeVideoErr('Video file exceeds the 150 MB upload limit.');
      return;
    }

    setFreeVideoUploading(true);
    setFreeVideoUploadPct(0);
    try {
      const uploadedUrl = await uploadLessonVideo(file, (pct) => setFreeVideoUploadPct(pct));
      setFreeVideoUrl(uploadedUrl);
      setFreeVideoMsg(
        `Concept video "${file.name}" uploaded. Click "${editingFreeVideo ? 'Save Concept Video Changes' : 'Publish Concept Video'}" below to make it live on public pages.`
      );
    } catch (err) {
      setFreeVideoErr(err instanceof Error ? err.message : 'Unable to upload concept video file.');
    } finally {
      setFreeVideoUploading(false);
    }
  };

  const handleSaveFreeVideoSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!freeVideoTitle.trim() || !freeVideoUrl.trim()) {
      setFreeVideoErr('Please enter a title and upload a video file first.');
      return;
    }
    setFreeVideoErr('');
    setFreeVideoMsg('');

    const trimmedUrl = freeVideoUrl.trim();
    if (!isSupportedVideoInputUrl(trimmedUrl)) {
      setFreeVideoErr('Please upload a valid .mp4/.webm/.mov/.m4v file or paste an https:// video link.');
      return;
    }

    const isNew = !editingFreeVideo;
    const videoId = editingFreeVideo
      ? editingFreeVideo.id
      : `free-${sanitizeId(freeVideoTitle)}-${Date.now().toString(36)}`;

    try {
      await adminSaveFreeVideo(
        {
          id: videoId,
          title: freeVideoTitle.trim(),
          description: freeVideoDesc.trim(),
          videoUrl: trimmedUrl,
          durationLabel: freeVideoDuration.trim(),
          published: freeVideoPublished,
          orderIndex: editingFreeVideo ? editingFreeVideo.orderIndex : freeVideos.length,
        },
        isNew
      );
      setFreeVideos(await fetchFreeVideos(true));
      await onRefreshCourses();
      resetFreeVideoForm();
      setFreeVideoMsg(
        isNew ? 'Concept video published to public pages.' : 'Concept video updated.'
      );
    } catch (err) {
      setFreeVideoErr(err instanceof Error ? err.message : 'Failed to save concept video.');
    }
  };

  const handleCreateCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!couponCode.trim()) return;
    setCouponStatusMsg('');
    const normalized = couponCode.trim().toUpperCase();
    setCouponBusyCode(normalized);
    try {
      await adminSaveCoupon(
        {
          code: normalized,
          discountType: couponType,
          discountValue: Number(couponValue) || 10,
          minOrderInr: Number(couponMinOrder) || 0,
          maxDiscountInr: couponType === 'percent' ? 3000 : Number(couponValue) || 500,
          active: true,
          description: couponDesc || 'Promotional academy discount',
        },
        true
      );
      setCouponCode('');
      setCouponDesc('');
      await loadAdminData();
      setCouponStatusMsg(`Coupon ${normalized} created and active.`);
    } catch (err) {
      setCouponStatusMsg(err instanceof Error ? err.message : `Unable to create coupon ${normalized}.`);
    } finally {
      setCouponBusyCode(null);
    }
  };

  const handleDeleteCoupon = async (code: string) => {
    setCouponBusyCode(code);
    setCouponStatusMsg('');
    try {
      await adminDeleteCoupon(code);
      await loadAdminData();
      setCouponStatusMsg(`Coupon ${code} permanently removed.`);
    } catch (err) {
      setCouponStatusMsg(err instanceof Error ? err.message : `Unable to remove coupon ${code}.`);
    } finally {
      setCouponBusyCode(null);
    }
  };

  const handleSavePaymentSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setPaymentSettingsMsg('');
    const cleanPayee = paymentSettings.payeeName.trim();
    const cleanUpi = paymentSettings.upiId.trim();
    const cleanAccount = paymentSettings.accountNumber.trim().replace(/\s+/g, '');
    const cleanIfsc = paymentSettings.ifscCode.trim().toUpperCase();

    if (cleanPayee.length < 2) {
      setPaymentSettingsMsg('Please enter a valid payee / business name.');
      return;
    }
    if (!/^[a-zA-Z0-9._-]{2,64}@[a-zA-Z0-9.-]{2,32}$/.test(cleanUpi)) {
      setPaymentSettingsMsg('Please enter a valid receiving UPI ID (e.g. alphorix@okaxis).');
      return;
    }
    if (cleanAccount && !/^[a-zA-Z0-9]{6,32}$/.test(cleanAccount)) {
      setPaymentSettingsMsg('Bank account number must be 6–32 alphanumeric characters.');
      return;
    }
    if (cleanIfsc && !/^[A-Z]{4}0[A-Z0-9]{6}$/.test(cleanIfsc)) {
      setPaymentSettingsMsg('IFSC code must be a valid 11-character Indian IFSC (e.g. HDFC0001234).');
      return;
    }

    setSavingPaymentSettings(true);
    try {
      await adminSavePaymentSettings({
        payeeName: cleanPayee,
        upiId: cleanUpi,
        bankName: paymentSettings.bankName,
        accountNumber: cleanAccount,
        ifscCode: cleanIfsc,
        instructions: paymentSettings.instructions,
        qrCodeUrl: paymentSettings.qrCodeUrl || '',
      });
      setBankFieldsUnlocked(false);
      setPaymentSettingsMsg('Payment receiving details and QR image updated securely.');
    } catch (err) {
      setPaymentSettingsMsg(
        err instanceof Error ? err.message : 'Unable to save payment settings.'
      );
    } finally {
      setSavingPaymentSettings(false);
    }
  };

  const handleQrImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      setPaymentSettingsMsg('QR image must be 5 MB or smaller.');
      return;
    }
    setQrUploading(true);
    setPaymentSettingsMsg('');
    try {
      const uploadedUrl = await uploadPaymentQrImage(file);
      const updated = { ...paymentSettings, qrCodeUrl: uploadedUrl };
      setPaymentSettings(updated);
      await adminSavePaymentSettings({
        payeeName: updated.payeeName,
        upiId: updated.upiId,
        bankName: updated.bankName,
        accountNumber: updated.accountNumber,
        ifscCode: updated.ifscCode,
        instructions: updated.instructions,
        qrCodeUrl: uploadedUrl,
      });
      setPaymentSettingsMsg('Payment QR code uploaded and activated for Checkout.');
    } catch (err) {
      setPaymentSettingsMsg(
        err instanceof Error ? err.message : 'Unable to upload QR code image.'
      );
    } finally {
      setQrUploading(false);
    }
  };

  const handleSaveMentorshipConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingMentorship(true);
    setMentorshipMsg('');
    try {
      const trimmedLink = mentorshipSettings.whatsappGroupLink.trim();
      const safeLink = trimmedLink ? getSafeHttpsUrl(trimmedLink) : '';
      if (trimmedLink && !safeLink) {
        setMentorshipMsg('Please enter a valid https:// WhatsApp group invite link.');
        setSavingMentorship(false);
        return;
      }
      await adminSaveMentorshipSettings({
        batchNumber: mentorshipSettings.batchNumber,
        batchSlotSize: mentorshipSettings.batchSlotSize,
        totalCapacity: mentorshipSettings.totalCapacity,
        filledSlots: mentorshipSettings.filledSlots,
        manuallyClosed: mentorshipSettings.manuallyClosed,
        whatsappGroupLink: safeLink || '',
      });
      await onRefreshCourses();
      setMentorshipMsg('Mentorship batch & WhatsApp group settings saved.');
    } catch (err) {
      setMentorshipMsg(
        err instanceof Error ? err.message : 'Unable to save mentorship settings.'
      );
    } finally {
      setSavingMentorship(false);
    }
  };

  const handleLaunchNextBatch = async () => {
    setSavingMentorship(true);
    setMentorshipMsg('');
    try {
      const next = await adminLaunchNextMentorshipBatch(mentorshipSettings);
      setMentorshipSettings(next);
      await onRefreshCourses();
      setMentorshipMsg(
        `Batch #${next.batchNumber} launched! Total Mentorship capacity is now ${next.totalCapacity} slots.`
      );
    } catch (err) {
      setMentorshipMsg(
        err instanceof Error ? err.message : 'Unable to launch next batch.'
      );
    } finally {
      setSavingMentorship(false);
    }
  };

  const handleToggleMentorshipClose = async () => {
    setSavingMentorship(true);
    setMentorshipMsg('');
    try {
      const nextClosed = !mentorshipSettings.manuallyClosed;
      await adminSaveMentorshipSettings({
        batchNumber: mentorshipSettings.batchNumber,
        batchSlotSize: mentorshipSettings.batchSlotSize,
        totalCapacity: mentorshipSettings.totalCapacity,
        filledSlots: mentorshipSettings.filledSlots,
        manuallyClosed: nextClosed,
        whatsappGroupLink: mentorshipSettings.whatsappGroupLink,
      });
      setMentorshipSettings({ ...mentorshipSettings, manuallyClosed: nextClosed });
      await onRefreshCourses();
      setMentorshipMsg(
        nextClosed
          ? 'Mentorship intake closed manually.'
          : 'Mentorship intake reopened for current batch capacity.'
      );
    } catch (err) {
      setMentorshipMsg(
        err instanceof Error ? err.message : 'Unable to update Mentorship intake status.'
      );
    } finally {
      setSavingMentorship(false);
    }
  };

  const handlePaymentDecision = async (
    order: OrderRecord,
    action: 'approve' | 'reject' | 'restore'
  ) => {
    setBusyOrderId(order.orderId);
    setPaymentActionMsg('');
    const registeredStudentName =
      students.find((s) => s.uid === order.userId)?.displayName?.trim() || order.userName;
    try {
      if (action === 'restore') {
        await adminUpdatePaymentDecision({
          orderId: order.orderId,
          userId: order.userId,
          courseId: order.courseId,
          studentName: registeredStudentName,
          courseTitle: order.courseTitle,
          orderStatus: 'pending',
          enrollmentStatus: 'pending',
        });
        await loadAdminData();
        await onRefreshCourses();
        setPaymentActionMsg(
          `Restored ${registeredStudentName} (${order.courseTitle}) from Rejected / Trash back to Pending Confirmations.`
        );
        return;
      }

      if (action === 'approve') {
        await adminUpdatePaymentDecision({
          orderId: order.orderId,
          userId: order.userId,
          courseId: order.courseId,
          studentName: registeredStudentName,
          courseTitle: order.courseTitle,
          orderStatus: 'paid',
          enrollmentStatus: 'active',
        });
        const mailRes = await adminSendPaymentEmail({
          toEmail: order.userEmail,
          studentName: registeredStudentName,
          courseTitle: order.courseTitle,
          receiptNumber: order.receiptNumber,
          totalInr: order.totalInr,
          statusType: 'approved',
        });
        if (mailRes.reason === 'smtp_auth_failed') {
          setEmailStatus('auth_failed');
        }
        await loadAdminData();
        await onRefreshCourses();
        const billNote =
          order.courseId === 'mentorship'
            ? ' & Official Mentorship Bill issued automatically.'
            : '.';
        setPaymentActionMsg(
          mailRes.sent
            ? `Payment approved for ${registeredStudentName}. Stage videos unlocked${billNote} Automated approval email sent to ${maskEmail(order.userEmail)}.`
            : `Payment approved for ${registeredStudentName} and stage videos are now unlocked${billNote}`
        );
        return;
      }

      await adminUpdatePaymentDecision({
        orderId: order.orderId,
        userId: order.userId,
        courseId: order.courseId,
        studentName: registeredStudentName,
        courseTitle: order.courseTitle,
        orderStatus: 'rejected',
        enrollmentStatus: 'revoked',
      });
      const mailRes = await adminSendPaymentEmail({
        toEmail: order.userEmail,
        studentName: registeredStudentName,
        courseTitle: order.courseTitle,
        receiptNumber: order.receiptNumber,
        totalInr: order.totalInr,
        statusType: 'rejected',
      });
      if (mailRes.reason === 'smtp_auth_failed') {
        setEmailStatus('auth_failed');
      }
      await loadAdminData();
      await onRefreshCourses();
      setPaymentActionMsg(
        mailRes.sent
          ? `Moved ${registeredStudentName} to Rejected / Trash (video access locked) and automatically notified ${maskEmail(order.userEmail)}.`
          : `Moved ${registeredStudentName} to Rejected / Trash (restorable anytime).`
      );
    } catch (err) {
      setPaymentActionMsg(err instanceof Error ? err.message : 'Unable to update payment decision.');
    } finally {
      setBusyOrderId(null);
    }
  };

  const handlePermanentDeleteRejected = async (order: OrderRecord) => {
    setBusyOrderId(order.orderId);
    setPaymentActionMsg('');
    try {
      await adminPermanentDeleteOrder(order);
      await loadAdminData();
      await onRefreshCourses();
      setPaymentActionMsg(
        `Permanently deleted rejected record for ${order.userName} (${order.receiptNumber}).`
      );
    } catch (err) {
      setPaymentActionMsg(
        err instanceof Error ? err.message : 'Unable to delete rejected order permanently.'
      );
    } finally {
      setBusyOrderId(null);
    }
  };

  const handleLaunchResetConfirm = async () => {
    setLaunchResetBusy(true);
    setLaunchResetMsg('');
    try {
      const res = await adminLaunchResetWebsite();
      setLaunchResetOpen(false);
      await loadAdminData();
      await onRefreshCourses();
      setLaunchResetMsg(
        `Fresh Launch Reset complete: removed ${res.deletedUsers} demo students, ${res.deletedOrders} demo orders, ${res.deletedEnrollments} enrollments, and reset Mentorship to Batch #1 (0/10 slots).`
      );
    } catch (err) {
      setLaunchResetMsg(err instanceof Error ? err.message : 'Launch reset failed.');
    } finally {
      setLaunchResetBusy(false);
    }
  };

  const handleToggleStudentAccess = async (enr: Enrollment) => {
    if (busyEnrollmentId === enr.enrollmentId) return;
    const currentlyUnlocked = enr.status === 'active' || enr.status === 'completed';
    const matchingOrder = orders.find((o) => o.orderId === enr.orderId);
    const matchingStudent = students.find((s) => s.uid === enr.userId);
    const registeredName =
      matchingStudent?.displayName?.trim() || matchingOrder?.userName || enr.userName;
    const recipientEmail =
      matchingOrder?.userEmail || matchingStudent?.email || enr.userEmail;

    setPaymentActionMsg('');
    setBusyEnrollmentId(enr.enrollmentId);
    try {
      await adminUpdatePaymentDecision({
        orderId: enr.orderId,
        userId: enr.userId,
        courseId: enr.courseId,
        studentName: registeredName,
        courseTitle: enr.courseTitle,
        orderStatus: currentlyUnlocked ? 'rejected' : 'paid',
        enrollmentStatus: currentlyUnlocked ? 'revoked' : 'active',
      });

      let emailSent = false;
      if (recipientEmail && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recipientEmail)) {
        const mailRes = await adminSendPaymentEmail({
          toEmail: recipientEmail,
          studentName: registeredName,
          courseTitle: enr.courseTitle,
          receiptNumber: matchingOrder?.receiptNumber || enr.orderId,
          totalInr: matchingOrder?.totalInr || 0,
          statusType: currentlyUnlocked ? 'rejected' : 'approved',
        });
        emailSent = mailRes.sent;
        if (mailRes.reason === 'smtp_auth_failed') {
          setEmailStatus('auth_failed');
        }
      }

      await loadAdminData();
      await onRefreshCourses();
      setPaymentActionMsg(
        currentlyUnlocked
          ? emailSent
            ? `Course access revoked for ${registeredName} (${enr.courseTitle}) and notice sent to ${maskEmail(recipientEmail)}.`
            : `Course access revoked for ${registeredName} (${enr.courseTitle}).`
          : emailSent
            ? `Course video access granted to ${registeredName} (${enr.courseTitle}) and confirmation email sent to ${maskEmail(recipientEmail)}.`
            : `Course video access granted to ${registeredName} (${enr.courseTitle}).`
      );
    } catch (err) {
      setPaymentActionMsg(err instanceof Error ? err.message : 'Unable to update course access.');
    } finally {
      setBusyEnrollmentId(null);
    }
  };

  const handleRemoveDeviceSlot = async (targetDeviceId: string, activateCurrentAfter = false) => {
    setDeviceBusyId(targetDeviceId);
    setDeviceMsg('');
    try {
      await removeAdminDevice(targetDeviceId);
      if (activateCurrentAfter) {
        await syncAdminDeviceAccess();
        await loadAdminData();
        setDeviceMsg('Previous device slot freed and this device is now active.');
      } else {
        const refreshed = await fetchAdminDevices();
        setAdminDevices(refreshed);
        setDeviceMsg('Admin device slot removed.');
      }
    } catch (err) {
      setDeviceMsg(err instanceof Error ? err.message : 'Unable to remove device slot.');
    } finally {
      setDeviceBusyId(null);
    }
  };

  if (!deviceAllowed) {
    return (
      <div className="min-h-[calc(100vh-4rem)] bg-[#060911] flex items-center justify-center p-4">
        <div className="w-full max-w-xl bg-[#0B1222] border border-amber-500/35 rounded-2xl p-6 sm:p-8 space-y-5">
          <div className="flex items-start gap-3">
            <ShieldCheck className="w-6 h-6 text-amber-300 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <div className="text-xs font-medium text-amber-300">
                Admin Device Limit ({adminDevices.length} / {MAX_ADMIN_DEVICES} Active)
              </div>
              <h1 className="font-display text-xl font-semibold text-white">
                Maximum 6 Admin Devices Active for {adminEmail}
              </h1>
              <p className="text-xs text-slate-300 leading-relaxed">
                Admin access is restricted to {adminEmail} across up to {MAX_ADMIN_DEVICES} active devices. Remove one unused device slot below to activate this device immediately.
              </p>
            </div>
          </div>

          {deviceMsg && (
            <div className="p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-200">
              {deviceMsg}
            </div>
          )}

          <div className="space-y-2.5">
            {adminDevices.map((dev, index) => (
              <div
                key={dev.deviceId}
                className="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-[#080D1A] border border-white/10"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <Laptop className="w-4 h-4 text-emerald-400 shrink-0" />
                  <div className="min-w-0">
                    <div className="text-xs font-medium text-white truncate">
                      Device {index + 1}: {dev.deviceLabel}
                    </div>
                    <div className="text-[11px] text-slate-400 font-mono truncate">
                      {dev.deviceId}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={deviceBusyId === dev.deviceId}
                  onClick={() => void handleRemoveDeviceSlot(dev.deviceId, true)}
                  className="px-3 py-1.5 border border-red-500/35 hover:bg-red-500/10 disabled:opacity-50 text-red-300 text-[11px] font-medium rounded-lg shrink-0"
                >
                  {deviceBusyId === dev.deviceId ? 'Removing...' : 'Remove & Use This Device'}
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-[#060911] flex flex-col lg:flex-row">
      {/* Sidebar */}
      <aside className="w-full lg:w-64 shrink-0 bg-[#080D1A] border-b lg:border-b-0 lg:border-r border-white/10 p-5 space-y-6">
        <div className="space-y-1.5">
          <div className="text-xs text-emerald-400 font-medium">Academy Operations</div>
          <div className="text-sm font-semibold text-white">Administrator Console</div>
          <div className="pt-1 text-[11px] text-slate-400 space-y-0.5">
            <div className="font-mono text-slate-300 truncate">{adminEmail}</div>
            <div className="text-emerald-400 font-mono">
              Admin Devices: {Math.min(adminDevices.length, MAX_ADMIN_DEVICES)} / {MAX_ADMIN_DEVICES}
            </div>
          </div>
        </div>

        <nav className="flex lg:flex-col gap-1 overflow-x-auto pb-1 lg:pb-0">
          {(
            [
              { id: 'analytics', label: 'Sales Analytics', Icon: BarChart3 },
              { id: 'courses', label: 'Courses & Pricing', Icon: BookOpen },
              { id: 'lessons', label: 'Upload Lessons', Icon: Plus },
              { id: 'students', label: 'Students & Access', Icon: Users },
              {
                id: 'payments',
                label:
                  pendingOrders.length > 0
                    ? `Payments (${pendingOrders.length} pending)`
                    : 'Payments & Settings',
                Icon: CreditCard,
              },
              {
                id: 'leads',
                label:
                  unreadSupportCount > 0
                    ? `Messages (${unreadSupportCount} new)`
                    : 'Messages & Leads',
                Icon: MessageSquare,
              },
            ] as const
          ).map(({ id, label, Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setActiveTab(id)}
              className={`px-3.5 py-2.5 rounded-lg text-xs font-medium flex items-center gap-2.5 transition-colors whitespace-nowrap shrink-0 ${
                activeTab === id
                  ? 'bg-emerald-600/15 text-emerald-300 border border-emerald-500/30'
                  : 'text-slate-300 hover:bg-white/5 border border-transparent'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{label}</span>
            </button>
          ))}
        </nav>

        <div className="pt-4 border-t border-white/10 space-y-2">
          <button
            type="button"
            onClick={handleSyncCatalog}
            className="w-full px-3.5 py-2.5 bg-[#0D1526] hover:bg-[#13203A] border border-white/15 rounded-lg text-xs font-medium text-slate-200 flex items-center justify-center gap-2 transition-colors"
          >
            <Database className="w-3.5 h-3.5 text-emerald-400" />
            Sync Catalog to Cloud
          </button>
          {syncMessage && <p className="text-[11px] text-emerald-400 leading-relaxed">{syncMessage}</p>}
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 p-5 sm:p-8 max-w-6xl space-y-8">
        {activeTab === 'analytics' && (
          <div className="space-y-8">
            <div className="border-b border-white/10 pb-5">
              <div className="text-xs text-slate-400">Admin / Analytics</div>
              <h1 className="font-display text-2xl font-semibold text-white mt-0.5">
                Revenue & Enrollment Overview
              </h1>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
              <div className="bg-[#0B1222] border border-white/10 rounded-xl p-5 space-y-1">
                <div className="text-xs text-slate-400">Confirmed Revenue</div>
                <div className="font-mono text-2xl font-semibold text-emerald-400 tabular-nums">
                  {formatInr(totalRevenueInr)}
                </div>
                <div className="text-[11px] text-slate-400 font-mono tabular-nums">
                  Single {formatInr(singleStageRevenueInr)} · Combo {formatInr(comboRevenueInr)}
                </div>
              </div>
              <div className="bg-[#0B1222] border border-emerald-500/35 rounded-xl p-5 space-y-1">
                <div className="text-xs text-emerald-300">Combo Sales Revenue (₹699)</div>
                <div className="font-mono text-2xl font-semibold text-emerald-400 tabular-nums">
                  {formatInr(comboRevenueInr)}
                </div>
                <div className="text-[11px] text-slate-400 font-mono tabular-nums">
                  {comboOrders.length} {comboOrders.length === 1 ? 'combo sale' : 'combo sales'}
                </div>
              </div>
              <div className="bg-[#0B1222] border border-white/10 rounded-xl p-5 space-y-1">
                <div className="text-xs text-slate-400">Confirmed Enrollments</div>
                <div className="font-mono text-2xl font-semibold text-white tabular-nums">
                  {paidOrders.length}
                </div>
                <div className="text-[11px] text-slate-400 font-mono tabular-nums">
                  {singleStageOrders.length} single · {comboOrders.length} combo
                </div>
              </div>
              <button
                type="button"
                onClick={() => setActiveTab('payments')}
                className="text-left bg-[#0B1222] hover:border-amber-400/50 border border-white/10 rounded-xl p-5 space-y-1 transition-colors"
              >
                <div className="text-xs text-slate-400">Waiting Payment Approval</div>
                <div className="font-mono text-2xl font-semibold text-amber-300 tabular-nums">
                  {pendingOrders.length}
                </div>
              </button>
              <div className="bg-[#0B1222] border border-white/10 rounded-xl p-5 space-y-1">
                <div className="text-xs text-slate-400">Registered Students</div>
                <div className="font-mono text-2xl font-semibold text-white tabular-nums">
                  {students.length}
                </div>
              </div>
            </div>

            <div className="border border-white/10 rounded-xl bg-[#0B1222] overflow-x-auto">
              <div className="px-5 py-4 border-b border-white/10 flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-semibold text-white">Course Sales Performance</h2>
                <span className="text-xs text-slate-400 font-mono tabular-nums">
                  {salesPerformanceCourses.length} Plans (incl. Combo)
                </span>
              </div>
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-white/10 text-slate-400">
                    <th className="py-3 px-4 font-medium">Course Title</th>
                    <th className="py-3 px-4 font-medium">Category</th>
                    <th className="py-3 px-4 font-medium text-right">Price</th>
                    <th className="py-3 px-4 font-medium text-right">Enrollments</th>
                    <th className="py-3 px-4 font-medium text-right">Revenue</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/10">
                  {salesPerformanceCourses.map((c) => {
                    const isCombo = c.id === STARTER_COMPLETE_BUNDLE_COURSE.id;
                    const cOrders = paidOrders.filter((o) => o.courseId === c.id);
                    const cRev = cOrders.reduce((sum, o) => sum + (o.totalInr || 0), 0);
                    return (
                      <tr
                        key={c.id}
                        className={
                          isCombo
                            ? 'bg-emerald-500/[0.04] hover:bg-emerald-500/[0.07]'
                            : 'hover:bg-white/[0.02]'
                        }
                      >
                        <td className="py-3 px-4 font-medium text-white">
                          {c.title}
                        </td>
                        <td className={`py-3 px-4 ${isCombo ? 'text-emerald-300 font-mono' : 'text-slate-400'}`}>
                          {c.category}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-200">
                          {formatInr(c.priceInr)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-200">
                          {cOrders.length}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-emerald-400">
                          {formatInr(cRev)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot className="border-t border-white/15 bg-[#080D1A]">
                  <tr>
                    <td colSpan={3} className="py-2.5 px-4 text-slate-400">
                      Single-Stage Sales Subtotal (Starter / Complete / Mentorship)
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-200">
                      {singleStageOrders.length}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-200">
                      {formatInr(singleStageRevenueInr)}
                    </td>
                  </tr>
                  <tr className="border-t border-white/5">
                    <td colSpan={3} className="py-2.5 px-4 text-emerald-300">
                      Combo Sales Subtotal (Starter + Complete Course · ₹699)
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums text-emerald-300">
                      {comboOrders.length}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums text-emerald-400">
                      {formatInr(comboRevenueInr)}
                    </td>
                  </tr>
                  <tr className="border-t border-white/10 font-semibold">
                    <td colSpan={3} className="py-3 px-4 text-white">
                      Total Confirmed Revenue
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-white">
                      {paidOrders.length}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-emerald-400">
                      {formatInr(totalRevenueInr)}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>
        )}

        {activeTab === 'courses' && (
          <div className="space-y-6">
            <div className="flex items-center justify-between border-b border-white/10 pb-5">
              <div>
                <div className="text-xs text-slate-400">Admin / Catalog</div>
                <h1 className="font-display text-2xl font-semibold text-white mt-0.5">
                  Manage Courses & Pricing
                </h1>
              </div>
              <button
                type="button"
                onClick={openNewCourseForm}
                className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-medium rounded-lg inline-flex items-center gap-1.5"
              >
                <Plus className="w-4 h-4" />
                Add Course
              </button>
            </div>

            {!editingCourse && courseActionError && (
              <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-xs text-red-300">
                {courseActionError}
              </div>
            )}

            {editingCourse && (
              <form
                onSubmit={handleSaveCourseSubmit}
                className="bg-[#0B1222] border border-emerald-500/40 rounded-xl p-6 space-y-4"
              >
                <h2 className="font-display text-lg font-semibold text-white">
                  {isNewCourse ? 'Create New Course' : `Editing: ${editingCourse.title}`}
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs text-slate-300 mb-1">Course Title</label>
                    <input
                      type="text"
                      required
                      value={editingCourse.title}
                      onChange={(e) => setEditingCourse({ ...editingCourse, title: e.target.value })}
                      className="w-full px-3 py-2 bg-[#060911] border border-white/15 rounded-lg text-sm text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-slate-300 mb-1">Category</label>
                    <input
                      type="text"
                      required
                      value={editingCourse.category}
                      onChange={(e) => setEditingCourse({ ...editingCourse, category: e.target.value })}
                      className="w-full px-3 py-2 bg-[#060911] border border-white/15 rounded-lg text-sm text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-slate-300 mb-1">Price (INR)</label>
                    <input
                      type="number"
                      required
                      min={0}
                      value={editingCourse.priceInr}
                      onChange={(e) =>
                        setEditingCourse({ ...editingCourse, priceInr: Number(e.target.value) })
                      }
                      className="w-full px-3 py-2 bg-[#060911] border border-white/15 rounded-lg text-sm text-white font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-slate-300 mb-1">Difficulty</label>
                    <select
                      value={editingCourse.difficulty}
                      onChange={(e) =>
                        setEditingCourse({
                          ...editingCourse,
                          difficulty: e.target.value as DifficultyLevel,
                        })
                      }
                      className="w-full px-3 py-2 bg-[#060911] border border-white/15 rounded-lg text-sm text-white"
                    >
                      <option value="Beginner">Beginner</option>
                      <option value="Intermediate">Intermediate</option>
                      <option value="Advanced">Advanced</option>
                      <option value="All Levels">All Levels</option>
                    </select>
                  </div>
                </div>
                <div>
                  <label className="block text-xs text-slate-300 mb-1">Subtitle</label>
                  <input
                    type="text"
                    required
                    value={editingCourse.subtitle}
                    onChange={(e) => setEditingCourse({ ...editingCourse, subtitle: e.target.value })}
                    className="w-full px-3 py-2 bg-[#060911] border border-white/15 rounded-lg text-sm text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-300 mb-1">Full Description</label>
                  <textarea
                    rows={3}
                    required
                    value={editingCourse.description}
                    onChange={(e) => setEditingCourse({ ...editingCourse, description: e.target.value })}
                    className="w-full px-3 py-2 bg-[#060911] border border-white/15 rounded-lg text-sm text-white"
                  />
                </div>
                <div className="flex items-center gap-6 text-xs text-slate-300">
                  <label className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={editingCourse.published}
                      onChange={(e) =>
                        setEditingCourse({ ...editingCourse, published: e.target.checked })
                      }
                    />
                    Published in Catalog
                  </label>
                  <label className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={editingCourse.featured}
                      onChange={(e) =>
                        setEditingCourse({ ...editingCourse, featured: e.target.checked })
                      }
                    />
                    Featured
                  </label>
                </div>
                {courseActionError && (
                  <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-xs text-red-300">
                    {courseActionError}
                  </div>
                )}
                <div className="flex gap-3">
                  <button
                    type="submit"
                    disabled={courseBusy}
                    className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-medium rounded-lg"
                  >
                    {courseBusy ? 'Saving...' : 'Save Course'}
                  </button>
                  <button
                    type="button"
                    disabled={courseBusy}
                    onClick={() => {
                      setCourseActionError('');
                      setEditingCourse(null);
                    }}
                    className="px-4 py-2 border border-white/15 text-slate-300 text-xs rounded-lg disabled:opacity-50"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            )}

            <div className="border border-white/10 rounded-xl bg-[#0B1222] overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-white/10 text-slate-400">
                    <th className="py-3 px-4 font-medium">Course</th>
                    <th className="py-3 px-4 font-medium">Difficulty</th>
                    <th className="py-3 px-4 font-medium text-right">Price (INR)</th>
                    <th className="py-3 px-4 font-medium">Visibility</th>
                    <th className="py-3 px-4 font-medium text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/10">
                  {courses.map((c) => (
                    <tr key={c.id} className="hover:bg-white/[0.02]">
                      <td className="py-3 px-4 font-medium text-white">{c.title}</td>
                      <td className="py-3 px-4 text-slate-300">{c.difficulty}</td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-white">
                        {formatInr(c.priceInr)}
                      </td>
                      <td className="py-3 px-4">
                        <span className={c.published ? 'text-emerald-400' : 'text-slate-400'}>
                          {c.published ? 'Published' : 'Draft'}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right space-x-2">
                        <button
                          type="button"
                          onClick={() => {
                            setCourseActionError('');
                            setIsNewCourse(false);
                            setEditingCourse(c);
                          }}
                          className="p-1.5 border border-white/10 rounded text-slate-300 hover:text-white inline-flex"
                          aria-label={`Edit ${c.title}`}
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={courseBusy}
                          onClick={async () => {
                            setCourseActionError('');
                            setCourseBusy(true);
                            try {
                              await adminDeleteCourse(c.id);
                              if (editingCourse?.id === c.id) setEditingCourse(null);
                              await onRefreshCourses();
                            } catch (err) {
                              setCourseActionError(err instanceof Error ? err.message : 'Unable to delete course.');
                            } finally {
                              setCourseBusy(false);
                            }
                          }}
                          className="p-1.5 border border-white/10 rounded text-red-400 hover:bg-red-500/10 disabled:opacity-50 inline-flex"
                          aria-label={`Delete ${c.title}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {activeTab === 'lessons' && (
          <div className="space-y-8">
            <div className="border-b border-white/10 pb-5">
              <div className="text-xs text-slate-400">Admin / Open &amp; Stage Content</div>
              <h1 className="font-display text-2xl font-semibold text-white mt-0.5">
                Upload Public Videos &amp; Manage Course Lessons
              </h1>
            </div>

            {/* Public Videos Upload (Shown on Home 2-Slide Showcase & Videos Page) */}
            <div className="bg-[#0B1222] border border-emerald-500/35 rounded-xl p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="text-xs font-medium text-emerald-400">
                    Public Home 2-Slide &amp; Videos Pages
                  </div>
                  <h2 className="font-display text-lg font-semibold text-white">
                    Public Videos Upload ({freeVideos.length})
                  </h2>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Upload videos directly from your device here to display on the Home 2-slide showcase and Videos page.
                  </p>
                </div>
                {editingFreeVideo && (
                  <button
                    type="button"
                    onClick={resetFreeVideoForm}
                    className="text-xs text-slate-300 hover:text-white inline-flex items-center gap-1"
                  >
                    <X className="w-3.5 h-3.5" />
                    Cancel Edit
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <form onSubmit={handleSaveFreeVideoSubmit} className="lg:col-span-6 space-y-3.5">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="sm:col-span-2">
                      <label className="block text-xs text-slate-300 mb-1">Video Title</label>
                      <input
                        type="text"
                        required
                        value={freeVideoTitle}
                        onChange={(e) => setFreeVideoTitle(e.target.value)}
                        placeholder="e.g. Foundational Liquidity Overview"
                        className="w-full px-3 py-2 bg-[#060911] border border-white/15 rounded-lg text-sm text-white"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-slate-300 mb-1">Duration</label>
                      <input
                        type="text"
                        value={freeVideoDuration}
                        onChange={(e) => setFreeVideoDuration(e.target.value)}
                        placeholder="10 min"
                        className="w-full px-3 py-2 bg-[#060911] border border-white/15 rounded-lg text-sm text-white font-mono"
                      />
                    </div>
                  </div>

                  <div className="space-y-3 p-3.5 rounded-lg bg-[#080D1A] border border-white/10">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label className="text-xs font-medium text-slate-200 flex items-center gap-1.5">
                        <Video className="w-3.5 h-3.5 text-emerald-400" />
                        Video Source (.mp4 / .webm / .mov or Link)
                      </label>
                      <div className="inline-flex rounded-md border border-white/15 bg-[#060911] p-0.5 text-[11px]">
                        <button
                          type="button"
                          onClick={() => setFreeVideoInputMode('file')}
                          className={`px-2.5 py-1 rounded ${
                            freeVideoInputMode === 'file'
                              ? 'bg-emerald-600 text-white font-medium'
                              : 'text-slate-300 hover:text-white'
                          }`}
                        >
                          Upload File
                        </button>
                        <button
                          type="button"
                          onClick={() => setFreeVideoInputMode('link')}
                          className={`px-2.5 py-1 rounded ${
                            freeVideoInputMode === 'link'
                              ? 'bg-emerald-600 text-white font-medium'
                              : 'text-slate-300 hover:text-white'
                          }`}
                        >
                          Hosted Link
                        </button>
                      </div>
                    </div>

                    {freeVideoInputMode === 'file' ? (
                      <>
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-[11px] text-slate-400">
                            {uploadConfig?.hasBlobStorage
                              ? 'Cloud Blob Storage connected (up to 150 MB direct upload)'
                              : uploadConfig?.isVercel
                                ? 'On Vercel: connect Blob Storage for 150 MB uploads (4 MB limit without Blob)'
                                : 'Upload a video file from your device (up to 150 MB)'}
                          </span>
                          <label className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-medium rounded-md cursor-pointer inline-flex items-center gap-1.5 shrink-0">
                            <Upload className="w-3.5 h-3.5" />
                            <span>{freeVideoUploading ? 'Uploading...' : 'Upload Video'}</span>
                            <input
                              type="file"
                              accept="video/mp4,video/webm,video/quicktime,video/x-m4v,.mp4,.webm,.mov,.m4v"
                              disabled={freeVideoUploading}
                              onChange={handleFreeVideoFileChange}
                              className="sr-only"
                            />
                          </label>
                        </div>

                        {uploadConfig?.isVercel && !uploadConfig?.hasBlobStorage && (
                          <div className="p-2.5 rounded-md bg-amber-500/10 border border-amber-500/25 text-[11px] text-amber-200 leading-relaxed">
                            Large videos (&gt;4 MB) need Vercel Blob connected: in Vercel Dashboard open{' '}
                            <span className="font-mono text-white">Storage -&gt; Create Blob Store -&gt; Connect &amp; Redeploy</span>, or switch to{' '}
                            <button
                              type="button"
                              onClick={() => setFreeVideoInputMode('link')}
                              className="underline text-emerald-300 hover:text-emerald-200"
                            >
                              Hosted Link
                            </button>{' '}
                            (Google Drive / YouTube Unlisted / MP4 URL).
                          </div>
                        )}
                      </>
                    ) : (
                      <div className="space-y-1.5">
                        <input
                          type="url"
                          value={freeVideoUrl}
                          onChange={(e) => setFreeVideoUrl(e.target.value)}
                          placeholder="https://drive.google.com/file/d/... or YouTube / Vimeo / .mp4 URL"
                          className="w-full px-3 py-2 bg-[#060911] border border-white/15 rounded-lg text-xs text-white font-mono"
                        />
                        <p className="text-[11px] text-slate-400">
                          Supports Google Drive video share links, unlisted YouTube links, Vimeo links, or direct HTTPS .mp4 files.
                        </p>
                      </div>
                    )}

                    {freeVideoUploading && freeVideoUploadPct !== null && (
                      <div className="space-y-1">
                        <div className="flex justify-between text-[11px] text-slate-400 font-mono tabular-nums">
                          <span>Uploading concept video...</span>
                          <span>{freeVideoUploadPct}%</span>
                        </div>
                        <div className="w-full h-1.5 bg-[#060911] rounded-full overflow-hidden">
                          <div
                            className="h-full bg-emerald-500 transition-all"
                            style={{ width: `${freeVideoUploadPct}%` }}
                          />
                        </div>
                      </div>
                    )}

                    <div className="flex items-center justify-between gap-2 text-xs pt-0.5">
                      <span className={freeVideoUrl && isSupportedVideoInputUrl(freeVideoUrl) ? 'text-emerald-400 font-medium' : 'text-slate-400'}>
                        {freeVideoUrl && isSupportedVideoInputUrl(freeVideoUrl)
                          ? 'Video attached and ready for website display'
                          : 'No video attached yet'}
                      </span>
                      {freeVideoUrl && (
                        <button
                          type="button"
                          onClick={() => setFreeVideoUrl('')}
                          className="text-[11px] text-slate-400 hover:text-red-300"
                        >
                          Remove
                        </button>
                      )}
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs text-slate-300 mb-1">
                      Short Description (Optional)
                    </label>
                    <textarea
                      rows={2}
                      value={freeVideoDesc}
                      onChange={(e) => setFreeVideoDesc(e.target.value)}
                      placeholder="Brief overview shown under the public video player..."
                      className="w-full px-3 py-2 bg-[#060911] border border-white/15 rounded-lg text-sm text-white"
                    />
                  </div>

                  <label className="flex items-center gap-2 text-xs text-slate-300">
                    <input
                      type="checkbox"
                      checked={freeVideoPublished}
                      onChange={(e) => setFreeVideoPublished(e.target.checked)}
                    />
                    Published visibly on public Explore &amp; Home pages
                  </label>

                  {freeVideoErr && (
                    <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-xs text-red-300">
                      {freeVideoErr}
                    </div>
                  )}
                  {freeVideoMsg && (
                    <div className="p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-300">
                      {freeVideoMsg}
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={freeVideoUploading}
                    className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-medium rounded-lg"
                  >
                    {editingFreeVideo ? 'Save Concept Video Changes' : 'Publish Concept Video'}
                  </button>
                </form>

                <div className="lg:col-span-6 space-y-2.5">
                  <div className="text-xs font-medium text-slate-400">
                    Published &amp; Draft Concept Videos
                  </div>
                  {freeVideos.length === 0 ? (
                    <div className="min-h-[180px] rounded-xl border border-dashed border-white/15 bg-[#080D1A] flex items-center justify-center p-6 text-center">
                      <p className="text-xs text-slate-400 max-w-xs">
                        No videos uploaded yet. Public pages show “We will upload soon” with trading quotes until you publish here.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-2 max-h-[320px] overflow-y-auto pr-1">
                      {freeVideos.map((vid) => (
                        <div
                          key={vid.id}
                          className={`p-3.5 rounded-lg border flex items-center justify-between gap-3 ${
                            editingFreeVideo?.id === vid.id
                              ? 'bg-[#0F1930] border-emerald-500/50'
                              : 'bg-[#080D1A] border-white/10'
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span
                                className={`text-[10px] font-mono ${
                                  vid.published ? 'text-emerald-400' : 'text-amber-300'
                                }`}
                              >
                                {vid.published ? 'LIVE' : 'DRAFT'}
                              </span>
                              {vid.durationLabel && (
                                <span className="text-[11px] font-mono text-slate-400">
                                  {vid.durationLabel}
                                </span>
                              )}
                            </div>
                            <div className="text-sm font-medium text-white truncate">
                              {vid.title}
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => startEditFreeVideo(vid)}
                              className="px-2.5 py-1.5 border border-white/15 rounded text-xs text-slate-200 hover:text-white hover:bg-white/5 inline-flex items-center gap-1"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                              <span>Edit</span>
                            </button>
                            <button
                              type="button"
                              onClick={async () => {
                                setFreeVideoErr('');
                                try {
                                  await adminDeleteFreeVideo(vid.id);
                                  if (editingFreeVideo?.id === vid.id) resetFreeVideoForm();
                                  setFreeVideos(await fetchFreeVideos(true));
                                  await onRefreshCourses();
                                } catch (err) {
                                  setFreeVideoErr(
                                    err instanceof Error ? err.message : 'Unable to delete concept video.'
                                  );
                                }
                              }}
                              className="p-1.5 text-red-400 hover:bg-red-500/10 rounded"
                              aria-label={`Delete ${vid.title}`}
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <form
                onSubmit={handleSaveLessonSubmit}
                className="lg:col-span-6 bg-[#0B1222] border border-white/10 rounded-xl p-6 space-y-4"
              >
                <div className="flex items-center justify-between gap-3">
                  <h2 className="text-sm font-semibold text-white">
                    {editingLesson ? `Editing: ${editingLesson.title}` : 'Add New Lesson'}
                  </h2>
                  {editingLesson && (
                    <button
                      type="button"
                      onClick={resetLessonForm}
                      className="text-xs text-slate-300 hover:text-white inline-flex items-center gap-1"
                    >
                      <X className="w-3.5 h-3.5" />
                      Cancel Edit
                    </button>
                  )}
                </div>

                <div>
                  <label className="block text-xs text-slate-300 mb-1">Target Course</label>
                  <select
                    value={selectedCourseForLessons}
                    disabled={Boolean(editingLesson)}
                    onChange={(e) => {
                      setSelectedCourseForLessons(e.target.value);
                      resetLessonForm();
                      setLessonStatusMessage('');
                    }}
                    className="w-full px-3 py-2 bg-[#060911] border border-white/15 rounded-lg text-sm text-white disabled:opacity-60"
                  >
                    {courses.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.title}
                      </option>
                    ))}
                  </select>
                  <p className="text-[11px] text-slate-400 mt-1">
                    Videos uploaded to Starter or Complete Course automatically unlock for ₹699 Combo students too.
                  </p>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs text-slate-300 mb-1">Module Label</label>
                    <input
                      type="text"
                      required
                      value={newLessonModule}
                      onChange={(e) => setNewLessonModule(e.target.value)}
                      className="w-full px-3 py-2 bg-[#060911] border border-white/15 rounded-lg text-sm text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-slate-300 mb-1">Duration (Min)</label>
                    <input
                      type="number"
                      min={1}
                      required
                      value={newLessonDuration}
                      onChange={(e) => setNewLessonDuration(Number(e.target.value))}
                      className="w-full px-3 py-2 bg-[#060911] border border-white/15 rounded-lg text-sm text-white font-mono"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs text-slate-300 mb-1">Lesson Title</label>
                  <input
                    type="text"
                    required
                    value={newLessonTitle}
                    onChange={(e) => setNewLessonTitle(e.target.value)}
                    placeholder="e.g. Market Structure Shift & Fair Value Gap Entry"
                    className="w-full px-3 py-2 bg-[#060911] border border-white/15 rounded-lg text-sm text-white"
                  />
                </div>

                {/* Direct Video File Upload or Hosted Video Link */}
                <div className="space-y-3 p-3.5 rounded-lg bg-[#080D1A] border border-white/10">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="text-xs font-medium text-slate-200 flex items-center gap-1.5">
                      <Video className="w-3.5 h-3.5 text-emerald-400" />
                      Lesson Video (.mp4 / .webm / .mov or Link)
                    </label>
                    <div className="inline-flex rounded-md border border-white/15 bg-[#060911] p-0.5 text-[11px]">
                      <button
                        type="button"
                        onClick={() => setLessonVideoInputMode('file')}
                        className={`px-2.5 py-1 rounded ${
                          lessonVideoInputMode === 'file'
                            ? 'bg-emerald-600 text-white font-medium'
                            : 'text-slate-300 hover:text-white'
                        }`}
                      >
                        Upload File
                      </button>
                      <button
                        type="button"
                        onClick={() => setLessonVideoInputMode('link')}
                        className={`px-2.5 py-1 rounded ${
                          lessonVideoInputMode === 'link'
                            ? 'bg-emerald-600 text-white font-medium'
                            : 'text-slate-300 hover:text-white'
                        }`}
                      >
                        Hosted Link
                      </button>
                    </div>
                  </div>

                  {lessonVideoInputMode === 'file' ? (
                    <>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-[11px] text-slate-400">
                          {uploadConfig?.hasBlobStorage
                            ? 'Cloud Blob Storage connected (up to 150 MB direct upload)'
                            : uploadConfig?.isVercel
                              ? 'On Vercel: connect Blob Storage for 150 MB uploads (4 MB limit without Blob)'
                              : 'Upload a video file from your device (up to 150 MB)'}
                        </span>
                        <label className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-medium rounded-md cursor-pointer inline-flex items-center gap-1.5 shrink-0">
                          <Upload className="w-3.5 h-3.5" />
                          <span>{videoUploading ? 'Uploading...' : 'Upload Video File'}</span>
                          <input
                            type="file"
                            accept="video/mp4,video/webm,video/quicktime,video/x-m4v,.mp4,.webm,.mov,.m4v"
                            disabled={videoUploading}
                            onChange={handleVideoFileChange}
                            className="sr-only"
                          />
                        </label>
                      </div>

                      {uploadConfig?.isVercel && !uploadConfig?.hasBlobStorage && (
                        <div className="p-2.5 rounded-md bg-amber-500/10 border border-amber-500/25 text-[11px] text-amber-200 leading-relaxed">
                          Videos over 4 MB on Vercel need Blob Storage: open Vercel Dashboard -&gt;{' '}
                          <span className="font-mono text-white">Storage -&gt; Create Blob Store -&gt; Connect &amp; Redeploy</span>, or switch to{' '}
                          <button
                            type="button"
                            onClick={() => setLessonVideoInputMode('link')}
                            className="underline text-emerald-300 hover:text-emerald-200"
                          >
                            Hosted Link
                          </button>{' '}
                          to paste a Google Drive / YouTube Unlisted / MP4 URL right away.
                        </div>
                      )}
                    </>
                  ) : (
                    <div className="space-y-1.5">
                      <input
                        type="url"
                        value={newLessonVideo}
                        onChange={(e) => setNewLessonVideo(e.target.value)}
                        placeholder="https://drive.google.com/file/d/... or YouTube / Vimeo / .mp4 URL"
                        className="w-full px-3 py-2 bg-[#060911] border border-white/15 rounded-lg text-xs text-white font-mono"
                      />
                      <p className="text-[11px] text-slate-400">
                        Supports Google Drive video share links, unlisted YouTube links, Vimeo links, or direct HTTPS .mp4 files.
                      </p>
                    </div>
                  )}

                  {videoUploading && videoUploadProgress !== null && (
                    <div className="space-y-1">
                      <div className="flex justify-between text-[11px] text-slate-400 font-mono tabular-nums">
                        <span>Uploading video...</span>
                        <span>{videoUploadProgress}%</span>
                      </div>
                      <div className="w-full h-1.5 bg-[#060911] rounded-full overflow-hidden">
                        <div
                          className="h-full bg-emerald-500 transition-all"
                          style={{ width: `${videoUploadProgress}%` }}
                        />
                      </div>
                    </div>
                  )}

                  <div className="flex items-center justify-between gap-2 text-xs pt-0.5">
                    <span className={newLessonVideo && isSupportedVideoInputUrl(newLessonVideo) ? 'text-emerald-400 font-medium' : 'text-slate-400'}>
                      {newLessonVideo && isSupportedVideoInputUrl(newLessonVideo)
                        ? 'Video attached and ready to publish'
                        : 'No video attached yet'}
                    </span>
                    {newLessonVideo && (
                      <button
                        type="button"
                        onClick={() => setNewLessonVideo('')}
                        className="text-[11px] text-slate-400 hover:text-red-300"
                      >
                        Remove
                      </button>
                    )}
                  </div>
                </div>

                <div>
                  <label className="block text-xs text-slate-300 mb-1">
                    Lesson Description (Optional)
                  </label>
                  <textarea
                    rows={2}
                    value={newLessonSummary}
                    onChange={(e) => setNewLessonSummary(e.target.value)}
                    placeholder="Optional short note for this lesson module..."
                    className="w-full px-3 py-2 bg-[#060911] border border-white/15 rounded-lg text-sm text-white"
                  />
                </div>

                {lessonError && (
                  <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-xs text-red-300">
                    {lessonError}
                  </div>
                )}
                {lessonStatusMessage && (
                  <div className="p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-300">
                    {lessonStatusMessage}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={videoUploading}
                  className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-medium rounded-lg"
                >
                  {editingLesson ? 'Save Lesson Changes' : 'Publish Lesson to Course'}
                </button>
              </form>

              <div className="lg:col-span-6 bg-[#0B1222] border border-white/10 rounded-xl p-6 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-sm font-semibold text-white">
                    Existing Lessons ({lessons.length})
                  </h2>
                  <span className="text-xs text-slate-400">
                    Click Edit to attach a video
                  </span>
                </div>
                <div className="space-y-2 max-h-[680px] overflow-y-auto pr-1">
                  {lessons.map((l) => (
                    <div
                      key={l.id}
                      className={`p-3.5 rounded-lg border flex items-center justify-between gap-3 ${
                        editingLesson?.id === l.id
                          ? 'bg-[#0F1930] border-emerald-500/50'
                          : 'bg-[#080D1A] border-white/10'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="text-xs text-emerald-400">{l.moduleTitle}</div>
                        <div className="text-sm font-medium text-white truncate">{l.title}</div>
                        <div className="text-[11px] text-slate-400 mt-0.5">
                          {l.videoUrl ? 'Video attached' : 'Briefing only (no video yet)'} ·{' '}
                          <span className="font-mono tabular-nums">{l.durationMinutes} min</span>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => startEditLesson(l)}
                          className="px-2.5 py-1.5 border border-white/15 rounded text-xs text-slate-200 hover:text-white hover:bg-white/5 inline-flex items-center gap-1"
                          aria-label={`Edit ${l.title}`}
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          <span>Edit</span>
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            setLessonError('');
                            try {
                              await adminDeleteLesson(selectedCourseForLessons, l.id);
                              if (editingLesson?.id === l.id) resetLessonForm();
                              setLessons(await fetchCourseLessons(selectedCourseForLessons));
                            } catch (err) {
                              setLessonError(err instanceof Error ? err.message : 'Unable to delete lesson.');
                            }
                          }}
                          className="p-1.5 text-red-400 hover:bg-red-500/10 rounded"
                          aria-label={`Delete ${l.title}`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'students' && (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-white/10 pb-5">
              <div>
                <div className="text-xs text-slate-400">Admin / Directory & Course Access</div>
                <h1 className="font-display text-2xl font-semibold text-white mt-0.5">
                  Students & Course Video Access ({filteredStudents.length}/{students.length})
                </h1>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 self-start sm:self-auto">
                <button
                  type="button"
                  onClick={() => setPrivacyMasked((prev) => !prev)}
                  className={`px-3.5 py-2 border text-xs font-medium rounded-lg inline-flex items-center gap-1.5 shrink-0 ${
                    privacyMasked
                      ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-300'
                      : 'border-amber-500/35 bg-amber-500/10 text-amber-300'
                  }`}
                >
                  {privacyMasked ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                  {privacyMasked ? 'Privacy Shield: Masked' : 'Privacy Shield: Revealed'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setLaunchResetMsg('');
                    setLaunchResetOpen(true);
                  }}
                  className="px-3.5 py-2 border border-red-500/35 hover:bg-red-500/10 text-red-300 text-xs font-medium rounded-lg inline-flex items-center gap-2 shrink-0"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Fresh Launch Reset (Clear Demo Students)
                </button>
              </div>
            </div>

            {/* Search Bar for Students & Access */}
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={studentSearch}
                onChange={(e) => setStudentSearch(e.target.value)}
                placeholder="Search students by name, email, experience level, or enrolled course..."
                className="w-full pl-10 pr-10 py-2.5 bg-[#0B1222] border border-white/15 rounded-xl text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-emerald-500"
              />
              {studentSearch && (
                <button
                  type="button"
                  onClick={() => setStudentSearch('')}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
                  aria-label="Clear student search"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            {launchResetMsg && (
              <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-200">
                {launchResetMsg}
              </div>
            )}

            {paymentActionMsg && (
              <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-200">
                {paymentActionMsg}
              </div>
            )}

            {/* Authorized Admin Devices (alphorix.trade@gmail.com · Max 6 Devices) */}
            <div className="bg-[#0B1222] border border-white/10 rounded-xl p-5 space-y-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-emerald-400" />
                  <h2 className="text-sm font-semibold text-white">
                    Authorized Admin Devices ({adminDevices.length} / {MAX_ADMIN_DEVICES})
                  </h2>
                </div>
                <span className="text-xs font-mono text-slate-400">{adminEmail}</span>
              </div>
              <p className="text-xs text-slate-400 leading-relaxed">
                Admin access is enabled exclusively for {adminEmail} across up to {MAX_ADMIN_DEVICES} concurrent devices.
              </p>
              {deviceMsg && (
                <div className="p-2.5 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-200">
                  {deviceMsg}
                </div>
              )}
              {adminDevices.length > 0 && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                  {adminDevices.map((dev, idx) => {
                    const isThisDevice = dev.deviceId === currentDeviceId;
                    return (
                      <div
                        key={dev.deviceId}
                        className={`p-3 rounded-lg border flex items-center justify-between gap-3 ${
                          isThisDevice
                            ? 'bg-[#0F1930] border-emerald-500/40'
                            : 'bg-[#080D1A] border-white/10'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <Laptop className="w-4 h-4 text-emerald-400 shrink-0" />
                          <div className="min-w-0">
                            <div className="text-xs font-medium text-white truncate">
                              Slot {idx + 1}: {dev.deviceLabel}
                              {isThisDevice && (
                                <span className="ml-2 text-[11px] text-emerald-400">(This Device)</span>
                              )}
                            </div>
                            <div className="text-[11px] text-slate-400 font-mono truncate">
                              {dev.deviceId}
                            </div>
                          </div>
                        </div>
                        {!isThisDevice && (
                          <button
                            type="button"
                            disabled={deviceBusyId === dev.deviceId}
                            onClick={() => void handleRemoveDeviceSlot(dev.deviceId, false)}
                            className="px-2.5 py-1 border border-red-500/30 hover:bg-red-500/10 disabled:opacity-50 text-red-300 text-[11px] rounded shrink-0"
                          >
                            {deviceBusyId === dev.deviceId ? 'Removing...' : 'Remove'}
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {loading ? (
              <div className="h-32 rounded-xl bg-[#0B1222] border border-white/10 animate-pulse" />
            ) : filteredStudents.length === 0 ? (
              <div className="border border-white/10 rounded-xl bg-[#0B1222] p-10 text-center text-xs text-slate-400">
                {students.length === 0
                  ? 'No students registered yet. Your website is ready for a fresh launch.'
                  : `No students match "${studentSearch}".`}
              </div>
            ) : (
              <div className="border border-white/10 rounded-xl bg-[#0B1222] overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-white/10 text-slate-400">
                      <th className="py-3 px-4 font-medium">Student</th>
                      <th className="py-3 px-4 font-medium">Contact &amp; Location</th>
                      <th className="py-3 px-4 font-medium">Course Enrollments & Video Access</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/10">
                    {filteredStudents.map((s) => {
                      const sEnr = enrollments.filter((e) => e.userId === s.uid);
                      const revealed = isRowRevealed(`stu_${s.uid}`);
                      return (
                        <tr key={s.uid} className="hover:bg-white/[0.02] align-top">
                          <td className="py-3 px-4 font-medium text-white">
                            <div>{s.displayName}</div>
                            <div className="text-[11px] text-slate-400 font-normal mt-0.5">
                              {s.experienceLevel}
                            </div>
                          </td>
                          <td className="py-3 px-4 text-slate-300 space-y-1">
                            <div className="flex items-center gap-2">
                              <span>{revealed ? s.email : maskEmail(s.email)}</span>
                              {privacyMasked && (
                                <button
                                  type="button"
                                  onClick={() => toggleRowReveal(`stu_${s.uid}`)}
                                  className="px-1.5 py-0.5 rounded border border-white/15 hover:bg-white/5 text-[10px] text-slate-300 inline-flex items-center gap-1"
                                >
                                  {revealed ? <EyeOff className="w-2.5 h-2.5" /> : <Eye className="w-2.5 h-2.5" />}
                                  {revealed ? 'Hide' : 'Show'}
                                </button>
                              )}
                            </div>
                            {s.phone && (
                              <div className="text-[11px] font-mono text-emerald-400">
                                {s.countryCode || '+91'} {revealed ? s.phone : maskPhone(s.phone)}
                              </div>
                            )}
                            {(s.city || s.address) && (
                              <div className="text-[11px] text-slate-400 max-w-xs">
                                {[s.city, s.address ? (revealed ? s.address : maskAddress(s.address)) : '']
                                  .filter(Boolean)
                                  .join(' · ')}
                              </div>
                            )}
                          </td>
                          <td className="py-3 px-4 space-y-2">
                            {sEnr.length === 0 ? (
                              <span className="text-slate-500">No course enrollments yet</span>
                            ) : (
                              sEnr.map((enr) => {
                                const unlocked =
                                  enr.status === 'active' || enr.status === 'completed';
                                return (
                                  <div
                                    key={enr.enrollmentId}
                                    className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-lg bg-[#080D1A] border border-white/10"
                                  >
                                    <div>
                                      <span className="text-white font-medium">{enr.courseTitle}</span>
                                      <span
                                        className={`ml-2 text-[11px] font-medium ${
                                          unlocked
                                            ? 'text-emerald-400'
                                            : enr.status === 'revoked'
                                              ? 'text-red-400'
                                              : 'text-amber-300'
                                        }`}
                                      >
                                        {unlocked
                                          ? 'Videos Unlocked'
                                          : enr.status === 'revoked'
                                            ? 'Access Revoked (Trash)'
                                            : 'Waiting Confirmation'}
                                      </span>
                                    </div>
                                    <button
                                      type="button"
                                      disabled={busyEnrollmentId === enr.enrollmentId}
                                      onClick={() => void handleToggleStudentAccess(enr)}
                                      className={`px-2.5 py-1 rounded text-[11px] font-medium border transition-colors disabled:opacity-50 ${
                                        unlocked
                                          ? 'border-red-500/30 text-red-300 hover:bg-red-500/10'
                                          : 'border-emerald-500/40 bg-emerald-600/20 text-emerald-300 hover:bg-emerald-600/30'
                                      }`}
                                    >
                                      {busyEnrollmentId === enr.enrollmentId
                                        ? 'Updating...'
                                        : unlocked
                                          ? 'Revoke Access'
                                          : 'Give Video Access'}
                                    </button>
                                  </div>
                                );
                              })
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            {/* In-App Confirmation Modal for Fresh Launch Reset */}
            {launchResetOpen && (
              <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
                <div className="w-full max-w-md rounded-2xl bg-[#0B1222] border border-red-500/40 p-6 space-y-4">
                  <div className="flex items-start gap-3">
                    <AlertTriangle className="w-6 h-6 text-red-400 shrink-0 mt-0.5" />
                    <div className="space-y-1.5">
                      <h2 className="font-display text-lg font-semibold text-white">
                        Confirm Fresh Website Launch Reset
                      </h2>
                      <p className="text-xs text-slate-300 leading-relaxed">
                        This removes all demo students (non-admin accounts), demo payment orders, enrollments, mentorship bills, and leads, and resets Mentorship back to <span className="text-white font-semibold">Batch #1 (0/10 slots)</span>. Stages, lessons, coupons, and payment/QR settings stay intact.
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center justify-end gap-3 pt-2">
                    <button
                      type="button"
                      disabled={launchResetBusy}
                      onClick={() => setLaunchResetOpen(false)}
                      className="px-4 py-2 border border-white/15 hover:bg-white/5 text-slate-200 text-xs font-medium rounded-lg"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      disabled={launchResetBusy}
                      onClick={() => void handleLaunchResetConfirm()}
                      className="px-4 py-2 bg-red-600 hover:bg-red-500 disabled:opacity-50 text-white text-xs font-medium rounded-lg"
                    >
                      {launchResetBusy ? 'Clearing Demo Data...' : 'Clear Demo Students & Launch'}
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {activeTab === 'payments' && (
          <div className="space-y-8">
            <div className="border-b border-white/10 pb-5 flex flex-wrap items-end justify-between gap-4">
              <div>
                <div className="text-xs text-slate-400">Admin / Payment Verification, Mentorship Slots & Settings</div>
                <h1 className="font-display text-2xl font-semibold text-white mt-0.5">
                  Payments, Rejected Trash, Mentorship Batch & QR Settings
                </h1>
              </div>
              <button
                type="button"
                onClick={() => setPrivacyMasked((prev) => !prev)}
                className={`px-3.5 py-2 border text-xs font-medium rounded-lg inline-flex items-center gap-1.5 shrink-0 ${
                  privacyMasked
                    ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-300'
                    : 'border-amber-500/35 bg-amber-500/10 text-amber-300'
                }`}
              >
                {privacyMasked ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                {privacyMasked ? 'Privacy Shield: Masked' : 'Privacy Shield: Revealed'}
              </button>
            </div>

            {/* Search Box at Payments & Settings */}
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={paymentSearch}
                onChange={(e) => setPaymentSearch(e.target.value)}
                placeholder="Search payments by student name, email, UPI ID, UTR / Ref, receipt number, course, or status..."
                className="w-full pl-10 pr-10 py-2.5 bg-[#0B1222] border border-white/15 rounded-xl text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-emerald-500"
              />
              {paymentSearch && (
                <button
                  type="button"
                  onClick={() => setPaymentSearch('')}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
                  aria-label="Clear payment search"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            <div
              className={`p-4 rounded-xl border text-xs leading-relaxed space-y-3 ${
                emailStatus === 'ready'
                  ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-100'
                  : 'bg-amber-500/10 border-amber-500/30 text-amber-100'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="font-semibold text-white flex items-center gap-2">
                  <span>Automated Email Delivery</span>
                  <span
                    className={`px-2 py-0.5 rounded text-[11px] font-mono ${
                      emailStatus === 'ready'
                        ? 'bg-emerald-500/20 text-emerald-300'
                        : 'bg-amber-500/20 text-amber-300'
                    }`}
                  >
                    {emailStatus === 'ready'
                      ? 'Active & Ready'
                      : emailStatus === 'auth_failed'
                        ? 'Gmail Login Rejected (535-5.7.8)'
                        : 'Credentials Not Configured'}
                  </span>
                </div>
                {emailDiagnostics && (
                  <div className="text-[11px] font-mono text-slate-300">
                    {emailDiagnostics.hasGmailUser
                      ? `Sender: ${emailDiagnostics.gmailUserHint} (${emailDiagnostics.gmailPassLength} chars)`
                      : 'GMAIL_USER not set'}
                    {emailDiagnostics.hasResend ? ' · Resend API Ready' : ''}
                  </div>
                )}
              </div>

              {emailStatus !== 'ready' && (
                <div className="space-y-1 text-amber-100/90">
                  <p>
                    {emailStatus === 'auth_failed'
                      ? 'Google rejected the current GMAIL_APP_PASSWORD (535-5.7.8). Regular Gmail passwords do not work for automated emails.'
                      : 'Set GMAIL_USER and GMAIL_APP_PASSWORD (or RESEND_API_KEY) in AI Studio Secrets so Welcome, Purchase-Wait, and Approval emails send automatically.'}
                  </p>
                  <p className="text-slate-300">
                    Fix: On <span className="font-mono text-white">alphorix.trades@gmail.com</span>, turn ON <strong>2-Step Verification</strong> &rarr; open <strong>App passwords</strong> &rarr; create a 16-character App Password &rarr; paste it into <span className="font-mono text-white">GMAIL_APP_PASSWORD</span> in Secrets (and set <span className="font-mono text-white">GMAIL_USER</span> to <span className="font-mono text-white">alphorix.trades@gmail.com</span>).
                  </p>
                </div>
              )}

              {emailDiagnostics?.recentLogs && emailDiagnostics.recentLogs.length > 0 && (
                <div className="pt-2 border-t border-white/10 space-y-1.5">
                  <div className="text-[11px] font-semibold text-slate-300">
                    Recent Automated Email Activity ({emailDiagnostics.welcomeSentCount ?? 0} welcome emails sent)
                  </div>
                  <div className="space-y-1 max-h-32 overflow-y-auto">
                    {emailDiagnostics.recentLogs.map((log, i) => (
                      <div
                        key={`${log.timestamp}-${i}`}
                        className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono bg-[#080D1A] px-2.5 py-1.5 rounded border border-white/10"
                      >
                        <span className={log.sent ? 'text-emerald-300' : 'text-rose-300'}>
                          [{log.sent ? 'SENT' : 'FAIL'}] {log.emailType} &rarr; {log.toHint}
                        </span>
                        <span className="text-slate-400 truncate max-w-[260px]">{log.detail}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {paymentActionMsg && (
              <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-200 leading-relaxed">
                <span>{paymentActionMsg}</span>
              </div>
            )}

            {/* 1. Side-by-side Pending Confirmations & Rejected / Trash */}
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
              {/* Pending Confirmations */}
              <div className="xl:col-span-7 bg-[#0B1222] border border-amber-500/30 rounded-xl p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Clock className="w-4 h-4 text-amber-300" />
                    <h2 className="text-sm font-semibold text-white">
                      Pending Payment Confirmations ({visiblePendingOrders.length})
                    </h2>
                  </div>
                  <span className="text-xs text-slate-400">
                    Notification copies go to alphorix.trades@gmail.com
                  </span>
                </div>

                {visiblePendingOrders.length === 0 ? (
                  <p className="text-xs text-slate-400 py-2">
                    {paymentSearch
                      ? `No pending payments match "${paymentSearch}".`
                      : 'No pending payment submissions right now. New student payments appear here automatically.'}
                  </p>
                ) : (
                  <div className="space-y-3">
                    {visiblePendingOrders.map((o) => {
                      const isBusy = busyOrderId === o.orderId;
                      const revealed = isRowRevealed(`pend_${o.orderId}`);
                      return (
                        <div
                          key={o.orderId}
                          className="p-4 rounded-xl bg-[#080D1A] border border-white/10 space-y-3"
                        >
                          <div className="space-y-1 text-xs">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="font-semibold text-white text-sm">{o.userName}</span>
                                <span className="text-slate-300 font-mono">
                                  {revealed ? o.userEmail : maskEmail(o.userEmail)}
                                </span>
                              </div>
                              {privacyMasked && (
                                <button
                                  type="button"
                                  onClick={() => toggleRowReveal(`pend_${o.orderId}`)}
                                  className="px-2 py-0.5 rounded border border-white/15 hover:bg-white/5 text-[11px] text-slate-300 inline-flex items-center gap-1"
                                >
                                  {revealed ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                                  {revealed ? 'Hide Proof' : 'Verify Proof'}
                                </button>
                              )}
                            </div>
                            <div className="text-slate-300">
                              Plan: <span className="text-white font-medium">{o.courseTitle}</span> ·
                              Paid:{' '}
                              <span className="font-mono text-emerald-400 font-semibold tabular-nums">
                                {formatInr(o.totalInr)}
                              </span>{' '}
                              · Method: <span className="text-slate-200">{o.paymentMethod}</span>
                            </div>
                            <div className="text-slate-300 font-mono">
                              Student UPI ID:{' '}
                              <span className="text-emerald-300 font-medium">
                                {o.payerUpiId
                                  ? revealed
                                    ? o.payerUpiId
                                    : maskUpiId(o.payerUpiId)
                                  : 'Not provided'}
                              </span>
                            </div>
                            <div className="text-slate-400 font-mono">
                              UTR / Ref:{' '}
                              <span className="text-amber-300 font-semibold">
                                {o.gatewayPaymentId
                                  ? revealed
                                    ? o.gatewayPaymentId
                                    : maskUtr(o.gatewayPaymentId)
                                  : 'Not provided'}
                              </span>{' '}
                              · Receipt: {o.receiptNumber}
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handlePaymentDecision(o, 'approve')}
                              className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-medium rounded-lg inline-flex items-center gap-1.5"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              Give Access (Approve)
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handlePaymentDecision(o, 'reject')}
                              className="px-3 py-2 border border-red-500/30 hover:bg-red-500/10 text-red-300 text-xs font-medium rounded-lg inline-flex items-center gap-1.5"
                            >
                              <XCircle className="w-3.5 h-3.5" />
                              Reject (Move to Trash)
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Rejected Clients / Trash Side Panel */}
              <div className="xl:col-span-5 bg-[#0B1222] border border-red-500/30 rounded-xl p-6 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Trash2 className="w-4 h-4 text-red-400" />
                    <h2 className="text-sm font-semibold text-white">
                      Rejected / Trash ({visibleRejectedOrders.length}
                      {paymentSearch ? `/${rejectedOrdersAll.length}` : ''})
                    </h2>
                  </div>
                  <span className="text-[11px] text-slate-400">Accessible &amp; Restorable</span>
                </div>

                {visibleRejectedOrders.length === 0 ? (
                  <p className="text-xs text-slate-400 py-2">
                    {paymentSearch
                      ? `No rejected records match "${paymentSearch}".`
                      : 'Trash is empty. Rejected clients move here cleanly and can be restored anytime.'}
                  </p>
                ) : (
                  <div className="space-y-3 max-h-[540px] overflow-y-auto pr-1">
                    {visibleRejectedOrders.map((o) => {
                      const isBusy = busyOrderId === o.orderId;
                      const revealed = isRowRevealed(`rej_${o.orderId}`);
                      return (
                        <div
                          key={o.orderId}
                          className="p-3.5 rounded-xl bg-[#080D1A] border border-red-500/20 space-y-2.5"
                        >
                          <div className="space-y-1 text-xs">
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-semibold text-white">{o.userName}</span>
                              <div className="flex items-center gap-2">
                                {privacyMasked && (
                                  <button
                                    type="button"
                                    onClick={() => toggleRowReveal(`rej_${o.orderId}`)}
                                    className="px-1.5 py-0.5 rounded border border-white/15 hover:bg-white/5 text-[10px] text-slate-300 inline-flex items-center gap-1"
                                  >
                                    {revealed ? <EyeOff className="w-2.5 h-2.5" /> : <Eye className="w-2.5 h-2.5" />}
                                    {revealed ? 'Hide' : 'Show'}
                                  </button>
                                )}
                                <span className="font-mono text-emerald-400 tabular-nums">
                                  {formatInr(o.totalInr)}
                                </span>
                              </div>
                            </div>
                            <div className="text-slate-400 font-mono truncate">
                              {revealed ? o.userEmail : maskEmail(o.userEmail)}
                            </div>
                            <div className="text-slate-300">
                              Plan: <span className="text-white">{o.courseTitle}</span>
                            </div>
                            {o.payerUpiId && (
                              <div className="text-slate-400 font-mono">
                                UPI: {revealed ? o.payerUpiId : maskUpiId(o.payerUpiId)}
                              </div>
                            )}
                            <div className="text-[11px] text-slate-500 font-mono">
                              UTR: {o.gatewayPaymentId ? (revealed ? o.gatewayPaymentId : maskUtr(o.gatewayPaymentId)) : '—'} · {o.receiptNumber}
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-2 pt-1">
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handlePaymentDecision(o, 'restore')}
                              className="px-2.5 py-1.5 border border-white/15 hover:bg-white/5 text-slate-200 text-[11px] font-medium rounded-lg inline-flex items-center gap-1"
                            >
                              <RotateCcw className="w-3 h-3" />
                              Restore to Pending
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handlePaymentDecision(o, 'approve')}
                              className="px-2.5 py-1.5 bg-emerald-600/20 border border-emerald-500/40 hover:bg-emerald-600/30 text-emerald-300 text-[11px] font-medium rounded-lg inline-flex items-center gap-1"
                            >
                              <CheckCircle2 className="w-3 h-3" />
                              Give Access
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handlePermanentDeleteRejected(o)}
                              className="px-2.5 py-1.5 border border-red-500/30 hover:bg-red-500/10 text-red-300 text-[11px] font-medium rounded-lg inline-flex items-center gap-1"
                            >
                              <Trash2 className="w-3 h-3" />
                              Delete Forever
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            {/* 2. Editable Admin Payment Receiving Details (with QR Gap) + Mentorship 10-Slot & WhatsApp */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <form
                onSubmit={handleSavePaymentSettings}
                className="lg:col-span-6 bg-[#0B1222] border border-white/10 rounded-xl p-5 space-y-4"
              >
                <div className="space-y-1">
                  <h2 className="text-sm font-semibold text-white">
                    Your Payment Receiving Details &amp; QR Code (Shown at Checkout)
                  </h2>
                  <p className="text-xs text-slate-400">
                    Students see these details and your QR image when submitting payment.
                  </p>
                </div>

                {/* Payment QR Code Image Gap */}
                <div className="p-4 rounded-xl bg-[#080D1A] border border-white/10 flex flex-col sm:flex-row items-center gap-4">
                  <div className="w-28 h-28 rounded-lg border border-dashed border-white/25 bg-[#060911] flex items-center justify-center overflow-hidden shrink-0">
                    {(() => {
                      const safeQrUrl = getSafeImageUrl(paymentSettings.qrCodeUrl || '');
                      return safeQrUrl ? (
                        <img
                          src={safeQrUrl}
                          alt="Admin UPI Payment QR Code"
                          className="w-full h-full object-contain bg-white p-1"
                        />
                      ) : (
                        <div className="text-center p-2 space-y-1">
                          <QrCode className="w-6 h-6 text-slate-500 mx-auto" />
                          <div className="text-[10px] text-slate-500 leading-tight">QR Image Gap</div>
                        </div>
                      );
                    })()}
                  </div>
                  <div className="flex-1 space-y-2 text-xs">
                    <div className="font-medium text-white">Payment QR Code Image</div>
                    <p className="text-slate-400 leading-relaxed">
                      Upload your GPay / PhonePe / Paytm QR screenshot anytime. Checkout keeps a QR gap until uploaded.
                    </p>
                    <div className="flex flex-wrap items-center gap-2">
                      <label className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-medium rounded-lg cursor-pointer inline-flex items-center gap-1.5">
                        <Upload className="w-3.5 h-3.5" />
                        <span>{qrUploading ? 'Uploading QR...' : 'Upload QR Image'}</span>
                        <input
                          type="file"
                          accept="image/png,image/jpeg,image/webp,.png,.jpg,.jpeg,.webp"
                          disabled={qrUploading}
                          onChange={handleQrImageUpload}
                          className="sr-only"
                        />
                      </label>
                      {paymentSettings.qrCodeUrl && (
                        <button
                          type="button"
                          onClick={async () => {
                            setPaymentSettingsMsg('');
                            const prevQr = paymentSettings.qrCodeUrl;
                            const cleared = { ...paymentSettings, qrCodeUrl: '' };
                            setPaymentSettings(cleared);
                            try {
                              await adminSavePaymentSettings({
                                payeeName: cleared.payeeName,
                                upiId: cleared.upiId,
                                bankName: cleared.bankName,
                                accountNumber: cleared.accountNumber,
                                ifscCode: cleared.ifscCode,
                                instructions: cleared.instructions,
                                qrCodeUrl: '',
                              });
                              setPaymentSettingsMsg('Payment QR image cleared back to placeholder gap.');
                            } catch (err) {
                              setPaymentSettings({ ...cleared, qrCodeUrl: prevQr });
                              setPaymentSettingsMsg(
                                err instanceof Error ? err.message : 'Unable to clear QR image.'
                              );
                            }
                          }}
                          className="px-3 py-1.5 border border-white/15 hover:bg-white/5 text-slate-300 text-xs rounded-lg"
                        >
                          Remove QR
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs text-slate-300 mb-1">Payee / Business Name</label>
                    <input
                      type="text"
                      required
                      value={paymentSettings.payeeName}
                      onChange={(e) =>
                        setPaymentSettings({ ...paymentSettings, payeeName: e.target.value })
                      }
                      placeholder="alphorix"
                      className="w-full px-3 py-2 bg-[#060911] border border-white/15 rounded-lg text-sm text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-slate-300 mb-1">UPI ID (GPay / PhonePe / Paytm)</label>
                    <input
                      type="text"
                      required
                      value={paymentSettings.upiId}
                      onChange={(e) =>
                        setPaymentSettings({ ...paymentSettings, upiId: e.target.value })
                      }
                      placeholder="yourname@okaxis"
                      className="w-full px-3 py-2 bg-[#060911] border border-white/15 rounded-lg text-sm text-white font-mono"
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 pt-1">
                  <span className="text-[11px] text-slate-400">
                    Bank account &amp; IFSC fields stay masked unless unlocked for editing.
                  </span>
                  <button
                    type="button"
                    onClick={() => setBankFieldsUnlocked((prev) => !prev)}
                    className="px-2.5 py-1 rounded border border-white/15 hover:bg-white/5 text-[11px] text-slate-200 inline-flex items-center gap-1 shrink-0"
                  >
                    {bankFieldsUnlocked ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                    {bankFieldsUnlocked ? 'Mask Bank Fields' : 'Unlock Bank Fields'}
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs text-slate-300 mb-1">Bank Name (Optional)</label>
                    <input
                      type="text"
                      value={paymentSettings.bankName}
                      onChange={(e) =>
                        setPaymentSettings({ ...paymentSettings, bankName: e.target.value })
                      }
                      placeholder="HDFC / SBI"
                      className="w-full px-3 py-2 bg-[#060911] border border-white/15 rounded-lg text-sm text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-slate-300 mb-1">Account No. (Optional)</label>
                    <input
                      type={bankFieldsUnlocked ? 'text' : 'password'}
                      autoComplete="off"
                      value={paymentSettings.accountNumber}
                      readOnly={!bankFieldsUnlocked}
                      onChange={(e) =>
                        setPaymentSettings({ ...paymentSettings, accountNumber: e.target.value })
                      }
                      className="w-full px-3 py-2 bg-[#060911] border border-white/15 rounded-lg text-sm text-white font-mono read-only:opacity-80"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-slate-300 mb-1">IFSC Code (Optional)</label>
                    <input
                      type={bankFieldsUnlocked ? 'text' : 'password'}
                      autoComplete="off"
                      value={paymentSettings.ifscCode}
                      readOnly={!bankFieldsUnlocked}
                      onChange={(e) =>
                        setPaymentSettings({
                          ...paymentSettings,
                          ifscCode: e.target.value.toUpperCase(),
                        })
                      }
                      className="w-full px-3 py-2 bg-[#060911] border border-white/15 rounded-lg text-sm text-white font-mono uppercase read-only:opacity-80"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs text-slate-300 mb-1">Checkout Payment Instructions</label>
                  <textarea
                    rows={2}
                    value={paymentSettings.instructions}
                    onChange={(e) =>
                      setPaymentSettings({ ...paymentSettings, instructions: e.target.value })
                    }
                    className="w-full px-3 py-2 bg-[#060911] border border-white/15 rounded-lg text-sm text-white"
                  />
                </div>

                {paymentSettingsMsg && (
                  <p className="text-xs text-emerald-400">{paymentSettingsMsg}</p>
                )}

                <button
                  type="submit"
                  disabled={savingPaymentSettings}
                  className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-medium rounded-lg"
                >
                  {savingPaymentSettings ? 'Saving Payment Details...' : 'Save Payment Details'}
                </button>
              </form>

              <div className="lg:col-span-6 space-y-6">
                {/* Mentorship 10-Slot Capacity & WhatsApp Group Gap */}
                <form
                  onSubmit={handleSaveMentorshipConfig}
                  className="bg-[#0B1222] border border-emerald-500/30 rounded-xl p-5 space-y-4"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h2 className="text-sm font-semibold text-white">
                        Mentorship 10-Slot Intake &amp; WhatsApp Group
                      </h2>
                      <p className="text-xs text-slate-400 mt-0.5">
                        Auto-closes after 10 slots fill. Release the next 10 slots only when you grant permission.
                      </p>
                    </div>
                    <span
                      className={`text-xs font-mono font-semibold ${
                        mentorshipIsClosed ? 'text-red-400' : 'text-emerald-400'
                      }`}
                    >
                      {mentorshipIsClosed ? 'CLOSED' : 'OPEN'}
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-3 text-xs">
                    <div className="p-3 rounded-lg bg-[#080D1A] border border-white/10">
                      <div className="text-slate-400">Active Batch</div>
                      <div className="font-mono text-base font-semibold text-white mt-0.5">
                        Batch #{mentorshipSettings.batchNumber}
                      </div>
                    </div>
                    <div className="p-3 rounded-lg bg-[#080D1A] border border-white/10">
                      <div className="text-slate-400">Filled / Cap</div>
                      <div className="font-mono text-base font-semibold text-emerald-400 mt-0.5 tabular-nums">
                        {mentorshipSettings.filledSlots} / {mentorshipSettings.totalCapacity}
                      </div>
                    </div>
                    <div className="p-3 rounded-lg bg-[#080D1A] border border-white/10">
                      <div className="text-slate-400">Slots Left</div>
                      <div className="font-mono text-base font-semibold text-white mt-0.5 tabular-nums">
                        {Math.max(0, mentorshipSettings.totalCapacity - mentorshipSettings.filledSlots)}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={savingMentorship}
                      onClick={() => void handleLaunchNextBatch()}
                      className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-medium rounded-lg"
                    >
                      Launch Next {mentorshipSettings.batchSlotSize || 10} Slots (Open Batch #{mentorshipSettings.batchNumber + 1})
                    </button>
                    <button
                      type="button"
                      disabled={savingMentorship}
                      onClick={() => void handleToggleMentorshipClose()}
                      className="px-3.5 py-2 border border-white/15 hover:bg-white/5 text-slate-200 text-xs font-medium rounded-lg"
                    >
                      {mentorshipSettings.manuallyClosed ? 'Reopen Intake' : 'Close Intake'}
                    </button>
                  </div>

                  <div>
                    <label className="block text-xs text-slate-300 mb-1">
                      Mentorship WhatsApp Group Link (Shown to Approved Students)
                    </label>
                    <input
                      type="url"
                      value={mentorshipSettings.whatsappGroupLink}
                      onChange={(e) =>
                        setMentorshipSettings({
                          ...mentorshipSettings,
                          whatsappGroupLink: e.target.value,
                        })
                      }
                      placeholder="https://chat.whatsapp.com/... (leave blank to keep gap placeholder)"
                      className="w-full px-3 py-2 bg-[#060911] border border-white/15 rounded-lg text-sm text-white font-mono"
                    />
                  </div>

                  {mentorshipMsg && <p className="text-xs text-emerald-400">{mentorshipMsg}</p>}

                  <button
                    type="submit"
                    disabled={savingMentorship}
                    className="w-full py-2 border border-emerald-500/40 bg-emerald-600/15 hover:bg-emerald-600/25 text-emerald-300 text-xs font-medium rounded-lg"
                  >
                    {savingMentorship ? 'Saving Mentorship Settings...' : 'Save WhatsApp Link & Batch Settings'}
                  </button>
                </form>

                {/* Coupon Creator */}
                <form
                  onSubmit={handleCreateCoupon}
                  className="bg-[#0B1222] border border-white/10 rounded-xl p-5 space-y-3"
                >
                  <h2 className="text-sm font-semibold text-white">Create Discount Coupon</h2>
                  <input
                    type="text"
                    required
                    value={couponCode}
                    onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                    placeholder="Code (e.g. DIWALI25)"
                    className="w-full px-3 py-2 bg-[#060911] border border-white/15 rounded-lg text-sm text-white font-mono uppercase"
                  />
                  <div className="grid grid-cols-3 gap-3">
                    <select
                      value={couponType}
                      onChange={(e) => setCouponType(e.target.value as 'percent' | 'flat')}
                      className="px-3 py-2 bg-[#060911] border border-white/15 rounded-lg text-sm text-white"
                    >
                      <option value="percent">Percent (%)</option>
                      <option value="flat">Flat (INR)</option>
                    </select>
                    <input
                      type="number"
                      min={1}
                      value={couponValue}
                      onChange={(e) => setCouponValue(Number(e.target.value))}
                      className="px-3 py-2 bg-[#060911] border border-white/15 rounded-lg text-sm text-white font-mono"
                    />
                    <input
                      type="number"
                      min={0}
                      value={couponMinOrder}
                      onChange={(e) => setCouponMinOrder(Number(e.target.value))}
                      placeholder="Min INR"
                      className="px-3 py-2 bg-[#060911] border border-white/15 rounded-lg text-sm text-white font-mono"
                    />
                  </div>
                  <input
                    type="text"
                    value={couponDesc}
                    onChange={(e) => setCouponDesc(e.target.value)}
                    placeholder="Short promotional note"
                    className="w-full px-3 py-2 bg-[#060911] border border-white/15 rounded-lg text-sm text-white"
                  />
                  <button
                    type="submit"
                    className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-medium rounded-lg"
                  >
                    Save Coupon
                  </button>
                </form>

                <div className="bg-[#0B1222] border border-white/10 rounded-xl p-5 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="text-sm font-semibold text-white">Active Coupons ({coupons.length})</h2>
                    {couponStatusMsg && (
                      <span className="text-[11px] text-emerald-400">{couponStatusMsg}</span>
                    )}
                  </div>
                  {coupons.length === 0 ? (
                    <p className="text-xs text-slate-400 py-2">
                      No coupons configured yet. Create a coupon code on the left when running a promotion.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {coupons.map((cp) => (
                        <div
                          key={cp.code}
                          className="p-3 rounded-lg bg-[#080D1A] border border-white/10 flex flex-wrap items-center justify-between gap-3 text-xs"
                        >
                          <div className="min-w-0 flex-1">
                            <span className="font-mono font-semibold text-emerald-400">{cp.code}</span>
                            <span className="text-slate-400 ml-2">{cp.description}</span>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              disabled={couponBusyCode === cp.code}
                              onClick={async () => {
                                setCouponBusyCode(cp.code);
                                setCouponStatusMsg('');
                                try {
                                  await adminSaveCoupon({ ...cp, active: !cp.active }, false);
                                  await loadAdminData();
                                  setCouponStatusMsg(
                                    `Coupon ${cp.code} ${!cp.active ? 'enabled' : 'disabled'}.`
                                  );
                                } catch (err) {
                                  setCouponStatusMsg(
                                    err instanceof Error ? err.message : `Unable to update coupon ${cp.code}.`
                                  );
                                } finally {
                                  setCouponBusyCode(null);
                                }
                              }}
                              className="px-2.5 py-1 border border-white/15 rounded text-slate-200 hover:bg-white/5 disabled:opacity-50"
                            >
                              {cp.active ? 'Disable' : 'Enable'}
                            </button>
                            <button
                              type="button"
                              disabled={couponBusyCode === cp.code}
                              onClick={() => void handleDeleteCoupon(cp.code)}
                              aria-label={`Remove coupon ${cp.code}`}
                              className="px-2.5 py-1 border border-red-500/30 bg-red-500/10 hover:bg-red-500/20 rounded text-red-300 inline-flex items-center gap-1 disabled:opacity-50"
                            >
                              <Trash2 className="w-3 h-3" />
                              <span>Remove</span>
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* 3. Active Payment Ledger (Rejected records live in Trash above) */}
            <div className="border border-white/10 rounded-xl bg-[#0B1222] overflow-x-auto">
              <div className="px-5 py-3.5 border-b border-white/10 flex items-center justify-between gap-2">
                <span className="text-sm font-semibold text-white">
                  Active Payment Ledger ({visibleLedgerOrders.length})
                </span>
                <span className="text-xs text-slate-400">
                  Rejected records appear in the Rejected / Trash panel above
                </span>
              </div>
              {visibleLedgerOrders.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-400">
                  {paymentSearch
                    ? `No active ledger records match "${paymentSearch}".`
                    : 'No active payments recorded yet.'}
                </div>
              ) : (
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-white/10 text-slate-400">
                      <th className="py-3 px-4 font-medium">Receipt</th>
                      <th className="py-3 px-4 font-medium">Student</th>
                      <th className="py-3 px-4 font-medium">Plan</th>
                      <th className="py-3 px-4 font-medium">Student UPI ID / UTR</th>
                      <th className="py-3 px-4 font-medium text-right">Total</th>
                      <th className="py-3 px-4 font-medium">Status</th>
                      <th className="py-3 px-4 font-medium text-right">Video Access</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/10">
                    {visibleLedgerOrders.map((o) => {
                      const isPaid = o.status === 'paid';
                      const isPending = o.status === 'pending';
                      const revealed = isRowRevealed(`led_${o.orderId}`);
                      return (
                        <tr key={o.orderId} className="hover:bg-white/[0.02]">
                          <td className="py-3 px-4 font-mono text-slate-200">{o.receiptNumber}</td>
                          <td className="py-3 px-4 text-slate-300">
                            <div>{o.userName}</div>
                            <div className="text-[11px] text-slate-400">
                              {revealed ? o.userEmail : maskEmail(o.userEmail)}
                            </div>
                          </td>
                          <td className="py-3 px-4 text-white">{o.courseTitle}</td>
                          <td className="py-3 px-4 font-mono text-slate-300">
                            <div className="flex items-start justify-between gap-2">
                              <div>
                                {o.payerUpiId && (
                                  <div className="text-emerald-300">
                                    {revealed ? o.payerUpiId : maskUpiId(o.payerUpiId)}
                                  </div>
                                )}
                                <div className="text-[11px] text-slate-400">
                                  {o.gatewayPaymentId
                                    ? revealed
                                      ? o.gatewayPaymentId
                                      : maskUtr(o.gatewayPaymentId)
                                    : '—'}
                                </div>
                              </div>
                              {privacyMasked && (
                                <button
                                  type="button"
                                  onClick={() => toggleRowReveal(`led_${o.orderId}`)}
                                  className="px-1.5 py-0.5 rounded border border-white/15 hover:bg-white/5 text-[10px] text-slate-300 inline-flex items-center gap-1 shrink-0"
                                >
                                  {revealed ? <EyeOff className="w-2.5 h-2.5" /> : <Eye className="w-2.5 h-2.5" />}
                                  {revealed ? 'Hide' : 'Show'}
                                </button>
                              )}
                            </div>
                          </td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums text-white">
                            {formatInr(o.totalInr)}
                          </td>
                          <td className="py-3 px-4">
                            <span
                              className={`font-medium ${
                                isPaid
                                  ? 'text-emerald-400'
                                  : isPending
                                    ? 'text-amber-300'
                                    : 'text-red-400'
                              }`}
                            >
                              {isPaid
                                ? 'Confirmed'
                                : isPending
                                  ? 'Waiting Confirmation'
                                  : 'Reversed'}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-right">
                            <button
                              type="button"
                              disabled={busyOrderId === o.orderId}
                              onClick={() =>
                                void handlePaymentDecision(o, isPaid ? 'reject' : 'approve')
                              }
                              className={`px-2.5 py-1 rounded text-[11px] font-medium border ${
                                isPaid
                                  ? 'border-red-500/30 text-red-300 hover:bg-red-500/10'
                                  : 'border-emerald-500/40 text-emerald-300 hover:bg-emerald-600/20'
                              }`}
                            >
                              {isPaid ? 'Move to Trash / Revoke' : 'Give Access'}
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        )}

        {activeTab === 'leads' && (
          <div className="space-y-8">
            <div className="border-b border-white/10 pb-5 flex flex-wrap items-end justify-between gap-4">
              <div>
                <div className="text-xs text-slate-400">Admin / Two-Way Student Desk</div>
                <h1 className="font-display text-2xl font-semibold text-white mt-0.5">
                  Student Messages & Consultation Leads
                </h1>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPrivacyMasked((prev) => !prev)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium border inline-flex items-center gap-1.5 shrink-0 ${
                    privacyMasked
                      ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-300'
                      : 'border-amber-500/35 bg-amber-500/10 text-amber-300'
                  }`}
                >
                  {privacyMasked ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                  {privacyMasked ? 'Privacy Masked' : 'Revealed'}
                </button>
                {(
                  [
                    { id: 'all', label: `All (${supportMessages.length})` },
                    { id: 'new', label: `Needs Reply (${unreadSupportCount})` },
                    {
                      id: 'replied',
                      label: `Replied (${supportMessages.filter((m) => m.status === 'replied').length})`,
                    },
                    {
                      id: 'resolved',
                      label: `Resolved (${supportMessages.filter((m) => m.status === 'resolved').length})`,
                    },
                  ] as const
                ).map((pill) => (
                  <button
                    key={pill.id}
                    type="button"
                    onClick={() => setMsgFilter(pill.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap shrink-0 ${
                      msgFilter === pill.id
                        ? 'bg-emerald-600/20 text-emerald-300 border-emerald-500/40'
                        : 'bg-[#0B1222] text-slate-300 border-white/10 hover:bg-white/5'
                    }`}
                  >
                    {pill.label}
                  </button>
                ))}
              </div>
            </div>

            {msgActionNotice && (
              <div className="p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-200 flex items-center justify-between gap-3">
                <span>{msgActionNotice}</span>
                <button
                  type="button"
                  onClick={() => setMsgActionNotice('')}
                  className="text-emerald-300 hover:text-white shrink-0"
                >
                  Dismiss
                </button>
              </div>
            )}

            {/* Student Direct Messages Inbox */}
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-semibold text-white">
                  Student Portal Direct Messages ({filteredSupportMessages.length})
                </h2>
                <span className="text-xs text-slate-400">
                  Replies appear inside the student’s portal inbox immediately.
                </span>
              </div>

              {filteredSupportMessages.length === 0 ? (
                <div className="p-6 rounded-xl border border-white/10 bg-[#0B1222] text-xs text-slate-400">
                  No student messages match this filter yet.
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-4">
                  {filteredSupportMessages.map((msg) => {
                    const draft = replyDrafts[msg.id] ?? msg.adminReply ?? '';
                    const isBusy = msgBusyId === msg.id;
                    const courseTitle =
                      courses.find((c) => c.id === msg.courseId)?.title || msg.courseId;

                    return (
                      <div
                        key={msg.id}
                        className="p-5 rounded-xl border border-white/10 bg-[#0B1222] space-y-4"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-sm font-semibold text-white">{msg.subject}</span>
                              <span
                                className={`text-[11px] font-medium px-2 py-0.5 rounded border ${
                                  msg.status === 'new'
                                    ? 'bg-amber-500/15 text-amber-300 border-amber-500/30'
                                    : msg.status === 'replied'
                                      ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                                      : 'bg-slate-500/15 text-slate-300 border-white/15'
                                }`}
                              >
                                {msg.status === 'new'
                                  ? 'Needs Reply'
                                  : msg.status === 'replied'
                                    ? 'Replied'
                                    : 'Resolved'}
                              </span>
                              <span className="text-[11px] text-emerald-300">{msg.topic}</span>
                              {courseTitle && (
                                <span className="text-[11px] text-slate-400">· {courseTitle}</span>
                              )}
                            </div>

                            <div className="text-xs text-slate-400 flex flex-wrap items-center gap-x-3 gap-y-1">
                              <span className="text-slate-200 font-medium">{msg.userName}</span>
                              <span>
                                {isRowRevealed(`msg_${msg.id}`) ? msg.userEmail : maskEmail(msg.userEmail)}
                              </span>
                              {msg.phone && (
                                <span className="font-mono text-slate-300">
                                  {msg.countryCode} {isRowRevealed(`msg_${msg.id}`) ? msg.phone : maskPhone(msg.phone)}
                                </span>
                              )}
                              {privacyMasked && (
                                <button
                                  type="button"
                                  onClick={() => toggleRowReveal(`msg_${msg.id}`)}
                                  className="px-1.5 py-0.5 rounded border border-white/15 hover:bg-white/5 text-[10px] text-slate-300 inline-flex items-center gap-1"
                                >
                                  {isRowRevealed(`msg_${msg.id}`) ? (
                                    <>
                                      <EyeOff className="w-2.5 h-2.5" />
                                      Hide
                                    </>
                                  ) : (
                                    <>
                                      <Eye className="w-2.5 h-2.5" />
                                      Show
                                    </>
                                  )}
                                </button>
                              )}
                              <span>{formatDateIndia(msg.createdAt)}</span>
                            </div>
                          </div>

                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleDeleteSupportMessage(msg.id)}
                            className="p-1.5 rounded-lg border border-white/10 text-slate-400 hover:text-red-300 hover:border-red-500/40 transition-colors disabled:opacity-50"
                            title="Delete message thread"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        <div className="p-3.5 rounded-lg bg-[#060911] border border-white/10 text-xs text-slate-200 leading-relaxed whitespace-pre-wrap">
                          {msg.message}
                        </div>

                        <div className="space-y-2">
                          <label className="block text-[11px] font-medium text-slate-400">
                            Admin Reply {msg.repliedAt ? `(Last updated ${formatDateIndia(msg.repliedAt)})` : ''}
                          </label>
                          <textarea
                            rows={2}
                            maxLength={1500}
                            value={draft}
                            onChange={(e) =>
                              setReplyDrafts((prev) => ({ ...prev, [msg.id]: e.target.value }))
                            }
                            placeholder="Write your response to the student..."
                            className="w-full px-3.5 py-2.5 rounded-lg bg-[#060911] border border-white/15 focus:border-emerald-500/50 focus:outline-none text-xs text-white placeholder:text-slate-500"
                          />
                          <div className="flex flex-wrap items-center justify-end gap-2">
                            {msg.status !== 'resolved' && (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => handleReplySupportMessage(msg, 'resolved')}
                                className="px-3 py-1.5 rounded-lg border border-white/15 hover:bg-white/5 text-xs font-medium text-slate-200 transition-colors disabled:opacity-50"
                              >
                                Mark Resolved
                              </button>
                            )}
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleReplySupportMessage(msg, 'replied')}
                              className="px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-white inline-flex items-center gap-1.5 transition-colors disabled:opacity-50"
                            >
                              <Send className="w-3.5 h-3.5" />
                              {isBusy ? 'Saving...' : msg.adminReply ? 'Update Reply' : 'Send Reply'}
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Public Consultation Leads Table */}
            <div className="space-y-3 pt-4 border-t border-white/10">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-semibold text-white">
                  Visitor Consultation Leads ({leads.length})
                </h2>
                <span className="text-xs text-slate-400">
                  Submitted via the public Contact Desk before sign-in
                </span>
              </div>

              <div className="border border-white/10 rounded-xl bg-[#0B1222] overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-white/10 text-slate-400">
                      <th className="py-3 px-4 font-medium">Name</th>
                      <th className="py-3 px-4 font-medium">Contact</th>
                      <th className="py-3 px-4 font-medium">Track</th>
                      <th className="py-3 px-4 font-medium">Message</th>
                      <th className="py-3 px-4 font-medium">Date</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/10">
                    {leads.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="py-6 px-4 text-center text-slate-400">
                          No public visitor leads submitted yet.
                        </td>
                      </tr>
                    ) : (
                      leads.map((l) => {
                        const revealed = isRowRevealed(`lead_${l.id || l.email}`);
                        return (
                          <tr key={l.id} className="hover:bg-white/[0.02]">
                            <td className="py-3 px-4 font-medium text-white">{l.name}</td>
                            <td className="py-3 px-4 text-slate-300">
                              <div className="flex items-center gap-2">
                                <span>{revealed ? l.email : maskEmail(l.email)}</span>
                                {privacyMasked && (
                                  <button
                                    type="button"
                                    onClick={() => toggleRowReveal(`lead_${l.id || l.email}`)}
                                    className="px-1.5 py-0.5 rounded border border-white/15 hover:bg-white/5 text-[10px] text-slate-300 inline-flex items-center gap-1"
                                  >
                                    {revealed ? <EyeOff className="w-2.5 h-2.5" /> : <Eye className="w-2.5 h-2.5" />}
                                    {revealed ? 'Hide' : 'Show'}
                                  </button>
                                )}
                              </div>
                              <div className="text-slate-500 font-mono">
                                {l.phone ? (revealed ? l.phone : maskPhone(l.phone)) : '—'}
                              </div>
                            </td>
                            <td className="py-3 px-4 text-emerald-400">{l.topic}</td>
                            <td className="py-3 px-4 text-slate-300 max-w-xs">{l.message || '—'}</td>
                            <td className="py-3 px-4 text-slate-400">{formatDateIndia(l.createdAt)}</td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

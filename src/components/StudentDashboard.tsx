import React from 'react';
import {
  AlertCircle,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  Circle,
  Clock,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  FileText,
  LogOut,
  Mail,
  MessageSquare,
  Receipt,
  RefreshCw,
  User as UserIcon,
  Video,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import {
  CONTACT_EMAIL,
  COUNTRY_CODE_OPTIONS,
  DEFAULT_MENTORSHIP_SETTINGS,
  INSTAGRAM_HANDLE,
  INSTAGRAM_URL,
  STARTER_COMPLETE_BUNDLE_COURSE,
} from '../data/catalogBaseline';
import {
  fetchCourseLessons,
  fetchStudentJournalEntries,
  fetchStudentSupportMessages,
  toggleLessonProgress,
  updateStudentProfile,
} from '../services/academyService';
import type {
  CertificateRecord,
  Course,
  Enrollment,
  Lesson,
  MentorshipSettings,
  OrderRecord,
  SupportMessage,
  TradingJournalEntry,
  UserProfile,
} from '../types/academy';
import {
  downloadTextFile,
  formatDateIndia,
  formatInr,
  maskEmail,
  maskUtr,
} from '../utils/formatters';
import { getSafeHttpsUrl, getSafeMediaSource } from '../utils/mediaSource';
import { CourseArtwork } from './CourseArtwork';
import { StudentMessagesPanel } from './StudentMessagesPanel';
import { TradingJournalPanel } from './TradingJournalPanel';

export type StudentTab = 'courses' | 'journal' | 'messages' | 'bills' | 'orders' | 'profile';

interface StudentDashboardProps {
  user: User;
  profile: UserProfile | null;
  courses: Course[];
  enrollments: Enrollment[];
  orders: OrderRecord[];
  certificates: CertificateRecord[];
  mentorshipSettings?: MentorshipSettings;
  isAdmin?: boolean;
  onOpenAdmin?: () => void;
  initialCourseId?: string | null;
  initialTab?: StudentTab;
  onRefreshData: () => Promise<void>;
  onBrowseCatalog: () => void;
  onSignOut: () => Promise<void>;
}

export const StudentDashboard: React.FC<StudentDashboardProps> = ({
  user,
  profile,
  courses,
  enrollments,
  orders,
  certificates,
  mentorshipSettings = DEFAULT_MENTORSHIP_SETTINGS,
  isAdmin = false,
  onOpenAdmin,
  initialCourseId,
  initialTab = 'courses',
  onRefreshData,
  onBrowseCatalog,
  onSignOut,
}) => {
  const [activeTab, setActiveTab] = React.useState<StudentTab>(initialTab);
  const [supportMessages, setSupportMessages] = React.useState<SupportMessage[]>([]);
  const [journalEntries, setJournalEntries] = React.useState<TradingJournalEntry[]>([]);
  const [loadingJournal, setLoadingJournal] = React.useState(true);
  const [activeCourseId, setActiveCourseId] = React.useState<string | null>(
    initialCourseId || enrollments[0]?.courseId || null
  );
  const [lessons, setLessons] = React.useState<Lesson[]>([]);
  const [activeLessonId, setActiveLessonId] = React.useState<string | null>(null);
  const [loadingLessons, setLoadingLessons] = React.useState(false);
  const [lessonBusy, setLessonBusy] = React.useState(false);
  const [lessonError, setLessonError] = React.useState('');
  const [revealedPendingUtr, setRevealedPendingUtr] = React.useState(false);

  // Profile form
  const [displayName, setDisplayName] = React.useState(profile?.displayName || user.displayName || '');
  const [countryCode, setCountryCode] = React.useState(profile?.countryCode || '+91');
  const [phone, setPhone] = React.useState(profile?.phone || '');
  const [city, setCity] = React.useState(profile?.city || '');
  const [address, setAddress] = React.useState(profile?.address || '');
  const [experienceLevel, setExperienceLevel] = React.useState<'Beginner' | 'Intermediate' | 'Advanced'>(
    profile?.experienceLevel || 'Beginner'
  );
  const [profileSaved, setProfileSaved] = React.useState(false);
  const [profileError, setProfileError] = React.useState('');
  const [profileBusy, setProfileBusy] = React.useState(false);

  React.useEffect(() => {
    if (profile) {
      setDisplayName(profile.displayName);
      setCountryCode(profile.countryCode || '+91');
      setPhone(profile.phone);
      setCity(profile.city);
      setAddress(profile.address || '');
      setExperienceLevel(profile.experienceLevel);
    }
  }, [profile]);

  React.useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  const loadJournalEntries = React.useCallback(async () => {
    setLoadingJournal(true);
    try {
      const list = await fetchStudentJournalEntries(user.uid);
      setJournalEntries(list);
    } catch {
      // Non-fatal fallback
    } finally {
      setLoadingJournal(false);
    }
  }, [user.uid]);

  React.useEffect(() => {
    let active = true;
    fetchStudentSupportMessages(user.uid)
      .then((list) => {
        if (active) setSupportMessages(list);
      })
      .catch(() => {
        // Non-fatal fallback
      });
    void loadJournalEntries();
    return () => {
      active = false;
    };
  }, [user.uid, loadJournalEntries]);

  React.useEffect(() => {
    if (initialCourseId) {
      setActiveCourseId(initialCourseId);
      setActiveTab('courses');
    } else if (!activeCourseId && enrollments.length > 0) {
      setActiveCourseId(enrollments[0].courseId);
    }
  }, [initialCourseId, enrollments, activeCourseId]);

  const allCatalogCourses = React.useMemo(
    () =>
      courses.some((c) => c.id === STARTER_COMPLETE_BUNDLE_COURSE.id)
        ? courses
        : [...courses, STARTER_COMPLETE_BUNDLE_COURSE],
    [courses]
  );

  const activeEnrollment = enrollments.find((e) => e.courseId === activeCourseId) || null;
  const activeCourse = allCatalogCourses.find((c) => c.id === activeCourseId) || null;
  const isEnrollmentUnlocked =
    activeEnrollment?.status === 'active' || activeEnrollment?.status === 'completed';

  const hasActiveEnrollment = Boolean(activeEnrollment);

  React.useEffect(() => {
    let mounted = true;
    if (!activeCourseId || !hasActiveEnrollment || !isEnrollmentUnlocked) {
      setLessons([]);
      return;
    }
    setLoadingLessons(true);
    fetchCourseLessons(activeCourseId)
      .then((list) => {
        if (!mounted) return;
        setLessons(list);
        setActiveLessonId(list[0]?.id || null);
      })
      .finally(() => {
        if (mounted) setLoadingLessons(false);
      });
    return () => {
      mounted = false;
    };
  }, [activeCourseId, hasActiveEnrollment, isEnrollmentUnlocked]);

  const activeLesson = lessons.find((l) => l.id === activeLessonId) || lessons[0] || null;
  const mediaSource = activeLesson ? getSafeMediaSource(activeLesson.videoUrl) : null;

  const handleToggleComplete = async (lessonId: string) => {
    if (!activeEnrollment || !activeCourse) return;
    setLessonError('');
    setLessonBusy(true);
    try {
      await toggleLessonProgress({
        enrollment: activeEnrollment,
        lessonId,
        totalLessons: Math.max(lessons.length, 1),
        studentName: profile?.displayName || user.displayName || 'Student',
        instructorName: activeCourse.instructorName,
      });
      await onRefreshData();
    } catch (err) {
      setLessonError(err instanceof Error ? err.message : 'Unable to update lesson progress.');
    } finally {
      setLessonBusy(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileError('');
    setProfileSaved(false);
    if (displayName.trim().length < 2) {
      setProfileError('Please enter your full name (at least 2 characters).');
      return;
    }
    if (phone.replace(/\D/g, '').length < 7) {
      setProfileError('Please enter a valid phone number.');
      return;
    }
    if (city.trim().length < 2) {
      setProfileError('Please enter your city (at least 2 characters).');
      return;
    }
    if (address.trim().length < 8) {
      setProfileError('Please enter your complete address (at least 8 characters).');
      return;
    }
    setProfileBusy(true);
    try {
      await updateStudentProfile(user.uid, {
        displayName,
        countryCode,
        phone,
        city,
        address,
        experienceLevel,
      });
      await onRefreshData();
      setProfileSaved(true);
    } catch (err) {
      setProfileError(err instanceof Error ? err.message : 'Unable to update student profile.');
    } finally {
      setProfileBusy(false);
    }
  };

  const handleDownloadMentorshipBill = (
    bill: {
      billId: string;
      studentName: string;
      studentEmail: string;
      courseTitle: string;
      amountInr: number;
      receiptNumber: string;
      issuedAt: unknown;
    }
  ) => {
    const escapeXml = (val: string): string =>
      val
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&apos;');
    const cleanBillId = escapeXml(bill.billId);
    const cleanName = escapeXml(bill.studentName);
    const cleanEmail = escapeXml(maskEmail(bill.studentEmail));
    const cleanCourse = escapeXml(bill.courseTitle);
    const cleanDate = escapeXml(formatDateIndia(bill.issuedAt));
    const cleanReceipt = escapeXml(bill.receiptNumber);

    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1100" height="760" viewBox="0 0 1100 760">
      <rect width="1100" height="760" fill="#060911"/>
      <rect x="36" y="36" width="1028" height="688" fill="#0B1222" stroke="#10B981" stroke-width="2"/>
      <text x="80" y="110" fill="#10B981" font-family="sans-serif" font-size="16" font-weight="600" letter-spacing="2">ALPHORIX TRADING ACADEMY</text>
      <text x="80" y="165" fill="#FFFFFF" font-family="sans-serif" font-size="38" font-weight="700">OFFICIAL MENTORSHIP BILL</text>
      <text x="80" y="205" fill="#94A3B8" font-family="sans-serif" font-size="16">Stage 3 · Direct Mentorship Enrollment Invoice</text>
      <line x1="80" y1="235" x2="1020" y2="235" stroke="rgba(255,255,255,0.14)" stroke-width="1"/>
      <text x="80" y="285" fill="#94A3B8" font-family="sans-serif" font-size="15">BILL NUMBER</text>
      <text x="80" y="315" fill="#FFFFFF" font-family="monospace" font-size="22">${cleanBillId}</text>
      <text x="580" y="285" fill="#94A3B8" font-family="sans-serif" font-size="15">ISSUED DATE</text>
      <text x="580" y="315" fill="#FFFFFF" font-family="sans-serif" font-size="22">${cleanDate}</text>
      <text x="80" y="375" fill="#94A3B8" font-family="sans-serif" font-size="15">BILLED TO</text>
      <text x="80" y="408" fill="#FFFFFF" font-family="sans-serif" font-size="24" font-weight="600">${cleanName}</text>
      <text x="80" y="438" fill="#CBD5E1" font-family="monospace" font-size="16">${cleanEmail}</text>
      <rect x="80" y="475" width="940" height="110" rx="8" fill="#080D1A" stroke="rgba(255,255,255,0.12)"/>
      <text x="110" y="518" fill="#94A3B8" font-family="sans-serif" font-size="15">DESCRIPTION</text>
      <text x="760" y="518" fill="#94A3B8" font-family="sans-serif" font-size="15">AMOUNT (INR)</text>
      <text x="110" y="555" fill="#FFFFFF" font-family="sans-serif" font-size="22" font-weight="600">${cleanCourse} — Stage 3</text>
      <text x="760" y="555" fill="#10B981" font-family="monospace" font-size="24" font-weight="700">INR ${bill.amountInr.toLocaleString('en-IN')}</text>
      <text x="80" y="645" fill="#10B981" font-family="sans-serif" font-size="18" font-weight="600">STATUS: PAID &amp; VERIFIED</text>
      <text x="80" y="675" fill="#64748B" font-family="sans-serif" font-size="14">Receipt Ref: ${cleanReceipt} · Contact: ${escapeXml(CONTACT_EMAIL)} · ${escapeXml(INSTAGRAM_HANDLE)}</text>
    </svg>`;
    downloadTextFile(`${bill.billId}_mentorship_bill.svg`, svg, 'image/svg+xml;charset=utf-8');
  };

  const handleDownloadOrderReceipt = (order: OrderRecord) => {
    const content = [
      'ALPHORIX TRADING ACADEMY - PAYMENT BILL / RECEIPT',
      '--------------------------------------------------',
      `Receipt Number   : ${order.receiptNumber}`,
      `Order ID         : ${order.orderId}`,
      `Transaction Ref  : ${maskUtr(order.gatewayPaymentId)}`,
      `Student          : ${order.userName} (${maskEmail(order.userEmail)})`,
      `Stage            : ${order.courseTitle}`,
      `Payment Method   : ${order.paymentMethod}`,
      `Stage Fee        : Rs. ${order.subtotalInr.toLocaleString('en-IN')}`,
      `Discount         : -Rs. ${order.discountInr.toLocaleString('en-IN')} ${order.couponCode ? `(${order.couponCode})` : ''}`,
      `Total Paid       : Rs. ${order.totalInr.toLocaleString('en-IN')}`,
      `Status           : ${order.status.toUpperCase()}`,
      `Date             : ${formatDateIndia(order.createdAt)}`,
      `Contact          : ${CONTACT_EMAIL} | ${INSTAGRAM_HANDLE}`,
    ].join('\n');
    downloadTextFile(`${order.receiptNumber}_bill.txt`, content);
  };

  const mentorshipOrders = orders.filter(
    (o) => o.courseId === 'mentorship' && o.status === 'paid'
  );
  const mentorshipCertDocs = certificates.filter(
    (c) => c.courseId === 'mentorship'
  );

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-[#060911] flex flex-col lg:flex-row">
      {/* Sidebar */}
      <aside className="w-full lg:w-64 shrink-0 bg-[#080D1A] border-b lg:border-b-0 lg:border-r border-white/10 p-5 flex flex-col justify-between gap-6">
        <div className="space-y-6">
          <div className="space-y-1">
            <div className="text-xs text-emerald-400 font-medium">Student Learning Portal</div>
            <div className="text-sm font-semibold text-white truncate">
              {profile?.displayName || user.displayName || user.email}
            </div>
            <div className="text-xs text-slate-400 truncate">{user.email}</div>
          </div>

          <nav className="flex lg:flex-col gap-1 overflow-x-auto pb-1 lg:pb-0">
            {(
              [
                { id: 'courses', label: 'My Stages', Icon: BookOpen, count: enrollments.length },
                { id: 'journal', label: 'Trading Journal', Icon: CalendarDays, count: journalEntries.length },
                { id: 'messages', label: 'Message Admin', Icon: MessageSquare, count: supportMessages.length },
                { id: 'bills', label: 'Mentorship Bill', Icon: FileText, count: Math.max(mentorshipOrders.length, mentorshipCertDocs.length) },
                { id: 'orders', label: 'Orders & Bills', Icon: Receipt, count: orders.length },
                { id: 'profile', label: 'Account Settings', Icon: UserIcon },
              ] as Array<{
                id: StudentTab;
                label: string;
                Icon: React.ComponentType<{ className?: string }>;
                count?: number;
              }>
            ).map(({ id, label, Icon, count }) => (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                className={`px-3.5 py-2.5 rounded-lg text-xs font-medium flex items-center justify-between gap-3 transition-colors whitespace-nowrap shrink-0 ${
                  activeTab === id
                    ? 'bg-emerald-600/15 text-emerald-300 border border-emerald-500/30'
                    : 'text-slate-300 hover:bg-white/5 border border-transparent'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon className="w-4 h-4" />
                  <span>{label}</span>
                </span>
                {typeof count === 'number' && (
                  <span className="font-mono tabular-nums text-[11px] text-slate-400">{count}</span>
                )}
              </button>
            ))}
          </nav>
        </div>

        <div className="space-y-2">
          {isAdmin && onOpenAdmin && (
            <button
              type="button"
              onClick={onOpenAdmin}
              className="w-full px-3.5 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-medium text-white flex items-center justify-center gap-2 transition-colors"
            >
              Open Admin Console
            </button>
          )}
          <button
            type="button"
            onClick={() => void onSignOut()}
            className="w-full px-3.5 py-2.5 rounded-lg border border-white/10 text-xs font-medium text-slate-300 hover:text-white hover:bg-white/5 flex items-center justify-center gap-2 transition-colors"
          >
            <LogOut className="w-4 h-4" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 p-5 sm:p-8 max-w-6xl space-y-8">
        {activeTab === 'courses' && (
          <div className="space-y-8">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-white/10 pb-5">
              <div>
                <div className="text-xs text-slate-400">Student Portal / My Stages</div>
                <h1 className="font-display text-2xl font-semibold text-white mt-0.5">
                  Enrolled Learning Stages
                </h1>
              </div>
              <button
                type="button"
                onClick={onBrowseCatalog}
                className="px-4 py-2 text-xs font-medium border border-white/15 hover:bg-white/5 text-white rounded-lg whitespace-nowrap shrink-0"
              >
                Explore All 3 Stages
              </button>
            </div>

            {enrollments.length === 0 ? (
              <div className="border border-white/10 rounded-xl bg-[#0B1222] p-10 text-center space-y-4">
                <h2 className="font-display text-lg font-semibold text-white">
                  You have not enrolled in a stage yet
                </h2>
                <p className="text-sm text-slate-400 max-w-md mx-auto">
                  Explore our 3 structured trading stages (Starter, Complete Course, and Mentorship) to review lesson content and begin when ready.
                </p>
                <div className="flex flex-wrap items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={onBrowseCatalog}
                    className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-medium rounded-lg"
                  >
                    Explore 3 Stages
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('journal')}
                    className="px-5 py-2.5 border border-white/15 hover:bg-white/5 text-white text-sm font-medium rounded-lg inline-flex items-center gap-2"
                  >
                    <CalendarDays className="w-4 h-4 text-emerald-400" />
                    Open Trading Journal
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-8">
                {/* Enrolled Courses Selector */}
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {enrollments.map((enr) => {
                    const c = allCatalogCourses.find((item) => item.id === enr.courseId);
                    const isSelected = enr.courseId === activeCourseId;
                    return (
                      <button
                        key={enr.enrollmentId}
                        type="button"
                        onClick={() => setActiveCourseId(enr.courseId)}
                        className={`text-left rounded-xl border p-4 transition-colors space-y-3 ${
                          isSelected
                            ? 'bg-[#0D172B] border-emerald-500/60'
                            : 'bg-[#0B1222] border-white/10 hover:border-white/25'
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <div className="w-16 h-12 rounded-md overflow-hidden shrink-0 border border-white/10">
                            <CourseArtwork
                              thumbnailUrl={c?.thumbnailUrl}
                              svgMotif={c?.svgMotif}
                              title={enr.courseTitle}
                            />
                          </div>
                          <div className="min-w-0">
                            <div className="text-sm font-semibold text-white truncate">
                              {enr.courseTitle}
                            </div>
                            <div className="text-xs text-slate-400 mt-0.5">
                              {enr.status === 'pending' ? (
                                <span className="text-amber-400">Waiting for Confirmation</span>
                              ) : enr.status === 'revoked' ? (
                                <span className="text-red-400">Verification Required</span>
                              ) : (
                                <>
                                  {enr.status === 'completed' ? 'Completed' : 'Unlocked'} ·{' '}
                                  <span className="font-mono tabular-nums text-emerald-400">
                                    {enr.progressPercent}%
                                  </span>
                                </>
                              )}
                            </div>
                          </div>
                        </div>
                        <div className="w-full h-1.5 bg-[#060911] rounded-full overflow-hidden">
                          <div
                            className={`h-full transition-all ${
                              enr.status === 'pending'
                                ? 'bg-amber-500/70'
                                : enr.status === 'revoked'
                                ? 'bg-red-500/60'
                                : 'bg-emerald-500'
                            }`}
                            style={{
                              width: `${enr.status === 'pending' ? 100 : enr.progressPercent}%`,
                            }}
                          />
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Protected Lesson Player or Pending Confirmation Gate */}
                {activeEnrollment && activeCourse && activeEnrollment.status === 'pending' && (
                  <div className="border border-amber-500/35 rounded-xl bg-[#0B1222] p-6 sm:p-10 space-y-5">
                    <div className="flex items-start gap-3.5">
                      <Clock className="w-6 h-6 text-amber-400 shrink-0 mt-0.5" />
                      <div className="space-y-2">
                        <div className="text-xs font-medium text-amber-400">
                          Payment Confirmation Pending
                        </div>
                        <h2 className="font-display text-xl font-semibold text-white">
                          {activeCourse.title} — Waiting for Admin Verification
                        </h2>
                        <p className="text-sm text-slate-300 leading-relaxed max-w-2xl">
                          We received your payment reference for this stage. Please wait for confirmation—once the alphorix administrator verifies your transfer, all uploaded stage videos will unlock right here.
                        </p>
                      </div>
                    </div>

                    {(() => {
                      const matchingOrder = orders.find((o) => o.orderId === activeEnrollment.orderId);
                      return matchingOrder ? (
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 p-4 rounded-lg bg-[#080D1A] border border-white/10 text-xs">
                          <div>
                            <div className="text-slate-400">Receipt Number</div>
                            <div className="font-mono text-white mt-0.5">{matchingOrder.receiptNumber}</div>
                          </div>
                          <div>
                            <div className="flex items-center justify-between gap-2 text-slate-400">
                              <span>Submitted UTR / Ref</span>
                              <button
                                type="button"
                                onClick={() => setRevealedPendingUtr((prev) => !prev)}
                                className="inline-flex items-center gap-1 text-[11px] text-slate-300 hover:text-white"
                              >
                                {revealedPendingUtr ? (
                                  <>
                                    <EyeOff className="w-3 h-3" />
                                    Hide
                                  </>
                                ) : (
                                  <>
                                    <Eye className="w-3 h-3" />
                                    Show
                                  </>
                                )}
                              </button>
                            </div>
                            <div className="font-mono text-slate-200 mt-0.5">
                              {revealedPendingUtr
                                ? matchingOrder.gatewayPaymentId
                                : maskUtr(matchingOrder.gatewayPaymentId)}
                            </div>
                          </div>
                          <div>
                            <div className="text-slate-400">Amount Submitted</div>
                            <div className="font-mono text-emerald-400 mt-0.5 tabular-nums">
                              {formatInr(matchingOrder.totalInr)}
                            </div>
                          </div>
                        </div>
                      ) : null;
                    })()}

                    <div className="flex flex-wrap items-center gap-3 pt-1">
                      <button
                        type="button"
                        onClick={() => void onRefreshData()}
                        className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-medium rounded-lg inline-flex items-center gap-2"
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                        Check Approval Status
                      </button>
                      <a
                        href={`mailto:${CONTACT_EMAIL}`}
                        className="px-4 py-2.5 border border-white/15 hover:bg-white/5 text-slate-200 text-xs font-medium rounded-lg inline-flex items-center gap-1.5"
                      >
                        <Mail className="w-3.5 h-3.5 text-emerald-400" />
                        {CONTACT_EMAIL}
                      </a>
                      <a
                        href={INSTAGRAM_URL}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-4 py-2.5 border border-white/15 hover:bg-white/5 text-slate-200 text-xs font-medium rounded-lg"
                      >
                        Instagram · {INSTAGRAM_HANDLE}
                      </a>
                    </div>
                  </div>
                )}

                {activeEnrollment && activeCourse && activeEnrollment.status === 'revoked' && (
                  <div className="border border-red-500/35 rounded-xl bg-[#0B1222] p-6 sm:p-10 space-y-4">
                    <div className="flex items-start gap-3">
                      <AlertCircle className="w-6 h-6 text-red-400 shrink-0 mt-0.5" />
                      <div className="space-y-1.5">
                        <h2 className="font-display text-lg font-semibold text-white">
                          {activeCourse.title} — Payment Could Not Be Verified
                        </h2>
                        <p className="text-sm text-slate-300 leading-relaxed max-w-2xl">
                          We could not match this payment transfer yet. Please email {CONTACT_EMAIL} or message {INSTAGRAM_HANDLE} on Instagram with your payment screenshot and UTR reference.
                        </p>
                      </div>
                    </div>
                  </div>
                )}

                {activeEnrollment &&
                  activeCourse &&
                  isEnrollmentUnlocked &&
                  activeCourse.id === 'mentorship' && (() => {
                    const mentorOrder = orders.find(
                      (o) =>
                        (o.orderId === activeEnrollment.orderId || o.courseId === 'mentorship') &&
                        o.status === 'paid'
                    );
                    const mentorCertDoc =
                      certificates.find(
                        (c) =>
                          c.courseId === 'mentorship' ||
                          c.certificateId === activeEnrollment.certificateId
                      ) || null;
                    const billId =
                      mentorCertDoc?.certificateId ||
                      activeEnrollment.certificateId ||
                      mentorOrder?.receiptNumber ||
                      `BILL-MENTOR-${user.uid.slice(0, 6).toUpperCase()}`;
                    const safeWhatsappUrl = getSafeHttpsUrl(mentorshipSettings.whatsappGroupLink || '');
                    return (
                      <div className="border border-emerald-500/35 rounded-xl bg-[#0B1222] p-5 grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="p-4 rounded-lg bg-[#080D1A] border border-white/10 flex flex-col justify-between gap-3">
                          <div className="space-y-1">
                            <div className="text-[11px] font-medium text-emerald-400 flex items-center gap-1.5">
                              <FileText className="w-3.5 h-3.5" />
                              Official Mentorship Bill
                            </div>
                            <p className="text-xs text-slate-300 leading-relaxed">
                              Bill <span className="font-mono text-white">{billId}</span> for your approved Stage 3 Mentorship slot is ready to download.
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              handleDownloadMentorshipBill({
                                billId,
                                studentName:
                                  mentorOrder?.userName ||
                                  mentorCertDoc?.studentName ||
                                  profile?.displayName ||
                                  user.displayName ||
                                  'Student',
                                studentEmail: mentorOrder?.userEmail || user.email || '',
                                courseTitle: activeCourse.title,
                                amountInr: mentorOrder?.totalInr ?? activeCourse.priceInr,
                                receiptNumber: mentorOrder?.receiptNumber || billId,
                                issuedAt: mentorOrder?.createdAt || mentorCertDoc?.issuedAt,
                              })
                            }
                            className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-medium rounded-lg inline-flex items-center justify-center gap-1.5 self-start"
                          >
                            <Download className="w-3.5 h-3.5" />
                            Download Mentorship Bill (SVG)
                          </button>
                        </div>

                        <div className="p-4 rounded-lg bg-[#080D1A] border border-white/10 flex flex-col justify-between gap-3">
                          <div className="space-y-1">
                            <div className="text-[11px] font-medium text-emerald-400 flex items-center gap-1.5">
                              <MessageSquare className="w-3.5 h-3.5" />
                              Mentorship WhatsApp Group
                            </div>
                            <p className="text-xs text-slate-300 leading-relaxed">
                              {safeWhatsappUrl
                                ? 'Private community group link for approved Mentorship batch students.'
                                : 'WhatsApp Group link space is reserved and will appear here as soon as the admin adds it.'}
                            </p>
                          </div>
                          {safeWhatsappUrl ? (
                            <a
                              href={safeWhatsappUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-medium rounded-lg inline-flex items-center justify-center gap-1.5 self-start"
                            >
                              <span>Join WhatsApp Group</span>
                              <ExternalLink className="w-3.5 h-3.5" />
                            </a>
                          ) : (
                            <div className="px-3.5 py-2 rounded-lg border border-dashed border-white/20 bg-[#060911] text-[11px] text-slate-400 self-start">
                              WhatsApp Group Link Pending (Admin Slot)
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })()}

                {activeEnrollment && activeCourse && isEnrollmentUnlocked && (
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 border border-white/10 rounded-xl bg-[#0B1222] overflow-hidden">
                    <div className="lg:col-span-8 p-6 space-y-6 border-b lg:border-b-0 lg:border-r border-white/10">
                      <div className="flex flex-wrap items-center justify-between gap-4">
                        <div>
                          <div className="text-xs text-emerald-400">
                            {activeLesson?.moduleTitle || activeCourse.category}
                          </div>
                          <h2 className="font-display text-xl font-semibold text-white mt-0.5">
                            {activeLesson?.title || activeCourse.title}
                          </h2>
                        </div>
                        {activeLesson && (
                          <button
                            type="button"
                            disabled={lessonBusy}
                            onClick={() => handleToggleComplete(activeLesson.id)}
                            className={`px-4 py-2 rounded-lg text-xs font-medium flex items-center gap-2 transition-colors ${
                              activeEnrollment.completedLessonIds.includes(activeLesson.id)
                                ? 'bg-emerald-600/20 border border-emerald-500/40 text-emerald-300'
                                : 'bg-emerald-600 hover:bg-emerald-500 text-white'
                            }`}
                          >
                            <CheckCircle2 className="w-4 h-4" />
                            {activeEnrollment.completedLessonIds.includes(activeLesson.id)
                              ? 'Completed'
                              : 'Mark Complete'}
                          </button>
                        )}
                      </div>

                      {lessonError && (
                        <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-xs text-red-300">
                          {lessonError}
                        </div>
                      )}

                      {loadingLessons ? (
                        <div className="h-64 rounded-lg bg-[#080D1A] border border-white/10 animate-pulse" />
                      ) : activeLesson ? (
                        <div className="space-y-4">
                          {/* Uploaded Video Player Only */}
                          {mediaSource?.kind === 'video' ? (
                            <div className="aspect-video rounded-lg overflow-hidden border border-white/10 bg-black">
                              <video
                                key={mediaSource.src}
                                src={mediaSource.src}
                                controls
                                playsInline
                                preload="metadata"
                                controlsList="nodownload"
                                className="w-full h-full object-contain bg-black"
                              />
                            </div>
                          ) : mediaSource?.kind === 'iframe' ? (
                            <div className="aspect-video rounded-lg overflow-hidden border border-white/10 bg-black">
                              <iframe
                                src={mediaSource.src}
                                title={activeLesson.title}
                                className="w-full h-full"
                                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                                allowFullScreen
                              />
                            </div>
                          ) : (
                            <div className="aspect-video rounded-lg border border-dashed border-white/15 bg-[#080D1A] flex flex-col items-center justify-center gap-2 p-6 text-center">
                              <Video className="w-7 h-7 text-emerald-400/80" />
                              <div className="text-sm font-medium text-white">We will upload soon</div>
                              <p className="text-xs text-slate-400 max-w-sm">
                                “Patience and disciplined preparation always precede consistency.”
                              </p>
                            </div>
                          )}
                          <div className="text-xs text-slate-400 font-mono tabular-nums">
                            {activeLesson.durationMinutes} min video lesson
                          </div>
                        </div>
                      ) : (
                        <div className="min-h-[240px] rounded-lg border border-dashed border-white/15 bg-[#080D1A] flex items-center justify-center p-8 text-center">
                          <p className="text-sm text-slate-400 max-w-md">
                            Your access is unlocked. Uploaded stage videos will appear here as soon as alphorix Academy publishes them.
                          </p>
                        </div>
                      )}
                    </div>

                    {/* Lesson List */}
                    <div className="lg:col-span-4 bg-[#080D1A] p-5 space-y-4">
                      <div className="flex items-center justify-between">
                        <h3 className="text-sm font-semibold text-white">Stage Videos</h3>
                        <span className="font-mono text-xs text-emerald-400 tabular-nums">
                          {activeEnrollment.completedLessonIds.length}/{lessons.length}
                        </span>
                      </div>

                      {lessons.length === 0 ? (
                        <div className="p-4 rounded-lg border border-dashed border-white/10 text-xs text-slate-500 text-center">
                          No videos uploaded yet.
                        </div>
                      ) : (
                        <div className="space-y-2">
                          {lessons.map((lesson, idx) => {
                            const done = activeEnrollment.completedLessonIds.includes(lesson.id);
                            const current = activeLesson?.id === lesson.id;
                            return (
                              <button
                                key={lesson.id}
                                type="button"
                                onClick={() => setActiveLessonId(lesson.id)}
                                className={`w-full text-left p-3 rounded-lg border transition-colors flex items-start gap-3 ${
                                  current
                                    ? 'bg-[#0F1930] border-emerald-500/50'
                                    : 'bg-[#0B1222] border-white/5 hover:border-white/20'
                                }`}
                              >
                                {done ? (
                                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                                ) : (
                                  <Circle className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" />
                                )}
                                <div className="min-w-0">
                                  <div className="text-xs font-medium text-white">
                                    {idx + 1}. {lesson.title}
                                  </div>
                                  <div className="text-[11px] text-slate-400 mt-0.5 font-mono tabular-nums">
                                    {lesson.durationMinutes} min
                                  </div>
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {activeTab === 'bills' && (
          <div className="space-y-6">
            <div className="border-b border-white/10 pb-5">
              <div className="text-xs text-slate-400">Student Portal / Mentorship Bill</div>
              <h1 className="font-display text-2xl font-semibold text-white mt-0.5">
                Official Mentorship Bills
              </h1>
            </div>

            {mentorshipOrders.length === 0 && mentorshipCertDocs.length === 0 ? (
              <div className="border border-white/10 rounded-xl bg-[#0B1222] p-10 text-center space-y-2">
                <p className="text-sm text-slate-300">
                  Your official Mentorship Bill appears here once your Stage 3 Mentorship enrollment is approved.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {mentorshipOrders.map((ord) => {
                  const matchedDoc = mentorshipCertDocs.find((c) => c.courseId === 'mentorship');
                  const billId = matchedDoc?.certificateId || ord.receiptNumber;
                  return (
                    <div
                      key={ord.orderId}
                      className="bg-[#0B1222] border border-emerald-500/30 rounded-xl p-6 space-y-4"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-xs text-emerald-400">{billId}</span>
                          <span className="text-[11px] text-emerald-300 font-medium">
                            Paid &amp; Verified
                          </span>
                        </div>
                        <h3 className="font-display text-xl font-semibold text-white">
                          {ord.courseTitle} — Official Bill
                        </h3>
                        <p className="text-xs text-slate-400">
                          Billed to {ord.userName} ({maskEmail(ord.userEmail)}) · {formatDateIndia(ord.createdAt)}
                        </p>
                        <div className="font-mono text-lg font-semibold text-white pt-1 tabular-nums">
                          {formatInr(ord.totalInr)}
                        </div>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            handleDownloadMentorshipBill({
                              billId,
                              studentName: ord.userName,
                              studentEmail: ord.userEmail,
                              courseTitle: ord.courseTitle,
                              amountInr: ord.totalInr,
                              receiptNumber: ord.receiptNumber,
                              issuedAt: ord.createdAt,
                            })
                          }
                          className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-medium rounded-lg inline-flex items-center gap-2"
                        >
                          <Download className="w-3.5 h-3.5" />
                          Download Bill (SVG)
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDownloadOrderReceipt(ord)}
                          className="px-4 py-2 border border-white/15 hover:bg-white/5 text-slate-200 text-xs font-medium rounded-lg inline-flex items-center gap-2"
                        >
                          <Download className="w-3.5 h-3.5" />
                          Text Bill
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {activeTab === 'journal' && (
          <TradingJournalPanel
            userId={user.uid}
            entries={journalEntries}
            loading={loadingJournal}
            onReload={loadJournalEntries}
          />
        )}

        {activeTab === 'messages' && (
          <StudentMessagesPanel
            user={user}
            profile={profile}
            courses={courses}
            messages={supportMessages}
            onMessagesChanged={setSupportMessages}
          />
        )}

        {activeTab === 'orders' && (
          <div className="space-y-6">
            <div className="border-b border-white/10 pb-5">
              <div className="text-xs text-slate-400">Student Portal / Receipts</div>
              <h1 className="font-display text-2xl font-semibold text-white mt-0.5">
                Purchase History & Receipts
              </h1>
            </div>

            {orders.length === 0 ? (
              <div className="border border-white/10 rounded-xl bg-[#0B1222] p-10 text-center text-sm text-slate-400">
                No course purchases recorded on your account yet.
              </div>
            ) : (
              <div className="border border-white/10 rounded-xl bg-[#0B1222] overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-white/10 text-xs text-slate-400">
                      <th className="py-3.5 px-4 font-medium">Receipt</th>
                      <th className="py-3.5 px-4 font-medium">Course</th>
                      <th className="py-3.5 px-4 font-medium">Method</th>
                      <th className="py-3.5 px-4 font-medium text-right">Amount (INR)</th>
                      <th className="py-3.5 px-4 font-medium">Status</th>
                      <th className="py-3.5 px-4 font-medium text-right">Invoice</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/10 text-xs">
                    {orders.map((order) => (
                      <tr key={order.orderId} className="hover:bg-white/[0.02]">
                        <td className="py-3.5 px-4 font-mono text-slate-200">
                          <div>{order.receiptNumber}</div>
                          <div className="text-[11px] text-slate-500">{formatDateIndia(order.createdAt)}</div>
                        </td>
                        <td className="py-3.5 px-4 text-white font-medium">{order.courseTitle}</td>
                        <td className="py-3.5 px-4 text-slate-300">{order.paymentMethod}</td>
                        <td className="py-3.5 px-4 font-mono tabular-nums text-right text-white">
                          {formatInr(order.totalInr)}
                        </td>
                        <td className="py-3.5 px-4">
                          <span
                            className={`text-xs font-medium ${
                              order.status === 'paid'
                                ? 'text-emerald-400'
                                : order.status === 'pending'
                                ? 'text-amber-300'
                                : 'text-red-400'
                            }`}
                          >
                            {order.status === 'paid'
                              ? 'Paid & Verified'
                              : order.status === 'pending'
                              ? 'Waiting Confirmation'
                              : order.status === 'rejected'
                              ? 'Not Verified'
                              : 'Reversed'}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-right">
                          <button
                            type="button"
                            onClick={() => handleDownloadOrderReceipt(order)}
                            className="px-3 py-1.5 border border-white/15 hover:bg-white/5 text-slate-200 rounded-md inline-flex items-center gap-1.5"
                          >
                            <Download className="w-3.5 h-3.5" />
                            Receipt
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {activeTab === 'profile' && (
          <div className="space-y-6 max-w-xl">
            <div className="border-b border-white/10 pb-5">
              <div className="text-xs text-slate-400">Student Portal / Account</div>
              <h1 className="font-display text-2xl font-semibold text-white mt-0.5">
                Student Profile & Registration
              </h1>
            </div>

            <form
              onSubmit={handleSaveProfile}
              className="bg-[#0B1222] border border-white/10 rounded-xl p-6 space-y-4"
            >
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">Full Name</label>
                <input
                  type="text"
                  required
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-[#060911] border border-white/15 rounded-lg text-sm text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">Verified Email</label>
                <input
                  type="email"
                  disabled
                  value={user.email || ''}
                  className="w-full px-3.5 py-2.5 bg-[#060911]/60 border border-white/10 rounded-lg text-sm text-slate-400"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">Country Code</label>
                  <select
                    value={countryCode}
                    onChange={(e) => setCountryCode(e.target.value)}
                    className="w-full px-3 py-2.5 bg-[#060911] border border-white/15 rounded-lg text-sm text-white font-mono"
                  >
                    {COUNTRY_CODE_OPTIONS.map((opt) => (
                      <option key={opt.code} value={opt.code}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">Phone Number</label>
                  <input
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="Enter phone number"
                    className="w-full px-3.5 py-2.5 bg-[#060911] border border-white/15 rounded-lg text-sm text-white font-mono"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  City <span className="text-rose-400">*</span>
                </label>
                <input
                  type="text"
                  required
                  minLength={2}
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="Enter your city"
                  className="w-full px-3.5 py-2.5 bg-[#060911] border border-white/15 rounded-lg text-sm text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Complete Address <span className="text-rose-400">*</span>
                </label>
                <textarea
                  rows={2}
                  required
                  minLength={8}
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="House / Flat No., Street, Locality, State & PIN / Postal Code"
                  className="w-full px-3.5 py-2.5 bg-[#060911] border border-white/15 rounded-lg text-sm text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">Trading Experience</label>
                <select
                  value={experienceLevel}
                  onChange={(e) =>
                    setExperienceLevel(e.target.value as 'Beginner' | 'Intermediate' | 'Advanced')
                  }
                  className="w-full px-3.5 py-2.5 bg-[#060911] border border-white/15 rounded-lg text-sm text-white"
                >
                  <option value="Beginner">Beginner (0–1 Years)</option>
                  <option value="Intermediate">Intermediate (1–3 Years)</option>
                  <option value="Advanced">Advanced (3+ Years Trading)</option>
                </select>
              </div>

              {profileError && (
                <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-xs text-red-300">
                  {profileError}
                </div>
              )}

              {profileSaved && (
                <div className="p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-300">
                  Student profile updated successfully.
                </div>
              )}

              <button
                type="submit"
                disabled={profileBusy}
                className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white text-sm font-medium rounded-lg"
              >
                {profileBusy ? 'Saving...' : 'Save Profile'}
              </button>
            </form>
          </div>
        )}
      </div>
    </div>
  );
};

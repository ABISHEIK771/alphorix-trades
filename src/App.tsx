import React from 'react';
import { onAuthStateChanged, signOut, type User } from 'firebase/auth';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Navbar, type AppView } from './components/Navbar';
import { HomeSections } from './components/HomeSections';
import {
  AboutPage,
  EnrollmentFlowPage,
  StagesExplorePage,
} from './components/ExplorePages';
import { TradingSimulationPage } from './components/TradingSimulationPage';
import { CompareStagesPage } from './components/CompareStagesPage';
import { MentorshipReelModal } from './components/MentorshipReelModal';
import { CourseDetailModal } from './components/CourseDetailModal';
import { CheckoutModal } from './components/CheckoutModal';
import { StudentDashboard, type StudentTab } from './components/StudentDashboard';
import { AdminDashboard } from './components/AdminDashboard';
import { AuthRegistrationModal, type AuthModalMode } from './components/AuthRegistrationModal';
import { Footer } from './components/Footer';
import {
  auth,
  formatFirebaseAuthError,
  getRedirectResult,
  isBootstrapAdminEmail,
  resolveFirebaseUserEmail,
  signInWithGoogleSmart,
} from './firebase';
import {
  checkIsAdmin,
  completeAcademyRegistration,
  ensureAdminMarker,
  ensureUserProfile,
  fetchMentorshipSettings,
  fetchPublishedCourses,
  fetchStudentCertificates,
  fetchStudentEnrollments,
  fetchStudentOrders,
  isStudentProfileComplete,
  type RegistrationFormValues,
} from './services/academyService';
import {
  DEFAULT_MENTORSHIP_SETTINGS,
  STARTER_COMPLETE_BUNDLE_COURSE,
} from './data/catalogBaseline';
import type {
  CertificateRecord,
  Course,
  Enrollment,
  MentorshipSettings,
  OrderRecord,
  UserProfile,
} from './types/academy';

const PENDING_SIGNUP_STORAGE_KEY = 'alphorix_pending_signup';

function resolveInitialView(): AppView {
  try {
    const viewParam = new URLSearchParams(window.location.search).get('view');
    if (
      viewParam === 'stages' ||
      viewParam === 'compare' ||
      viewParam === 'simulator' ||
      viewParam === 'about' ||
      viewParam === 'student'
    ) {
      return viewParam;
    }
  } catch {
    // Fallback to home view
  }
  return 'home';
}

function AcademyApp() {
  const initialRequestedView = React.useMemo(() => resolveInitialView(), []);
  const [authReady, setAuthReady] = React.useState(false);
  const [user, setUser] = React.useState<User | null>(null);
  const [profile, setProfile] = React.useState<UserProfile | null>(null);
  const [isAdmin, setIsAdmin] = React.useState(false);

  const [activeView, setActiveView] = React.useState<AppView>(initialRequestedView);
  const activeViewRef = React.useRef<AppView>(activeView);
  activeViewRef.current = activeView;

  const [selectedStageId, setSelectedStageId] = React.useState<string>('starter');
  const [courses, setCourses] = React.useState<Course[]>([]);
  const [mentorshipSettings, setMentorshipSettings] = React.useState<MentorshipSettings>(
    DEFAULT_MENTORSHIP_SETTINGS
  );
  const [enrollments, setEnrollments] = React.useState<Enrollment[]>([]);
  const [orders, setOrders] = React.useState<OrderRecord[]>([]);
  const [certificates, setCertificates] = React.useState<CertificateRecord[]>([]);

  const [detailCourse, setDetailCourse] = React.useState<Course | null>(null);
  const [enrollCourse, setEnrollCourse] = React.useState<Course | null>(null);
  const [checkoutCourse, setCheckoutCourse] = React.useState<Course | null>(null);
  const [activeLearningCourseId, setActiveLearningCourseId] = React.useState<string | null>(null);
  const [studentInitialTab, setStudentInitialTab] = React.useState<StudentTab>('courses');
  const [mentorshipReelOpen, setMentorshipReelOpen] = React.useState(false);
  const [authPromptOpen, setAuthPromptOpen] = React.useState(false);
  const [authModalMode, setAuthModalMode] = React.useState<AuthModalMode>('choose');
  const [authBusy, setAuthBusy] = React.useState(false);
  const [postSignInCourse, setPostSignInCourse] = React.useState<Course | null>(null);
  const [authError, setAuthError] = React.useState('');
  const [welcomeBannerMsg, setWelcomeBannerMsg] = React.useState('');

  const authActionLockRef = React.useRef(false);
  const pendingCheckoutCourseRef = React.useRef<Course | null>(null);
  const postSignInCourseRef = React.useRef<Course | null>(null);
  postSignInCourseRef.current = postSignInCourse;
  const studentDeepLinkHandledRef = React.useRef(false);

  const openAuthPrompt = React.useCallback(
    (courseForEnroll: Course | null = null, initialMode: AuthModalMode = 'choose') => {
      setPostSignInCourse(courseForEnroll);
      setAuthModalMode(initialMode);
      setAuthError('');
      setAuthPromptOpen(true);
    },
    []
  );

  const loadCourses = React.useCallback(async (adminFlag: boolean, canReadPrivateLink = false) => {
    const [list, mSettings] = await Promise.all([
      fetchPublishedCourses(adminFlag),
      fetchMentorshipSettings(adminFlag || canReadPrivateLink),
    ]);
    setCourses(list);
    setMentorshipSettings(mSettings);
  }, []);

  const loadUserWorkspace = React.useCallback(
    async (activeUser: User, initialDetails?: RegistrationFormValues) => {
      const resolvedEmail = resolveFirebaseUserEmail(activeUser);
      const immediateAdmin = isBootstrapAdminEmail(resolvedEmail);
      if (immediateAdmin) {
        setIsAdmin(true);
      }

      const [userProfRes, adminRes, enrRes, ordRes, certRes] = await Promise.allSettled([
        ensureUserProfile(
          activeUser.uid,
          resolvedEmail,
          activeUser.displayName || resolvedEmail.split('@')[0] || 'Student',
          initialDetails
        ),
        checkIsAdmin(activeUser.uid, resolvedEmail),
        fetchStudentEnrollments(activeUser.uid),
        fetchStudentOrders(activeUser.uid),
        fetchStudentCertificates(activeUser.uid),
      ]);

      const finalAdmin =
        immediateAdmin || (adminRes.status === 'fulfilled' ? adminRes.value : false);
      setIsAdmin(finalAdmin);

      if (finalAdmin && resolvedEmail) {
        void ensureAdminMarker(activeUser.uid, resolvedEmail);
      }

      if (userProfRes.status === 'fulfilled') {
        setProfile(userProfRes.value);
      }
      const loadedEnrollments = enrRes.status === 'fulfilled' ? enrRes.value : [];
      if (enrRes.status === 'fulfilled') {
        setEnrollments(loadedEnrollments);
      }
      if (ordRes.status === 'fulfilled') {
        setOrders(ordRes.value);
      }
      if (certRes.status === 'fulfilled') {
        setCertificates(certRes.value);
      }
      const hasMentorshipAccess = loadedEnrollments.some(
        (e) => e.courseId === 'mentorship' && (e.status === 'active' || e.status === 'completed')
      );
      await loadCourses(finalAdmin, hasMentorshipAccess);
      return userProfRes.status === 'fulfilled' ? userProfRes.value : null;
    },
    [loadCourses]
  );

  const routeAfterAuth = React.useCallback((resolvedEmail: string) => {
    const resumeCheckoutCourse = pendingCheckoutCourseRef.current;
    if (resumeCheckoutCourse) {
      pendingCheckoutCourseRef.current = null;
      setPostSignInCourse(null);
      setEnrollCourse(resumeCheckoutCourse);
      setActiveView('enroll');
      setCheckoutCourse(resumeCheckoutCourse);
      return;
    }

    const targetCourse = postSignInCourseRef.current;
    if (targetCourse) {
      setEnrollCourse(targetCourse);
      setPostSignInCourse(null);
      setActiveView('enroll');
    } else {
      setActiveView(isBootstrapAdminEmail(resolvedEmail) ? 'admin' : 'student');
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  React.useEffect(() => {
    void loadCourses(false);

    // Handle redirect sign-in completion on standalone mobile/strict browsers
    void getRedirectResult(auth)
      .then(async (redirectCred) => {
        if (!redirectCred?.user) return;
        authActionLockRef.current = true;
        try {
          const rawPending = window.sessionStorage.getItem(PENDING_SIGNUP_STORAGE_KEY);
          window.sessionStorage.removeItem(PENDING_SIGNUP_STORAGE_KEY);
          const resolvedEmail = resolveFirebaseUserEmail(redirectCred.user);

          if (rawPending) {
            const details = JSON.parse(rawPending) as RegistrationFormValues;
            const regResult = await completeAcademyRegistration({
              uid: redirectCred.user.uid,
              email: resolvedEmail,
              details,
              isExplicitSignup: true,
            });
            setProfile(regResult.profile);
            await loadUserWorkspace(redirectCred.user, details);
            if (regResult.welcomeEmail.sent) {
              setWelcomeBannerMsg(
                `Academy account created! Welcome email sent to ${resolvedEmail}.`
              );
            }
            setAuthPromptOpen(false);
            routeAfterAuth(resolvedEmail);
            return;
          }

          const loadedProf = await loadUserWorkspace(redirectCred.user);
          if (
            !isBootstrapAdminEmail(resolvedEmail) &&
            !isStudentProfileComplete(loadedProf)
          ) {
            setAuthModalMode('complete_profile');
            setAuthPromptOpen(true);
            return;
          }
          setAuthPromptOpen(false);
          routeAfterAuth(resolvedEmail);
        } catch (err) {
          setAuthError(formatFirebaseAuthError(err));
          setAuthPromptOpen(true);
        } finally {
          authActionLockRef.current = false;
        }
      })
      .catch((err) => {
        try {
          window.sessionStorage.removeItem(PENDING_SIGNUP_STORAGE_KEY);
        } catch {
          // Ignore storage cleanup error
        }
        setAuthError(formatFirebaseAuthError(err));
        setAuthPromptOpen(true);
      });

    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (nextUser) {
        if (authActionLockRef.current) {
          return;
        }
        try {
          const loadedProf = await loadUserWorkspace(nextUser);
          const resolvedEmail = resolveFirebaseUserEmail(nextUser);
          if (
            loadedProf &&
            !isBootstrapAdminEmail(resolvedEmail) &&
            !isStudentProfileComplete(loadedProf)
          ) {
            setAuthModalMode('complete_profile');
            setAuthPromptOpen(true);
          }
        } catch (err) {
          console.error('Workspace load error:', err);
        }
      } else {
        setProfile(null);
        setIsAdmin(false);
        setEnrollments([]);
        setOrders([]);
        setCertificates([]);
        void loadCourses(false, false);
        const currentView = activeViewRef.current;
        if (currentView === 'student' || currentView === 'admin') {
          setActiveView('home');
          if (
            initialRequestedView === 'student' &&
            currentView === 'student' &&
            !studentDeepLinkHandledRef.current
          ) {
            studentDeepLinkHandledRef.current = true;
            setAuthModalMode('choose');
            setAuthPromptOpen(true);
          }
        }
      }
    });
    return unsub;
  }, [initialRequestedView, loadCourses, loadUserWorkspace, routeAfterAuth]);

  const handleSignUpWithGoogle = async (details: RegistrationFormValues): Promise<void> => {
    setAuthError('');
    setAuthBusy(true);
    authActionLockRef.current = true;
    try {
      const { credential, redirected } = await signInWithGoogleSmart(details);
      if (redirected || !credential) return;
      const resolvedEmail = resolveFirebaseUserEmail(credential.user);
      const regResult = await completeAcademyRegistration({
        uid: credential.user.uid,
        email: resolvedEmail,
        details,
        isExplicitSignup: true,
      });
      setProfile(regResult.profile);
      await loadUserWorkspace(credential.user, details);
      if (regResult.welcomeEmail.sent) {
        setWelcomeBannerMsg(
          `Academy account created! Welcome email sent to ${resolvedEmail}.`
        );
      }
      setAuthPromptOpen(false);
      routeAfterAuth(resolvedEmail);
    } catch (err) {
      setAuthError(formatFirebaseAuthError(err));
    } finally {
      authActionLockRef.current = false;
      setAuthBusy(false);
    }
  };

  const handleExistingSignInWithGoogle = async (): Promise<void> => {
    setAuthError('');
    setAuthBusy(true);
    authActionLockRef.current = true;
    try {
      const { credential, redirected } = await signInWithGoogleSmart();
      if (redirected || !credential) return;
      const resolvedEmail = resolveFirebaseUserEmail(credential.user);
      const loadedProf = await loadUserWorkspace(credential.user);
      if (
        !isBootstrapAdminEmail(resolvedEmail) &&
        !isStudentProfileComplete(loadedProf)
      ) {
        setAuthModalMode('complete_profile');
        setAuthPromptOpen(true);
        return;
      }
      setAuthPromptOpen(false);
      routeAfterAuth(resolvedEmail);
    } catch (err) {
      setAuthError(formatFirebaseAuthError(err));
    } finally {
      authActionLockRef.current = false;
      setAuthBusy(false);
    }
  };

  const handleCompleteSignedInProfile = async (
    details: RegistrationFormValues
  ): Promise<void> => {
    if (!user) return;
    setAuthError('');
    setAuthBusy(true);
    try {
      const resolvedEmail = resolveFirebaseUserEmail(user);
      const regResult = await completeAcademyRegistration({
        uid: user.uid,
        email: resolvedEmail,
        details,
        isExplicitSignup: true,
      });
      setProfile(regResult.profile);
      await loadUserWorkspace(user, details);
      if (regResult.welcomeEmail.sent) {
        setWelcomeBannerMsg(
          `Account details saved! Welcome email sent to ${resolvedEmail}.`
        );
      }
      setAuthPromptOpen(false);
      routeAfterAuth(resolvedEmail);
    } catch (err) {
      setAuthError(
        err instanceof Error ? err.message : 'Could not save mandatory account details.'
      );
    } finally {
      setAuthBusy(false);
    }
  };

  const handleGoogleSignIn = async (): Promise<User | null> => {
    if (checkoutCourse) {
      pendingCheckoutCourseRef.current = checkoutCourse;
      setCheckoutCourse(null);
      openAuthPrompt(checkoutCourse, 'choose');
    } else {
      openAuthPrompt(null, 'choose');
    }
    return null;
  };

  const handleSignOut = async () => {
    setWelcomeBannerMsg('');
    try {
      await signOut(auth);
    } catch {
      // Clear local route even if sign-out fails offline
    }
    setActiveView('home');
  };

  const handleScrollToSection = (sectionId: string) => {
    document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth' });
  };

  const enrolledCourseIds = React.useMemo(() => {
    const set = new Set(
      enrollments
        .filter((e) => e.status === 'active' || e.status === 'completed')
        .map((e) => e.courseId)
    );
    if (set.has(STARTER_COMPLETE_BUNDLE_COURSE.id)) {
      set.add('starter');
      set.add('complete-course');
    }
    return set;
  }, [enrollments]);

  const pendingCourseIds = React.useMemo(() => {
    const set = new Set(
      enrollments.filter((e) => e.status === 'pending').map((e) => e.courseId)
    );
    if (set.has(STARTER_COMPLETE_BUNDLE_COURSE.id)) {
      set.add('starter');
      set.add('complete-course');
    }
    return set;
  }, [enrollments]);

  const handleOpenLearning = (courseId: string) => {
    setDetailCourse(null);
    setStudentInitialTab('courses');
    let targetLearningId = courseId;
    if (
      (courseId === 'starter' || courseId === 'complete-course') &&
      !enrollments.some(
        (e) =>
          e.courseId === courseId &&
          (e.status === 'active' || e.status === 'completed' || e.status === 'pending')
      ) &&
      enrollments.some(
        (e) =>
          e.courseId === STARTER_COMPLETE_BUNDLE_COURSE.id &&
          (e.status === 'active' || e.status === 'completed' || e.status === 'pending')
      )
    ) {
      targetLearningId = STARTER_COMPLETE_BUNDLE_COURSE.id;
    }
    setActiveLearningCourseId(targetLearningId);
    setActiveView('student');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenStudentMessages = () => {
    setDetailCourse(null);
    if (!user) {
      openAuthPrompt(null, 'choose');
      return;
    }
    setStudentInitialTab('messages');
    setActiveView('student');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleStartEnrollment = (course: Course) => {
    setDetailCourse(null);
    if (enrolledCourseIds.has(course.id) || pendingCourseIds.has(course.id)) {
      handleOpenLearning(course.id);
      return;
    }
    if (!user) {
      openAuthPrompt(course, 'choose');
      return;
    }
    setEnrollCourse(course);
    setActiveView('enroll');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenHome = () => {
    setActiveView('home');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenStageExplorer = (courseId?: string) => {
    if (courseId) setSelectedStageId(courseId);
    setActiveView('stages');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenAbout = () => {
    setActiveView('about');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenSimulator = () => {
    setActiveView('simulator');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenCompare = () => {
    setActiveView('compare');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handlePrimaryHeaderAction = () => {
    if (!user) {
      openAuthPrompt(null, 'choose');
      return;
    }
    if (activeView === 'student') {
      handleOpenStageExplorer();
    } else {
      setStudentInitialTab('courses');
      setActiveView('student');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const showFooter =
    activeView === 'home' ||
    activeView === 'stages' ||
    activeView === 'compare' ||
    activeView === 'simulator' ||
    activeView === 'about' ||
    activeView === 'enroll';

  return (
    <div className="min-h-screen bg-[#060911] text-slate-100 flex flex-col overflow-x-clip">
      <Navbar
        activeView={activeView}
        onNavigateView={(view) => {
          if (view === 'student') {
            setStudentInitialTab('courses');
          }
          setActiveView(view);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onScrollToSection={handleScrollToSection}
        user={user}
        isAdmin={isAdmin}
        onPrimaryAction={handlePrimaryHeaderAction}
      />

      <div className="flex-1 min-w-0">
        {!authReady ? (
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20">
            <div className="h-96 rounded-xl bg-[#0B1222] border border-white/10" />
          </div>
        ) : activeView === 'student' && user ? (
          <StudentDashboard
            user={user}
            profile={profile}
            courses={courses}
            enrollments={enrollments}
            orders={orders}
            certificates={certificates}
            mentorshipSettings={mentorshipSettings}
            isAdmin={isAdmin}
            onOpenAdmin={() => {
              setActiveView('admin');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            initialCourseId={activeLearningCourseId}
            initialTab={studentInitialTab}
            onRefreshData={async () => {
              if (user) await loadUserWorkspace(user);
            }}
            onBrowseCatalog={() => handleOpenStageExplorer()}
            onSignOut={handleSignOut}
          />
        ) : activeView === 'admin' && user && isAdmin ? (
          <AdminDashboard
            adminUid={user.uid}
            adminEmail={resolveFirebaseUserEmail(user)}
            courses={courses}
            onRefreshCourses={async () => {
              await loadCourses(true, true);
            }}
          />
        ) : activeView === 'stages' ? (
          <StagesExplorePage
            courses={courses}
            selectedStageId={selectedStageId}
            onSelectStageId={setSelectedStageId}
            mentorshipSettings={mentorshipSettings}
            enrolledCourseIds={enrolledCourseIds}
            pendingCourseIds={pendingCourseIds}
            onStartEnrollment={handleStartEnrollment}
            onOpenLearning={handleOpenLearning}
            onNavigateAbout={handleOpenAbout}
            onNavigateCompare={handleOpenCompare}
            onOpenSimulator={handleOpenSimulator}
            onOpenMentorshipReel={() => setMentorshipReelOpen(true)}
            onNavigateHome={handleOpenHome}
          />
        ) : activeView === 'compare' ? (
          <CompareStagesPage
            courses={courses}
            mentorshipSettings={mentorshipSettings}
            enrolledCourseIds={enrolledCourseIds}
            pendingCourseIds={pendingCourseIds}
            onExploreStage={(c) => handleOpenStageExplorer(c.id)}
            onStartEnrollment={handleStartEnrollment}
            onOpenLearning={handleOpenLearning}
            onWatchMentorshipReel={() => setMentorshipReelOpen(true)}
            onNavigateHome={handleOpenHome}
          />
        ) : activeView === 'simulator' ? (
          <TradingSimulationPage
            courses={courses}
            enrolledCourseIds={enrolledCourseIds}
            onStartEnrollment={handleStartEnrollment}
            onExploreStage={(cId) => handleOpenStageExplorer(cId)}
            onOpenCompare={handleOpenCompare}
            onNavigateHome={handleOpenHome}
          />
        ) : activeView === 'about' ? (
          <AboutPage
            onExploreStages={() => handleOpenStageExplorer()}
            onNavigateHome={handleOpenHome}
          />
        ) : activeView === 'enroll' ? (
          <EnrollmentFlowPage
            course={
              enrollCourse ||
              (selectedStageId === STARTER_COMPLETE_BUNDLE_COURSE.id
                ? STARTER_COMPLETE_BUNDLE_COURSE
                : courses.find((c) => c.id === selectedStageId)) ||
              courses[0] ||
              null
            }
            allCourses={courses}
            user={user}
            profile={profile}
            mentorshipSettings={mentorshipSettings}
            isEnrolled={enrollCourse ? enrolledCourseIds.has(enrollCourse.id) : false}
            isPending={enrollCourse ? pendingCourseIds.has(enrollCourse.id) : false}
            onSelectCourse={(c) => {
              setEnrollCourse(c);
              setSelectedStageId(c.id);
            }}
            onGoogleSignIn={handleGoogleSignIn}
            onProfileSaved={async () => {
              if (user) await loadUserWorkspace(user);
            }}
            onProceedToPayment={(c) => setCheckoutCourse(c)}
            onOpenLearning={handleOpenLearning}
            onBackToExplore={() => handleOpenStageExplorer(enrollCourse?.id)}
          />
        ) : (
          <HomeSections
            courses={courses}
            mentorshipSettings={mentorshipSettings}
            user={user}
            profile={profile}
            enrolledCourseIds={enrolledCourseIds}
            pendingCourseIds={pendingCourseIds}
            onExploreStage={(c) => handleOpenStageExplorer(c.id)}
            onExploreAllStages={() => handleOpenStageExplorer()}
            onOpenCompare={handleOpenCompare}
            onOpenMentorshipReel={() => setMentorshipReelOpen(true)}
            onOpenSimulator={handleOpenSimulator}
            onOpenAbout={handleOpenAbout}
            onOpenStudentMessages={handleOpenStudentMessages}
            onRequestSignIn={() => openAuthPrompt(null, 'choose')}
            onSelectCourse={(c) => setDetailCourse(c)}
            onOpenLearning={handleOpenLearning}
          />
        )}
      </div>

      {showFooter && (
        <Footer
          onNavigateHome={handleOpenHome}
          onNavigateStages={() => handleOpenStageExplorer()}
          onNavigateCompare={handleOpenCompare}
          onNavigateSimulator={handleOpenSimulator}
          onNavigateAbout={handleOpenAbout}
        />
      )}

      <CourseDetailModal
        course={detailCourse}
        mentorshipSettings={mentorshipSettings}
        isEnrolled={detailCourse ? enrolledCourseIds.has(detailCourse.id) : false}
        isPending={detailCourse ? pendingCourseIds.has(detailCourse.id) : false}
        onClose={() => setDetailCourse(null)}
        onExploreFullStage={(c) => {
          setDetailCourse(null);
          handleOpenStageExplorer(c.id);
        }}
        onEnroll={handleStartEnrollment}
        onOpenLearning={handleOpenLearning}
      />

      <CheckoutModal
        course={checkoutCourse}
        user={user}
        profile={profile}
        mentorshipSettings={mentorshipSettings}
        existingEnrollmentStatus={
          checkoutCourse
            ? enrollments.find((e) => e.courseId === checkoutCourse.id)?.status
            : undefined
        }
        onSignIn={handleGoogleSignIn}
        onClose={() => {
          const courseId = checkoutCourse?.id;
          setCheckoutCourse(null);
          if (courseId && (enrolledCourseIds.has(courseId) || pendingCourseIds.has(courseId))) {
            handleOpenLearning(courseId);
          }
        }}
        onSuccess={async () => {
          if (user) {
            await loadUserWorkspace(user);
          }
        }}
      />

      <MentorshipReelModal
        open={mentorshipReelOpen}
        mentorshipSettings={mentorshipSettings}
        onClose={() => setMentorshipReelOpen(false)}
        onExploreMentorship={() => handleOpenStageExplorer('mentorship')}
        onCompareStages={handleOpenCompare}
      />

      {welcomeBannerMsg && (
        <div className="fixed bottom-4 right-4 z-40 max-w-md bg-[#0B1222] border border-emerald-500/45 rounded-xl px-4 py-3 shadow-2xl flex items-start gap-3 text-xs text-emerald-100">
          <div className="flex-1 leading-relaxed">{welcomeBannerMsg}</div>
          <button
            type="button"
            onClick={() => setWelcomeBannerMsg('')}
            className="text-slate-400 hover:text-white font-mono text-xs shrink-0"
            aria-label="Dismiss welcome notice"
          >
            ✕
          </button>
        </div>
      )}

      <AuthRegistrationModal
        open={authPromptOpen}
        mode={authModalMode}
        onModeChange={setAuthModalMode}
        postSignInCourse={postSignInCourse}
        signedInEmail={user ? resolveFirebaseUserEmail(user) : ''}
        initialProfile={profile}
        busy={authBusy}
        errorMsg={authError}
        onClearError={() => setAuthError('')}
        onSignUpWithGoogle={handleSignUpWithGoogle}
        onExistingSignInWithGoogle={handleExistingSignInWithGoogle}
        onCompleteSignedInProfile={handleCompleteSignedInProfile}
        onClose={() => {
          pendingCheckoutCourseRef.current = null;
          setPostSignInCourse(null);
          setAuthPromptOpen(false);
        }}
      />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AcademyApp />
    </ErrorBoundary>
  );
}

import React from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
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
import { Footer } from './components/Footer';
import {
  auth,
  googleProvider,
  isBootstrapAdminEmail,
  resolveFirebaseUserEmail,
} from './firebase';
import {
  checkIsAdmin,
  ensureAdminMarker,
  ensureUserProfile,
  fetchMentorshipSettings,
  fetchPublishedCourses,
  fetchStudentCertificates,
  fetchStudentEnrollments,
  fetchStudentOrders,
} from './services/academyService';
import { DEFAULT_MENTORSHIP_SETTINGS } from './data/catalogBaseline';
import type {
  CertificateRecord,
  Course,
  Enrollment,
  MentorshipSettings,
  OrderRecord,
  UserProfile,
} from './types/academy';

function AcademyApp() {
  const [authReady, setAuthReady] = React.useState(false);
  const [user, setUser] = React.useState<User | null>(null);
  const [profile, setProfile] = React.useState<UserProfile | null>(null);
  const [isAdmin, setIsAdmin] = React.useState(false);

  const [activeView, setActiveView] = React.useState<AppView>('home');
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
  const [postSignInCourse, setPostSignInCourse] = React.useState<Course | null>(null);
  const [authError, setAuthError] = React.useState('');

  const loadCourses = React.useCallback(async (adminFlag: boolean) => {
    const [list, mSettings] = await Promise.all([
      fetchPublishedCourses(adminFlag),
      fetchMentorshipSettings(),
    ]);
    setCourses(list);
    setMentorshipSettings(mSettings);
  }, []);

  const loadUserWorkspace = React.useCallback(
    async (activeUser: User) => {
      const resolvedEmail = resolveFirebaseUserEmail(activeUser);
      const immediateAdmin = isBootstrapAdminEmail(resolvedEmail);
      if (immediateAdmin) {
        setIsAdmin(true);
      }

      const [userProfRes, adminRes, enrRes, ordRes, certRes] = await Promise.allSettled([
        ensureUserProfile(
          activeUser.uid,
          resolvedEmail,
          activeUser.displayName || resolvedEmail.split('@')[0] || 'Student'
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
      if (enrRes.status === 'fulfilled') {
        setEnrollments(enrRes.value);
      }
      if (ordRes.status === 'fulfilled') {
        setOrders(ordRes.value);
      }
      if (certRes.status === 'fulfilled') {
        setCertificates(certRes.value);
      }
      await loadCourses(finalAdmin);
    },
    [loadCourses]
  );

  React.useEffect(() => {
    void loadCourses(false);
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (nextUser) {
        try {
          await loadUserWorkspace(nextUser);
        } catch (err) {
          console.error('Workspace load error:', err);
        }
      } else {
        setProfile(null);
        setIsAdmin(false);
        setEnrollments([]);
        setOrders([]);
        setCertificates([]);
        if (activeView === 'student' || activeView === 'admin') {
          setActiveView('home');
        }
      }
    });
    return unsub;
  }, [loadCourses, loadUserWorkspace]);

  const handleGoogleSignIn = async (): Promise<User | null> => {
    setAuthError('');
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      setAuthPromptOpen(false);
      return cred.user;
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Google sign-in could not be completed.');
      return null;
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
    setActiveView('home');
  };

  const handleScrollToSection = (sectionId: string) => {
    document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth' });
  };

  const enrolledCourseIds = React.useMemo(
    () =>
      new Set(
        enrollments
          .filter((e) => e.status === 'active' || e.status === 'completed')
          .map((e) => e.courseId)
      ),
    [enrollments]
  );

  const pendingCourseIds = React.useMemo(
    () =>
      new Set(
        enrollments.filter((e) => e.status === 'pending').map((e) => e.courseId)
      ),
    [enrollments]
  );

  const handleOpenLearning = (courseId: string) => {
    setDetailCourse(null);
    setStudentInitialTab('courses');
    setActiveLearningCourseId(courseId);
    setActiveView('student');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenStudentMessages = () => {
    setDetailCourse(null);
    if (!user) {
      setPostSignInCourse(null);
      setAuthPromptOpen(true);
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
      setPostSignInCourse(course);
      setAuthPromptOpen(true);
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
      setPostSignInCourse(null);
      setAuthPromptOpen(true);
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
              await loadCourses(true);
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
            course={enrollCourse || courses.find((c) => c.id === selectedStageId) || courses[0] || null}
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
            onRequestSignIn={() => {
              setPostSignInCourse(null);
              setAuthPromptOpen(true);
            }}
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

      {authPromptOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md bg-[#0B1222] border border-white/10 rounded-xl p-6 sm:p-8 space-y-5">
            <div className="space-y-1.5">
              <div className="text-xs font-medium text-emerald-400">
                Step 01 · Student Registration
              </div>
              <h2 className="font-display text-xl font-semibold text-white">
                Sign In to Your Account
              </h2>
              <p className="text-xs text-slate-300 leading-relaxed">
                {postSignInCourse
                  ? `Authenticate with Google to register your student profile. Your Enrollment Page for ${postSignInCourse.title} will open prior to payment.`
                  : 'Authenticate with Google to register your student account and access the learning portal.'}
              </p>
            </div>

            {authError && (
              <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-xs text-red-300">
                {authError}
              </div>
            )}

            <div className="flex flex-col gap-3">
              <button
                type="button"
                onClick={async () => {
                  const signedInUser = await handleGoogleSignIn();
                  if (signedInUser) {
                    const email = resolveFirebaseUserEmail(signedInUser);
                    if (postSignInCourse) {
                      setEnrollCourse(postSignInCourse);
                      setPostSignInCourse(null);
                      setActiveView('enroll');
                    } else {
                      setActiveView(isBootstrapAdminEmail(email) ? 'admin' : 'student');
                    }
                  }
                }}
                className="w-full py-3 px-4 bg-white hover:bg-slate-200 text-slate-950 text-sm font-semibold rounded-lg transition-colors"
              >
                Continue with Google
              </button>
              <button
                type="button"
                onClick={() => {
                  setPostSignInCourse(null);
                  setAuthPromptOpen(false);
                }}
                className="w-full py-2.5 px-4 border border-white/15 hover:bg-white/5 text-slate-300 text-xs font-medium rounded-lg"
              >
                Return to Website
              </button>
            </div>
          </div>
        </div>
      )}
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

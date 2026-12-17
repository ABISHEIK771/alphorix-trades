import React from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  FileText,
  Lock,
  Mail,
  Play,
  Receipt,
  ShieldCheck,
  TrendingUp,
  UserCheck,
  Video,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import {
  CONTACT_EMAIL,
  COUNTRY_CODE_OPTIONS,
  COURSE_STAGE_DETAILS,
  DEFAULT_MENTORSHIP_SETTINGS,
  INSTAGRAM_HANDLE,
  INSTAGRAM_URL,
  STARTER_COMPLETE_BUNDLE_COURSE,
  TRADING_QUOTES,
  ACADEMY_OVERVIEW,
} from '../data/catalogBaseline';
import { updateStudentProfile } from '../services/academyService';
import type {
  Course,
  MentorshipSettings,
  UserProfile,
} from '../types/academy';
import { formatInr } from '../utils/formatters';
import { CourseArtwork } from './CourseArtwork';
import { AboutBrandShowcase } from './AboutBrandShowcase';

interface StagesExplorePageProps {
  courses: Course[];
  selectedStageId: string;
  onSelectStageId: (id: string) => void;
  mentorshipSettings?: MentorshipSettings;
  enrolledCourseIds: Set<string>;
  pendingCourseIds: Set<string>;
  onStartEnrollment: (course: Course) => void;
  onOpenLearning: (courseId: string) => void;
  onNavigateAbout: () => void;
  onNavigateCompare?: () => void;
  onOpenSimulator?: () => void;
  onOpenMentorshipReel?: () => void;
  onNavigateHome: () => void;
}

export const StagesExplorePage: React.FC<StagesExplorePageProps> = ({
  courses,
  selectedStageId,
  onSelectStageId,
  mentorshipSettings = DEFAULT_MENTORSHIP_SETTINGS,
  enrolledCourseIds,
  pendingCourseIds,
  onStartEnrollment,
  onOpenLearning,
  onNavigateAbout,
  onNavigateCompare,
  onOpenSimulator,
  onOpenMentorshipReel,
  onNavigateHome,
}) => {

  const catalogWithCombo = React.useMemo(
    () =>
      courses.some((c) => c.id === STARTER_COMPLETE_BUNDLE_COURSE.id)
        ? courses
        : [...courses, STARTER_COMPLETE_BUNDLE_COURSE],
    [courses]
  );

  const activeCourse =
    catalogWithCombo.find((c) => c.id === selectedStageId) || courses[0] || null;
  const stageMeta = activeCourse
    ? COURSE_STAGE_DETAILS[activeCourse.id]
    : undefined;

  const isMentorship = activeCourse?.id === 'mentorship';
  const remainingSlots = Math.max(
    0,
    mentorshipSettings.totalCapacity - mentorshipSettings.filledSlots
  );
  const isMentorshipClosed =
    isMentorship &&
    (mentorshipSettings.manuallyClosed || remainingSlots <= 0);

  const isEnrolled = activeCourse ? enrolledCourseIds.has(activeCourse.id) : false;
  const isPending = activeCourse
    ? !isEnrolled && pendingCourseIds.has(activeCourse.id)
    : false;

  return (
    <main className="bg-[#060911] min-h-[calc(100vh-4rem)] py-10 sm:py-14">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
        {/* Page Header */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 border-b border-white/10 pb-8">
          <div className="space-y-2 max-w-2xl">
            <button
              type="button"
              onClick={onNavigateHome}
              className="text-xs text-slate-400 hover:text-white inline-flex items-center gap-1.5 mb-1"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Back to Home
            </button>
            <div className="text-xs font-medium text-emerald-400">
              Three-Stage Curriculum
            </div>
            <h1 className="font-display text-3xl sm:text-4xl font-semibold text-white tracking-tight">
              Structured Learning Progression
            </h1>
            <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
              Review the scope, instructional format, and reserved study modules across Stage 1, Stage 2, and Stage 3 before creating a student account.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 self-start lg:self-auto shrink-0">
            {onNavigateCompare && (
              <button
                type="button"
                onClick={onNavigateCompare}
                className="px-4 py-2.5 rounded-lg border border-emerald-500/40 bg-emerald-600/15 hover:bg-emerald-600/25 text-xs font-medium text-emerald-300 inline-flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors"
              >
                Compare All 3 Stages
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
            <button
              type="button"
              onClick={onNavigateAbout}
              className="px-4 py-2.5 rounded-lg border border-white/15 bg-[#0B1222] hover:border-emerald-500/40 text-xs font-medium text-slate-200 hover:text-white inline-flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors"
            >
              About the Academy
              <ArrowRight className="w-3.5 h-3.5 text-emerald-400" />
            </button>
          </div>
        </div>

        {/* 3-Stage Selector Bar */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {courses.map((course, idx) => {
            const meta = COURSE_STAGE_DETAILS[course.id];
            const stageTitle = meta?.stageLabel || `Stage ${idx + 1}`;
            const isActive = activeCourse?.id === course.id;
            return (
              <button
                key={course.id}
                type="button"
                onClick={() => onSelectStageId(course.id)}
                className={`text-left p-5 rounded-xl border transition-colors flex flex-col justify-between gap-2 ${
                  isActive
                    ? 'bg-[#0D172B] border-emerald-500/60'
                    : 'bg-[#0B1222] border-white/10 hover:border-white/25'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs text-emerald-400 font-medium">
                    {stageTitle}
                  </span>
                  <span className="text-[11px] text-slate-400">
                    {course.difficulty}
                  </span>
                </div>
                <div className="font-display text-lg font-semibold text-white">
                  {course.title}
                </div>
                <div className="text-xs text-slate-400 line-clamp-2">
                  {meta?.tagline || course.subtitle}
                </div>
              </button>
            );
          })}
        </div>

        {/* Combo Plan Strip */}
        <button
          type="button"
          onClick={() => onSelectStageId(STARTER_COMPLETE_BUNDLE_COURSE.id)}
          className={`w-full text-left p-5 rounded-xl border transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
            activeCourse?.id === STARTER_COMPLETE_BUNDLE_COURSE.id
              ? 'bg-[#0D172B] border-emerald-500/60'
              : 'bg-[#0B1222] border-emerald-500/30 hover:border-emerald-500/55'
          }`}
        >
          <div className="space-y-1">
            <div className="font-mono text-xs text-emerald-400 font-medium">
              Combo Plan · Stages 1 + 2 Together · Save ₹99
            </div>
            <div className="font-display text-lg font-semibold text-white">
              {STARTER_COMPLETE_BUNDLE_COURSE.title} — Starter (₹299) + Complete Course (₹499)
            </div>
            <div className="text-xs text-slate-300">
              Buy both together for <strong className="text-white font-mono">₹699 only</strong> (instead of ₹798 separately) and unlock both libraries inside My Learning.
            </div>
          </div>
          <div className="flex items-baseline gap-2.5 shrink-0">
            <span className="font-mono text-xs text-slate-400 line-through tabular-nums">₹798</span>
            <span className="font-mono text-2xl font-semibold text-emerald-400 tabular-nums">₹699</span>
          </div>
        </button>

        {/* Active Stage Exploration Detail View */}
        {activeCourse && (
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Left Detail & Reserved Content Gaps */}
            <div className="lg:col-span-7 space-y-6">
              <div className="bg-[#0B1222] border border-white/10 rounded-xl p-6 sm:p-8 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
                  <span className="font-mono text-emerald-400">
                    {stageMeta?.stageLabel || activeCourse.category} ·{' '}
                    {stageMeta?.tagline || activeCourse.subtitle}
                  </span>
                  {activeCourse.lessonCount > 0 && (
                    <span className="tabular-nums">
                      {activeCourse.lessonCount} Lessons Published
                    </span>
                  )}
                </div>

                <h2 className="font-display text-2xl sm:text-3xl font-semibold text-white tracking-tight">
                  {activeCourse.title}
                </h2>

                <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
                  {activeCourse.description || stageMeta?.summary}
                </p>

                <div className="space-y-3 pt-2 border-t border-white/10">
                  <div className="text-xs font-semibold text-white">
                    Stage Scope &amp; Objectives
                  </div>
                  <ul className="space-y-2.5">
                    {(activeCourse.outcomes.length > 0
                      ? activeCourse.outcomes
                      : stageMeta?.highlights || []
                    ).map((item, i) => (
                      <li
                        key={i}
                        className="flex items-start gap-2.5 text-sm text-slate-300"
                      >
                        <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              {/* Reserved Content & Video Exploration Gaps inside Stage Pages */}
              <div className="bg-[#0B1222] border border-white/10 rounded-xl p-6 sm:p-8 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-medium text-emerald-400">
                      {stageMeta?.stageLabel || 'Stage'} Syllabus
                    </div>
                    <h3 className="font-display text-lg font-semibold text-white mt-0.5">
                      Uploaded Stage Video Area
                    </h3>
                  </div>
                  <span className="inline-flex items-center gap-1.5 text-xs text-slate-400">
                    <Lock className="w-3.5 h-3.5 text-emerald-400" />
                    Unlocked after joining approval
                  </span>
                </div>

                {activeCourse.curriculumPreview.length > 0 ? (
                  <div className="divide-y divide-white/10 border border-white/10 rounded-lg bg-[#080D1A]">
                    {activeCourse.curriculumPreview.map((mod, idx) => (
                      <div
                        key={idx}
                        className="px-4 py-3 text-sm text-slate-200 flex items-center justify-between gap-3"
                      >
                        <span>{mod}</span>
                        <span className="text-xs font-mono text-slate-400 shrink-0">
                          {isEnrolled
                            ? 'Unlocked'
                            : isPending
                              ? 'Pending'
                              : 'Protected'}
                        </span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {(stageMeta?.exploreSections || []).map((slot, idx) => (
                      <div
                        key={idx}
                        className="min-h-[140px] rounded-xl border border-dashed border-white/15 bg-[#080D1A] p-5 flex flex-col justify-between gap-3"
                      >
                        <div className="flex items-center gap-2 text-xs font-medium text-emerald-400">
                          {idx === 0 || activeCourse.id !== 'mentorship' ? (
                            <Video className="w-4 h-4 shrink-0" />
                          ) : (
                            <FileText className="w-4 h-4 shrink-0" />
                          )}
                          <span>{slot.title}</span>
                        </div>
                        <p className="text-xs text-slate-400 leading-relaxed">
                          {slot.description}
                        </p>
                        <div className="text-[11px] font-mono text-slate-500">
                          Uploaded Video Slot
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Right Summary Card — Account-First Progression */}
            <aside className="lg:col-span-5 bg-[#0B1222] border border-white/10 rounded-xl overflow-hidden">
              <div className="aspect-[4/3] border-b border-white/10">
                <CourseArtwork
                  thumbnailUrl={activeCourse.thumbnailUrl}
                  svgMotif={activeCourse.svgMotif}
                  title={activeCourse.title}
                />
              </div>

              <div className="p-6 space-y-5">
                <div className="space-y-1">
                  <div className="text-xs text-slate-400">
                    {stageMeta?.stageLabel || activeCourse.category} · Educational Access
                  </div>
                  <div className="flex items-baseline gap-2.5">
                    <span className="font-mono text-2xl font-semibold text-white tabular-nums">
                      {formatInr(activeCourse.priceInr)}
                    </span>
                    {activeCourse.originalPriceInr > activeCourse.priceInr && (
                      <span className="font-mono text-xs text-slate-400 line-through tabular-nums">
                        {formatInr(activeCourse.originalPriceInr)}
                      </span>
                    )}
                    <span className="text-xs text-slate-400">
                      {activeCourse.originalPriceInr > activeCourse.priceInr
                        ? `Save ${formatInr(activeCourse.originalPriceInr - activeCourse.priceInr)} · One-time fee`
                        : 'One-time fee'}
                    </span>
                  </div>
                </div>

                <div className="space-y-2 text-xs text-slate-300 border-t border-white/10 pt-4">
                  <div className="flex justify-between gap-2">
                    <span className="text-slate-400">Step 01</span>
                    <span>Create Student Account</span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-slate-400">Step 02</span>
                    <span>Review Stage Scope &amp; Profile</span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-slate-400">Step 03</span>
                    <span>Submit Payment &amp; Unlock Stage</span>
                  </div>
                  {isMentorship && (
                    <div className="flex justify-between gap-2 pt-2 border-t border-white/10">
                      <span className="text-slate-400">
                        Batch #{mentorshipSettings.batchNumber} Seats
                      </span>
                      <span
                        className={`font-mono ${
                          isMentorshipClosed
                            ? 'text-red-300'
                            : 'text-emerald-400'
                        }`}
                      >
                        {isMentorshipClosed
                          ? `Closed (${mentorshipSettings.batchSlotSize}/${mentorshipSettings.batchSlotSize} filled)`
                          : `${remainingSlots} of ${mentorshipSettings.batchSlotSize} available`}
                      </span>
                    </div>
                  )}
                  {isMentorship && (
                    <div className="flex justify-between gap-2">
                      <span className="text-slate-400">Mentorship Document</span>
                      <span className="text-emerald-400">
                        Official Mentorship Bill Included
                      </span>
                    </div>
                  )}
                </div>

                {isEnrolled ? (
                  <button
                    type="button"
                    onClick={() => onOpenLearning(activeCourse.id)}
                    className="w-full py-3 px-5 bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-medium rounded-lg transition-colors flex items-center justify-center gap-2"
                  >
                    Open in My Learning
                    <ArrowRight className="w-4 h-4" />
                  </button>
                ) : isPending ? (
                  <button
                    type="button"
                    onClick={() => onOpenLearning(activeCourse.id)}
                    className="w-full py-3 px-5 bg-amber-500/15 border border-amber-500/40 hover:bg-amber-500/25 text-amber-200 text-sm font-medium rounded-lg transition-colors flex items-center justify-center gap-2"
                  >
                    Pending Confirmation · View Status
                    <ArrowRight className="w-4 h-4" />
                  </button>
                ) : isMentorshipClosed ? (
                  <button
                    type="button"
                    disabled
                    className="w-full py-3 px-5 bg-slate-800 border border-white/10 text-slate-400 text-sm font-medium rounded-lg cursor-not-allowed"
                  >
                    Mentorship Batch #{mentorshipSettings.batchNumber} Closed
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => onStartEnrollment(activeCourse)}
                    className="w-full py-3 px-5 bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-medium rounded-lg transition-colors flex items-center justify-center gap-2"
                  >
                    Proceed to Account &amp; Enrollment
                    <ArrowRight className="w-4 h-4" />
                  </button>
                )}

                {isMentorship && onOpenMentorshipReel && (
                  <button
                    type="button"
                    onClick={onOpenMentorshipReel}
                    className="w-full py-2.5 px-4 border border-emerald-500/40 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-300 text-xs sm:text-sm font-medium rounded-lg transition-colors flex items-center justify-center gap-2"
                  >
                    <Play className="w-4 h-4" />
                    Watch Briefing Reel
                  </button>
                )}

                <p className="text-[11px] text-slate-500 leading-relaxed">
                  Join support:{' '}
                  <a
                    href={`mailto:${CONTACT_EMAIL}`}
                    className="text-slate-300 hover:text-emerald-400 underline"
                  >
                    {CONTACT_EMAIL}
                  </a>{' '}
                  · Instagram{' '}
                  <a
                    href={INSTAGRAM_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-slate-300 hover:text-emerald-400 underline"
                  >
                    {INSTAGRAM_HANDLE}
                  </a>
                </p>
              </div>
            </aside>
          </section>
        )}

        {/* Beginner Practice Trading Simulation Invitation */}
        {onOpenSimulator && (
          <section className="border-t border-white/10 pt-10">
            <div className="bg-[#0B1222] border border-emerald-500/30 rounded-xl p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
              <div className="space-y-2 max-w-2xl">
                <div className="text-xs font-medium text-emerald-400 inline-flex items-center gap-1.5">
                  <TrendingUp className="w-3.5 h-3.5" />
                  Beginner Interactive Simulation
                </div>
                <h2 className="font-display text-2xl font-semibold text-white tracking-tight">
                  Unsure Where to Start? Try the Buy or Sell Chart Quiz First
                </h2>
                <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                  Read a simple plain-English clue, pick Buy or Sell, and watch simulated candles move across the chart—built for beginners to experience structured chart logic before enrolling.
                </p>
              </div>
              <button
                type="button"
                onClick={onOpenSimulator}
                className="px-5 py-3 bg-emerald-600 hover:bg-emerald-500 text-white text-xs sm:text-sm font-semibold rounded-lg inline-flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors"
              >
                Try Market Simulator
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </section>
        )}
      </div>
    </main>
  );
};

interface AboutPageProps {
  onExploreStages: () => void;
  onNavigateHome: () => void;
}

export const AboutPage: React.FC<AboutPageProps> = ({
  onExploreStages,
  onNavigateHome,
}) => {
  return (
    <main className="bg-[#060911] min-h-[calc(100vh-4rem)] py-10 sm:py-14">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
        {/* Academy Overview */}
        <section className="space-y-8 border-b border-white/10 pb-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
            <div className="lg:col-span-7 flex flex-col justify-center space-y-5">
              <div className="space-y-2 max-w-2xl">
                <button
                  type="button"
                  onClick={onNavigateHome}
                  className="text-xs text-slate-400 hover:text-white inline-flex items-center gap-1.5 mb-1"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  Back to Home
                </button>
                <div className="text-xs font-medium text-emerald-400">
                  {ACADEMY_OVERVIEW.eyebrow}
                </div>
                <h1 className="font-display text-3xl sm:text-4xl font-semibold text-white tracking-tight">
                  {ACADEMY_OVERVIEW.headline}
                </h1>
                <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
                  {ACADEMY_OVERVIEW.summary}
                </p>
              </div>
              <div>
                <button
                  type="button"
                  onClick={onExploreStages}
                  className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs sm:text-sm font-medium rounded-lg inline-flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors"
                >
                  Explore 3 Stages
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="lg:col-span-5">
              <AboutBrandShowcase />
            </div>
          </div>

          <div className="bg-[#0B1222] border border-white/10 rounded-xl p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
            <div className="lg:col-span-5 space-y-2">
              <div className="font-mono text-xs text-emerald-400">
                {ACADEMY_OVERVIEW.experienceBadge}
              </div>
              <h2 className="font-display text-xl sm:text-2xl font-semibold text-white">
                Educational Principles &amp; Standards
              </h2>
              <p className="text-xs sm:text-sm text-slate-400 leading-relaxed">
                Every curriculum stage at alphorix is organized to guide students through reading trading concepts from scratch to mastery with strict educational boundaries and capital preservation discipline.
              </p>
            </div>
            <div className="lg:col-span-7 space-y-3 border-t lg:border-t-0 lg:border-l border-white/10 pt-5 lg:pt-0 lg:pl-8">
              {ACADEMY_OVERVIEW.pillars.map((pillar, i) => (
                <div key={i} className="flex items-start gap-2.5 text-sm text-slate-300">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  <span>{pillar}</span>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Quotes & Direct Contact */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-8 space-y-6">
            <div className="space-y-1">
              <div className="text-xs font-medium text-emerald-400">
                Trading Quotes &amp; Philosophy
              </div>
              <h2 className="font-display text-2xl font-semibold text-white tracking-tight">
                Core Principles Behind Our Curriculum
              </h2>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {TRADING_QUOTES.map((q) => (
                <blockquote
                  key={q.label}
                  className="bg-[#0B1222] border border-white/10 rounded-xl p-6 flex flex-col justify-between gap-4"
                >
                  <p className="text-sm text-slate-200 leading-relaxed italic">
                    “{q.quote}”
                  </p>
                  <footer className="text-xs font-mono text-emerald-400 pt-3 border-t border-white/10">
                    {q.label}
                  </footer>
                </blockquote>
              ))}
            </div>
          </div>

          <aside className="lg:col-span-4 space-y-6">
            <div className="bg-[#0B1222] border border-white/10 rounded-xl p-6 space-y-4">
              <div className="text-xs font-medium text-emerald-400">
                Advisory &amp; Inquiries
              </div>
              <h3 className="font-display text-lg font-semibold text-white">
                Contact alphorix Desk
              </h3>
              <p className="text-xs text-slate-300 leading-relaxed">
                For questions regarding curriculum structure, account setup, or mentorship availability, reach the academy directly through our official channels.
              </p>
              <div className="space-y-2.5 text-xs">
                <a
                  href={`mailto:${CONTACT_EMAIL}`}
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#080D1A] border border-white/10 hover:border-emerald-500/40 text-slate-200 flex items-center justify-between gap-2 transition-colors"
                >
                  <span className="flex items-center gap-2 min-w-0">
                    <Mail className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span className="truncate font-mono">{CONTACT_EMAIL}</span>
                  </span>
                </a>
                <a
                  href={INSTAGRAM_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#080D1A] border border-white/10 hover:border-emerald-500/40 text-slate-200 flex items-center justify-between gap-2 transition-colors"
                >
                  <span>Instagram</span>
                  <span className="font-mono text-emerald-400">
                    {INSTAGRAM_HANDLE}
                  </span>
                </a>
              </div>
            </div>
          </aside>
        </section>
      </div>
    </main>
  );
};

interface EnrollmentFlowPageProps {
  course: Course | null;
  allCourses: Course[];
  user: User | null;
  profile: UserProfile | null;
  mentorshipSettings?: MentorshipSettings;
  isEnrolled: boolean;
  isPending: boolean;
  onSelectCourse: (course: Course) => void;
  onGoogleSignIn: () => Promise<User | null>;
  onProfileSaved: () => Promise<void>;
  onProceedToPayment: (course: Course) => void;
  onOpenLearning: (courseId: string) => void;
  onBackToExplore: () => void;
}

export const EnrollmentFlowPage: React.FC<EnrollmentFlowPageProps> = ({
  course,
  allCourses,
  user,
  profile,
  mentorshipSettings = DEFAULT_MENTORSHIP_SETTINGS,
  isEnrolled,
  isPending,
  onSelectCourse,
  onGoogleSignIn,
  onProfileSaved,
  onProceedToPayment,
  onOpenLearning,
  onBackToExplore,
}) => {
  const selectableCourses = React.useMemo(
    () =>
      allCourses.some((c) => c.id === STARTER_COMPLETE_BUNDLE_COURSE.id)
        ? allCourses
        : [...allCourses, STARTER_COMPLETE_BUNDLE_COURSE],
    [allCourses]
  );

  const activeCourse = course || selectableCourses[0] || null;
  const stageMeta = activeCourse
    ? COURSE_STAGE_DETAILS[activeCourse.id]
    : undefined;

  const [displayName, setDisplayName] = React.useState(
    profile?.displayName || user?.displayName || ''
  );
  const [countryCode, setCountryCode] = React.useState(
    profile?.countryCode || '+91'
  );
  const [phone, setPhone] = React.useState(profile?.phone || '');
  const [city, setCity] = React.useState(profile?.city || '');
  const [address, setAddress] = React.useState(profile?.address || '');
  const [experienceLevel, setExperienceLevel] = React.useState<
    'Beginner' | 'Intermediate' | 'Advanced'
  >(profile?.experienceLevel || 'Beginner');
  const [savingAccount, setSavingAccount] = React.useState(false);
  const [accountMessage, setAccountMessage] = React.useState('');
  const [accountError, setAccountError] = React.useState('');
  const [agreedTerms, setAgreedTerms] = React.useState(false);

  React.useEffect(() => {
    if (profile) {
      setDisplayName(profile.displayName || user?.displayName || '');
      setCountryCode(profile.countryCode || '+91');
      setPhone(profile.phone || '');
      setCity(profile.city || '');
      setAddress(profile.address || '');
      setExperienceLevel(profile.experienceLevel || 'Beginner');
    } else if (user) {
      setDisplayName(user.displayName || user.email?.split('@')[0] || '');
    }
  }, [profile, user]);

  if (!activeCourse) return null;

  const isMentorship = activeCourse.id === 'mentorship';
  const remainingSlots = Math.max(
    0,
    mentorshipSettings.totalCapacity - mentorshipSettings.filledSlots
  );
  const isMentorshipClosed =
    isMentorship &&
    (mentorshipSettings.manuallyClosed || remainingSlots <= 0);

  const validPhoneDigits = phone.replace(/\D/g, '').length >= 7;
  const validCity = city.trim().length >= 2;
  const validAddress = address.trim().length >= 8;
  const accountReady = Boolean(
    user && displayName.trim().length >= 2 && validPhoneDigits && validCity && validAddress
  );

  const persistProfileIfNeeded = async () => {
    if (!user) return false;
    setAccountError('');
    if (displayName.trim().length < 2) {
      setAccountError('Please enter your full name.');
      return false;
    }
    if (!validPhoneDigits) {
      setAccountError('Please enter a valid phone number with your country code.');
      return false;
    }
    if (!validCity) {
      setAccountError('Please enter your city (mandatory).');
      return false;
    }
    if (!validAddress) {
      setAccountError('Please enter your complete residential / billing address (mandatory).');
      return false;
    }
    await updateStudentProfile(user.uid, {
      displayName,
      countryCode,
      phone,
      city,
      address,
      experienceLevel,
    });
    await onProfileSaved();
    return true;
  };

  const handleSaveAccountAndContinue = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setSavingAccount(true);
    setAccountMessage('');
    setAccountError('');
    try {
      const ok = await persistProfileIfNeeded();
      if (ok) {
        setAccountMessage('Student account details saved.');
      }
    } catch (err) {
      setAccountError(
        err instanceof Error ? err.message : 'Unable to save student details.'
      );
    } finally {
      setSavingAccount(false);
    }
  };

  return (
    <main className="bg-[#060911] min-h-[calc(100vh-4rem)] py-10 sm:py-14">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-6">
          <div className="space-y-1">
            <button
              type="button"
              onClick={onBackToExplore}
              className="text-xs text-slate-400 hover:text-white inline-flex items-center gap-1.5 mb-1"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Back to Curriculum Stages
            </button>
            <h1 className="font-display text-2xl sm:text-3xl font-semibold text-white tracking-tight">
              {user
                ? 'Stage Preparation & Readiness'
                : 'Step 01 · Student Account Registration'}
            </h1>
            <p className="text-xs sm:text-sm text-slate-300">
              {user
                ? '“Real understanding grows from patience, repeatable study, and protecting capital before opportunity.”'
                : 'Authenticate and establish your student account before joining a stage and completing payment.'}
            </p>
          </div>
        </div>

        {/* 3-Step Visual Progress */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          <div
            className={`p-3.5 rounded-xl border ${
              !user
                ? 'bg-[#0D172B] border-emerald-500/50 text-white'
                : 'bg-[#0B1222] border-emerald-500/30 text-emerald-300'
            }`}
          >
            <div className="font-mono text-[11px] opacity-80">STEP 01</div>
            <div className="font-semibold mt-0.5">Account Registration</div>
          </div>
          <div
            className={`p-3.5 rounded-xl border ${
              user
                ? 'bg-[#0D172B] border-emerald-500/50 text-white'
                : 'bg-[#0B1222] border-white/10 text-slate-400'
            }`}
          >
            <div className="font-mono text-[11px] opacity-80">STEP 02</div>
            <div className="font-semibold mt-0.5">Stage Selection &amp; Trust</div>
          </div>
          <div className="p-3.5 rounded-xl border bg-[#0B1222] border-white/10 text-slate-400">
            <div className="font-mono text-[11px] opacity-80">STEP 03</div>
            <div className="font-semibold mt-0.5">Payment &amp; Activation</div>
          </div>
        </div>

        {!user ? (
          <div className="bg-[#0B1222] border border-white/10 rounded-xl p-6 sm:p-10 space-y-6 max-w-2xl">
            <div className="space-y-2">
              <div className="inline-flex items-center gap-2 text-xs font-medium text-emerald-400">
                <UserCheck className="w-4 h-4" />
                Account Required Prior to Enrollment
              </div>
              <h2 className="font-display text-xl sm:text-2xl font-semibold text-white">
                Sign in with Google to register your student profile
              </h2>
              <p className="text-sm text-slate-300 leading-relaxed">
                All enrollments, payment confirmations, and Mentorship Bills are issued directly to your student account.
              </p>
            </div>

            <div className="p-4 rounded-lg bg-[#080D1A] border border-white/10 text-xs text-slate-300 space-y-1">
              <div className="text-slate-400">Selected Curriculum Stage</div>
              <div className="text-sm font-semibold text-white">
                {stageMeta?.stageLabel || activeCourse.category}: {activeCourse.title}
              </div>
            </div>

            <button
              type="button"
              onClick={() => void onGoogleSignIn()}
              className="w-full sm:w-auto px-6 py-3 bg-white hover:bg-slate-200 text-slate-950 text-sm font-semibold rounded-lg transition-colors"
            >
              Continue with Google
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Left: Account Confirmation Form + Stage Switcher */}
            <div className="lg:col-span-7 space-y-6">
              <form
                onSubmit={handleSaveAccountAndContinue}
                className="bg-[#0B1222] border border-white/10 rounded-xl p-6 space-y-4"
              >
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="text-xs text-emerald-400 font-medium">
                      Registered Profile
                    </div>
                    <h2 className="font-display text-lg font-semibold text-white">
                      Confirm Student Details
                    </h2>
                  </div>
                  <span className="text-xs font-mono text-slate-400 truncate max-w-[180px]">
                    {user.email}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs text-slate-300 mb-1">
                      Full Name
                    </label>
                    <input
                      type="text"
                      required
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      className="w-full px-3 py-2.5 bg-[#060911] border border-white/15 rounded-lg text-sm text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-slate-300 mb-1">
                      Market Experience
                    </label>
                    <select
                      value={experienceLevel}
                      onChange={(e) =>
                        setExperienceLevel(
                          e.target.value as
                            | 'Beginner'
                            | 'Intermediate'
                            | 'Advanced'
                        )
                      }
                      className="w-full px-3 py-2.5 bg-[#060911] border border-white/15 rounded-lg text-sm text-white"
                    >
                      <option value="Beginner">Beginner (0–1 Years)</option>
                      <option value="Intermediate">
                        Intermediate (1–3 Years)
                      </option>
                      <option value="Advanced">Advanced (3+ Years)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs text-slate-300 mb-1">
                      Country Code
                    </label>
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
                  <div>
                    <label className="block text-xs text-slate-300 mb-1">
                      Phone Number
                    </label>
                    <input
                      type="tel"
                      required
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="Enter phone number"
                      className="w-full px-3 py-2.5 bg-[#060911] border border-white/15 rounded-lg text-sm text-white font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-slate-300 mb-1">
                      City <span className="text-rose-400">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      minLength={2}
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      placeholder="Enter your city"
                      className="w-full px-3 py-2.5 bg-[#060911] border border-white/15 rounded-lg text-sm text-white"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs text-slate-300 mb-1">
                      Complete Address (Mandatory) <span className="text-rose-400">*</span>
                    </label>
                    <textarea
                      rows={2}
                      required
                      minLength={8}
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                      placeholder="House / Flat No., Street, Locality, State & PIN / Postal Code"
                      className="w-full px-3 py-2.5 bg-[#060911] border border-white/15 rounded-lg text-sm text-white"
                    />
                  </div>
                </div>

                {accountError && (
                  <p className="text-xs text-red-400">{accountError}</p>
                )}
                {accountMessage && (
                  <p className="text-xs text-emerald-400">{accountMessage}</p>
                )}

                <button
                  type="submit"
                  disabled={savingAccount}
                  className="px-4 py-2 border border-white/15 hover:bg-white/5 text-slate-200 text-xs font-medium rounded-lg"
                >
                  {savingAccount ? 'Updating...' : 'Save Account Details'}
                </button>
              </form>

              <div className="bg-[#0B1222] border border-white/10 rounded-xl p-6 space-y-4">
                <div className="text-xs font-medium text-emerald-400">
                  Selected Curriculum Stage
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  {selectableCourses.map((c, idx) => {
                    const selected = c.id === activeCourse.id;
                    const label =
                      COURSE_STAGE_DETAILS[c.id]?.stageLabel || `Stage ${idx + 1}`;
                    return (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => onSelectCourse(c)}
                        className={`p-3 rounded-lg border text-left transition-colors ${
                          selected
                            ? 'bg-[#0D172B] border-emerald-500/60'
                            : 'bg-[#080D1A] border-white/10 hover:border-white/25'
                        }`}
                      >
                        <div className="text-[11px] font-mono text-emerald-400">
                          {label}
                        </div>
                        <div className="text-sm font-semibold text-white mt-0.5">
                          {c.title}
                        </div>
                        <div className="font-mono text-xs text-slate-300 mt-1 tabular-nums flex items-baseline gap-1.5">
                          <span>{formatInr(c.priceInr)}</span>
                          {c.originalPriceInr > c.priceInr && (
                            <span className="text-[10px] text-slate-500 line-through">
                              {formatInr(c.originalPriceInr)}
                            </span>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
                <p className="text-[11px] text-slate-400">
                  Tip: Buying Starter (₹299) + Complete Course (₹499) together as the Combo costs{' '}
                  <strong className="text-emerald-400 font-mono">₹699 only</strong> (Save ₹99 vs ₹798).
                </p>
              </div>
            </div>

            {/* Right: Stage Summary & Explicit Payment Trigger */}
            <aside className="lg:col-span-5 bg-[#0B1222] border border-white/10 rounded-xl p-6 space-y-5">
              <div className="space-y-1">
                <div className="text-xs font-mono text-emerald-400">
                  {stageMeta?.stageLabel || activeCourse.category}
                </div>
                <h2 className="font-display text-xl font-semibold text-white">
                  {activeCourse.title}
                </h2>
                <p className="text-xs text-slate-300 leading-relaxed">
                  {activeCourse.description || stageMeta?.summary}
                </p>
              </div>

              <div className="p-4 rounded-lg bg-[#080D1A] border border-white/10 space-y-2 text-xs">
                <div className="flex justify-between">
                  <span className="text-slate-400">Student Account</span>
                  <span className="text-white font-medium">{displayName || user.email}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Stage Tuition</span>
                  <span className="font-mono text-white font-semibold tabular-nums">
                    {formatInr(activeCourse.priceInr)}
                  </span>
                </div>
                {isMentorship && (
                  <div className="flex justify-between pt-2 border-t border-white/10">
                    <span className="text-slate-400">
                      Batch #{mentorshipSettings.batchNumber} Seats
                    </span>
                    <span
                      className={`font-mono ${
                        isMentorshipClosed ? 'text-red-300' : 'text-emerald-400'
                      }`}
                    >
                      {isMentorshipClosed
                        ? 'Batch Closed'
                        : `${remainingSlots}/${mentorshipSettings.batchSlotSize} left`}
                    </span>
                  </div>
                )}
                {isMentorship && (
                  <div className="flex items-center gap-1.5 text-emerald-300 pt-1">
                    <Receipt className="w-3.5 h-3.5 shrink-0" />
                    <span>Includes official downloadable Mentorship Bill</span>
                  </div>
                )}
              </div>

              <div className="p-3.5 rounded-lg bg-[#080D1A] border border-emerald-500/20 text-xs text-slate-300 italic leading-relaxed">
                “Clarity precedes confidence. Preserve capital first, study market structure objectively, and never rush an unconfirmed setup.”
              </div>

              <label className="flex items-start gap-2.5 text-xs text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={agreedTerms}
                  onChange={(e) => setAgreedTerms(e.target.checked)}
                  className="mt-0.5 rounded border-white/20 bg-[#060911]"
                />
                <span>
                  I acknowledge that alphorix provides strictly trading education with no profit guarantees or advisory signals, and wish to continue.
                </span>
              </label>

              {isEnrolled ? (
                <button
                  type="button"
                  onClick={() => onOpenLearning(activeCourse.id)}
                  className="w-full py-3 px-5 bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-medium rounded-lg transition-colors flex items-center justify-center gap-2"
                >
                  Already Enrolled · Open Stage Lessons
                  <ArrowRight className="w-4 h-4" />
                </button>
              ) : isPending ? (
                <button
                  type="button"
                  onClick={() => onOpenLearning(activeCourse.id)}
                  className="w-full py-3 px-5 bg-amber-500/15 border border-amber-500/40 text-amber-200 text-sm font-medium rounded-lg flex items-center justify-center gap-2"
                >
                  Payment Submitted · Check Status
                  <ArrowRight className="w-4 h-4" />
                </button>
              ) : isMentorshipClosed ? (
                <button
                  type="button"
                  disabled
                  className="w-full py-3 px-5 bg-slate-800 border border-white/10 text-slate-400 text-sm font-medium rounded-lg cursor-not-allowed"
                >
                  Mentorship Batch Closed (10/10 Seats Filled)
                </button>
              ) : (
                <button
                  type="button"
                  disabled={!accountReady || !agreedTerms || savingAccount}
                  onClick={async () => {
                    setSavingAccount(true);
                    setAccountError('');
                    try {
                      const ok = await persistProfileIfNeeded();
                      if (ok) onProceedToPayment(activeCourse);
                    } catch (err) {
                      setAccountError(
                        err instanceof Error ? err.message : 'Unable to save student details.'
                      );
                    } finally {
                      setSavingAccount(false);
                    }
                  }}
                  className="w-full py-3 px-5 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 disabled:cursor-not-allowed text-white text-sm font-medium rounded-lg transition-colors flex items-center justify-center gap-2"
                >
                  <ShieldCheck className="w-4 h-4" />
                  {!accountReady
                    ? 'Enter Name, Phone, City & Address to Continue'
                    : `Continue to Payment (${formatInr(activeCourse.priceInr)})`}
                </button>
              )}
            </aside>
          </div>
        )}
      </div>
    </main>
  );
};

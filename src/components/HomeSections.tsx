import React from 'react';
import { motion } from 'motion/react';
import {
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle2,
  ExternalLink,
  Mail,
  Play,
  Search,
  ShieldCheck,
  TrendingUp,
  Users,
} from 'lucide-react';
import {
  ACADEMY_OVERVIEW,
  ACADEMY_SPOTLIGHT_ADS,
  CONTACT_EMAIL,
  COURSE_STAGE_DETAILS,
  DEFAULT_MENTORSHIP_SETTINGS,
  HERO_IMAGE_URL,
  INSTAGRAM_HANDLE,
  INSTAGRAM_URL,
  STARTER_COMPLETE_BUNDLE_COURSE,
  TRADING_QUOTES,
} from '../data/catalogBaseline';
import type { User } from 'firebase/auth';
import type { Course, DifficultyLevel, MentorshipSettings, UserProfile } from '../types/academy';
import { formatInr } from '../utils/formatters';
import { CourseArtwork } from './CourseArtwork';
import { TradingSimulatorWidget } from './TradingSimulatorWidget';
import { AcademySpecificationsSection } from './AcademySpecificationsSection';
import { ContactDeskForm } from './ContactDeskForm';
import { AboutBrandShowcase } from './AboutBrandShowcase';

interface HomeSectionsProps {
  courses: Course[];
  mentorshipSettings?: MentorshipSettings;
  user: User | null;
  profile: UserProfile | null;
  enrolledCourseIds: Set<string>;
  pendingCourseIds?: Set<string>;
  onExploreStage: (course: Course) => void;
  onExploreAllStages: () => void;
  onOpenCompare: () => void;
  onOpenMentorshipReel: () => void;
  onOpenSimulator: () => void;
  onOpenAbout: () => void;
  onOpenStudentMessages: () => void;
  onRequestSignIn: () => void;
  onSelectCourse: (course: Course) => void;
  onOpenLearning: (courseId: string) => void;
}

export const HomeSections: React.FC<HomeSectionsProps> = ({
  courses,
  mentorshipSettings = DEFAULT_MENTORSHIP_SETTINGS,
  user,
  profile,
  enrolledCourseIds,
  pendingCourseIds = new Set(),
  onExploreStage,
  onExploreAllStages,
  onOpenCompare,
  onOpenMentorshipReel,
  onOpenSimulator,
  onOpenAbout,
  onOpenStudentMessages,
  onRequestSignIn,
  onSelectCourse,
  onOpenLearning,
}) => {
  const [searchQuery, setSearchQuery] = React.useState('');
  const [selectedDifficulty, setSelectedDifficulty] = React.useState<string>('All');
  const [heroImgError, setHeroImgError] = React.useState(false);

  const remainingSeats = Math.max(
    0,
    mentorshipSettings.totalCapacity - mentorshipSettings.filledSlots
  );
  const isMentorshipCohortClosed =
    mentorshipSettings.manuallyClosed || remainingSeats <= 0;

  const difficulties: Array<'All' | DifficultyLevel> = [
    'All',
    'Beginner',
    'All Levels',
  ];

  const filteredCourses = React.useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return courses.filter((c) => {
      const diffMatch = selectedDifficulty === 'All' || c.difficulty === selectedDifficulty;
      const stageInfo = COURSE_STAGE_DETAILS[c.id];
      const textMatch =
        !q ||
        c.title.toLowerCase().includes(q) ||
        c.subtitle.toLowerCase().includes(q) ||
        c.category.toLowerCase().includes(q) ||
        (stageInfo?.stageLabel.toLowerCase().includes(q) ?? false);
      return diffMatch && textMatch;
    });
  }, [courses, searchQuery, selectedDifficulty]);

  const scrollToCourses = () => {
    document.getElementById('courses')?.scrollIntoView({ behavior: 'smooth' });
  };

  const scrollToHomeSimulator = () => {
    const el = document.getElementById('home-simulator');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' });
    } else {
      onOpenSimulator();
    }
  };

  const handleSpotlightAction = (
    target: 'stages' | 'simulator' | 'about' | 'mentorship',
    adId?: string
  ) => {
    if (adId === 'ad-scratch-to-mastery') {
      onOpenCompare();
      return;
    }
    if (target === 'simulator') {
      scrollToHomeSimulator();
      return;
    }
    if (target === 'about') {
      onOpenAbout();
      return;
    }
    if (target === 'mentorship') {
      const mentorshipCourse = courses.find((c) => c.id === 'mentorship');
      if (mentorshipCourse) {
        onExploreStage(mentorshipCourse);
        return;
      }
    }
    onExploreAllStages();
  };

  return (
    <main>
      {/* 1. Institutional Hero Section */}
      <section className="border-b border-white/10 bg-[#060911]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, ease: 'easeOut' }}
              className="lg:col-span-6 flex flex-col justify-between space-y-8 min-w-0"
            >
              <div className="space-y-5">
                <div className="text-xs font-medium text-emerald-400 tracking-wide">
                  alphorix Trading Academy · Institutional ICT Education
                </div>
                <h1
                  className="font-display font-semibold text-white tracking-tight leading-[1.08]"
                  style={{ fontSize: 'clamp(2.15rem, 4vw, 3.6rem)', textWrap: 'balance' }}
                >
                  Structured ICT Market Education &amp; Risk Discipline
                </h1>
                <p className="text-base sm:text-lg text-slate-300 leading-relaxed max-w-xl">
                  An educational trading academy designed to help beginners and intermediate learners read ICT market concepts progressively from scratch to mastery. Try our interactive Buy or Sell simulator and explore our three-stage curriculum prior to registration.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3.5">
                <button
                  type="button"
                  onClick={scrollToCourses}
                  className="px-6 py-3 bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-medium rounded-lg transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0"
                >
                  Explore 3 Stages
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={scrollToHomeSimulator}
                  className="px-5 py-3 border border-emerald-500/40 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-300 text-sm font-medium rounded-lg transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0"
                >
                  <Play className="w-4 h-4" />
                  Try Market Simulator
                </button>
                <button
                  type="button"
                  onClick={onOpenAbout}
                  className="px-5 py-3 border border-white/20 hover:bg-white/5 text-white text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0"
                >
                  About the Academy
                </button>
              </div>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, scale: 0.985 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.5, ease: 'easeOut', delay: 0.08 }}
              className="lg:col-span-6 min-w-0"
            >
              <div className="relative h-72 sm:h-96 lg:h-full min-h-[320px] rounded-xl overflow-hidden border border-white/10 bg-[#0B1222]">
                {!heroImgError ? (
                  <img
                    src={HERO_IMAGE_URL}
                    alt="alphorix trading charts and market analysis workspace"
                    referrerPolicy="no-referrer"
                    onError={() => setHeroImgError(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full bg-gradient-to-br from-[#0D1526] to-[#060911] flex items-center justify-center p-8 text-sm text-slate-400">
                    alphorix Trading Academy
                  </div>
                )}
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#060911]/85 via-[#060911]/20 to-transparent" />
                <div className="absolute bottom-5 left-5 right-5 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-200">
                  <span>Three-Stage Curriculum · Pure Market Education</span>
                  <span className="font-mono text-emerald-400">Liquidity &amp; Risk Control</span>
                </div>
              </div>
            </motion.div>
          </div>

          {/* 4-Column Trust & Quote Strip */}
          <div className="mt-12 pt-8 border-t border-white/10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            <div>
              <div className="font-display text-xl sm:text-2xl font-semibold text-white">
                3 Stages
              </div>
              <div className="text-xs text-slate-400 mt-1">
                Progressive Curriculum Architecture
              </div>
            </div>
            <div>
              <div className="font-display text-xl sm:text-2xl font-semibold text-white">
                Capital Discipline
              </div>
              <div className="text-xs text-slate-400 mt-1">
                Objective Education · Zero Advisory Signals
              </div>
            </div>
            <div>
              <div className="font-display text-lg sm:text-xl font-semibold text-white italic">
                “Time precedes price.”
              </div>
              <div className="text-xs text-slate-400 mt-1">
                Patience awaits liquidity delivery before execution
              </div>
            </div>
            <div>
              <div className="font-mono text-lg sm:text-xl font-semibold text-emerald-400">
                {INSTAGRAM_HANDLE}
              </div>
              <div className="text-xs text-slate-400 mt-1 truncate">
                {CONTACT_EMAIL}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Executive Promotional Spotlight Ads */}
      <section className="py-12 lg:py-16 bg-[#080D1A] border-b border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
            <div className="space-y-1.5 max-w-2xl">
              <div className="text-xs font-medium text-emerald-400">
                Featured Academy Announcements
              </div>
              <h2 className="font-display text-2xl sm:text-3xl font-semibold text-white tracking-tight">
                Start Learning With Full Transparency
              </h2>
            </div>
            <button
              type="button"
              onClick={onOpenCompare}
              className="text-xs font-medium text-emerald-400 hover:text-emerald-300 inline-flex items-center gap-1.5 self-start lg:self-auto transition-colors"
            >
              Compare All Stages
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {ACADEMY_SPOTLIGHT_ADS.map((ad, idx) => {
              const isMentorshipAd = ad.target === 'mentorship';
              const badgeLine = isMentorshipAd
                ? isMentorshipCohortClosed
                  ? `Stage 3 · Batch #${mentorshipSettings.batchNumber} Closed`
                  : `Stage 3 · ₹1,999 · ${remainingSeats}/${mentorshipSettings.batchSlotSize} Seats Open`
                : ad.priceHighlight;

              return (
                <motion.div
                  key={ad.id}
                  initial={{ opacity: 0, y: 16 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.2 }}
                  transition={{ duration: 0.35, delay: idx * 0.08 }}
                  whileHover={{ y: -3 }}
                  className={`rounded-xl p-6 sm:p-7 flex flex-col justify-between gap-6 border transition-colors ${
                    isMentorshipAd
                      ? 'bg-gradient-to-br from-[#0F1B2E] via-[#0B1222] to-[#08121A] border-emerald-500/40 hover:border-emerald-400/70'
                      : 'bg-[#0B1222] border-white/10 hover:border-emerald-500/40'
                  }`}
                >
                  <div className="space-y-3.5">
                    <div className="flex items-center justify-between gap-2 text-[11px] font-mono">
                      <span className="text-emerald-400 uppercase tracking-wider">
                        {ad.eyebrow}
                      </span>
                      <span className="text-slate-300">{badgeLine}</span>
                    </div>

                    <div className="flex items-start gap-3">
                      <div className="w-9 h-9 rounded-lg bg-emerald-500/10 border border-emerald-500/25 flex items-center justify-center shrink-0 mt-0.5">
                        {idx === 0 ? (
                          <BookOpen className="w-4 h-4 text-emerald-400" />
                        ) : idx === 1 ? (
                          <Award className="w-4 h-4 text-emerald-400" />
                        ) : (
                          <TrendingUp className="w-4 h-4 text-emerald-400" />
                        )}
                      </div>
                      <h3 className="font-display text-lg sm:text-xl font-semibold text-white leading-snug">
                        {ad.headline}
                      </h3>
                    </div>

                    <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                      {ad.body}
                    </p>
                  </div>

                  <div className="pt-4 border-t border-white/10 flex items-center justify-between gap-3">
                    <span className="text-[11px] font-mono text-slate-400">
                      alphorix Official
                    </span>
                    <button
                      type="button"
                      onClick={() => handleSpotlightAction(ad.target, ad.id)}
                      className={`px-4 py-2 text-xs font-medium rounded-lg inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                        isMentorshipAd
                          ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                          : 'border border-emerald-500/35 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-300'
                      }`}
                    >
                      <span>{ad.ctaLabel}</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </motion.div>
              );
            })}
          </div>

          {/* Executive Full-Width Promotional Banner */}
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.25 }}
            transition={{ duration: 0.4 }}
            className="rounded-xl bg-gradient-to-r from-[#0C1729] via-[#0A1322] to-[#081915] border border-emerald-500/30 p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6"
          >
            <div className="space-y-2 max-w-3xl">
              <div className="flex flex-wrap items-center gap-3 text-xs font-mono text-emerald-400">
                <span className="inline-flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4" />
                  100% Pure ICT Education
                </span>
                <span className="text-slate-500">·</span>
                <span className="inline-flex items-center gap-1.5">
                  <Users className="w-4 h-4" />
                  Batch #{mentorshipSettings.batchNumber} Active
                </span>
              </div>
              <h3 className="font-display text-xl sm:text-2xl font-semibold text-white">
                Starter (₹299) · Complete Course (₹499) · Buy Both Combo (₹699) · 10-Seat Mentorship (₹1,999)
              </h3>
              <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                Start with Starter (₹299) or Complete Course (₹499)—or buy Starter + Complete Course together for ₹699 only (Save ₹99). Or join our focused 10-seat Direct Mentorship cohort with personal chart audits and an official Mentorship Bill. Zero fake signals.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={onOpenMentorshipReel}
                className="px-5 py-2.5 border border-white/20 hover:bg-white/5 text-white text-xs sm:text-sm font-medium rounded-lg inline-flex items-center gap-2 transition-colors whitespace-nowrap"
              >
                <Play className="w-4 h-4 text-emerald-400" />
                Watch Briefing Reel
              </button>
              <button
                type="button"
                onClick={scrollToCourses}
                className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs sm:text-sm font-medium rounded-lg inline-flex items-center gap-2 transition-colors whitespace-nowrap"
              >
                Choose Your Stage
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </motion.div>
        </div>
      </section>

      {/* 3. Three-Stage Curriculum Catalog */}
      <section id="courses" className="py-16 lg:py-24 bg-[#070B14] border-b border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
            <div className="space-y-2 max-w-2xl">
              <div className="text-xs font-medium text-emerald-400">
                Curriculum Architecture
              </div>
              <h2 className="font-display text-3xl sm:text-4xl font-semibold text-white tracking-tight">
                Three Progressive Stages
              </h2>
              <p className="text-sm sm:text-base text-slate-300">
                Inspect each stage overview, lesson syllabus, and cohort parameters below. Joining requires student account registration first.
              </p>
            </div>

            <div className="w-full lg:w-80 relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search stages..."
                aria-label="Search curriculum stages"
                className="w-full pl-10 pr-4 py-2.5 bg-[#0D1526] border border-white/10 rounded-lg text-sm text-white placeholder:text-slate-500"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-1.5">
              {difficulties.map((diff) => (
                <button
                  key={diff}
                  type="button"
                  onClick={() => setSelectedDifficulty(diff)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 ${
                    selectedDifficulty === diff
                      ? 'border-emerald-500 bg-emerald-500/15 text-emerald-300'
                      : 'border-white/10 bg-[#0D1526] text-slate-400 hover:text-white'
                  }`}
                >
                  {diff}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={onExploreAllStages}
              className="text-xs font-medium text-emerald-400 hover:text-emerald-300 inline-flex items-center gap-1.5 transition-colors"
            >
              Open Full Curriculum Explorer
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* 3-Column Stages Grid */}
          {filteredCourses.length === 0 ? (
            <div className="border border-white/10 rounded-xl bg-[#0D1526] p-10 text-center space-y-3">
              <p className="text-sm text-slate-300">No curriculum stages matched your filter.</p>
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setSelectedDifficulty('All');
                }}
                className="px-4 py-2 text-xs font-medium bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg"
              >
                Reset Filter
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredCourses.map((course, idx) => {
                const isEnrolled = enrolledCourseIds.has(course.id);
                const isPending = !isEnrolled && pendingCourseIds.has(course.id);
                const isMentorship = course.id === 'mentorship';
                const remainingSlots = Math.max(
                  0,
                  mentorshipSettings.totalCapacity - mentorshipSettings.filledSlots
                );
                const isMentorshipClosed =
                  isMentorship && (mentorshipSettings.manuallyClosed || remainingSlots <= 0);
                const stageMeta = COURSE_STAGE_DETAILS[course.id];
                const stageLabel = stageMeta?.stageLabel || `Stage ${idx + 1}`;
                const summaryText = stageMeta?.summary || course.description || course.subtitle;
                const bullets =
                  course.outcomes.length > 0
                    ? course.outcomes.slice(0, 3)
                    : stageMeta?.highlights || [];

                return (
                  <article
                    key={course.id}
                    className="group flex flex-col bg-[#0B1222] border border-white/10 rounded-xl overflow-hidden hover:border-emerald-500/40 transition-colors"
                  >
                    <button
                      type="button"
                      onClick={() => onExploreStage(course)}
                      className="aspect-[4/3] w-full overflow-hidden border-b border-white/10 text-left block"
                    >
                      <CourseArtwork
                        thumbnailUrl={course.thumbnailUrl}
                        svgMotif={course.svgMotif}
                        title={course.title}
                      />
                    </button>

                    <div className="p-6 flex-1 flex flex-col justify-between gap-5">
                      <div className="space-y-3">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="font-mono text-[11px] text-emerald-400">
                              {stageLabel}
                            </div>
                            <h3 className="font-display text-xl font-semibold text-white tracking-tight mt-0.5">
                              <button
                                type="button"
                                onClick={() => onExploreStage(course)}
                                className="text-left hover:text-emerald-400 transition-colors"
                              >
                                {course.title}
                              </button>
                            </h3>
                          </div>
                          {isMentorship && (
                            <span
                              className={`text-[11px] font-mono px-2 py-0.5 rounded border shrink-0 ${
                                isMentorshipClosed
                                  ? 'bg-red-500/10 border-red-500/30 text-red-300'
                                  : 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                              }`}
                            >
                              {isMentorshipClosed
                                ? `Batch ${mentorshipSettings.batchNumber} Closed`
                                : `${remainingSlots}/${mentorshipSettings.batchSlotSize} Seats`}
                            </span>
                          )}
                        </div>

                        {summaryText && (
                          <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                            {summaryText}
                          </p>
                        )}

                        {bullets.length > 0 && (
                          <ul className="space-y-2 pt-1">
                            {bullets.map((point, i) => (
                              <li
                                key={i}
                                className="flex items-start gap-2 text-xs text-slate-400"
                              >
                                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                                <span>{point}</span>
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>

                      <div className="pt-4 border-t border-white/10 flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-baseline gap-2">
                          <span className="font-mono text-base font-semibold text-slate-200 tabular-nums">
                            {formatInr(course.priceInr)}
                          </span>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => onSelectCourse(course)}
                            className="px-3 py-2 text-xs font-medium text-slate-300 hover:text-white border border-white/10 hover:bg-white/5 rounded-lg transition-colors whitespace-nowrap"
                          >
                            Overview
                          </button>
                          {isEnrolled ? (
                            <button
                              type="button"
                              onClick={() => onOpenLearning(course.id)}
                              className="px-3.5 py-2 text-xs font-medium bg-emerald-600/20 border border-emerald-500/40 text-emerald-300 hover:bg-emerald-600/30 rounded-lg transition-colors whitespace-nowrap"
                            >
                              Open Stage
                            </button>
                          ) : isPending ? (
                            <button
                              type="button"
                              onClick={() => onOpenLearning(course.id)}
                              className="px-3.5 py-2 text-xs font-medium bg-amber-500/15 border border-amber-500/40 text-amber-200 hover:bg-amber-500/25 rounded-lg transition-colors whitespace-nowrap"
                            >
                              Pending Review
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => onExploreStage(course)}
                              className="px-3.5 py-2 text-xs font-medium bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg transition-colors whitespace-nowrap"
                            >
                              Explore Stage
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}

          {/* Starter + Complete Course Combo Callout */}
          {(() => {
            const isComboEnrolled = enrolledCourseIds.has(STARTER_COMPLETE_BUNDLE_COURSE.id);
            const isComboPending = !isComboEnrolled && pendingCourseIds.has(STARTER_COMPLETE_BUNDLE_COURSE.id);
            return (
              <div className="rounded-xl bg-gradient-to-r from-[#0C1729] via-[#0B1222] to-[#081915] border border-emerald-500/40 p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
                <div className="space-y-2 max-w-2xl">
                  <div className="font-mono text-xs text-emerald-400">
                    Stage 1 + Stage 2 Value Bundle · Save ₹99
                  </div>
                  <h3 className="font-display text-xl sm:text-2xl font-semibold text-white tracking-tight">
                    Buy Starter (₹299) + Complete Course (₹499) Together for ₹699 Only
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                    Instead of paying ₹798 separately, unlock both Stage 1 Starter and Stage 2 Complete Course in one combined enrollment for{' '}
                    <strong className="text-white font-mono">₹699</strong> only. All foundational and full ICT modules unlock together inside My Learning.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-4 shrink-0">
                  <div className="text-left sm:text-right">
                    <div className="text-xs font-mono text-slate-400 line-through tabular-nums">
                      ₹798
                    </div>
                    <div className="font-mono text-2xl font-semibold text-emerald-400 tabular-nums">
                      {formatInr(STARTER_COMPLETE_BUNDLE_COURSE.priceInr)}
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => onSelectCourse(STARTER_COMPLETE_BUNDLE_COURSE)}
                      className="px-4 py-2.5 text-xs font-medium text-slate-200 hover:text-white border border-white/15 hover:bg-white/5 rounded-lg transition-colors whitespace-nowrap"
                    >
                      Combo Overview
                    </button>
                    {isComboEnrolled ? (
                      <button
                        type="button"
                        onClick={() => onOpenLearning(STARTER_COMPLETE_BUNDLE_COURSE.id)}
                        className="px-5 py-2.5 text-xs sm:text-sm font-medium bg-emerald-600/20 border border-emerald-500/40 text-emerald-300 hover:bg-emerald-600/30 rounded-lg transition-colors whitespace-nowrap"
                      >
                        Open Combo Library
                      </button>
                    ) : isComboPending ? (
                      <button
                        type="button"
                        onClick={() => onOpenLearning(STARTER_COMPLETE_BUNDLE_COURSE.id)}
                        className="px-5 py-2.5 text-xs sm:text-sm font-medium bg-amber-500/15 border border-amber-500/40 text-amber-200 hover:bg-amber-500/25 rounded-lg transition-colors whitespace-nowrap"
                      >
                        Combo Pending Review
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onExploreStage(STARTER_COMPLETE_BUNDLE_COURSE)}
                        className="px-5 py-2.5 text-xs sm:text-sm font-medium bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg inline-flex items-center gap-2 transition-colors whitespace-nowrap"
                      >
                        <span>Get Both for ₹699</span>
                        <ArrowRight className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })()}
        </div>
      </section>

      {/* 3B. Live Interactive Beginner Trading Simulator on Home Page */}
      <section
        id="home-simulator"
        className="py-16 lg:py-24 bg-[#070B14] border-b border-white/10"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <TradingSimulatorWidget
            embedded
            onExploreStage={(stageId) => {
              const match = stageId ? courses.find((c) => c.id === stageId) : undefined;
              if (match) {
                onExploreStage(match);
              } else {
                onExploreAllStages();
              }
            }}
            onOpenFullSimulator={onOpenSimulator}
          />
        </div>
      </section>

      {/* 3C. Detailed Stage Specifications & FAQ Disclosures */}
      <AcademySpecificationsSection
        onOpenStage={(stageId) => {
          if (stageId === STARTER_COMPLETE_BUNDLE_COURSE.id) {
            onExploreStage(STARTER_COMPLETE_BUNDLE_COURSE);
            return;
          }
          const match = courses.find((c) => c.id === stageId);
          if (match) {
            onExploreStage(match);
          } else {
            onExploreAllStages();
          }
        }}
        onOpenCompare={onOpenCompare}
        onOpenMentorshipReel={onOpenMentorshipReel}
      />

      {/* 4. Methodology, Join Steps & 2-Slide Video Briefings */}
      <section id="curriculum" className="py-16 lg:py-24 bg-[#060911] border-b border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
          <div className="max-w-2xl space-y-2">
            <div className="text-xs font-medium text-emerald-400">How to Join</div>
            <h2 className="font-display text-3xl sm:text-4xl font-semibold text-white tracking-tight">
              Structured Steps to Join &amp; Access Courses
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="md:col-span-2 bg-[#0B1222] border border-white/10 rounded-xl p-6 sm:p-8 space-y-3">
              <div className="font-mono text-xs text-emerald-400">
                01. Curriculum &amp; Philosophy Review
              </div>
              <h3 className="font-display text-xl font-semibold text-white">
                Evaluate methodology and stage scope prior to registration
              </h3>
              <p className="text-sm text-slate-300 leading-relaxed max-w-2xl">
                Review our three structured learning stages covering liquidity delivery, Fair Value Gaps, Killzone timing, and fixed risk allocation without commercial pressure.
              </p>
            </div>

            <div className="bg-[#0B1222] border border-white/10 rounded-xl p-6 sm:p-8 space-y-3">
              <div className="font-mono text-xs text-emerald-400">02. Account Registration</div>
              <h3 className="font-display text-xl font-semibold text-white">
                Dedicated student account
              </h3>
              <p className="text-sm text-slate-300 leading-relaxed">
                Establish your student account first so stage access, progress, and receipts remain tied permanently to your profile.
              </p>
            </div>

            <div className="bg-[#0B1222] border border-white/10 rounded-xl p-6 sm:p-8 space-y-3">
              <div className="font-mono text-xs text-emerald-400">03. Principled Study Discipline</div>
              <h3 className="font-display text-xl font-semibold text-white">
                Clarity &amp; capital protection first
              </h3>
              <p className="text-sm text-slate-300 leading-relaxed italic">
                “Patience, clear invalidation, and disciplined capital preservation precede every decision—education comes before market exposure.”
              </p>
            </div>

            <div className="md:col-span-2 bg-[#0B1222] border border-white/10 rounded-xl p-6 sm:p-8 space-y-3">
              <div className="font-mono text-xs text-emerald-400">
                04. Portal Library &amp; Official Mentorship Bill
              </div>
              <h3 className="font-display text-xl font-semibold text-white">
                Protected learning library &amp; downloadable cohort bill
              </h3>
              <p className="text-sm text-slate-300 leading-relaxed max-w-2xl">
                Upon payment verification, uploaded stage videos unlock inside My Learning. Approved Stage 3 Mentorship participants receive an official downloadable Mentorship Bill and private cohort access.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 5. About alphorix Academy & Trading Quotes */}
      <section id="about" className="py-16 lg:py-24 bg-[#070B14] border-b border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
            <div className="lg:col-span-7 flex flex-col justify-center space-y-5">
              <div className="space-y-3 max-w-2xl">
                <div className="text-xs font-medium text-emerald-400">
                  {ACADEMY_OVERVIEW.eyebrow}
                </div>
                <h2 className="font-display text-2xl sm:text-3xl font-semibold text-white">
                  {ACADEMY_OVERVIEW.headline}
                </h2>
                <p className="text-sm text-slate-300 leading-relaxed">
                  {ACADEMY_OVERVIEW.summary}
                </p>
              </div>
              <div>
                <button
                  type="button"
                  onClick={onOpenAbout}
                  className="px-4 py-2.5 rounded-lg border border-white/15 bg-[#0B1222] hover:border-emerald-500/50 text-xs font-medium text-white inline-flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors"
                >
                  View About Page
                  <ArrowRight className="w-3.5 h-3.5 text-emerald-400" />
                </button>
              </div>
            </div>

            <div className="lg:col-span-5">
              <AboutBrandShowcase compact />
            </div>
          </div>

          <div className="bg-[#0B1222] border border-white/10 rounded-xl p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
            <div className="lg:col-span-5 space-y-2">
              <div className="font-mono text-xs text-emerald-400">
                {ACADEMY_OVERVIEW.experienceBadge}
              </div>
              <h3 className="font-display text-xl font-semibold text-white">
                Educational Curriculum Scope
              </h3>
              <p className="text-sm text-slate-300 leading-relaxed">
                alphorix is structured solely as an educational platform for studying and reading ICT market concepts from foundational basics to mastery—without investment advice, signals, or return guarantees.
              </p>
            </div>
            <div className="lg:col-span-7 space-y-3 border-t lg:border-t-0 lg:border-l border-white/10 pt-5 lg:pt-0 lg:pl-8">
              {ACADEMY_OVERVIEW.pillars.map((pillar, i) => (
                <div
                  key={i}
                  className="flex items-start gap-2.5 text-xs sm:text-sm text-slate-300"
                >
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  <span>{pillar}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Core Trading Quotes */}
          <div className="pt-4 space-y-6">
            <div className="space-y-1">
              <div className="text-xs font-medium text-emerald-400">Trading Quotes &amp; Mindset</div>
              <h3 className="font-display text-xl sm:text-2xl font-semibold text-white">
                Core Disciplines Applied Across Every Session
              </h3>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {TRADING_QUOTES.map((item) => (
                <blockquote
                  key={item.label}
                  className="bg-[#0B1222] border border-white/10 rounded-xl p-6 flex flex-col justify-between gap-4"
                >
                  <p className="text-sm sm:text-base text-slate-200 leading-relaxed italic">
                    “{item.quote}”
                  </p>
                  <footer className="text-xs font-mono text-emerald-400 pt-3 border-t border-white/10">
                    {item.label}
                  </footer>
                </blockquote>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 6. Direct Contact & Admin Message Desk */}
      <section id="contact" className="py-16 lg:py-24 bg-[#060911]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="bg-[#0B1222] border border-white/10 rounded-xl p-6 sm:p-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-5 space-y-5 min-w-0">
              <div className="space-y-3">
                <div className="text-xs font-medium text-emerald-400">Official Communications</div>
                <h2 className="font-display text-2xl sm:text-3xl font-semibold text-white tracking-tight">
                  Support &amp; Message Admin Desk
                </h2>
                <p className="text-sm text-slate-300 leading-relaxed">
                  Send a direct message to the alphorix Administrator right here for stage guidance, UTR payment checks, or Stage 3 mentorship seats—or reach us via email and Instagram.
                </p>
              </div>

              <div className="p-5 rounded-xl bg-[#080D1A] border border-white/10 space-y-4 text-xs sm:text-sm min-w-0">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-slate-400">Official Email</span>
                  <a
                    href={`mailto:${CONTACT_EMAIL}`}
                    className="font-mono text-emerald-400 font-semibold hover:underline break-all"
                  >
                    {CONTACT_EMAIL}
                  </a>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-white/10">
                  <span className="text-slate-400">Instagram Profile</span>
                  <a
                    href={INSTAGRAM_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-mono text-emerald-400 font-semibold hover:underline"
                  >
                    {INSTAGRAM_HANDLE}
                  </a>
                </div>
              </div>

              <div className="flex flex-wrap gap-3">
                <a
                  href={`mailto:${CONTACT_EMAIL}`}
                  className="py-2.5 px-5 border border-white/15 hover:bg-white/5 text-white text-xs sm:text-sm font-medium rounded-lg transition-colors inline-flex items-center gap-2"
                >
                  <Mail className="w-4 h-4 text-emerald-400" />
                  <span>Send Email</span>
                </a>
                <a
                  href={INSTAGRAM_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="py-2.5 px-5 border border-emerald-500/40 bg-emerald-600/15 hover:bg-emerald-600/25 text-emerald-300 text-xs sm:text-sm font-medium rounded-lg transition-colors inline-flex items-center gap-2"
                >
                  <span>Instagram</span>
                  <ExternalLink className="w-4 h-4" />
                </a>
              </div>
            </div>

            <div className="lg:col-span-7 min-w-0">
              <ContactDeskForm
                user={user}
                profile={profile}
                courses={courses}
                onOpenStudentMessages={onOpenStudentMessages}
                onRequestSignIn={onRequestSignIn}
              />
            </div>
          </div>
        </div>
      </section>
    </main>
  );
};

import React from 'react';
import { motion } from 'motion/react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Minus,
  Play,
  ShieldCheck,
} from 'lucide-react';
import {
  COURSE_STAGE_DETAILS,
  DEFAULT_MENTORSHIP_SETTINGS,
  STARTER_COMPLETE_BUNDLE_COURSE,
} from '../data/catalogBaseline';
import type { Course, MentorshipSettings } from '../types/academy';
import { formatInr } from '../utils/formatters';

interface CompareStagesPageProps {
  courses: Course[];
  mentorshipSettings?: MentorshipSettings;
  enrolledCourseIds: Set<string>;
  pendingCourseIds: Set<string>;
  onExploreStage: (course: Course) => void;
  onStartEnrollment: (course: Course) => void;
  onOpenLearning: (courseId: string) => void;
  onWatchMentorshipReel: () => void;
  onNavigateHome: () => void;
}

type MatrixCategory = 'all' | 'curriculum' | 'mentorship';

interface ComparisonRow {
  feature: string;
  category: 'curriculum' | 'mentorship';
  starter: string | boolean;
  complete: string | boolean;
  mentorship: string | boolean;
}

const COMPARISON_ROWS: ComparisonRow[] = [
  {
    feature: 'Stage Level & Progression',
    category: 'curriculum',
    starter: 'Stage 1 · Beginner Foundation',
    complete: 'Stage 2 · All Levels (Full ICT)',
    mentorship: 'Stage 3 · Guided Cohort Mastery',
  },
  {
    feature: 'Best Suited For',
    category: 'curriculum',
    starter: 'Learners starting from scratch',
    complete: 'Self-paced end-to-end learners',
    mentorship: 'Learners wanting personal coaching',
  },
  {
    feature: 'Chart Literacy & Risk Boundaries',
    category: 'curriculum',
    starter: true,
    complete: true,
    mentorship: true,
  },
  {
    feature: 'Full ICT Liquidity, FVG & Killzones',
    category: 'curriculum',
    starter: 'Core Intro Only',
    complete: true,
    mentorship: true,
  },
  {
    feature: 'Uploaded Video Lessons in My Learning',
    category: 'curriculum',
    starter: 'Stage 1 Videos',
    complete: 'Full Stage 2 Library',
    mentorship: 'Cohort Recordings + Full Access',
  },
  {
    feature: 'Prerequisites',
    category: 'curriculum',
    starter: 'None — starts from zero',
    complete: 'Covers Basics to Mastery',
    mentorship: 'Any level committed to weekly review',
  },
  {
    feature: 'ICT Liquidity Sweep & Displacement',
    category: 'curriculum',
    starter: 'Equal Highs / Lows Intro',
    complete: true,
    mentorship: 'Full Deep-Dive + Chart Audits',
  },
  {
    feature: 'Killzone Session Timing (IST & EST)',
    category: 'curriculum',
    starter: 'Overview',
    complete: true,
    mentorship: true,
  },
  {
    feature: 'Capital Risk & Invalidation Policy',
    category: 'curriculum',
    starter: 'Fixed 1% Risk Rule',
    complete: 'Multi-Session Risk Rules',
    mentorship: 'Personalized Journal & Risk Review',
  },
  {
    feature: 'One-on-One Personal Guidance',
    category: 'mentorship',
    starter: false,
    complete: false,
    mentorship: true,
  },
  {
    feature: 'Weekly Structured Classes',
    category: 'mentorship',
    starter: false,
    complete: false,
    mentorship: true,
  },
  {
    feature: 'Direct Doubt Clearance',
    category: 'mentorship',
    starter: 'Portal Message & Email Desk',
    complete: 'Portal Message & Email Desk',
    mentorship: 'Direct Cohort + 1-on-1 Clearance',
  },
  {
    feature: 'Private 10-Seat Batch WhatsApp Group',
    category: 'mentorship',
    starter: false,
    complete: false,
    mentorship: true,
  },
  {
    feature: 'Official Downloadable Mentorship Bill',
    category: 'mentorship',
    starter: 'Portal Payment Receipt',
    complete: 'Portal Payment Receipt',
    mentorship: 'Official Mentorship Bill + Receipt',
  },
  {
    feature: 'Batch Seat Limit',
    category: 'mentorship',
    starter: 'Open Self-Paced',
    complete: 'Open Self-Paced',
    mentorship: 'Strictly 10 Seats / Batch',
  },
  {
    feature: 'Buy / Sell Tips or Trade Signals',
    category: 'curriculum',
    starter: 'None — Pure Education',
    complete: 'None — Pure Education',
    mentorship: 'None — Pure Education',
  },
];

export const CompareStagesPage: React.FC<CompareStagesPageProps> = ({
  courses,
  mentorshipSettings = DEFAULT_MENTORSHIP_SETTINGS,
  enrolledCourseIds,
  pendingCourseIds,
  onExploreStage,
  onStartEnrollment,
  onOpenLearning,
  onWatchMentorshipReel,
  onNavigateHome,
}) => {
  const [filterCategory, setFilterCategory] = React.useState<MatrixCategory>('all');

  const orderedCourses = React.useMemo(() => {
    const order = ['starter', 'complete-course', 'mentorship'];
    return [...courses].sort((a, b) => {
      const ia = order.indexOf(a.id);
      const ib = order.indexOf(b.id);
      return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
    });
  }, [courses]);

  const remainingSeats = Math.max(
    0,
    mentorshipSettings.totalCapacity - mentorshipSettings.filledSlots
  );
  const isMentorshipClosed = mentorshipSettings.manuallyClosed || remainingSeats <= 0;

  const visibleRows = COMPARISON_ROWS.filter(
    (row) => filterCategory === 'all' || row.category === filterCategory
  );

  const renderCell = (value: string | boolean, highlight = false) => {
    if (value === true) {
      return (
        <span className="inline-flex items-center gap-1.5 text-emerald-400 font-medium text-xs sm:text-sm">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>Included</span>
        </span>
      );
    }
    if (value === false) {
      return (
        <span className="inline-flex items-center gap-1 text-slate-500 text-xs">
          <Minus className="w-4 h-4" />
        </span>
      );
    }
    return (
      <span
        className={`text-xs sm:text-sm ${
          highlight ? 'text-emerald-300 font-medium' : 'text-slate-300'
        }`}
      >
        {value}
      </span>
    );
  };

  return (
    <main className="bg-[#060911] min-h-[calc(100vh-4rem)] py-10 sm:py-14">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
        {/* Header */}
        <section className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 border-b border-white/10 pb-8">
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
              Side-by-Side Curriculum Comparison
            </div>
            <h1 className="font-display text-3xl sm:text-4xl font-semibold text-white tracking-tight">
              Compare All 3 Stages at alphorix
            </h1>
            <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
              Review pricing (Starter ₹299, Complete Course ₹499, or buy both together for ₹699 only), lesson format, one-on-one coaching, weekly classes, doubt clearance, and private WhatsApp batch access side by side.
            </p>
          </div>

          <button
            type="button"
            onClick={onWatchMentorshipReel}
            className="px-5 py-2.5 rounded-lg border border-emerald-500/40 bg-emerald-600/15 hover:bg-emerald-600/25 text-emerald-300 text-xs sm:text-sm font-medium inline-flex items-center gap-2 self-start lg:self-auto whitespace-nowrap shrink-0 transition-colors"
          >
            <Play className="w-4 h-4" />
            Watch Briefing Reel
          </button>
        </section>

        {/* 3 Stage Summary Cards */}
        <section className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {orderedCourses.map((course, idx) => {
            const meta = COURSE_STAGE_DETAILS[course.id];
            const isMentorship = course.id === 'mentorship';
            const isEnrolled = enrolledCourseIds.has(course.id);
            const isPending = !isEnrolled && pendingCourseIds.has(course.id);
            const closed = isMentorship && isMentorshipClosed;

            return (
              <motion.div
                key={course.id}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3, delay: idx * 0.06 }}
                className={`rounded-xl p-6 flex flex-col justify-between gap-6 border ${
                  isMentorship
                    ? 'bg-gradient-to-b from-[#0E1A2E] to-[#0B1222] border-emerald-500/50'
                    : 'bg-[#0B1222] border-white/10'
                }`}
              >
                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-2 text-xs font-mono">
                    <span className="text-emerald-400">
                      {meta?.stageLabel || `Stage ${idx + 1}`}
                    </span>
                    {isMentorship && (
                      <span className={closed ? 'text-red-300' : 'text-emerald-300'}>
                        {closed
                          ? `Batch #${mentorshipSettings.batchNumber} Closed`
                          : `${remainingSeats}/${mentorshipSettings.batchSlotSize} Seats Open`}
                      </span>
                    )}
                  </div>

                  <div>
                    <h2 className="font-display text-2xl font-semibold text-white">
                      {course.title}
                    </h2>
                    <div className="font-mono text-2xl font-semibold text-emerald-400 tabular-nums mt-2">
                      {formatInr(course.priceInr)}
                    </div>
                  </div>

                  <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                    {meta?.summary || course.description}
                  </p>

                  <ul className="space-y-2 pt-2 border-t border-white/10">
                    {(meta?.highlights || []).map((item, i) => (
                      <li key={i} className="flex items-start gap-2 text-xs text-slate-300">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="space-y-2.5 pt-2">
                  {isEnrolled ? (
                    <button
                      type="button"
                      onClick={() => onOpenLearning(course.id)}
                      className="w-full py-2.5 px-4 bg-emerald-600/20 border border-emerald-500/40 text-emerald-300 hover:bg-emerald-600/30 text-xs sm:text-sm font-medium rounded-lg transition-colors"
                    >
                      Open in My Learning
                    </button>
                  ) : isPending ? (
                    <button
                      type="button"
                      onClick={() => onOpenLearning(course.id)}
                      className="w-full py-2.5 px-4 bg-amber-500/15 border border-amber-500/40 text-amber-200 hover:bg-amber-500/25 text-xs sm:text-sm font-medium rounded-lg transition-colors"
                    >
                      Pending Confirmation
                    </button>
                  ) : closed ? (
                    <button
                      type="button"
                      disabled
                      className="w-full py-2.5 px-4 bg-slate-800 border border-white/10 text-slate-400 text-xs sm:text-sm font-medium rounded-lg cursor-not-allowed"
                    >
                      Batch #{mentorshipSettings.batchNumber} Closed
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onStartEnrollment(course)}
                      className={`w-full py-2.5 px-4 text-xs sm:text-sm font-medium rounded-lg inline-flex items-center justify-center gap-2 transition-colors ${
                        isMentorship
                          ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                          : 'border border-emerald-500/40 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-300'
                      }`}
                    >
                      <span>Join {course.title}</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => onExploreStage(course)}
                    className="w-full py-2 px-4 border border-white/10 hover:bg-white/5 text-slate-300 hover:text-white text-xs font-medium rounded-lg transition-colors"
                  >
                    Explore Stage Details
                  </button>
                </div>
              </motion.div>
            );
          })}
        </section>

        {/* Starter + Complete Course ₹699 Combo Banner */}
        {(() => {
          const comboEnrolled = enrolledCourseIds.has(STARTER_COMPLETE_BUNDLE_COURSE.id);
          const comboPending = !comboEnrolled && pendingCourseIds.has(STARTER_COMPLETE_BUNDLE_COURSE.id);
          return (
            <section className="rounded-xl bg-gradient-to-r from-[#0C1729] via-[#0B1222] to-[#081915] border border-emerald-500/40 p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
              <div className="space-y-2 max-w-2xl">
                <div className="font-mono text-xs text-emerald-400">
                  Stages 1 + 2 Combined Offer · Save ₹99
                </div>
                <h2 className="font-display text-xl sm:text-2xl font-semibold text-white">
                  Starter (₹299) + Complete Course (₹499) Together = ₹699 Only
                </h2>
                <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                  Save ₹99 when enrolling in both self-paced stages together (₹699 instead of ₹798). Instant access to all Stage 1 Starter and Stage 2 Complete Course lessons upon confirmation.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-4 shrink-0">
                <div className="text-left sm:text-right">
                  <div className="text-xs font-mono text-slate-400 line-through tabular-nums">₹798</div>
                  <div className="font-mono text-2xl font-semibold text-emerald-400 tabular-nums">
                    {formatInr(STARTER_COMPLETE_BUNDLE_COURSE.priceInr)}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => onExploreStage(STARTER_COMPLETE_BUNDLE_COURSE)}
                    className="px-4 py-2.5 border border-white/15 hover:bg-white/5 text-slate-200 hover:text-white text-xs font-medium rounded-lg transition-colors whitespace-nowrap"
                  >
                    Explore Combo
                  </button>
                  {comboEnrolled ? (
                    <button
                      type="button"
                      onClick={() => onOpenLearning(STARTER_COMPLETE_BUNDLE_COURSE.id)}
                      className="px-5 py-2.5 bg-emerald-600/20 border border-emerald-500/40 text-emerald-300 hover:bg-emerald-600/30 text-xs sm:text-sm font-medium rounded-lg transition-colors whitespace-nowrap"
                    >
                      Open in My Learning
                    </button>
                  ) : comboPending ? (
                    <button
                      type="button"
                      onClick={() => onOpenLearning(STARTER_COMPLETE_BUNDLE_COURSE.id)}
                      className="px-5 py-2.5 bg-amber-500/15 border border-amber-500/40 text-amber-200 hover:bg-amber-500/25 text-xs sm:text-sm font-medium rounded-lg transition-colors whitespace-nowrap"
                    >
                      Pending Confirmation
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onStartEnrollment(STARTER_COMPLETE_BUNDLE_COURSE)}
                      className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs sm:text-sm font-medium rounded-lg inline-flex items-center gap-2 transition-colors whitespace-nowrap"
                    >
                      <span>Join Both for ₹699</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            </section>
          );
        })()}

        {/* Detailed Comparison Matrix */}
        <section className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-2xl font-semibold text-white tracking-tight">
                Feature-by-Feature Matrix
              </h2>
              <p className="text-xs sm:text-sm text-slate-400 mt-1">
                Filter rows below to inspect syllabus coverage or direct mentorship benefits.
              </p>
            </div>

            <div className="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[#0B1222] border border-white/10">
              {(
                [
                  { id: 'all', label: 'All Specifications' },
                  { id: 'curriculum', label: 'Curriculum & ICT' },
                  { id: 'mentorship', label: 'Mentorship & Support' },
                ] as const
              ).map((tab) => {
                const active = filterCategory === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setFilterCategory(tab.id)}
                    className={`relative px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                      active ? 'text-emerald-300' : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="compare-filter-pill"
                        transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                        className="absolute inset-0 rounded-lg bg-emerald-500/15 border border-emerald-500/50"
                      />
                    )}
                    <span className="relative z-10">{tab.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="border border-white/10 rounded-xl bg-[#0B1222] overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[680px]">
              <thead>
                <tr className="border-b border-white/10 bg-[#080D1A]">
                  <th className="py-4 px-5 text-xs font-medium text-slate-400 w-1/3">
                    Feature / Inclusion
                  </th>
                  <th className="py-4 px-5 text-xs font-semibold text-white">
                    <div>Stage 1 · Starter</div>
                    <div className="font-mono text-emerald-400 mt-0.5">₹299</div>
                  </th>
                  <th className="py-4 px-5 text-xs font-semibold text-white">
                    <div>Stage 2 · Complete Course</div>
                    <div className="font-mono text-emerald-400 mt-0.5">₹499</div>
                  </th>
                  <th className="py-4 px-5 text-xs font-semibold text-white bg-emerald-500/5">
                    <div>Stage 3 · Mentorship</div>
                    <div className="font-mono text-emerald-400 mt-0.5">₹1,999</div>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10">
                {visibleRows.map((row) => (
                  <tr key={row.feature} className="hover:bg-white/[0.02] transition-colors">
                    <td className="py-3.5 px-5 text-xs sm:text-sm font-medium text-slate-200">
                      {row.feature}
                    </td>
                    <td className="py-3.5 px-5">{renderCell(row.starter)}</td>
                    <td className="py-3.5 px-5">{renderCell(row.complete)}</td>
                    <td className="py-3.5 px-5 bg-emerald-500/[0.03]">
                      {renderCell(row.mentorship, true)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Decision Helper + Mentorship Reel Callout */}
        <section className="rounded-xl bg-[#0B1222] border border-emerald-500/30 p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <div className="inline-flex items-center gap-2 text-xs font-mono text-emerald-400">
              <ShieldCheck className="w-4 h-4" />
              Guided Decision Support
            </div>
            <h3 className="font-display text-xl sm:text-2xl font-semibold text-white">
              Want to hear how Stage 3 Mentorship works in detail?
            </h3>
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
              Watch our interactive Mentorship Briefing Reel explaining one-on-one chart feedback, weekly structured classes, direct doubt clearance, the private 10-seat WhatsApp group, and your official Mentorship Bill.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={onWatchMentorshipReel}
              className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs sm:text-sm font-medium rounded-lg inline-flex items-center gap-2 transition-colors"
            >
              <Play className="w-4 h-4" />
              Watch Briefing Reel
            </button>
          </div>
        </section>
      </div>
    </main>
  );
};

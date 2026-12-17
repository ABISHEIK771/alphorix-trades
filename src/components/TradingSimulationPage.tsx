import React from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Compass,
  ShieldCheck,
} from 'lucide-react';
import {
  COURSE_STAGE_DETAILS,
  STARTER_COMPLETE_BUNDLE_COURSE,
} from '../data/catalogBaseline';
import type { Course } from '../types/academy';
import { formatInr } from '../utils/formatters';
import { TradingSimulatorWidget } from './TradingSimulatorWidget';

interface TradingSimulationPageProps {
  courses: Course[];
  enrolledCourseIds: Set<string>;
  onStartEnrollment: (course: Course) => void;
  onExploreStage: (courseId?: string) => void;
  onOpenCompare: () => void;
  onNavigateHome: () => void;
}

export const TradingSimulationPage: React.FC<TradingSimulationPageProps> = ({
  courses,
  enrolledCourseIds,
  onStartEnrollment,
  onExploreStage,
  onOpenCompare,
  onNavigateHome,
}) => {
  return (
    <main className="bg-[#060911] min-h-[calc(100vh-4rem)] py-10 sm:py-14">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
        {/* Page Header */}
        <section className="space-y-4 border-b border-white/10 pb-8">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
            <div className="space-y-2 max-w-3xl">
              <button
                type="button"
                onClick={onNavigateHome}
                className="text-xs text-slate-400 hover:text-white inline-flex items-center gap-1.5 mb-1"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Back to Home
              </button>
              <div className="text-xs font-medium text-emerald-400">
                Interactive Practice Mode · No Prior Experience Needed
              </div>
              <h1
                className="font-display text-3xl sm:text-4xl font-semibold text-white tracking-tight"
                style={{ textWrap: 'balance' }}
              >
                Try Reading the Market: Buy or Sell Simulation
              </h1>
              <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
                New to charts? Play this quick practice simulation with virtual funds. Read the plain-English clue, choose <strong className="text-white">Buy</strong> or <strong className="text-white">Sell</strong>, and watch the simulated candles move across the screen to see how chart structure and risk limits work together.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() => onExploreStage()}
                className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs sm:text-sm font-medium rounded-lg inline-flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors"
              >
                Explore 3 Learning Stages
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </section>

        {/* Core Interactive Buy/Sell Market Simulator */}
        <TradingSimulatorWidget onExploreStage={onExploreStage} />

        {/* Honest Beginner Confidence Section (No Guarantees, Pure Clarity) */}
        <section className="space-y-6 border-t border-white/10 pt-10">
          <div className="space-y-1.5 max-w-2xl">
            <div className="text-xs font-medium text-emerald-400">
              Built for Complete Beginners
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-semibold text-white tracking-tight">
              Real Confidence Comes From Understanding, Never Guessing
            </h2>
            <p className="text-sm text-slate-300 leading-relaxed">
              Financial markets never offer guaranteed profits or effortless shortcuts. True confidence comes when you finally understand what candlesticks mean, when to wait patiently, and how to limit risk calmly before every decision.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="bg-[#0B1222] border border-white/10 rounded-xl p-6 space-y-3">
              <Compass className="w-5 h-5 text-emerald-400" />
              <h3 className="font-display text-lg font-semibold text-white">
                01. Start From Zero Knowledge
              </h3>
              <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                Never read a price chart before? Stage 1 starts with how candlesticks work, simple trend structure, and plain-English step-by-step explanations without confusing jargon.
              </p>
            </div>

            <div className="bg-[#0B1222] border border-white/10 rounded-xl p-6 space-y-3">
              <ShieldCheck className="w-5 h-5 text-emerald-400" />
              <h3 className="font-display text-lg font-semibold text-white">
                02. Learn Risk Protection First
              </h3>
              <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                As you saw in the simulator above, even an incorrect guess loses only a tiny controlled step when you place a disciplined Stop Loss and respect position size rules.
              </p>
            </div>

            <div className="bg-[#0B1222] border border-white/10 rounded-xl p-6 space-y-3">
              <CheckCircle2 className="w-5 h-5 text-emerald-400" />
              <h3 className="font-display text-lg font-semibold text-white">
                03. Practice With a Calendar Journal
              </h3>
              <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                Once you sign in, your Student Portal includes a built-in Calendar Trading Journal to record practice sessions, study notes, and rule adherence day by day.
              </p>
            </div>
          </div>
        </section>

        {/* Direct Enrollment Funnel for Interested Beginners */}
        <section className="space-y-6 border-t border-white/10 pt-10">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="space-y-1">
              <div className="text-xs font-medium text-emerald-400">
                Start Learning at Your Own Pace
              </div>
              <h2 className="font-display text-2xl font-semibold text-white tracking-tight">
                Choose the Stage That Fits Your Experience Level
              </h2>
            </div>
            <button
              type="button"
              onClick={onOpenCompare}
              className="text-xs font-medium text-emerald-400 hover:text-emerald-300 inline-flex items-center gap-1.5 self-start sm:self-auto"
            >
              Compare All 3 Stages Side by Side
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {courses.map((course, idx) => {
              const stageMeta = COURSE_STAGE_DETAILS[course.id];
              const isEnrolled = enrolledCourseIds.has(course.id);
              const isStarter = course.id === 'starter';

              return (
                <div
                  key={course.id}
                  className={`rounded-xl border p-6 flex flex-col justify-between gap-5 ${
                    isStarter
                      ? 'bg-[#0D1628] border-emerald-500/45'
                      : 'bg-[#0B1222] border-white/10'
                  }`}
                >
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-mono text-emerald-400">
                        {stageMeta?.stageLabel || `Stage 0${idx + 1}`}
                      </span>
                      <span className="font-mono text-white font-semibold tabular-nums">
                        {formatInr(course.priceInr)}
                      </span>
                    </div>
                    <h3 className="font-display text-lg font-semibold text-white">
                      {course.title}
                    </h3>
                    <p className="text-xs text-slate-300 leading-relaxed line-clamp-3">
                      {stageMeta?.summary || course.subtitle}
                    </p>
                  </div>

                  <div className="flex items-center gap-2.5 pt-3 border-t border-white/10">
                    <button
                      type="button"
                      onClick={() => onExploreStage(course.id)}
                      className="flex-1 py-2 px-3 rounded-lg border border-white/15 hover:bg-white/5 text-xs font-medium text-slate-200 transition-colors whitespace-nowrap"
                    >
                      View Details
                    </button>
                    <button
                      type="button"
                      onClick={() => onStartEnrollment(course)}
                      className="flex-1 py-2 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-white transition-colors whitespace-nowrap"
                    >
                      {isEnrolled ? 'Open Stage' : 'Enroll Now'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="rounded-xl bg-[#0B1222] border border-emerald-500/40 p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="font-mono text-xs text-emerald-400">
                Combo Offer · Save ₹99
              </div>
              <div className="font-display text-lg font-semibold text-white">
                Starter (₹299) + Complete Course (₹499) Together = ₹699 Only
              </div>
              <p className="text-xs text-slate-300">
                Unlock both beginner foundations and the complete ICT framework together instead of ₹798 separately.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() => onExploreStage(STARTER_COMPLETE_BUNDLE_COURSE.id)}
                className="px-4 py-2 rounded-lg border border-white/15 hover:bg-white/5 text-xs font-medium text-slate-200 transition-colors whitespace-nowrap"
              >
                View Combo
              </button>
              <button
                type="button"
                onClick={() => onStartEnrollment(STARTER_COMPLETE_BUNDLE_COURSE)}
                className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-white transition-colors whitespace-nowrap"
              >
                {enrolledCourseIds.has(STARTER_COMPLETE_BUNDLE_COURSE.id)
                  ? 'Open Combo'
                  : 'Enroll Combo · ₹699'}
              </button>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
};

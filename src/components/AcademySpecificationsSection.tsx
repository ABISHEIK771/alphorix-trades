import React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  FileText,
  Layers,
  Play,
  ShieldCheck,
} from 'lucide-react';
import {
  ACADEMY_FAQ_ITEMS,
  STAGE_SPECIFICATIONS,
  STARTER_COMPLETE_BUNDLE_COURSE,
} from '../data/catalogBaseline';

interface AcademySpecificationsSectionProps {
  onOpenStage: (stageId: string) => void;
  onOpenCompare: () => void;
  onOpenMentorshipReel: () => void;
}

export const AcademySpecificationsSection: React.FC<AcademySpecificationsSectionProps> = ({
  onOpenStage,
  onOpenCompare,
  onOpenMentorshipReel,
}) => {
  const [selectedStageId, setSelectedStageId] = React.useState<string>(
    STAGE_SPECIFICATIONS[2].id
  );
  const [openFaqIndex, setOpenFaqIndex] = React.useState<number | null>(0);

  const activeSpec =
    STAGE_SPECIFICATIONS.find((s) => s.id === selectedStageId) ||
    STAGE_SPECIFICATIONS[0];
  const isMentorship = activeSpec.id === 'mentorship';

  return (
    <section className="py-16 lg:py-24 bg-[#080D1A] border-b border-white/10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-14">
        {/* Part 1: Interactive Curriculum & Stage Specifications */}
        <div className="space-y-8">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
            <div className="space-y-2 max-w-2xl">
              <div className="text-xs font-medium text-emerald-400">
                Full Stage Specifications
              </div>
              <h2
                className="font-display text-3xl sm:text-4xl font-semibold text-white tracking-tight"
                style={{ textWrap: 'balance' }}
              >
                Detailed Curriculum Scope &amp; Deliverables
              </h2>
              <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
                Inspect exact prerequisites, ICT topics studied, format guarantees, and official documentation included inside each stage before joining.
              </p>
            </div>

            <button
              type="button"
              onClick={onOpenCompare}
              className="px-4 py-2.5 rounded-lg border border-emerald-500/40 bg-emerald-600/15 hover:bg-emerald-600/25 text-xs font-medium text-emerald-300 inline-flex items-center gap-2 self-start lg:self-auto whitespace-nowrap shrink-0 transition-colors"
            >
              <span>Compare All 3 Stages Side by Side</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Animated Stage Switcher */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 p-1.5 rounded-xl bg-[#060911] border border-white/10">
            {STAGE_SPECIFICATIONS.map((spec) => {
              const isSelected = spec.id === activeSpec.id;
              return (
                <button
                  key={spec.id}
                  type="button"
                  onClick={() => setSelectedStageId(spec.id)}
                  className={`relative px-4 py-3.5 rounded-lg text-left transition-colors ${
                    isSelected ? 'text-white' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {isSelected && (
                    <motion.span
                      layoutId="stage-spec-active-bg"
                      transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                      className="absolute inset-0 rounded-lg bg-[#0E182B] border border-emerald-500/50"
                    />
                  )}
                  <div className="relative z-10 flex items-center justify-between gap-2 text-xs font-mono">
                    <span className="text-emerald-400">{spec.stageLabel}</span>
                    <span className="tabular-nums text-slate-300">{spec.priceLabel}</span>
                  </div>
                  <div className="relative z-10 font-display text-sm sm:text-base font-semibold mt-1 truncate">
                    {spec.title.split(' — ')[0]}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Active Stage Specification Card */}
          <AnimatePresence mode="wait">
            <motion.div
              key={activeSpec.id}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              className="bg-[#0B1222] border border-white/10 rounded-xl p-6 sm:p-8 space-y-8"
            >
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 border-b border-white/10 pb-6">
                <div className="space-y-1.5 max-w-2xl">
                  <div className="font-mono text-xs text-emerald-400">
                    {activeSpec.stageLabel} · {activeSpec.priceLabel}
                  </div>
                  <h3 className="font-display text-2xl font-semibold text-white">
                    {activeSpec.title}
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                    <span className="text-slate-400">Built for:</span> {activeSpec.audience}.{' '}
                    {activeSpec.formatSummary}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-3 shrink-0">
                  {isMentorship && (
                    <button
                      type="button"
                      onClick={onOpenMentorshipReel}
                      className="px-4 py-2.5 rounded-lg border border-emerald-500/40 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-300 text-xs sm:text-sm font-medium inline-flex items-center gap-2 transition-colors whitespace-nowrap"
                    >
                      <Play className="w-4 h-4" />
                      <span>Watch Briefing Reel</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onOpenStage(activeSpec.id)}
                    className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs sm:text-sm font-medium rounded-lg inline-flex items-center gap-2 transition-colors whitespace-nowrap"
                  >
                    <span>Explore {activeSpec.stageLabel}</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* 6-Cell Technical Specification Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {activeSpec.specs.map((row) => (
                  <div
                    key={row.label}
                    className="p-4 rounded-xl bg-[#080D1A] border border-white/10 space-y-1"
                  >
                    <div className="text-[11px] font-mono text-slate-400">
                      {row.label}
                    </div>
                    <div className="text-xs sm:text-sm font-medium text-white">
                      {row.value}
                    </div>
                  </div>
                ))}
              </div>

              {/* Concepts + Deliverables */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2">
                <div className="space-y-3">
                  <div className="flex items-center gap-2 text-xs font-medium text-emerald-400">
                    <Layers className="w-4 h-4" />
                    <span>Core Curriculum Modules</span>
                  </div>
                  <ul className="space-y-2.5">
                    {activeSpec.conceptsCovered.map((concept) => (
                      <li
                        key={concept}
                        className="flex items-start gap-2.5 text-xs sm:text-sm text-slate-300"
                      >
                        <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                        <span>{concept}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="space-y-3">
                  <div className="flex items-center gap-2 text-xs font-medium text-emerald-400">
                    <FileText className="w-4 h-4" />
                    <span>Student Portal Deliverables</span>
                  </div>
                  <ul className="space-y-2.5">
                    {activeSpec.deliverables.map((del) => (
                      <li
                        key={del}
                        className="flex items-start gap-2.5 text-xs sm:text-sm text-slate-300"
                      >
                        <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                        <span>{del}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </motion.div>
          </AnimatePresence>

          <div className="rounded-xl bg-[#0B1222] border border-emerald-500/35 px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="text-xs sm:text-sm text-slate-200">
              <span className="font-mono text-emerald-400 mr-2">Combo Offer ·</span>
              Planning to study both <strong className="text-white">Stage 1 Starter (₹299)</strong> and{' '}
              <strong className="text-white">Stage 2 Complete Course (₹499)</strong>? Buy both together for{' '}
              <strong className="text-emerald-400 font-mono">₹699 only</strong> (Save ₹99).
            </div>
            <button
              type="button"
              onClick={() => onOpenStage(STARTER_COMPLETE_BUNDLE_COURSE.id)}
              className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-medium rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
            >
              <span>View ₹699 Combo</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Part 2: Interactive Animated FAQ Disclosures */}
        <div className="pt-4 border-t border-white/10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-4 space-y-2">
            <div className="text-xs font-medium text-emerald-400">
              Common Questions
            </div>
            <h3 className="font-display text-2xl font-semibold text-white">
              Clear Answers Before You Register
            </h3>
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
              Expand any question below to confirm how portal access, payment confirmation, and admin communication work.
            </p>
          </div>

          <div className="lg:col-span-8 space-y-3">
            {ACADEMY_FAQ_ITEMS.map((item, idx) => {
              const isOpen = openFaqIndex === idx;
              return (
                <div
                  key={item.q}
                  className="rounded-xl bg-[#0B1222] border border-white/10 overflow-hidden"
                >
                  <button
                    type="button"
                    onClick={() => setOpenFaqIndex(isOpen ? null : idx)}
                    className="w-full px-5 py-4 text-left flex items-center justify-between gap-4 hover:bg-white/[0.02] transition-colors"
                  >
                    <span className="text-sm font-medium text-white">{item.q}</span>
                    <motion.span
                      animate={{ rotate: isOpen ? 180 : 0 }}
                      transition={{ duration: 0.18 }}
                      className="text-emerald-400 shrink-0"
                    >
                      <ChevronDown className="w-4 h-4" />
                    </motion.span>
                  </button>
                  <AnimatePresence initial={false}>
                    {isOpen && (
                      <motion.div
                        initial={{ opacity: 0, y: -4 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -4 }}
                        transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                      >
                        <div className="px-5 pb-4 pt-2 border-t border-white/10 text-xs sm:text-sm text-slate-300 leading-relaxed">
                          {item.a}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
};

import React from 'react';
import { ArrowRight, CheckCircle2, Lock, X } from 'lucide-react';
import {
  COURSE_STAGE_DETAILS,
  DEFAULT_MENTORSHIP_SETTINGS,
  STARTER_COMPLETE_BUNDLE_COURSE,
} from '../data/catalogBaseline';
import type { Course, MentorshipSettings } from '../types/academy';
import { formatInr } from '../utils/formatters';
import { CourseArtwork } from './CourseArtwork';

interface CourseDetailModalProps {
  course: Course | null;
  mentorshipSettings?: MentorshipSettings;
  isEnrolled: boolean;
  isPending?: boolean;
  onClose: () => void;
  onExploreFullStage: (course: Course) => void;
  onEnroll: (course: Course) => void;
  onOpenLearning: (courseId: string) => void;
}

export const CourseDetailModal: React.FC<CourseDetailModalProps> = ({
  course,
  mentorshipSettings = DEFAULT_MENTORSHIP_SETTINGS,
  isEnrolled,
  isPending = false,
  onClose,
  onExploreFullStage,
  onEnroll,
  onOpenLearning,
}) => {
  if (!course) return null;

  const isMentorship = course.id === 'mentorship';
  const remainingSlots = Math.max(
    0,
    mentorshipSettings.totalCapacity - mentorshipSettings.filledSlots
  );
  const isMentorshipClosed =
    isMentorship && (mentorshipSettings.manuallyClosed || remainingSlots <= 0);
  const stageMeta = COURSE_STAGE_DETAILS[course.id];

  return (
    <div
      className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="course-modal-title"
    >
      <div className="relative w-full max-w-4xl bg-[#0B1222] border border-white/10 rounded-xl overflow-hidden my-8">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close stage details"
          className="absolute top-4 right-4 z-10 w-10 h-10 rounded-lg bg-[#060911]/90 border border-white/10 text-slate-300 hover:text-white flex items-center justify-center transition-colors"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="grid grid-cols-1 lg:grid-cols-12">
          <div className="lg:col-span-7 p-6 sm:p-8 space-y-6 border-b lg:border-b-0 lg:border-r border-white/10">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
                <span className="font-mono text-emerald-400">
                  {stageMeta?.stageLabel || course.category}
                </span>
                {course.lessonCount > 0 && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">{course.lessonCount} Lessons</span>
                  </>
                )}
              </div>
              <h2
                id="course-modal-title"
                className="font-display text-2xl sm:text-3xl font-semibold text-white tracking-tight"
              >
                {course.title}
              </h2>
              {(() => {
                const modalDesc = course.description || stageMeta?.summary || course.subtitle || '';
                const modalOutcomes =
                  course.outcomes.length > 0 ? course.outcomes : stageMeta?.highlights || [];
                return (
                  <>
                    {modalDesc && (
                      <p className="text-sm text-slate-300 leading-relaxed">{modalDesc}</p>
                    )}
                    {modalOutcomes.length > 0 && (
                      <div className="space-y-3 pt-2">
                        <h3 className="text-sm font-semibold text-white">Highlights</h3>
                        <ul className="space-y-2">
                          {modalOutcomes.map((item, idx) => (
                            <li key={idx} className="flex items-start gap-2.5 text-sm text-slate-300">
                              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                              <span>{item}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </>
                );
              })()}
            </div>

            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-white">Stage Content Area</h3>
                <span className="inline-flex items-center gap-1.5 text-xs text-slate-400">
                  <Lock className="w-3.5 h-3.5 text-emerald-400" />
                  Unlocked after account verification
                </span>
              </div>
              {course.curriculumPreview.length > 0 ? (
                <div className="divide-y divide-white/10 border border-white/10 rounded-lg bg-[#080D1A]">
                  {course.curriculumPreview.map((mod, idx) => (
                    <div key={idx} className="px-4 py-3 text-sm text-slate-200 flex items-center justify-between gap-4">
                      <span>{mod}</span>
                      <span className="text-xs font-mono text-slate-400 shrink-0">
                        {isEnrolled ? 'Unlocked' : isPending ? 'Pending' : 'Protected'}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="min-h-[150px] rounded-lg border border-dashed border-white/15 bg-[#080D1A] flex items-center justify-center p-6 text-center">
                  <p className="text-xs text-slate-400">
                    Uploaded stage videos will appear here once published by alphorix Academy.
                  </p>
                </div>
              )}
            </div>
          </div>

          <div className="lg:col-span-5 bg-[#080D1A] p-6 sm:p-8 flex flex-col justify-between gap-6">
            <div className="space-y-5">
              <div className="aspect-[4/3] rounded-lg overflow-hidden border border-white/10">
                <CourseArtwork
                  thumbnailUrl={course.thumbnailUrl}
                  svgMotif={course.svgMotif}
                  title={course.title}
                />
              </div>

              <div className="space-y-1">
                <div className="flex items-baseline gap-3">
                  <span className="font-mono text-3xl font-semibold text-white tabular-nums">
                    {formatInr(course.priceInr)}
                  </span>
                  {course.originalPriceInr > course.priceInr && (
                    <span className="font-mono text-sm text-slate-400 line-through tabular-nums">
                      {formatInr(course.originalPriceInr)}
                    </span>
                  )}
                  {course.originalPriceInr > course.priceInr && (
                    <span className="font-mono text-xs text-emerald-400">
                      Save {formatInr(course.originalPriceInr - course.priceInr)}
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-400">
                  {isMentorship
                    ? 'Stage 3 access · Official Mentorship Bill & WhatsApp Group'
                    : course.id === STARTER_COMPLETE_BUNDLE_COURSE.id
                      ? 'Includes Stage 1 Starter (₹299) + Stage 2 Complete Course (₹499) together'
                      : 'Single-stage educational access'}
                </p>
              </div>

              <div className="space-y-2 text-xs text-slate-300 border-t border-white/10 pt-4">
                <div className="flex justify-between">
                  <span className="text-slate-400">Join Flow</span>
                  <span>Account First → Enrollment → Payment</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Access Method</span>
                  <span>Portal Access Upon Confirmation</span>
                </div>
                {isMentorship && (
                  <div className="flex justify-between pt-2 border-t border-white/10">
                    <span className="text-slate-400">
                      Batch #{mentorshipSettings.batchNumber} Slots
                    </span>
                    <span className={`font-mono ${isMentorshipClosed ? 'text-red-300' : 'text-emerald-400'}`}>
                      {isMentorshipClosed
                        ? `Closed (${mentorshipSettings.batchSlotSize}/${mentorshipSettings.batchSlotSize} filled)`
                        : `${remainingSlots} of ${mentorshipSettings.batchSlotSize} left`}
                    </span>
                  </div>
                )}
              </div>
            </div>

            <div className="space-y-2.5">
              <button
                type="button"
                onClick={() => onExploreFullStage(course)}
                className="w-full py-2.5 px-4 border border-white/15 hover:bg-white/5 text-white text-xs sm:text-sm font-medium rounded-lg transition-colors"
              >
                Open Full Stage Explorer Page
              </button>

              {isEnrolled ? (
                <button
                  type="button"
                  onClick={() => onOpenLearning(course.id)}
                  className="w-full py-3 px-5 bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-medium rounded-lg transition-colors flex items-center justify-center gap-2"
                >
                  Open in Student Portal
                  <ArrowRight className="w-4 h-4" />
                </button>
              ) : isPending ? (
                <button
                  type="button"
                  onClick={() => onOpenLearning(course.id)}
                  className="w-full py-3 px-5 bg-amber-500/15 border border-amber-500/40 hover:bg-amber-500/25 text-amber-200 text-sm font-medium rounded-lg transition-colors flex items-center justify-center gap-2"
                >
                  Waiting Confirmation · View Status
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
                  onClick={() => onEnroll(course)}
                  className="w-full py-3 px-5 bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-medium rounded-lg transition-colors flex items-center justify-center gap-2"
                >
                  Continue to Account &amp; Enrollment
                  <ArrowRight className="w-4 h-4" />
                </button>
              )}

              {(course.id === 'starter' || course.id === 'complete-course') && !isEnrolled && !isPending && (
                <button
                  type="button"
                  onClick={() => onEnroll(STARTER_COMPLETE_BUNDLE_COURSE)}
                  className="w-full py-2.5 px-4 border border-emerald-500/40 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-300 text-xs font-medium rounded-lg transition-colors"
                >
                  Combo Offer: Buy Starter + Complete Course for ₹699 Only (Save ₹99)
                </button>
              )}

              <p className="text-[11px] text-slate-500 leading-relaxed">
                Educational curriculum only. Trading involves market risk; alphorix does not promise profits.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

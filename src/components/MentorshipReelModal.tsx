import React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowRight,
  CalendarClock,
  FileText,
  HelpCircle,
  MessageCircle,
  Play,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { DEFAULT_MENTORSHIP_SETTINGS, MENTORSHIP_REEL_CONFIG } from '../data/catalogBaseline';
import type { MentorshipSettings } from '../types/academy';

interface MentorshipReelModalProps {
  open: boolean;
  mentorshipSettings?: MentorshipSettings;
  onClose: () => void;
  onExploreMentorship: () => void;
  onCompareStages: () => void;
}

export const MentorshipReelModal: React.FC<MentorshipReelModalProps> = ({
  open,
  mentorshipSettings = DEFAULT_MENTORSHIP_SETTINGS,
  onClose,
  onExploreMentorship,
  onCompareStages,
}) => {
  const videoRef = React.useRef<HTMLVideoElement | null>(null);
  const [activeChapterId, setActiveChapterId] = React.useState<string>(
    MENTORSHIP_REEL_CONFIG.chapters[0].id
  );

  const remainingSeats = Math.max(
    0,
    mentorshipSettings.totalCapacity - mentorshipSettings.filledSlots
  );
  const isClosed = mentorshipSettings.manuallyClosed || remainingSeats <= 0;

  React.useEffect(() => {
    if (!open) return;
    setActiveChapterId(MENTORSHIP_REEL_CONFIG.chapters[0].id);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const handleSeekChapter = (chapterId: string, startSec: number) => {
    setActiveChapterId(chapterId);
    const el = videoRef.current;
    if (!el) return;
    el.currentTime = startSec;
    void el.play().catch(() => {
      // Allow user manual play if autoplay policy blocks
    });
  };

  const handleTimeUpdate = () => {
    const el = videoRef.current;
    if (!el) return;
    const t = el.currentTime;
    const chapters = MENTORSHIP_REEL_CONFIG.chapters;
    let current = chapters[0].id;
    for (const ch of chapters) {
      if (t + 0.15 >= ch.startTimeSec) {
        current = ch.id;
      }
    }
    setActiveChapterId(current);
  };

  const renderChapterIcon = (id: string, isActive: boolean) => {
    const cls = `w-4 h-4 shrink-0 ${isActive ? 'text-emerald-400' : 'text-slate-400'}`;
    if (id === 'one_on_one') return <UserCheck className={cls} />;
    if (id === 'weekly_classes') return <CalendarClock className={cls} />;
    if (id === 'doubt_clearance') return <HelpCircle className={cls} />;
    if (id === 'whatsapp_bill') return <MessageCircle className={cls} />;
    if (id === 'reserve') return <FileText className={cls} />;
    return <Users className={cls} />;
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          className="fixed inset-0 z-50 bg-black/85 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-label="Stage 3 Mentorship Interactive Briefing Reel"
          onClick={(e) => {
            if (e.target === e.currentTarget) onClose();
          }}
        >
          <motion.div
            initial={{ opacity: 0, y: 16, scale: 0.985 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.985 }}
            transition={{ duration: 0.24, ease: 'easeOut' }}
            className="w-full max-w-5xl bg-[#0B1222] border border-emerald-500/35 rounded-2xl overflow-hidden shadow-2xl my-auto"
          >
            {/* Top Modal Header */}
            <div className="px-5 sm:px-7 py-4 border-b border-white/10 bg-[#080D1A] flex items-center justify-between gap-4">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-emerald-400">
                  <span>Interactive Mentorship Reel</span>
                  <span className="text-slate-500">·</span>
                  <span className={isClosed ? 'text-red-300' : 'text-emerald-300'}>
                    {isClosed
                      ? `Batch #${mentorshipSettings.batchNumber} Closed`
                      : `${remainingSeats}/${mentorshipSettings.batchSlotSize} Seats Open · Batch #${mentorshipSettings.batchNumber}`}
                  </span>
                </div>
                <h2 className="font-display text-lg sm:text-xl font-semibold text-white truncate mt-0.5">
                  {MENTORSHIP_REEL_CONFIG.title}
                </h2>
              </div>

              <button
                type="button"
                onClick={onClose}
                aria-label="Close briefing reel"
                className="w-9 h-9 rounded-lg border border-white/15 bg-[#0B1222] text-slate-300 hover:text-white hover:border-white/30 flex items-center justify-center shrink-0 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Body Grid: Video Player + Interactive Chapter Navigator */}
            <div className="grid grid-cols-1 lg:grid-cols-12">
              <div className="lg:col-span-7 bg-black flex flex-col border-b lg:border-b-0 lg:border-r border-white/10">
                <div className="aspect-video bg-black">
                  <video
                    ref={videoRef}
                    src={MENTORSHIP_REEL_CONFIG.videoUrl}
                    poster={MENTORSHIP_REEL_CONFIG.posterUrl}
                    controls
                    autoPlay
                    playsInline
                    preload="auto"
                    onTimeUpdate={handleTimeUpdate}
                    className="w-full h-full object-contain bg-black"
                  />
                </div>
                <div className="px-5 py-4 bg-[#080D1A] border-t border-white/10 flex flex-wrap items-center justify-between gap-3">
                  <div className="text-xs text-slate-300">
                    Click any mentorship highlight on the right to jump straight to that topic inside the video.
                  </div>
                  <span className="font-mono text-xs text-emerald-400 shrink-0">
                    {MENTORSHIP_REEL_CONFIG.durationLabel} · ₹1,999
                  </span>
                </div>
              </div>

              <div className="lg:col-span-5 p-5 sm:p-6 flex flex-col justify-between gap-5 bg-[#0B1222]">
                <div className="space-y-2.5">
                  <div className="text-xs font-medium text-emerald-400">
                    Interactive Reel Chapters (Tap to Jump)
                  </div>
                  <div className="space-y-2 max-h-[340px] overflow-y-auto pr-1">
                    {MENTORSHIP_REEL_CONFIG.chapters.map((ch) => {
                      const isActive = ch.id === activeChapterId;
                      return (
                        <button
                          key={ch.id}
                          type="button"
                          onClick={() => handleSeekChapter(ch.id, ch.startTimeSec)}
                          className={`w-full text-left p-3 rounded-xl border transition-all flex items-start gap-3 ${
                            isActive
                              ? 'bg-[#0F1B2E] border-emerald-500/60'
                              : 'bg-[#080D1A] border-white/10 hover:border-white/25'
                          }`}
                        >
                          <div className="mt-0.5">{renderChapterIcon(ch.id, isActive)}</div>
                          <div className="min-w-0 flex-1 space-y-0.5">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-semibold text-white">
                                {ch.title}
                              </span>
                              <span className="font-mono text-[11px] text-emerald-400 inline-flex items-center gap-1 shrink-0">
                                <Play className="w-2.5 h-2.5" />
                                {ch.label}
                              </span>
                            </div>
                            <p className="text-[11px] text-slate-300 leading-relaxed">
                              {ch.summary}
                            </p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="pt-4 border-t border-white/10 flex flex-col sm:flex-row lg:flex-col gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onExploreMentorship();
                    }}
                    className="w-full py-2.5 px-4 bg-emerald-600 hover:bg-emerald-500 text-white text-xs sm:text-sm font-medium rounded-lg inline-flex items-center justify-center gap-2 transition-colors"
                  >
                    <span>Explore Stage 3 Mentorship (₹1,999)</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onCompareStages();
                    }}
                    className="w-full py-2.5 px-4 border border-white/15 hover:bg-white/5 text-slate-200 hover:text-white text-xs sm:text-sm font-medium rounded-lg inline-flex items-center justify-center gap-2 transition-colors"
                  >
                    <span>Compare All 3 Stages Side by Side</span>
                  </button>
                </div>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

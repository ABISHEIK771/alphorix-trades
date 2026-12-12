import React from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { BRAND_LOGO_SRC } from './BrandLogo';

interface AboutBrandShowcaseProps {
  compact?: boolean;
}

export const AboutBrandShowcase: React.FC<AboutBrandShowcaseProps> = ({
  compact = false,
}) => {
  const prefersReducedMotion = useReducedMotion();
  const [imgFailed, setImgFailed] = React.useState(false);
  const [tilt, setTilt] = React.useState({ rotateX: 0, rotateY: 0, hovered: false });
  const [pulseCount, setPulseCount] = React.useState(0);

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (prefersReducedMotion || e.pointerType === 'touch') return;
    const rect = e.currentTarget.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width - 0.5;
    const py = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({
      rotateX: Number((-py * 12).toFixed(2)),
      rotateY: Number((px * 12).toFixed(2)),
      hovered: true,
    });
  };

  const handlePointerLeave = () => {
    setTilt({ rotateX: 0, rotateY: 0, hovered: false });
  };

  return (
    <motion.div
      initial={prefersReducedMotion ? false : { opacity: 0, y: 14 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.25 }}
      transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      onClick={() => setPulseCount((c) => c + 1)}
      role="button"
      tabIndex={0}
      aria-label="alphorix Trading Academy official emblem"
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          setPulseCount((c) => c + 1);
        }
      }}
      className={`relative w-full h-full ${
        compact ? 'min-h-[250px]' : 'min-h-[280px] sm:min-h-[300px]'
      } rounded-xl border border-white/10 bg-[#0B1222] overflow-hidden flex flex-col items-center justify-center p-6 sm:p-8 select-none cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400/70`}
      style={{ perspective: 900 }}
    >
      {/* Subtle Architectural Radial Grid & Glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_44%,rgba(16,185,129,0.16),transparent_62%)]"
      />
      <svg
        aria-hidden="true"
        viewBox="0 0 400 300"
        className="pointer-events-none absolute inset-0 w-full h-full opacity-25"
      >
        <defs>
          <pattern id="about-grid-lines" width="40" height="40" patternUnits="userSpaceOnUse">
            <path
              d="M 40 0 L 0 0 0 40"
              fill="none"
              stroke="rgba(148,163,184,0.16)"
              strokeWidth="0.75"
            />
          </pattern>
        </defs>
        <rect width="400" height="300" fill="url(#about-grid-lines)" />
        <line
          x1="200"
          y1="20"
          x2="200"
          y2="280"
          stroke="rgba(16,185,129,0.22)"
          strokeWidth="0.8"
          strokeDasharray="3 5"
        />
        <line
          x1="36"
          y1="138"
          x2="364"
          y2="138"
          stroke="rgba(16,185,129,0.22)"
          strokeWidth="0.8"
          strokeDasharray="3 5"
        />
      </svg>

      {/* 3D Interactive Tilt + Gentle Float Container */}
      <motion.div
        animate={{
          rotateX: tilt.rotateX,
          rotateY: tilt.rotateY,
          scale: tilt.hovered ? 1.035 : 1,
        }}
        transition={{ type: 'spring', stiffness: 260, damping: 22 }}
        className="relative flex flex-col items-center gap-4 z-10"
      >
        {/* Orbital Precision Rings + Logo Medallion */}
        <motion.div
          key={pulseCount}
          initial={pulseCount > 0 && !prefersReducedMotion ? { scale: 0.92 } : false}
          animate={
            prefersReducedMotion
              ? { scale: 1, y: 0 }
              : {
                  scale: 1,
                  y: [0, -6, 0],
                }
          }
          transition={{
            scale: { type: 'spring', stiffness: 320, damping: 18 },
            y: { duration: 4.6, repeat: Infinity, ease: 'easeInOut' },
          }}
          className="relative w-44 h-44 sm:w-48 sm:h-48 flex items-center justify-center"
        >
          {/* Outer Rotating Precision Ring */}
          <motion.svg
            aria-hidden="true"
            viewBox="0 0 200 200"
            className="absolute inset-0 w-full h-full text-emerald-400/45"
            animate={prefersReducedMotion ? undefined : { rotate: 360 }}
            transition={{ duration: 28, repeat: Infinity, ease: 'linear' }}
          >
            <circle
              cx="100"
              cy="100"
              r="94"
              fill="none"
              stroke="currentColor"
              strokeWidth="1"
              strokeDasharray="6 8"
            />
            <circle cx="100" cy="6" r="2.5" fill="#10B981" />
            <circle cx="100" cy="194" r="2.5" fill="#10B981" />
          </motion.svg>

          {/* Counter-Rotating Emerald Arc */}
          <motion.svg
            aria-hidden="true"
            viewBox="0 0 200 200"
            className="absolute inset-2.5 w-[calc(100%-1.25rem)] h-[calc(100%-1.25rem)]"
            animate={prefersReducedMotion ? undefined : { rotate: -360 }}
            transition={{ duration: 18, repeat: Infinity, ease: 'linear' }}
          >
            <circle
              cx="100"
              cy="100"
              r="90"
              fill="none"
              stroke="rgba(16,185,129,0.55)"
              strokeWidth="1.75"
              strokeLinecap="round"
              strokeDasharray="110 180 48 220"
            />
          </motion.svg>

          {/* Soft Breathing Halo behind Medallion */}
          <motion.div
            aria-hidden="true"
            animate={
              prefersReducedMotion
                ? undefined
                : { opacity: [0.32, 0.62, 0.32], scale: [0.95, 1.05, 0.95] }
            }
            transition={{ duration: 3.8, repeat: Infinity, ease: 'easeInOut' }}
            className="absolute w-32 h-32 sm:w-36 sm:h-36 rounded-full bg-emerald-500/25 blur-xl"
          />

          {/* Crisp White Circular Brand Medallion */}
          <div className="relative w-32 h-32 sm:w-36 sm:h-36 rounded-full bg-white border-2 border-emerald-400/50 shadow-[0_14px_38px_-10px_rgba(16,185,129,0.45)] overflow-hidden flex items-center justify-center">
            {!imgFailed ? (
              <img
                src={BRAND_LOGO_SRC}
                alt="alphorix company logo"
                referrerPolicy="no-referrer"
                onError={() => setImgFailed(true)}
                className="w-full h-full object-cover object-[50%_48.8%] scale-[1.48]"
              />
            ) : (
              <svg
                viewBox="0 0 64 64"
                className="w-20 h-20 text-slate-900"
                aria-hidden="true"
              >
                <path
                  d="M12 22c6-4 14-2 17 5l3 14 3-14c3-7 11-9 17-5"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="3.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            )}

            {/* Diagonal Light Sweep on Hover / Periodic Shimmer */}
            {!prefersReducedMotion && (
              <motion.div
                aria-hidden="true"
                initial={{ x: '-140%', opacity: 0 }}
                animate={{ x: ['-140%', '160%'], opacity: [0, 0.45, 0] }}
                transition={{
                  duration: 2.2,
                  repeat: Infinity,
                  repeatDelay: 4.5,
                  ease: 'easeInOut',
                }}
                className="pointer-events-none absolute inset-y-0 w-1/2 -skew-x-12 bg-gradient-to-r from-transparent via-white/75 to-transparent"
              />
            )}
          </div>
        </motion.div>

        {/* Clean Wordmark & Institutional Descriptor */}
        <div className="text-center space-y-1">
          <div className="font-display text-xl font-semibold tracking-tight text-white">
            alphorix
          </div>
          <div className="text-xs text-slate-400 flex items-center justify-center gap-2">
            <span>Trading Academy</span>
            <span aria-hidden="true">·</span>
            <span className="text-emerald-400 font-medium">Scratch to Mastery</span>
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
};

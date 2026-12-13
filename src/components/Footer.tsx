import React from 'react';
import {
  CONTACT_EMAIL,
  INSTAGRAM_HANDLE,
  INSTAGRAM_URL,
} from '../data/catalogBaseline';
import { BrandLogo } from './BrandLogo';

export const Footer: React.FC<{
  onNavigateHome: () => void;
  onNavigateStages: () => void;
  onNavigateCompare: () => void;
  onNavigateSimulator: () => void;
  onNavigateAbout: () => void;
}> = ({ onNavigateHome, onNavigateStages, onNavigateCompare, onNavigateSimulator, onNavigateAbout }) => {
  return (
    <footer className="bg-[#05080F] border-t border-white/10 pt-14 pb-10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-8">
          <div className="md:col-span-5 space-y-3">
            <BrandLogo size="md" />
            <p className="text-sm text-slate-400 leading-relaxed max-w-md">
              alphorix Trading Academy — structured educational curriculum designed to study ICT concepts, chart literacy, and capital preservation from scratch to mastery.
            </p>
          </div>

          <div className="md:col-span-3 space-y-2.5 text-sm">
            <div className="font-medium text-white">Navigation</div>
            <ul className="space-y-2 text-slate-400">
              <li>
                <button
                  type="button"
                  onClick={onNavigateHome}
                  className="hover:text-white transition-colors"
                >
                  Home
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={onNavigateStages}
                  className="hover:text-white transition-colors"
                >
                  All 3 Stages
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={onNavigateCompare}
                  className="hover:text-white transition-colors"
                >
                  Compare Stages
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={onNavigateSimulator}
                  className="hover:text-white transition-colors"
                >
                  Market Simulator
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={onNavigateAbout}
                  className="hover:text-white transition-colors"
                >
                  About
                </button>
              </li>
            </ul>
          </div>

          <div className="md:col-span-4 space-y-2.5 text-sm">
            <div className="font-medium text-white">Support &amp; Desk</div>
            <ul className="space-y-2 text-slate-400">
              <li>
                <a
                  href={`mailto:${CONTACT_EMAIL}`}
                  className="hover:text-emerald-400 text-slate-200 transition-colors break-all"
                >
                  {CONTACT_EMAIL}
                </a>
              </li>
              <li>
                <a
                  href={INSTAGRAM_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-emerald-400 text-slate-200 transition-colors"
                >
                  Instagram · {INSTAGRAM_HANDLE}
                </a>
              </li>
            </ul>
          </div>
        </div>

        {/* Educational Disclaimer */}
        <div className="border-t border-white/10 pt-6 space-y-3">
          <p className="text-xs text-slate-400 leading-relaxed">
            <span className="font-semibold text-slate-300">
              Risk Disclosure &amp; Educational Disclaimer:
            </span>{' '}
            alphorix Trading Academy provides strictly educational curricula, analytical frameworks, and historical case studies. We do not issue trade signals, investment advisory, or return guarantees. Trading financial markets entails substantial risk of capital loss and may not be suitable for all individuals.
          </p>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-slate-500">
            <span>© {new Date().getFullYear()} alphorix Trading Academy</span>
            <span>
              {CONTACT_EMAIL} · Instagram: {INSTAGRAM_HANDLE}
            </span>
          </div>
        </div>
      </div>
    </footer>
  );
};

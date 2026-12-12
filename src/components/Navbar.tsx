import React from 'react';
import { Menu, X } from 'lucide-react';
import type { User } from 'firebase/auth';
import { BrandLogo } from './BrandLogo';

export type AppView = 'home' | 'stages' | 'compare' | 'simulator' | 'about' | 'enroll' | 'student' | 'admin';

interface NavbarProps {
  activeView: AppView;
  onNavigateView: (view: AppView) => void;
  onScrollToSection: (sectionId: string) => void;
  user: User | null;
  isAdmin: boolean;
  onPrimaryAction: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  activeView,
  onNavigateView,
  onScrollToSection,
  user,
  isAdmin,
  onPrimaryAction,
}) => {
  const [mobileOpen, setMobileOpen] = React.useState(false);

  const handleSectionClick = (id: string) => {
    setMobileOpen(false);
    if (activeView !== 'home') {
      onNavigateView('home');
      window.setTimeout(() => onScrollToSection(id), 80);
    } else {
      onScrollToSection(id);
    }
  };

  const handleViewClick = (view: AppView) => {
    setMobileOpen(false);
    onNavigateView(view);
  };

  return (
    <header className="sticky top-0 z-40 bg-[#060911] border-b border-white/10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4 lg:gap-8">
        {/* Zone 1: Brand Emblem + Wordmark */}
        <button
          type="button"
          onClick={() => handleViewClick('home')}
          className="whitespace-nowrap shrink-0 hover:opacity-90 transition-opacity"
        >
          <BrandLogo size="sm" />
        </button>

        {/* Zone 2: Single-Line Navigation Links */}
        <nav className="hidden md:flex items-center gap-5 lg:gap-7 text-sm font-medium text-slate-300">
          <button
            type="button"
            onClick={() => handleViewClick('home')}
            className={`transition-colors whitespace-nowrap shrink-0 ${
              activeView === 'home' ? 'text-emerald-400' : 'hover:text-white'
            }`}
          >
            Home
          </button>
          <button
            type="button"
            onClick={() => handleViewClick('stages')}
            className={`transition-colors whitespace-nowrap shrink-0 ${
              activeView === 'stages' ? 'text-emerald-400' : 'hover:text-white'
            }`}
          >
            3 Stages
          </button>
          <button
            type="button"
            onClick={() => handleViewClick('compare')}
            className={`transition-colors whitespace-nowrap shrink-0 ${
              activeView === 'compare' ? 'text-emerald-400' : 'hover:text-white'
            }`}
          >
            Compare
          </button>
          <button
            type="button"
            onClick={() => handleViewClick('simulator')}
            className={`transition-colors whitespace-nowrap shrink-0 ${
              activeView === 'simulator' ? 'text-emerald-400' : 'hover:text-white'
            }`}
          >
            Simulator
          </button>
          <button
            type="button"
            onClick={() => handleViewClick('about')}
            className={`transition-colors whitespace-nowrap shrink-0 ${
              activeView === 'about' ? 'text-emerald-400' : 'hover:text-white'
            }`}
          >
            About
          </button>
          <button
            type="button"
            onClick={() => handleSectionClick('contact')}
            className="hover:text-white transition-colors whitespace-nowrap shrink-0"
          >
            Contact
          </button>
          {user && (
            <button
              type="button"
              onClick={() => handleViewClick('student')}
              className={`transition-colors whitespace-nowrap shrink-0 ${
                activeView === 'student' ? 'text-emerald-400' : 'hover:text-white'
              }`}
            >
              My Learning
            </button>
          )}
          {isAdmin && (
            <button
              type="button"
              onClick={() => handleViewClick('admin')}
              className={`px-2.5 py-1 rounded-md border transition-colors whitespace-nowrap shrink-0 ${
                activeView === 'admin'
                  ? 'bg-emerald-600/20 border-emerald-500/40 text-emerald-300'
                  : 'border-emerald-500/30 text-emerald-400 hover:bg-emerald-600/10'
              }`}
            >
              Admin
            </button>
          )}
        </nav>

        {/* Zone 3: Primary Action */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={onPrimaryAction}
            className="hidden sm:inline-flex items-center justify-center px-4 py-2 text-sm font-medium bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            {user
              ? activeView === 'student'
                ? 'Explore Stages'
                : 'Student Portal'
              : 'Sign In / Register'}
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="md:hidden inline-flex items-center justify-center w-11 h-11 rounded-lg border border-white/10 text-slate-200 hover:bg-white/5"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="md:hidden border-t border-white/10 bg-[#080C16] px-4 py-4 space-y-2">
          <button
            type="button"
            onClick={() => handleViewClick('home')}
            className={`block w-full text-left px-3 py-2.5 text-sm rounded-lg ${
              activeView === 'home' ? 'text-emerald-400 bg-white/5' : 'text-slate-200 hover:bg-white/5'
            }`}
          >
            Home
          </button>
          <button
            type="button"
            onClick={() => handleViewClick('stages')}
            className={`block w-full text-left px-3 py-2.5 text-sm rounded-lg ${
              activeView === 'stages' ? 'text-emerald-400 bg-white/5' : 'text-slate-200 hover:bg-white/5'
            }`}
          >
            3 Stages
          </button>
          <button
            type="button"
            onClick={() => handleViewClick('compare')}
            className={`block w-full text-left px-3 py-2.5 text-sm rounded-lg ${
              activeView === 'compare' ? 'text-emerald-400 bg-white/5' : 'text-slate-200 hover:bg-white/5'
            }`}
          >
            Compare Stages
          </button>
          <button
            type="button"
            onClick={() => handleViewClick('simulator')}
            className={`block w-full text-left px-3 py-2.5 text-sm rounded-lg ${
              activeView === 'simulator' ? 'text-emerald-400 bg-white/5' : 'text-slate-200 hover:bg-white/5'
            }`}
          >
            Trading Simulator
          </button>
          <button
            type="button"
            onClick={() => handleViewClick('about')}
            className={`block w-full text-left px-3 py-2.5 text-sm rounded-lg ${
              activeView === 'about' ? 'text-emerald-400 bg-white/5' : 'text-slate-200 hover:bg-white/5'
            }`}
          >
            About
          </button>
          <button
            type="button"
            onClick={() => handleSectionClick('contact')}
            className="block w-full text-left px-3 py-2.5 text-sm text-slate-200 hover:bg-white/5 rounded-lg"
          >
            Contact
          </button>
          {user && (
            <button
              type="button"
              onClick={() => handleViewClick('student')}
              className="block w-full text-left px-3 py-2.5 text-sm text-emerald-400 hover:bg-white/5 rounded-lg"
            >
              My Learning
            </button>
          )}
          {isAdmin && (
            <button
              type="button"
              onClick={() => handleViewClick('admin')}
              className="block w-full text-left px-3 py-2.5 text-sm text-emerald-400 hover:bg-white/5 rounded-lg"
            >
              Admin Console
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setMobileOpen(false);
              onPrimaryAction();
            }}
            className="w-full mt-2 px-4 py-2.5 text-sm font-medium bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg transition-colors"
          >
            {user ? 'Student Portal' : 'Sign In / Register'}
          </button>
        </div>
      )}
    </header>
  );
};

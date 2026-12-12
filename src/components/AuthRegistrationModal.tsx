import React from 'react';
import { ArrowLeft, CheckCircle2, LogIn, MapPin, Phone, ShieldCheck, UserPlus, X } from 'lucide-react';
import { COUNTRY_CODE_OPTIONS } from '../data/catalogBaseline';
import type { RegistrationFormValues } from '../services/academyService';
import type { Course, UserProfile } from '../types/academy';

export type AuthModalMode = 'choose' | 'signup' | 'signin' | 'complete_profile';

interface AuthRegistrationModalProps {
  open: boolean;
  mode: AuthModalMode;
  onModeChange: (mode: AuthModalMode) => void;
  postSignInCourse: Course | null;
  signedInEmail?: string;
  initialProfile?: UserProfile | null;
  busy: boolean;
  errorMsg: string;
  onClearError: () => void;
  onSignUpWithGoogle: (details: RegistrationFormValues) => Promise<void>;
  onExistingSignInWithGoogle: () => Promise<void>;
  onCompleteSignedInProfile: (details: RegistrationFormValues) => Promise<void>;
  onClose: () => void;
}

export const AuthRegistrationModal: React.FC<AuthRegistrationModalProps> = ({
  open,
  mode,
  onModeChange,
  postSignInCourse,
  signedInEmail,
  initialProfile,
  busy,
  errorMsg,
  onClearError,
  onSignUpWithGoogle,
  onExistingSignInWithGoogle,
  onCompleteSignedInProfile,
  onClose,
}) => {
  const [displayName, setDisplayName] = React.useState(initialProfile?.displayName || '');
  const [countryCode, setCountryCode] = React.useState(initialProfile?.countryCode || '+91');
  const [phone, setPhone] = React.useState(initialProfile?.phone || '');
  const [city, setCity] = React.useState(initialProfile?.city || '');
  const [address, setAddress] = React.useState(initialProfile?.address || '');
  const [experienceLevel, setExperienceLevel] = React.useState<'Beginner' | 'Intermediate' | 'Advanced'>(
    initialProfile?.experienceLevel || 'Beginner'
  );
  const [localError, setLocalError] = React.useState('');

  React.useEffect(() => {
    if (open) {
      setLocalError('');
      setDisplayName(initialProfile?.displayName || '');
      setCountryCode(initialProfile?.countryCode || '+91');
      setPhone(initialProfile?.phone || '');
      setCity(initialProfile?.city || '');
      setAddress(initialProfile?.address || '');
      setExperienceLevel(initialProfile?.experienceLevel || 'Beginner');
    }
  }, [open, initialProfile]);

  if (!open) return null;

  const validateDetails = (): RegistrationFormValues | null => {
    setLocalError('');
    onClearError();
    const cleanName = displayName.trim();
    const phoneDigits = phone.replace(/\D/g, '');
    const cleanCity = city.trim();
    const cleanAddress = address.trim();

    if (cleanName.length < 2) {
      setLocalError('Please enter your full name (at least 2 characters).');
      return null;
    }
    if (phoneDigits.length < 7) {
      setLocalError('Please enter a valid mobile / WhatsApp number.');
      return null;
    }
    if (cleanCity.length < 2) {
      setLocalError('Please enter your city (mandatory).');
      return null;
    }
    if (cleanAddress.length < 8) {
      setLocalError('Please enter your complete residential / billing address including PIN/postal code (mandatory).');
      return null;
    }

    return {
      displayName: cleanName,
      countryCode,
      phone: phone.trim(),
      city: cleanCity,
      address: cleanAddress,
      experienceLevel,
    };
  };

  const handleSubmitForm = async (e: React.FormEvent) => {
    e.preventDefault();
    const validated = validateDetails();
    if (!validated) return;
    if (mode === 'complete_profile') {
      await onCompleteSignedInProfile(validated);
    } else {
      await onSignUpWithGoogle(validated);
    }
  };

  const activeError = localError || errorMsg;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-registration-title"
    >
      <div className="w-full max-w-xl bg-[#0B1222] border border-white/15 rounded-2xl overflow-hidden my-8 shadow-2xl">
        {/* Top Modal Header */}
        <div className="px-6 py-4 border-b border-white/10 flex items-center justify-between gap-3 bg-[#080D1A]">
          <div className="space-y-0.5">
            <div className="text-[11px] font-mono uppercase tracking-wider text-emerald-400">
              {mode === 'choose'
                ? 'alphorix Academy Access'
                : mode === 'signin'
                  ? 'Existing Account · Sign In'
                  : mode === 'complete_profile'
                    ? 'Mandatory Profile Details'
                    : 'Step 01 · Create Academy Account'}
            </div>
            <h2 id="auth-registration-title" className="font-display text-lg sm:text-xl font-semibold text-white">
              {mode === 'choose'
                ? 'Sign In or Create Your Academy Account'
                : mode === 'signin'
                  ? 'Sign In to Your Academy Portal'
                  : mode === 'complete_profile'
                    ? 'Complete Your Mandatory Academy Details'
                    : 'Create Your alphorix Student Account'}
            </h2>
          </div>

          {mode !== 'complete_profile' && (
            <button
              type="button"
              onClick={onClose}
              disabled={busy}
              aria-label="Close registration modal"
              className="w-9 h-9 rounded-lg border border-white/10 text-slate-300 hover:text-white flex items-center justify-center shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="p-6 sm:p-7 space-y-5">
          {postSignInCourse && (
            <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/25 text-xs text-emerald-100">
              Continuing to <span className="font-semibold text-white">{postSignInCourse.title}</span> enrollment right after account setup.
            </div>
          )}

          {/* MODE 1: ASK SIGN IN OR SIGN UP FIRST */}
          {mode === 'choose' && (
            <div className="space-y-4">
              <p className="text-sm text-slate-300 leading-relaxed">
                Are you creating a new student account on alphorix Trading Academy, or signing into an existing account?
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <button
                  type="button"
                  onClick={() => {
                    setLocalError('');
                    onClearError();
                    onModeChange('signup');
                  }}
                  className="p-5 rounded-xl bg-[#0D172B] border border-emerald-500/45 hover:border-emerald-400 text-left space-y-2.5 transition-all group"
                >
                  <div className="w-10 h-10 rounded-lg bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400 group-hover:bg-emerald-500 group-hover:text-white transition-colors">
                    <UserPlus className="w-5 h-5" />
                  </div>
                  <div className="space-y-1">
                    <div className="text-base font-semibold text-white">
                      Sign Up · New Student
                    </div>
                    <p className="text-xs text-slate-300 leading-relaxed">
                      Create an academy account with your name, mobile number, city, and mandatory address.
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setLocalError('');
                    onClearError();
                    onModeChange('signin');
                  }}
                  className="p-5 rounded-xl bg-[#080D1A] border border-white/15 hover:border-white/35 text-left space-y-2.5 transition-all group"
                >
                  <div className="w-10 h-10 rounded-lg bg-white/5 border border-white/10 flex items-center justify-center text-slate-200 group-hover:bg-white/10 transition-colors">
                    <LogIn className="w-5 h-5" />
                  </div>
                  <div className="space-y-1">
                    <div className="text-base font-semibold text-white">
                      Sign In · Existing Member
                    </div>
                    <p className="text-xs text-slate-300 leading-relaxed">
                      Already registered on alphorix? Sign in directly with your verified Google account to open your portal.
                    </p>
                  </div>
                </button>
              </div>
            </div>
          )}

          {/* MODE 2: EXISTING ACCOUNT SIGN IN */}
          {mode === 'signin' && (
            <div className="space-y-5">
              <button
                type="button"
                onClick={() => {
                  setLocalError('');
                  onClearError();
                  onModeChange('choose');
                }}
                className="text-xs text-slate-400 hover:text-white inline-flex items-center gap-1.5"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Back to Sign In / Sign Up choice
              </button>

              <p className="text-sm text-slate-300 leading-relaxed">
                Sign in with the Google account you used when creating your alphorix academy account. If your profile is missing address or phone details, we will ask you to complete them right after sign-in.
              </p>

              {activeError && (
                <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-xs text-red-300">
                  {activeError}
                </div>
              )}

              <div className="flex flex-col gap-3">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void onExistingSignInWithGoogle()}
                  className="w-full py-3 px-4 bg-white hover:bg-slate-200 disabled:opacity-60 text-slate-950 text-sm font-semibold rounded-lg transition-colors"
                >
                  {busy ? 'Signing In...' : 'Sign In with Google'}
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => onModeChange('signup')}
                  className="w-full py-2.5 px-4 border border-emerald-500/35 hover:bg-emerald-500/10 text-emerald-300 text-xs font-medium rounded-lg transition-colors"
                >
                  New to alphorix? Create an Academy Account instead
                </button>
              </div>
            </div>
          )}

          {/* MODE 3 & 4: MANDATORY ACADEMY ACCOUNT CREATION / PROFILE COMPLETION */}
          {(mode === 'signup' || mode === 'complete_profile') && (
            <form onSubmit={handleSubmitForm} className="space-y-4">
              {mode === 'signup' ? (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    setLocalError('');
                    onClearError();
                    onModeChange('choose');
                  }}
                  className="text-xs text-slate-400 hover:text-white inline-flex items-center gap-1.5"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  Back to Sign In / Sign Up choice
                </button>
              ) : (
                <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-100 space-y-1">
                  <div className="font-semibold text-amber-300">
                    One Last Step for {signedInEmail || 'Your Account'}
                  </div>
                  <p>
                    Please enter your mandatory contact details and full address to finish activating your alphorix account.
                  </p>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-200 mb-1">
                    Full Name <span className="text-rose-400">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    minLength={2}
                    maxLength={80}
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="Enter your full name"
                    className="w-full px-3.5 py-2.5 bg-[#060911] border border-white/15 rounded-lg text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-emerald-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-200 mb-1">
                    Country Code <span className="text-rose-400">*</span>
                  </label>
                  <select
                    value={countryCode}
                    onChange={(e) => setCountryCode(e.target.value)}
                    className="w-full px-3 py-2.5 bg-[#060911] border border-white/15 rounded-lg text-sm text-white font-mono focus:outline-none focus:border-emerald-500"
                  >
                    {COUNTRY_CODE_OPTIONS.map((opt) => (
                      <option key={opt.code} value={opt.code}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-200 mb-1">
                    <span className="inline-flex items-center gap-1">
                      <Phone className="w-3 h-3 text-emerald-400" />
                      Mobile / WhatsApp Number <span className="text-rose-400">*</span>
                    </span>
                  </label>
                  <input
                    type="tel"
                    required
                    maxLength={20}
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="e.g. 9876543210"
                    className="w-full px-3.5 py-2.5 bg-[#060911] border border-white/15 rounded-lg text-sm text-white font-mono placeholder:text-slate-500 focus:outline-none focus:border-emerald-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-200 mb-1">
                    City <span className="text-rose-400">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    minLength={2}
                    maxLength={60}
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="e.g. Chennai, Bengaluru, Mumbai"
                    className="w-full px-3.5 py-2.5 bg-[#060911] border border-white/15 rounded-lg text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-emerald-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-200 mb-1">
                    Trading Experience <span className="text-rose-400">*</span>
                  </label>
                  <select
                    value={experienceLevel}
                    onChange={(e) =>
                      setExperienceLevel(e.target.value as 'Beginner' | 'Intermediate' | 'Advanced')
                    }
                    className="w-full px-3.5 py-2.5 bg-[#060911] border border-white/15 rounded-lg text-sm text-white focus:outline-none focus:border-emerald-500"
                  >
                    <option value="Beginner">Beginner (0–1 Years)</option>
                    <option value="Intermediate">Intermediate (1–3 Years)</option>
                    <option value="Advanced">Advanced (3+ Years)</option>
                  </select>
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-200 mb-1">
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="w-3 h-3 text-emerald-400" />
                      Complete Address (Mandatory for Certificates &amp; Official Bills) <span className="text-rose-400">*</span>
                    </span>
                  </label>
                  <textarea
                    rows={2}
                    required
                    minLength={8}
                    maxLength={240}
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="House / Flat No., Street, Area, State & PIN / Postal Code"
                    className="w-full px-3.5 py-2.5 bg-[#060911] border border-white/15 rounded-lg text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              {activeError && (
                <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-xs text-red-300">
                  {activeError}
                </div>
              )}

              <div className="flex flex-col sm:flex-row gap-3 pt-1">
                <button
                  type="submit"
                  disabled={busy}
                  className="flex-1 py-3 px-4 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white text-sm font-semibold rounded-lg transition-colors flex items-center justify-center gap-2"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  {busy
                    ? 'Creating Academy Account...'
                    : mode === 'complete_profile'
                      ? 'Save Details & Enter Academy'
                      : 'Create Account with Google'}
                </button>
                {mode === 'signup' && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => onModeChange('signin')}
                    className="py-3 px-4 border border-white/15 hover:bg-white/5 text-slate-300 text-xs font-medium rounded-lg"
                  >
                    Already have an account?
                  </button>
                )}
              </div>

              <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                <span>All student details are stored securely for your enrollment records and official bills.</span>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};

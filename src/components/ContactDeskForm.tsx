import React from 'react';
import { motion } from 'motion/react';
import { ArrowRight, CheckCircle2, MessageSquare, Send } from 'lucide-react';
import type { User } from 'firebase/auth';
import { COUNTRY_CODE_OPTIONS } from '../data/catalogBaseline';
import {
  sendStudentSupportMessage,
  submitLeadInquiry,
} from '../services/academyService';
import type { Course, UserProfile } from '../types/academy';

interface ContactDeskFormProps {
  user: User | null;
  profile: UserProfile | null;
  courses: Course[];
  onOpenStudentMessages: () => void;
  onRequestSignIn: () => void;
}

const CONTACT_TOPICS = [
  'Stage Selection & Syllabus Question',
  'Stage 3 Mentorship Seat Inquiry',
  'Payment & UTR Confirmation',
  'Direct Doubt Clearance',
  'General Support',
];

export const ContactDeskForm: React.FC<ContactDeskFormProps> = ({
  user,
  profile,
  courses,
  onOpenStudentMessages,
  onRequestSignIn,
}) => {
  const [name, setName] = React.useState(profile?.displayName || user?.displayName || '');
  const [email, setEmail] = React.useState(user?.email || profile?.email || '');
  const [countryCode, setCountryCode] = React.useState(profile?.countryCode || '+91');
  const [phone, setPhone] = React.useState(profile?.phone || '');
  const [courseId, setCourseId] = React.useState('');
  const [topic, setTopic] = React.useState(CONTACT_TOPICS[0]);
  const [subject, setSubject] = React.useState('');
  const [message, setMessage] = React.useState('');
  const [submitting, setSubmitting] = React.useState(false);
  const [sentMode, setSentMode] = React.useState<'student' | 'guest' | null>(null);
  const [errorMsg, setErrorMsg] = React.useState('');

  React.useEffect(() => {
    if (profile) {
      setName(profile.displayName || user?.displayName || '');
      setEmail(user?.email || profile.email || '');
      setCountryCode(profile.countryCode || '+91');
      setPhone(profile.phone || '');
    } else if (user) {
      setName(user.displayName || user.email?.split('@')[0] || '');
      setEmail(user.email || '');
    }
  }, [user, profile]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSentMode(null);

    const cleanMessage = message.trim();
    if (cleanMessage.length < 2) {
      setErrorMsg('Please enter your message before sending.');
      return;
    }

    setSubmitting(true);
    try {
      if (user) {
        await sendStudentSupportMessage({
          userId: user.uid,
          userName: name.trim() || user.displayName || 'Student',
          userEmail: email.trim() || user.email || '',
          countryCode,
          phone,
          courseId,
          topic,
          subject: subject.trim() || topic,
          message: cleanMessage,
        });
        setSubject('');
        setMessage('');
        setSentMode('student');
      } else {
        const cleanName = name.trim();
        const cleanEmail = email.trim();
        const digits = phone.replace(/\D/g, '');
        if (cleanName.length < 2) {
          setErrorMsg('Please enter your name (at least 2 characters).');
          return;
        }
        if (!cleanEmail.includes('@') || cleanEmail.length < 4) {
          setErrorMsg('Please enter a valid email address.');
          return;
        }
        if (digits.length < 7) {
          setErrorMsg('Please enter a valid phone number so we can reach you.');
          return;
        }
        await submitLeadInquiry({
          name: cleanName,
          email: cleanEmail,
          phone: `${countryCode} ${phone.trim()}`.trim().slice(0, 20),
          topic,
          message: cleanMessage.slice(0, 600),
        });
        setMessage('');
        setSentMode('guest');
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to send message right now.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="p-6 sm:p-7 rounded-xl bg-[#080D1A] border border-white/10 space-y-4"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-medium text-emerald-400">
          <MessageSquare className="w-4 h-4" />
          <span>Direct Message to Admin</span>
        </div>
        {user ? (
          <button
            type="button"
            onClick={onOpenStudentMessages}
            className="text-xs text-emerald-400 hover:text-emerald-300 inline-flex items-center gap-1 transition-colors"
          >
            <span>Open Portal Inbox</span>
            <ArrowRight className="w-3 h-3" />
          </button>
        ) : (
          <button
            type="button"
            onClick={onRequestSignIn}
            className="text-xs text-slate-400 hover:text-emerald-400 transition-colors"
          >
            Sign in for tracked replies
          </button>
        )}
      </div>

      {!user && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs text-slate-300 mb-1">Full Name</label>
            <input
              type="text"
              required
              maxLength={80}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Your name"
              className="w-full px-3 py-2 bg-[#060911] border border-white/15 rounded-lg text-xs sm:text-sm text-white placeholder:text-slate-500"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-300 mb-1">Email Address</label>
            <input
              type="email"
              required
              maxLength={120}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full px-3 py-2 bg-[#060911] border border-white/15 rounded-lg text-xs sm:text-sm text-white placeholder:text-slate-500"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-300 mb-1">Country Code</label>
            <select
              value={countryCode}
              onChange={(e) => setCountryCode(e.target.value)}
              className="w-full px-3 py-2 bg-[#060911] border border-white/15 rounded-lg text-xs sm:text-sm text-white font-mono"
            >
              {COUNTRY_CODE_OPTIONS.map((opt) => (
                <option key={opt.code} value={opt.code}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs text-slate-300 mb-1">Phone Number</label>
            <input
              type="tel"
              required
              maxLength={15}
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="Phone number"
              className="w-full px-3 py-2 bg-[#060911] border border-white/15 rounded-lg text-xs sm:text-sm text-white font-mono placeholder:text-slate-500"
            />
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="block text-xs text-slate-300 mb-1">Topic</label>
          <select
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            className="w-full px-3 py-2 bg-[#060911] border border-white/15 rounded-lg text-xs sm:text-sm text-white"
          >
            {CONTACT_TOPICS.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </div>

        {user ? (
          <div>
            <label className="block text-xs text-slate-300 mb-1">Stage (Optional)</label>
            <select
              value={courseId}
              onChange={(e) => setCourseId(e.target.value)}
              className="w-full px-3 py-2 bg-[#060911] border border-white/15 rounded-lg text-xs sm:text-sm text-white"
            >
              <option value="">General / All Stages</option>
              {courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.title}
                </option>
              ))}
            </select>
          </div>
        ) : (
          <div>
            <label className="block text-xs text-slate-300 mb-1">Account Mode</label>
            <div className="px-3 py-2 bg-[#060911]/60 border border-white/10 rounded-lg text-xs text-slate-400">
              Visitor Inquiry Desk
            </div>
          </div>
        )}
      </div>

      {user && (
        <div>
          <label className="block text-xs text-slate-300 mb-1">Subject</label>
          <input
            type="text"
            required
            maxLength={120}
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            placeholder="Brief subject for the admin desk"
            className="w-full px-3 py-2 bg-[#060911] border border-white/15 rounded-lg text-xs sm:text-sm text-white placeholder:text-slate-500"
          />
        </div>
      )}

      <div>
        <label className="block text-xs text-slate-300 mb-1">Message</label>
        <textarea
          rows={3}
          required
          maxLength={user ? 1500 : 600}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="Ask about stages, mentorship seats, or payment confirmation..."
          className="w-full px-3 py-2 bg-[#060911] border border-white/15 rounded-lg text-xs sm:text-sm text-white placeholder:text-slate-500"
        />
      </div>

      {errorMsg && (
        <div className="p-2.5 rounded-lg bg-red-500/10 border border-red-500/30 text-xs text-red-300">
          {errorMsg}
        </div>
      )}

      {sentMode === 'student' && (
        <div className="p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-300 flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            Message delivered to Admin. View replies anytime in your portal.
          </span>
          <button
            type="button"
            onClick={onOpenStudentMessages}
            className="font-semibold underline hover:text-white"
          >
            View Portal Inbox
          </button>
        </div>
      )}

      {sentMode === 'guest' && (
        <div className="p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-300 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>Inquiry sent directly to alphorix Admin Desk. We will contact you shortly.</span>
        </div>
      )}

      <motion.button
        whileTap={{ scale: 0.985 }}
        type="submit"
        disabled={submitting}
        className="w-full py-2.5 px-4 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white text-xs sm:text-sm font-medium rounded-lg inline-flex items-center justify-center gap-2 transition-colors"
      >
        <Send className="w-4 h-4" />
        <span>{submitting ? 'Sending Message...' : 'Send Message to Admin'}</span>
      </motion.button>
    </form>
  );
};

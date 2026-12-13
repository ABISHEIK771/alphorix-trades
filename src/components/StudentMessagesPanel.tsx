import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { CheckCircle2, Clock, MessageSquare, RefreshCw, Send } from 'lucide-react';
import type { User } from 'firebase/auth';
import {
  fetchStudentSupportMessages,
  sendStudentSupportMessage,
  studentResolveSupportMessage,
} from '../services/academyService';
import type { Course, SupportMessage, UserProfile } from '../types/academy';
import { formatDateIndia } from '../utils/formatters';

interface StudentMessagesPanelProps {
  user: User;
  profile: UserProfile | null;
  courses: Course[];
  messages: SupportMessage[];
  onMessagesChanged: (nextMessages: SupportMessage[]) => void;
}

const MESSAGE_TOPICS = [
  'Stage & Curriculum Question',
  'Payment & UTR Verification',
  'Mentorship Batch & WhatsApp Group',
  'Direct Doubt Clearance',
  'Video Playback / Portal Support',
  'General Inquiry',
];

export const StudentMessagesPanel: React.FC<StudentMessagesPanelProps> = ({
  user,
  profile,
  courses,
  messages,
  onMessagesChanged,
}) => {
  const [topic, setTopic] = React.useState(MESSAGE_TOPICS[0]);
  const [courseId, setCourseId] = React.useState('');
  const [subject, setSubject] = React.useState('');
  const [messageText, setMessageText] = React.useState('');
  const [sending, setSending] = React.useState(false);
  const [refreshing, setRefreshing] = React.useState(false);
  const [resolvingId, setResolvingId] = React.useState<string | null>(null);
  const [feedbackMsg, setFeedbackMsg] = React.useState('');
  const [errorMsg, setErrorMsg] = React.useState('');

  const handleRefresh = async () => {
    setErrorMsg('');
    setRefreshing(true);
    try {
      const fresh = await fetchStudentSupportMessages(user.uid);
      onMessagesChanged(fresh);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to refresh inbox right now.');
    } finally {
      setRefreshing(false);
    }
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setFeedbackMsg('');
    if (subject.trim().length < 2) {
      setErrorMsg('Please enter a short subject (at least 2 characters).');
      return;
    }
    if (messageText.trim().length < 2) {
      setErrorMsg('Please write your message before sending.');
      return;
    }

    setSending(true);
    try {
      await sendStudentSupportMessage({
        userId: user.uid,
        userName: profile?.displayName || user.displayName || 'Student',
        userEmail: user.email || profile?.email || '',
        countryCode: profile?.countryCode || '+91',
        phone: profile?.phone || '',
        courseId,
        topic,
        subject,
        message: messageText,
      });
      const fresh = await fetchStudentSupportMessages(user.uid);
      onMessagesChanged(fresh);
      setSubject('');
      setMessageText('');
      setFeedbackMsg(
        'Message sent to the alphorix Administrator. Any reply from Admin will appear right below.'
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to send message right now.');
    } finally {
      setSending(false);
    }
  };

  const handleMarkResolved = async (messageId: string) => {
    setErrorMsg('');
    setResolvingId(messageId);
    try {
      await studentResolveSupportMessage(messageId);
      const fresh = await fetchStudentSupportMessages(user.uid);
      onMessagesChanged(fresh);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to mark message as resolved.');
    } finally {
      setResolvingId(null);
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-white/10 pb-5">
        <div>
          <div className="text-xs text-slate-400">Student Portal / Direct Support</div>
          <h1 className="font-display text-2xl font-semibold text-white mt-0.5">
            Messages to Administrator
          </h1>
          <p className="text-xs sm:text-sm text-slate-400 mt-1">
            Send a direct message regarding stage guidance, UTR payment checks, or mentorship doubts and track replies here.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void handleRefresh()}
          disabled={refreshing}
          className="px-4 py-2 text-xs font-medium border border-white/15 hover:bg-white/5 text-slate-200 rounded-lg inline-flex items-center gap-2 self-start sm:self-auto whitespace-nowrap shrink-0 transition-colors"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin text-emerald-400' : ''}`} />
          <span>{refreshing ? 'Refreshing...' : 'Refresh Inbox'}</span>
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left: Compose Form */}
        <form
          onSubmit={handleSend}
          className="lg:col-span-5 bg-[#0B1222] border border-white/10 rounded-xl p-6 space-y-4"
        >
          <div className="flex items-center gap-2 text-xs font-medium text-emerald-400">
            <MessageSquare className="w-4 h-4" />
            <span>New Message to Admin</span>
          </div>

          <div className="grid grid-cols-1 gap-3.5">
            <div>
              <label className="block text-xs text-slate-300 mb-1">Topic</label>
              <select
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                className="w-full px-3 py-2.5 bg-[#060911] border border-white/15 rounded-lg text-sm text-white"
              >
                {MESSAGE_TOPICS.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs text-slate-300 mb-1">
                Related Stage (Optional)
              </label>
              <select
                value={courseId}
                onChange={(e) => setCourseId(e.target.value)}
                className="w-full px-3 py-2.5 bg-[#060911] border border-white/15 rounded-lg text-sm text-white"
              >
                <option value="">General / All Stages</option>
                {courses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title} ({c.category})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs text-slate-300 mb-1">Subject</label>
              <input
                type="text"
                required
                maxLength={120}
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="e.g. Payment verification or Stage 3 question"
                className="w-full px-3 py-2.5 bg-[#060911] border border-white/15 rounded-lg text-sm text-white placeholder:text-slate-500"
              />
            </div>

            <div>
              <div className="flex items-center justify-between text-xs text-slate-300 mb-1">
                <label>Message</label>
                <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                  {messageText.length}/1500
                </span>
              </div>
              <textarea
                rows={5}
                required
                maxLength={1500}
                value={messageText}
                onChange={(e) => setMessageText(e.target.value)}
                placeholder="Write clearly so our administrator can help you right away..."
                className="w-full px-3 py-2.5 bg-[#060911] border border-white/15 rounded-lg text-sm text-white placeholder:text-slate-500"
              />
            </div>
          </div>

          {errorMsg && (
            <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-xs text-red-300">
              {errorMsg}
            </div>
          )}
          {feedbackMsg && (
            <div className="p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-300">
              {feedbackMsg}
            </div>
          )}

          <motion.button
            whileTap={{ scale: 0.985 }}
            type="submit"
            disabled={sending}
            className="w-full py-2.5 px-4 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white text-sm font-medium rounded-lg inline-flex items-center justify-center gap-2 transition-colors"
          >
            <Send className="w-4 h-4" />
            <span>{sending ? 'Sending...' : 'Send Message to Admin'}</span>
          </motion.button>
        </form>

        {/* Right: Message Thread History */}
        <div className="lg:col-span-7 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-white">
              Your Sent Messages ({messages.length})
            </h2>
            <span className="text-xs text-slate-400">
              Replies appear directly in this thread
            </span>
          </div>

          {messages.length === 0 ? (
            <div className="border border-white/10 rounded-xl bg-[#0B1222] p-8 text-center space-y-2">
              <MessageSquare className="w-6 h-6 text-slate-500 mx-auto" />
              <div className="text-sm font-medium text-white">No messages sent yet</div>
              <p className="text-xs text-slate-400 max-w-sm mx-auto">
                Use the form on the left to ask about stages, mentorship batch availability, or payment confirmation.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              <AnimatePresence initial={false}>
                {messages.map((msg) => {
                  const relatedCourse = courses.find((c) => c.id === msg.courseId);
                  return (
                    <motion.article
                      key={msg.id}
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.2 }}
                      className="bg-[#0B1222] border border-white/10 rounded-xl p-5 space-y-3"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="space-y-0.5 min-w-0">
                          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
                            <span className="text-emerald-400 font-medium">{msg.topic}</span>
                            {relatedCourse && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span>{relatedCourse.title}</span>
                              </>
                            )}
                            <span aria-hidden="true">·</span>
                            <span>{formatDateIndia(msg.createdAt)}</span>
                          </div>
                          <h3 className="font-display text-base font-semibold text-white">
                            {msg.subject}
                          </h3>
                        </div>

                        <div className="inline-flex items-center gap-1.5 text-xs font-medium shrink-0">
                          {msg.status === 'resolved' ? (
                            <>
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                              <span className="text-emerald-400">Resolved</span>
                            </>
                          ) : msg.status === 'replied' ? (
                            <>
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-300" />
                              <span className="text-emerald-300">Admin Replied</span>
                            </>
                          ) : (
                            <>
                              <Clock className="w-3.5 h-3.5 text-amber-300" />
                              <span className="text-amber-300">Awaiting Reply</span>
                            </>
                          )}
                        </div>
                      </div>

                      <p className="text-xs sm:text-sm text-slate-300 leading-relaxed whitespace-pre-wrap bg-[#080D1A] border border-white/10 rounded-lg p-3.5">
                        {msg.message}
                      </p>

                      {msg.adminReply && (
                        <div className="rounded-lg bg-emerald-500/10 border border-emerald-500/30 p-3.5 space-y-1.5">
                          <div className="flex items-center justify-between text-[11px] font-mono text-emerald-300">
                            <span>alphorix Administrator Reply</span>
                            {msg.repliedAt ? (
                              <span>{formatDateIndia(msg.repliedAt)}</span>
                            ) : null}
                          </div>
                          <p className="text-xs sm:text-sm text-slate-100 leading-relaxed whitespace-pre-wrap">
                            {msg.adminReply}
                          </p>
                        </div>
                      )}

                      {msg.status !== 'resolved' && (
                        <div className="flex justify-end">
                          <button
                            type="button"
                            disabled={resolvingId === msg.id}
                            onClick={() => void handleMarkResolved(msg.id)}
                            className="px-3 py-1.5 text-xs font-medium border border-white/15 hover:border-emerald-500/40 hover:bg-white/5 text-slate-300 hover:text-white rounded-md transition-colors"
                          >
                            {resolvingId === msg.id ? 'Updating...' : 'Mark as Resolved'}
                          </button>
                        </div>
                      )}
                    </motion.article>
                  );
                })}
              </AnimatePresence>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

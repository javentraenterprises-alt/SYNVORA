import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Ban,
  CheckCheck,
  Flag,
  MessageSquarePlus,
  Paperclip,
  Send,
  ShieldCheck,
  X,
} from 'lucide-react';
import type { DirectMessage, MessageThread, PublicUser } from '../shared/types';
import { apiGet, apiPatch, apiPost } from '../utils/api';
import { EmptyState } from './ui/DesignSystem';

interface EnrichedThread extends MessageThread {
  messageCount: number;
  unreadCount: number;
  lastMessage: DirectMessage | null;
}

interface ContactsResponse {
  children: Array<{ id: string; name: string; classOrProgram: string; sectionOrSemester: string }>;
  teachers: Array<{ id: string; name: string; department: string; assignedClasses: string[]; assignedSubjects: string[] }>;
}

interface MessagingWorkspaceProps {
  user: PublicUser;
  dark?: boolean;
  preselectedChildId?: string;
}

export function MessagingWorkspace({ user, dark = false, preselectedChildId }: MessagingWorkspaceProps) {
  const isParent = user.role === 'PARENT';
  const canModerate = ['INSTITUTION_ADMIN', 'PRINCIPAL', 'VICE_PRINCIPAL', 'HEAD_OFFICE_ADMIN'].includes(user.role);

  const [threads, setThreads] = useState<EnrichedThread[]>([]);
  const [contacts, setContacts] = useState<ContactsResponse>({ children: [], teachers: [] });
  const [activeThreadId, setActiveThreadId] = useState<string | null>(null);
  const [mobileShowChat, setMobileShowChat] = useState(false);
  const [activeThread, setActiveThread] = useState<MessageThread | null>(null);
  const [messages, setMessages] = useState<DirectMessage[]>([]);
  const [replyText, setReplyText] = useState('');
  const [attachmentName, setAttachmentName] = useState('');
  const [showNew, setShowNew] = useState(false);
  const [newForm, setNewForm] = useState({
    studentId: preselectedChildId || '',
    teacherUserId: '',
    subjectContext: '',
    body: '',
  });
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function loadThreads() {
    try {
      const res = await apiGet<{ threads: EnrichedThread[] }>('/api/messages/threads');
      setThreads(res.threads);
      if (!activeThreadId && res.threads.length > 0) {
        setActiveThreadId(res.threads[0].id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load conversations.');
    }
  }

  async function loadThreadDetail(id: string) {
    try {
      const res = await apiGet<{ thread: MessageThread; messages: DirectMessage[] }>(`/api/messages/threads/${id}`);
      setActiveThread(res.thread);
      setMessages(res.messages);
      setThreads((prev) => prev.map((t) => (t.id === id ? { ...t, unreadCount: 0 } : t)));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not open thread.');
    }
  }

  useEffect(() => {
    loadThreads();
    if (isParent) {
      apiGet<ContactsResponse>('/api/messages/contacts').then((res) => {
        setContacts(res);
        setNewForm((f) => ({
          ...f,
          studentId: preselectedChildId || f.studentId || res.children[0]?.id || '',
          teacherUserId: f.teacherUserId || res.teachers[0]?.id || '',
        }));
      }).catch(() => undefined);
    }
  }, [isParent, preselectedChildId]);

  useEffect(() => {
    if (activeThreadId) loadThreadDetail(activeThreadId);
  }, [activeThreadId]);

  async function handleStartThread(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setStatusMsg(null);
    try {
      const res = await apiPost<{ thread: MessageThread }>('/api/messages/threads', newForm);
      setShowNew(false);
      setNewForm((f) => ({ ...f, subjectContext: '', body: '' }));
      setStatusMsg('Conversation started with teacher.');
      await loadThreads();
      setActiveThreadId(res.thread.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not start conversation.');
    }
  }

  async function handleSendReply(e: React.FormEvent) {
    e.preventDefault();
    if (!activeThreadId || !replyText.trim()) return;
    setError(null);
    try {
      await apiPost(`/api/messages/threads/${activeThreadId}/messages`, {
        body: replyText.trim(),
        attachmentName: attachmentName.trim() || undefined,
      });
      setReplyText('');
      setAttachmentName('');
      await loadThreadDetail(activeThreadId);
      await loadThreads();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Message could not be sent.');
    }
  }

  async function handleReport() {
    if (!activeThreadId) return;
    try {
      await apiPost(`/api/messages/threads/${activeThreadId}/report`, {
        reason: 'Flagged by participant for administrative review.',
      });
      setStatusMsg('Conversation reported for administrative review.');
      await loadThreadDetail(activeThreadId);
      await loadThreads();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to report thread.');
    }
  }

  async function handleModerate(status: 'active' | 'blocked') {
    if (!activeThreadId) return;
    try {
      await apiPatch(`/api/messages/threads/${activeThreadId}/moderate`, {
        status,
        reason: status === 'blocked' ? 'Restricted under institutional communication policy.' : 'Approved to resume.',
      });
      setStatusMsg(status === 'blocked' ? 'Conversation restricted.' : 'Conversation reopened.');
      await loadThreadDetail(activeThreadId);
      await loadThreads();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Moderation failed.');
    }
  }

  const shellCls = dark ? 'hud-panel text-[#F1F6FF]' : 'syn-panel-light text-[#0B1220]';
  const sideCls = dark ? 'bg-[#070E1C]/92 border-r border-[#00D9FF]/18' : 'bg-[#F8FAFD] border-r border-[#D6E0EE]';
  const inputCls = dark ? 'bg-[#070E1C] border-[#1B3656] text-[#F1F6FF] focus:border-[#00D9FF]/60 outline-none' : 'bg-white border-[#D6E0EE] text-[#0B1220]';

  return (
    <div className="space-y-4">
      {statusMsg && (
        <div className={`px-4 py-2.5 rounded-xl text-xs border flex items-center justify-between ${
          dark ? 'bg-emerald-950/40 border-emerald-500/40 text-emerald-200' : 'bg-emerald-50 border-emerald-200 text-emerald-800'
        }`}>
          <span>{statusMsg}</span>
          <button type="button" onClick={() => setStatusMsg(null)}><X className="w-3.5 h-3.5" /></button>
        </div>
      )}
      {error && (
        <div className="px-4 py-2.5 rounded-xl text-xs bg-red-950/40 border border-red-500/40 text-red-200">
          {error}
        </div>
      )}

      {/* New Thread Composer for Parents */}
      {showNew && isParent && (
        <form onSubmit={handleStartThread} className={`rounded-2xl p-5 space-y-4 ${shellCls}`}>
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold">Start New Parent–Teacher Conversation</h3>
            <button type="button" onClick={() => setShowNew(false)}><X className="w-4 h-4 text-slate-400" /></button>
          </div>
          <div className="grid sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] font-medium mb-1">Linked Child</label>
              <select
                required
                value={newForm.studentId}
                onChange={(e) => setNewForm({ ...newForm, studentId: e.target.value })}
                className={`w-full px-3 py-2 rounded-lg border text-xs ${inputCls}`}
              >
                {contacts.children.map((c) => (
                  <option key={c.id} value={c.id}>{c.name} ({c.classOrProgram})</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-medium mb-1">Authorized Teacher</label>
              <select
                required
                value={newForm.teacherUserId}
                onChange={(e) => setNewForm({ ...newForm, teacherUserId: e.target.value })}
                className={`w-full px-3 py-2 rounded-lg border text-xs ${inputCls}`}
              >
                {contacts.teachers.map((t) => (
                  <option key={t.id} value={t.id}>{t.name} · {t.department}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-medium mb-1">Subject / Topic</label>
              <input
                required
                value={newForm.subjectContext}
                onChange={(e) => setNewForm({ ...newForm, subjectContext: e.target.value })}
                placeholder="e.g., Homework follow-up"
                className={`w-full px-3 py-2 rounded-lg border text-xs ${inputCls}`}
              />
            </div>
          </div>
          <textarea
            required
            rows={3}
            value={newForm.body}
            onChange={(e) => setNewForm({ ...newForm, body: e.target.value })}
            placeholder="Write a polite, clear message regarding your child's progress…"
            className={`w-full px-3 py-2 rounded-xl border text-xs ${inputCls}`}
          />
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setShowNew(false)} className="px-4 py-2 rounded-lg text-xs border border-slate-500/30">Cancel</button>
            <button type="submit" className="px-4 py-2 rounded-[10px] syn-btn-primary text-xs font-semibold">Send Message</button>
          </div>
        </form>
      )}

      <div className={`grid grid-cols-1 md:grid-cols-[300px_1fr] min-h-[500px] h-[calc(100vh-14rem)] rounded-[20px] overflow-hidden ${shellCls}`}>
        {/* Thread List */}
        <aside className={`${mobileShowChat ? 'hidden md:flex' : 'flex'} flex-col ${sideCls}`}>
          <div className={`p-3.5 border-b flex items-center justify-between gap-2 ${dark ? 'border-[#223552]' : 'border-[#D6E0EE]'}`}>
            <div className="text-[11px] font-mono font-semibold uppercase tracking-wider">
              {canModerate ? 'Supervised Threads' : 'Messages'} ({threads.length})
            </div>
            {isParent && (
              <button
                type="button"
                onClick={() => setShowNew((v) => !v)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-[9px] syn-btn-primary text-[11px] font-semibold whitespace-nowrap"
              >
                <MessageSquarePlus className="w-3.5 h-3.5" />
                <span>New</span>
              </button>
            )}
          </div>
          <div className="flex-1 overflow-y-auto synvora-scroll divide-y divide-slate-800/30">
            {threads.length === 0 ? (
              <p className="p-6 text-xs text-slate-500 text-center">No conversations yet.</p>
            ) : (
              threads.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    setActiveThreadId(t.id);
                    setMobileShowChat(true);
                  }}
                  className={`w-full text-left p-3.5 transition-colors ${
                    activeThreadId === t.id
                      ? dark ? 'bg-cyan-500/15' : 'bg-blue-50'
                      : dark ? 'hover:bg-slate-900/60' : 'hover:bg-slate-100'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold truncate">
                      {isParent ? t.teacherName : t.parentName}
                    </span>
                    {t.unreadCount > 0 && (
                      <span className="px-1.5 py-0.5 rounded bg-cyan-500 text-slate-950 text-[10px] font-bold tabular-nums">
                        {t.unreadCount}
                      </span>
                    )}
                  </div>
                  <div className={`text-[11px] truncate mt-0.5 ${dark ? 'text-cyan-300/90' : 'text-blue-700'}`}>
                    Child: {t.studentName} · {t.subjectContext}
                  </div>
                  <div className="flex items-center justify-between mt-1.5 text-[10px] text-slate-500">
                    <span className="truncate pr-2">{t.lastMessage?.body || '—'}</span>
                    {t.status !== 'active' && (
                      <span className={`uppercase font-semibold shrink-0 ${t.status === 'blocked' ? 'text-red-400' : 'text-amber-400'}`}>
                        {t.status}
                      </span>
                    )}
                  </div>
                </button>
              ))
            )}
          </div>
        </aside>

        {/* Thread Detail */}
        <div className={`${mobileShowChat ? 'flex' : 'hidden md:flex'} flex-col min-h-0`}>
          {!activeThread ? (
            <div className="flex-1 flex items-center justify-center p-6">
              <EmptyState
                dark={dark}
                title="No Conversation Selected"
                description="Select a thread on the left to read messages, or start a new child-scoped conversation."
              />
            </div>
          ) : (
            <>
              <div className={`px-4 sm:px-5 py-3.5 border-b flex flex-wrap items-center justify-between gap-3 ${dark ? 'border-[#26364D]' : 'border-[#DCE3EE]'}`}>
                <div className="flex items-center gap-2.5 min-w-0">
                  <button
                    type="button"
                    onClick={() => setMobileShowChat(false)}
                    aria-label="Back to conversations"
                    className={`md:hidden p-2 rounded-[8px] border shrink-0 ${dark ? 'border-[#26364D] text-[#F3F6FC]' : 'border-[#DCE3EE] text-[#0F172A]'}`}
                  >
                    <ArrowLeft className="w-4 h-4" />
                  </button>
                  <div className="min-w-0">
                    <div className="text-sm font-bold truncate">
                      {activeThread.parentName} ↔ {activeThread.teacherName}
                    </div>
                    <div className={`text-[11px] truncate ${dark ? 'text-[#A4B1C5]' : 'text-[#4E5D74]'}`}>
                      Student: <strong>{activeThread.studentName}</strong> · {activeThread.subjectContext}
                      {activeThread.status !== 'active' ? ` · Status: ${activeThread.status.toUpperCase()}` : ''}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {!canModerate && (
                    <button
                      type="button"
                      onClick={handleReport}
                      className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-medium border ${
                        dark ? 'border-slate-700 text-amber-300 hover:bg-amber-950/30' : 'border-slate-200 text-amber-700 hover:bg-amber-50'
                      }`}
                    >
                      <Flag className="w-3.5 h-3.5" />
                      <span>Report</span>
                    </button>
                  )}
                  {canModerate && (
                    activeThread.status === 'blocked' ? (
                      <button
                        type="button"
                        onClick={() => handleModerate('active')}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold bg-emerald-600 text-white"
                      >
                        <ShieldCheck className="w-3.5 h-3.5" />
                        <span>Unblock</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleModerate('blocked')}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold bg-red-600 text-white"
                      >
                        <Ban className="w-3.5 h-3.5" />
                        <span>Restrict</span>
                      </button>
                    )
                  )}
                </div>
              </div>

              <div className="flex-1 overflow-y-auto synvora-scroll p-5 space-y-3.5">
                {messages.map((m) => {
                  const mine = m.senderUserId === user.id;
                  return (
                    <div key={m.id} className={`flex flex-col ${mine ? 'items-end' : 'items-start'}`}>
                      <div className={`max-w-[82%] rounded-2xl px-4 py-2.5 text-xs leading-relaxed ${
                        mine
                          ? 'bg-blue-600 text-white'
                          : dark
                          ? 'bg-slate-900 border border-slate-800 text-slate-200'
                          : 'bg-slate-100 text-slate-800'
                      }`}>
                        {!mine && <div className="font-bold text-[10px] opacity-75 mb-0.5">{m.senderName} ({m.senderRole})</div>}
                        <p className="whitespace-pre-wrap">{m.body}</p>
                        {m.attachmentName && (
                          <div className="mt-1.5 pt-1.5 border-t border-white/15 flex items-center gap-1 text-[10px] opacity-90">
                            <Paperclip className="w-3 h-3" />
                            <span>{m.attachmentName}</span>
                          </div>
                        )}
                      </div>
                      <div className="mt-1 px-1 flex items-center gap-1.5 text-[10px] text-slate-500 tabular-nums">
                        <span>{new Date(m.createdAt).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}</span>
                        {mine && m.readAt && <CheckCheck className="w-3 h-3 text-cyan-400" />}
                      </div>
                    </div>
                  );
                })}
              </div>

              {(user.role === 'PARENT' || user.role === 'TEACHER') && activeThread.status !== 'blocked' && (
                <form onSubmit={handleSendReply} className={`p-3.5 border-t space-y-2 ${dark ? 'border-slate-800 bg-[#040916]/80' : 'border-slate-200 bg-slate-50/60'}`}>
                  <div className="flex items-center gap-2">
                    <input
                      value={replyText}
                      onChange={(e) => setReplyText(e.target.value)}
                      placeholder="Write a reply…"
                      className={`flex-1 px-3.5 py-2.5 rounded-xl border text-xs focus:outline-none ${inputCls}`}
                    />
                    <input
                      value={attachmentName}
                      onChange={(e) => setAttachmentName(e.target.value)}
                      placeholder="Attachment label (opt.)"
                      className={`hidden sm:block w-44 px-3 py-2.5 rounded-xl border text-xs focus:outline-none ${inputCls}`}
                    />
                    <button
                      type="submit"
                      disabled={!replyText.trim()}
                      className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-[10px] syn-btn-primary text-xs font-semibold disabled:opacity-50 whitespace-nowrap"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>Send</span>
                    </button>
                  </div>
                </form>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

import { useEffect, useState } from 'react';
import { ArrowLeft, HeadphonesIcon, Lock, Moon, Search, Send, Sun } from 'lucide-react';
import networkMeshImg from '../assets/images/synvora_network_mesh_1797862189968.jpg';
import type { PublicUser, SupportTicket } from '../shared/types';
import { apiGet, apiPost } from '../utils/api';
import { CopyrightFooter } from './CopyrightFooter';
import { CommandAmbientBackdrop, CommandBanner, EmptyState, StatusIndicator, SynvoraMark } from './ui/DesignSystem';

interface SupportCenterProps {
  mode: 'public' | 'office';
  user: PublicUser | null;
  onNavigate: (path: string) => void;
}

export function SupportCenter({ mode, user, onNavigate }: SupportCenterProps) {
  const isOffice = mode === 'office';
  const [dark, setDark] = useState(true);
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [trackCode, setTrackCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [newTicket, setNewTicket] = useState({
    submittedBy: user?.name || '',
    submittedEmail: user?.email || '',
    institutionName: user?.institutionName || '',
    category: 'technical' as SupportTicket['category'],
    priority: 'normal' as SupportTicket['priority'],
    subject: '',
    description: '',
  });

  const [replyText, setReplyText] = useState('');
  const [replyInternal, setReplyInternal] = useState(false);
  const [replyStatus, setReplyStatus] = useState<SupportTicket['status']>('in_progress');

  async function loadTickets(ticketNo?: string) {
    setLoading(true);
    setError(null);
    try {
      const url = isOffice
        ? '/api/support/tickets?scope=office'
        : ticketNo
        ? `/api/support/tickets?ticketNo=${encodeURIComponent(ticketNo)}`
        : '/api/support/tickets';
      const res = await apiGet<{ tickets: SupportTicket[] }>(url);
      setTickets(res.tickets);
      if (res.tickets.length > 0 && !selectedId) {
        setSelectedId(res.tickets[0].id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load support tickets.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadTickets();
  }, [mode]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    try {
      const res = await apiPost<{ ticket: SupportTicket }>('/api/support/tickets', newTicket);
      setTickets((prev) => [res.ticket, ...prev]);
      setSelectedId(res.ticket.id);
      setNotice(`Ticket ${res.ticket.ticketNo} submitted. Save this number to track updates.`);
      setNewTicket((p) => ({ ...p, subject: '', description: '' }));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not submit ticket.');
    }
  }

  async function handleOfficeReply(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedId || !replyText.trim()) return;
    setError(null);
    try {
      const res = await apiPost<{ ticket: SupportTicket }>(`/api/support/tickets/${selectedId}/reply`, {
        body: replyText,
        internal: replyInternal,
        status: replyStatus,
      });
      setTickets((prev) => prev.map((t) => (t.id === res.ticket.id ? res.ticket : t)));
      setReplyText('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not send reply.');
    }
  }

  async function handleClose(id: string) {
    try {
      const res = await apiPost<{ ticket: SupportTicket }>(`/api/support/tickets/${id}/close`);
      setTickets((prev) => prev.map((t) => (t.id === res.ticket.id ? res.ticket : t)));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to close ticket.');
    }
  }

  const filtered = tickets.filter((t) => {
    const q = searchQuery.toLowerCase();
    return (
      !q ||
      t.ticketNo.toLowerCase().includes(q) ||
      t.subject.toLowerCase().includes(q) ||
      t.institutionName.toLowerCase().includes(q)
    );
  });

  const selected = filtered.find((t) => t.id === selectedId) ?? tickets.find((t) => t.id === selectedId) ?? null;

  const panelCls = dark ? 'hud-panel text-[#F1F6FF]' : 'syn-panel-light text-[#0B1220]';
  const inputCls = dark
    ? 'w-full px-3.5 py-2.5 rounded-[10px] border border-[#1B3656] bg-[#070E1C] text-xs sm:text-sm text-[#F1F6FF] placeholder:text-[#91A4BD]/45 focus:border-[#00D9FF]/60 outline-none'
    : 'w-full px-3.5 py-2.5 rounded-[10px] border border-[#D6E0EE] bg-white text-xs sm:text-sm text-[#0B1220] placeholder:text-slate-400';
  const mutedCls = dark ? 'text-[#91A4BD]' : 'text-[#4B5C75]';

  const statusTone = (status: SupportTicket['status']) => {
    if (status === 'resolved' || status === 'closed') return 'green' as const;
    if (status === 'escalated') return 'red' as const;
    if (status === 'in_progress') return 'cyan' as const;
    return 'amber' as const;
  };

  return (
    <div className={`relative min-h-screen flex flex-col overflow-x-hidden ${dark ? 'dark bg-[#070B14] text-[#F1F6FF]' : 'bg-[#F4F7FC] text-[#0B1220]'}`}>
      <CommandAmbientBackdrop dark={dark} />

      <header
        className={`sticky top-0 z-30 border-b backdrop-blur-2xl ${
          dark ? 'bg-[#070B14]/88 border-[#00D9FF]/22' : 'bg-white/90 border-[#D6E0EE]'
        }`}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-[64px] flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => onNavigate(user?.role === 'PLATFORM_OWNER' ? '/owner-console' : user ? '/app' : '/')}
            className={`inline-flex items-center gap-2 text-xs font-medium transition-colors shrink-0 ${
              dark ? 'text-[#9FB0C9] hover:text-[#20C9E8]' : 'text-[#4B5C75] hover:text-[#0B1220]'
            }`}
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back</span>
          </button>

          <div className="flex items-center gap-2.5 min-w-0">
            <SynvoraMark size={26} dark={dark} />
            <span className="font-display text-xs sm:text-sm font-bold truncate">
              {isOffice ? 'SYNVORA Private Support Office' : 'SYNVORA Support Center'}
            </span>
          </div>

          <button
            type="button"
            onClick={() => setDark((d) => !d)}
            aria-label={dark ? 'Switch to light theme' : 'Switch to dark theme'}
            className={`w-9 h-9 rounded-[10px] border flex items-center justify-center transition-colors shrink-0 ${
              dark
                ? 'border-[#223552] bg-[#0B1323] text-[#20C9E8] hover:border-[#20C9E8]/50'
                : 'border-[#D6E0EE] bg-white text-[#4B5C75] hover:bg-slate-100'
            }`}
          >
            {dark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
        </div>
      </header>

      <main className="relative z-10 flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-7 space-y-6 animate-fade-up">
        <CommandBanner
          dark={dark}
          imageSrc={networkMeshImg}
          kicker={isOffice ? 'Internal Operations Console' : 'Assistance & Tracking'}
          title={isOffice ? 'Support Resolution Queue' : 'Customer Support Command Center'}
          subtitle={
            isOffice
              ? 'Manage open institutional requests, post internal notes, and update ticket resolutions.'
              : 'Submit a new technical or onboarding inquiry, or look up an existing ticket number for updates.'
          }
          action={
            <StatusIndicator
              label={`${tickets.length} ${tickets.length === 1 ? 'Ticket' : 'Tickets'}`}
              tone={tickets.length > 0 ? 'cyan' : 'neutral'}
              dark={dark}
              pulse={tickets.length > 0}
            />
          }
        />

        {notice && (
          <div className="p-3.5 rounded-[12px] border border-[#25C98A]/35 bg-[#25C98A]/10 text-xs sm:text-sm text-[#7EE8BF]">
            {notice}
          </div>
        )}
        {error && (
          <div className="p-3.5 rounded-[12px] border border-[#F06472]/35 bg-[#F06472]/10 text-xs sm:text-sm text-[#F8A5AE]">
            {error}
          </div>
        )}

        <div className="grid lg:grid-cols-12 gap-6">
          {/* Left column: Create ticket (customer) OR Search list (office) */}
          <div className="lg:col-span-5 space-y-6">
            {!isOffice && (
              <form onSubmit={handleCreate} className={`p-5 sm:p-6 space-y-4 ${panelCls}`}>
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-[10px] border border-[#3478F6]/30 bg-[#3478F6]/15 text-[#60A5FA] flex items-center justify-center shrink-0">
                    <HeadphonesIcon className="w-4 h-4" />
                  </div>
                  <h2 className="font-display text-base font-bold">Submit a Support Ticket</h2>
                </div>
                <div className="grid sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="tkt-name" className={`block text-[11px] font-medium mb-1 ${mutedCls}`}>Your Name</label>
                    <input id="tkt-name" required value={newTicket.submittedBy} onChange={(e) => setNewTicket((p) => ({ ...p, submittedBy: e.target.value }))} className={inputCls} />
                  </div>
                  <div>
                    <label htmlFor="tkt-email" className={`block text-[11px] font-medium mb-1 ${mutedCls}`}>Email</label>
                    <input id="tkt-email" type="email" required value={newTicket.submittedEmail} onChange={(e) => setNewTicket((p) => ({ ...p, submittedEmail: e.target.value }))} className={inputCls} />
                  </div>
                </div>
                <div className="grid sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="tkt-cat" className={`block text-[11px] font-medium mb-1 ${mutedCls}`}>Category</label>
                    <select id="tkt-cat" value={newTicket.category} onChange={(e) => setNewTicket((p) => ({ ...p, category: e.target.value as SupportTicket['category'] }))} className={inputCls}>
                      <option value="technical">Technical</option>
                      <option value="billing">Billing &amp; Fees</option>
                      <option value="onboarding">Onboarding</option>
                      <option value="module">Module Setup</option>
                      <option value="security">Security</option>
                      <option value="general">General</option>
                    </select>
                  </div>
                  <div>
                    <label htmlFor="tkt-pri" className={`block text-[11px] font-medium mb-1 ${mutedCls}`}>Priority</label>
                    <select id="tkt-pri" value={newTicket.priority} onChange={(e) => setNewTicket((p) => ({ ...p, priority: e.target.value as SupportTicket['priority'] }))} className={inputCls}>
                      <option value="low">Low</option>
                      <option value="normal">Normal</option>
                      <option value="high">High</option>
                      <option value="urgent">Urgent</option>
                    </select>
                  </div>
                </div>
                <div>
                  <label htmlFor="tkt-subj" className={`block text-[11px] font-medium mb-1 ${mutedCls}`}>Subject</label>
                  <input id="tkt-subj" required value={newTicket.subject} onChange={(e) => setNewTicket((p) => ({ ...p, subject: e.target.value }))} className={inputCls} />
                </div>
                <div>
                  <label htmlFor="tkt-desc" className={`block text-[11px] font-medium mb-1 ${mutedCls}`}>Description</label>
                  <textarea id="tkt-desc" required minLength={10} rows={3} value={newTicket.description} onChange={(e) => setNewTicket((p) => ({ ...p, description: e.target.value }))} className={inputCls} />
                </div>
                <button type="submit" className="w-full py-2.5 px-4 rounded-[10px] text-xs sm:text-sm font-semibold syn-btn-primary">
                  Submit Ticket
                </button>
              </form>
            )}

            <div className={`p-5 space-y-3 ${panelCls}`}>
              <h2 className="font-display text-sm font-bold">
                {isOffice ? 'Support Queue' : 'Track Ticket'}
              </h2>
              {!isOffice ? (
                <div className="flex gap-2">
                  <input
                    value={trackCode}
                    onChange={(e) => setTrackCode(e.target.value)}
                    placeholder="SYN-TKT-XXXX"
                    className={`${inputCls} font-mono`}
                  />
                  <button
                    type="button"
                    onClick={() => loadTickets(trackCode)}
                    className="px-4 py-2 rounded-[10px] syn-btn-primary text-xs font-semibold shrink-0"
                  >
                    Lookup
                  </button>
                </div>
              ) : (
                <div className="relative">
                  <Search className={`w-4 h-4 absolute left-3 top-2.5 ${mutedCls}`} />
                  <input
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search ticket number, subject, institution…"
                    className={`${inputCls} pl-9`}
                  />
                </div>
              )}

              <div className={`divide-y max-h-[380px] overflow-y-auto synvora-scroll ${dark ? 'divide-[#223552]/70' : 'divide-slate-200'}`}>
                {loading && (
                  <div className="py-4 space-y-2">
                    <div className={`h-14 rounded-[10px] ${dark ? 'synvora-skeleton' : 'synvora-skeleton-light'}`} />
                    <div className={`h-14 rounded-[10px] ${dark ? 'synvora-skeleton' : 'synvora-skeleton-light'}`} />
                  </div>
                )}
                {!loading && filtered.length === 0 && (
                  <p className={`py-6 text-xs text-center ${mutedCls}`}>
                    {isOffice ? 'No matching tickets.' : 'Sign in or enter a ticket number to view updates.'}
                  </p>
                )}
                {filtered.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => {
                      setSelectedId(t.id);
                      setReplyStatus(t.status);
                    }}
                    className={`w-full text-left py-3 px-3 rounded-[10px] transition-colors ${
                      selected?.id === t.id
                        ? dark ? 'bg-[#3478F6]/16 border border-[#20C9E8]/35' : 'bg-blue-50 border border-blue-200'
                        : dark ? 'hover:bg-[#13203A]/70 border border-transparent' : 'hover:bg-slate-50 border border-transparent'
                    }`}
                  >
                    <div className="flex items-center justify-between text-[11px] font-mono mb-1">
                      <span className={dark ? 'text-[#20C9E8]' : 'text-blue-700'}>{t.ticketNo}</span>
                      <StatusIndicator label={t.status.replace('_', ' ')} tone={statusTone(t.status)} dark={dark} />
                    </div>
                    <p className="text-xs font-semibold truncate">{t.subject}</p>
                    <p className={`text-[11px] mt-0.5 truncate ${mutedCls}`}>{t.institutionName || 'Public'} · {t.priority}</p>
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Right column: Ticket details */}
          <div className="lg:col-span-7">
            <div className={`p-5 sm:p-6 min-h-[460px] flex flex-col ${panelCls}`}>
              {!selected ? (
                <div className="flex-1 flex items-center justify-center">
                  <EmptyState
                    dark={dark}
                    title="No Ticket Selected"
                    description={
                      isOffice
                        ? 'Choose a ticket from the queue on the left to review the full conversation and post replies.'
                        : 'Submit a new support request or look up a ticket number to track real-time conversation updates.'
                    }
                  />
                </div>
              ) : (
                <>
                  <div className={`pb-4 border-b flex flex-wrap items-start justify-between gap-4 ${dark ? 'border-[#223552]' : 'border-[#D6E0EE]'}`}>
                    <div className="min-w-0">
                      <p className={`text-xs font-mono ${dark ? 'text-[#20C9E8]' : 'text-blue-700'}`}>
                        {selected.ticketNo} · {selected.institutionName || 'Public'} · {selected.category} · {selected.priority}
                      </p>
                      <h2 className="mt-1 font-display text-lg font-bold">{selected.subject}</h2>
                      <p className={`text-xs mt-1 ${mutedCls}`}>
                        Opened by {selected.submittedBy} ({selected.submittedEmail})
                        {selected.assignedTo ? ` · Assigned to ${selected.assignedTo}` : ''}
                      </p>
                    </div>
                    {selected.status !== 'closed' && (
                      <button
                        type="button"
                        onClick={() => handleClose(selected.id)}
                        className={`px-3 py-1.5 rounded-[9px] border text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                          dark
                            ? 'border-[#223552] text-[#9FB0C9] hover:text-white hover:border-[#F06472]/50'
                            : 'border-[#D6E0EE] text-[#4B5C75] hover:bg-slate-50'
                        }`}
                      >
                        Close Ticket
                      </button>
                    )}
                  </div>

                  <div className="flex-1 py-5 space-y-3 overflow-y-auto synvora-scroll max-h-[420px]">
                    {selected.messages.map((m) => (
                      <div
                        key={m.id}
                        className={`p-3.5 rounded-[12px] text-xs sm:text-sm border ${
                          m.internal
                            ? dark
                              ? 'bg-[#F4B84B]/10 border-[#F4B84B]/35 text-[#F9D58F]'
                              : 'bg-amber-50 border-amber-200 text-amber-950'
                            : dark
                            ? 'bg-[#070D1B]/85 border-[#223552] text-[#E6EEF9]'
                            : 'bg-slate-50 border-slate-200 text-slate-800'
                        }`}
                      >
                        <div className={`flex flex-wrap items-center justify-between gap-2 text-[11px] mb-1.5 ${mutedCls}`}>
                          <span className={`font-semibold inline-flex items-center gap-1.5 ${m.internal ? (dark ? 'text-[#F4B84B]' : 'text-amber-800') : dark ? 'text-[#F3F6FC]' : 'text-slate-900'}`}>
                            {m.internal && <Lock className="w-3.5 h-3.5" />}
                            {m.authorName} · {m.authorRole}
                            {m.internal ? ' (Internal Note)' : ''}
                          </span>
                          <span className="font-mono">{m.createdAt.slice(0, 10)}</span>
                        </div>
                        <p className="whitespace-pre-wrap leading-relaxed">{m.body}</p>
                      </div>
                    ))}
                  </div>

                  {isOffice && (
                    <form onSubmit={handleOfficeReply} className={`pt-4 border-t space-y-3 ${dark ? 'border-[#223552]' : 'border-[#D6E0EE]'}`}>
                      <textarea
                        rows={3}
                        required
                        value={replyText}
                        onChange={(e) => setReplyText(e.target.value)}
                        placeholder={replyInternal ? 'Write a private internal note (never visible to customers)…' : 'Write a customer-facing reply…'}
                        className={inputCls}
                      />
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex flex-wrap items-center gap-4">
                          <label className={`inline-flex items-center gap-2 text-xs font-medium cursor-pointer ${mutedCls}`}>
                            <input
                              type="checkbox"
                              checked={replyInternal}
                              onChange={(e) => setReplyInternal(e.target.checked)}
                              className="accent-[#F4B84B]"
                            />
                            Private Internal Note
                          </label>
                          <select
                            value={replyStatus}
                            onChange={(e) => setReplyStatus(e.target.value as SupportTicket['status'])}
                            className={`px-3 py-1.5 rounded-[9px] border text-xs ${
                              dark ? 'bg-[#070D1B] border-[#223552] text-[#F3F6FC]' : 'bg-white border-[#D6E0EE] text-[#0B1220]'
                            }`}
                          >
                            <option value="open">Open</option>
                            <option value="in_progress">In Progress</option>
                            <option value="escalated">Escalated</option>
                            <option value="resolved">Resolved</option>
                            <option value="closed">Closed</option>
                          </select>
                        </div>
                        <button
                          type="submit"
                          className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-[10px] text-xs font-semibold ${
                            replyInternal
                              ? 'bg-[#F4B84B] text-[#050914] hover:bg-[#f6c466]'
                              : 'syn-btn-primary'
                          }`}
                        >
                          <Send className="w-3.5 h-3.5" />
                          {replyInternal ? 'Save Internal Note' : 'Send Reply'}
                        </button>
                      </div>
                    </form>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      </main>
      <div className="relative z-10">
        <CopyrightFooter dark={dark} className="mt-auto" onAboutClick={() => onNavigate('/about')} />
      </div>
    </div>
  );
}

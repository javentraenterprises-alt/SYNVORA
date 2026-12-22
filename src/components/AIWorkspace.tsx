import { useEffect, useRef, useState } from 'react';
import {
  Check,
  Copy,
  FileUp,
  MessageSquarePlus,
  RotateCcw,
  Send,
  ShieldAlert,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import aiCoreImg from '../assets/images/synvora_ai_core_1797862189007.jpg';
import type { AIConversation } from '../shared/types';
import { apiDelete, apiGet, apiPost } from '../utils/api';
import { MarkdownRenderer } from './MarkdownRenderer';
import { HolographicGlobeCore, WaveformBars } from './ui/HolographicHUD';

interface AIWorkspaceProps {
  assistant: 'nova' | 'manasist';
  dark?: boolean;
  title?: string;
  subtitle?: string;
  suggestions?: string[];
}

export function AIWorkspace({
  assistant,
  dark = false,
  title,
  subtitle,
  suggestions,
}: AIWorkspaceProps) {
  const isManasist = assistant === 'manasist';
  const [conversations, setConversations] = useState<AIConversation[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [prompt, setPrompt] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [confirmClearId, setConfirmClearId] = useState<string | null>(null);
  const [attachedDoc, setAttachedDoc] = useState<{ name: string; text: string } | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const activeConvo = conversations.find((c) => c.id === activeId) ?? null;

  const defaultPrompts =
    suggestions ??
    (isManasist
      ? [
          'Summarize platform health, active institutions, and recurring revenue in a table.',
          'Review all customer support tickets including internal notes.',
          'Check Seven-Circle cybersecurity status and recent incidents.',
          'Run a verified Core Data Vault backup snapshot.',
        ]
      : [
          'Summarize attendance rate and fee balances in a structured table.',
          'Check our class timetable for teacher or room conflicts.',
          'List recent published exam results and calculate the average.',
          'Meri fee status aur latest notices Roman Urdu mein batao.',
        ]);

  useEffect(() => {
    apiGet<{ conversations: AIConversation[] }>(`/api/ai/${assistant}/conversations`)
      .then((res) => {
        setConversations(res.conversations);
        if (res.conversations.length > 0) setActiveId(res.conversations[0].id);
      })
      .catch(() => undefined);
  }, [assistant]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
  }, [activeConvo?.messages.length, sending]);

  async function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 200 * 1024) {
      setError('Please attach a plain-text, CSV, or Markdown file under 200 KB for instant analysis.');
      return;
    }
    try {
      const text = await file.text();
      setAttachedDoc({ name: file.name, text: text.slice(0, 14000) });
      setError(null);
    } catch {
      setError('Could not read the selected file.');
    }
    if (fileRef.current) fileRef.current.value = '';
  }

  async function sendPrompt(textToSend: string) {
    const clean = textToSend.trim();
    if (!clean || sending) return;
    setError(null);
    setPrompt('');
    setSending(true);
    try {
      const res = await apiPost<{ conversation: AIConversation }>(`/api/ai/${assistant}/chat`, {
        conversationId: activeId ?? undefined,
        message: clean,
        documentText: attachedDoc?.text,
        documentName: attachedDoc?.name,
      });
      setAttachedDoc(null);
      setConversations((prev) => {
        const exists = prev.some((c) => c.id === res.conversation.id);
        return exists
          ? prev.map((c) => (c.id === res.conversation.id ? res.conversation : c))
          : [res.conversation, ...prev];
      });
      setActiveId(res.conversation.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reach AI assistant.');
    } finally {
      setSending(false);
    }
  }

  async function handleDeleteConversation(id: string) {
    try {
      await apiDelete(`/api/ai/${assistant}/conversations/${id}`);
      setConversations((prev) => prev.filter((c) => c.id !== id));
      if (activeId === id) setActiveId(null);
      setConfirmClearId(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete conversation.');
    }
  }

  function handleCopy(id: string, text: string) {
    navigator.clipboard?.writeText(text).catch(() => undefined);
    setCopiedId(id);
    window.setTimeout(() => setCopiedId(null), 1800);
  }

  const lastUserPrompt = [...(activeConvo?.messages ?? [])].reverse().find((m) => m.role === 'user')?.text;

  const panelCls = dark
    ? isManasist
      ? 'synvora-radial-ai hud-frame-quad text-[#F1F6FF] backdrop-blur-xl'
      : 'hud-panel hud-frame-quad text-[#F1F6FF]'
    : 'syn-panel-light text-[#0B1220]';
  const sideCls = dark
    ? 'bg-[#070E1C]/92 border-r border-[#00D9FF]/20'
    : 'bg-[#F8FAFD] border-r border-[#D6E0EE]';
  const headerCls = dark
    ? isManasist
      ? 'border-b border-[#875BFF]/30 bg-[#081020]/88 backdrop-blur-md'
      : 'border-b border-[#00D9FF]/22 bg-[#081020]/88 backdrop-blur-md'
    : 'border-b border-[#D6E0EE] bg-white';
  const inputCls = dark
    ? 'bg-[#070E1C] border-[#1B3656] text-[#F1F6FF] placeholder:text-[#91A4BD]/50 focus:border-[#00D9FF]/60'
    : 'bg-white border-[#D6E0EE] text-[#0B1220] placeholder:text-slate-400';

  return (
    <div className={`grid grid-cols-1 lg:grid-cols-[264px_1fr] h-[calc(100vh-12rem)] min-h-[540px] rounded-[20px] overflow-hidden ${panelCls}`}>
      {/* Conversation Sidebar */}
      <aside className={`hidden lg:flex flex-col ${sideCls}`}>
        <div className={`p-3.5 border-b ${dark ? 'border-[#223552]' : 'border-[#D6E0EE]'}`}>
          <button
            type="button"
            onClick={() => setActiveId(null)}
            className={`w-full flex items-center justify-center gap-2 px-3 py-2.5 rounded-[10px] text-xs font-semibold transition-all whitespace-nowrap ${
              dark
                ? isManasist
                  ? 'bg-[#8766F5]/20 text-[#D8CCFF] hover:bg-[#8766F5]/30 border border-[#8766F5]/45'
                  : 'syn-btn-primary'
                : 'syn-btn-primary'
            }`}
          >
            <MessageSquarePlus className="w-3.5 h-3.5" />
            <span>New {isManasist ? 'Manasist' : 'Nova'} Chat</span>
          </button>
        </div>

        <div className="flex-1 overflow-y-auto synvora-scroll p-2.5 space-y-1">
          {conversations.length === 0 ? (
            <p className={`px-3 py-6 text-xs text-center ${dark ? 'text-slate-500' : 'text-slate-400'}`}>
              No conversations yet. Start a structured query to begin.
            </p>
          ) : (
            conversations.map((c) => (
              <div
                key={c.id}
                className={`group flex items-center justify-between gap-1 px-2.5 py-2 rounded-xl text-xs transition-colors ${
                  activeId === c.id
                    ? dark
                      ? 'bg-cyan-500/15 text-cyan-100 border border-cyan-500/30'
                      : 'bg-blue-50 text-blue-900 border border-blue-200 font-medium'
                    : dark
                    ? 'text-slate-300 hover:bg-slate-800/60 border border-transparent'
                    : 'text-slate-600 hover:bg-slate-100 border border-transparent'
                }`}
              >
                <button
                  type="button"
                  onClick={() => setActiveId(c.id)}
                  className="flex-1 text-left truncate"
                >
                  {c.title}
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClearId(c.id)}
                  aria-label="Delete conversation"
                  className="opacity-0 group-hover:opacity-100 p-1 rounded hover:text-red-400 transition-opacity"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>
            ))
          )}
        </div>

        {isManasist && (
          <div className="p-3 border-t border-slate-800 text-[11px] text-slate-400 leading-relaxed">
            Private executive workspace. Non-human charts &amp; diagrams permitted; human-image generation strictly blocked.
          </div>
        )}
      </aside>

      {/* Main Chat Canvas */}
      <div className="flex flex-col min-h-0">
        <div className={`px-5 py-3.5 flex items-center justify-between gap-3 ${headerCls}`}>
          <div className="flex items-center gap-3 min-w-0">
            <div className="relative w-10 h-10 flex items-center justify-center shrink-0">
              <svg viewBox="0 0 40 40" className="absolute inset-0 w-full h-full animate-orbit-slow" aria-hidden="true">
                <circle
                  cx="20"
                  cy="20"
                  r="18.5"
                  fill="none"
                  stroke={isManasist ? '#8766F5' : '#20C9E8'}
                  strokeOpacity="0.45"
                  strokeWidth="1"
                  strokeDasharray="4 4"
                />
              </svg>
              <img
                src={aiCoreImg}
                alt={isManasist ? 'Manasist AI' : 'Nova AI'}
                className={`w-8 h-8 rounded-full object-cover shrink-0 border ${
                  isManasist ? 'border-[#8766F5]/60' : 'border-[#20C9E8]/55'
                }`}
              />
            </div>
            <div className="min-w-0">
              <div className={`font-display text-sm font-bold truncate ${dark ? 'text-[#F3F6FC]' : 'text-[#0B1220]'}`}>
                {title || (isManasist ? 'Manasist AI — Private Executive Intelligence' : 'Nova — Institutional AI Assistant')}
              </div>
              <div className={`text-[11px] truncate ${dark ? 'text-slate-400' : 'text-slate-500'}`}>
                {subtitle ||
                  (isManasist
                    ? 'Platform-wide analytics, operations & governance · English / Urdu / Roman Urdu'
                    : 'Structured academic, finance & schedule intelligence · English / Urdu / Roman Urdu')}
              </div>
            </div>
          </div>
          {activeConvo && (
            <button
              type="button"
              onClick={() => setConfirmClearId(activeConvo.id)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 border ${
                dark
                  ? 'border-slate-700 text-slate-300 hover:bg-slate-800'
                  : 'border-slate-200 text-slate-600 hover:bg-slate-50'
              }`}
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Clear Chat</span>
            </button>
          )}
        </div>

        {/* Confirmation Bar for Clearing Thread */}
        {confirmClearId && (
          <div className={`px-5 py-2.5 flex items-center justify-between gap-3 text-xs border-b ${
            dark ? 'bg-red-950/40 border-red-500/30 text-red-200' : 'bg-red-50 border-red-200 text-red-900'
          }`}>
            <span>Delete this conversation permanently?</span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setConfirmClearId(null)}
                className={`px-2.5 py-1 rounded border ${dark ? 'border-slate-700 text-slate-200' : 'border-slate-300 bg-white text-slate-700'}`}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => handleDeleteConversation(confirmClearId)}
                className="px-2.5 py-1 rounded bg-red-600 text-white font-semibold hover:bg-red-700"
              >
                Delete
              </button>
            </div>
          </div>
        )}

        {/* Message Stream */}
        <div ref={scrollRef} className="flex-1 overflow-y-auto synvora-scroll p-5 space-y-5">
          {!activeConvo || activeConvo.messages.length === 0 ? (
            <div className="max-w-2xl mx-auto py-5 text-center">
              <div className="mx-auto mb-3 flex flex-col items-center justify-center">
                {dark ? (
                  <HolographicGlobeCore
                    title={isManasist ? 'MANASIST' : 'NOVA'}
                    subtitle={isManasist ? 'EXECUTIVE AI' : 'AI CORE'}
                    compact
                    size={172}
                  />
                ) : (
                  <img
                    src={aiCoreImg}
                    alt=""
                    className="w-20 h-20 rounded-full object-cover border-2 border-[#287BFF]/45 shadow-md mb-2"
                  />
                )}
                <WaveformBars count={16} color={isManasist ? '#875BFF' : '#00D9FF'} height={14} className="mt-1 opacity-80" />
              </div>
              <h3 className={`font-display text-lg font-bold mb-1.5 ${dark ? 'text-[#F1F6FF]' : 'text-[#0B1220]'}`}>
                {isManasist ? 'Manasist AI Command Ready' : 'Ask Nova for structured answers'}
              </h3>
              <p className={`text-xs mb-6 leading-relaxed max-w-md mx-auto ${dark ? 'text-[#91A4BD]' : 'text-[#4B5C75]'}`}>
                {isManasist
                  ? 'Query live platform metrics, branch growth, support tickets, vault backups, or cybersecurity operations. Responses render cleanly with tables and cited records.'
                  : 'Get organized summaries, Markdown tables, attendance breakdowns, fee calculations, timetable conflict checks, or upload a text document for review.'}
              </p>
              <div className="grid sm:grid-cols-2 gap-2.5 text-left">
                {defaultPrompts.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => sendPrompt(s)}
                    className={`p-3.5 rounded-[12px] text-xs leading-relaxed border transition-all duration-150 hover:-translate-y-[1px] ${
                      dark
                        ? 'bg-[#070D1B]/80 border-[#223552] text-[#E6EEF9] hover:border-[#20C9E8]/55 hover:bg-[#0D1830]'
                        : 'bg-slate-50 border-[#D6E0EE] text-[#0B1220] hover:border-blue-400 hover:bg-blue-50/40'
                    }`}
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            activeConvo.messages.map((m) => (
              <div
                key={m.id}
                className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`max-w-[92%] sm:max-w-[85%] rounded-2xl px-4 py-3 ${
                    m.role === 'user'
                      ? dark
                        ? 'bg-gradient-to-r from-blue-600 to-cyan-600 text-white text-[13px]'
                        : 'bg-blue-600 text-white text-[13px]'
                      : m.blockedReason
                      ? 'bg-amber-950/40 border border-amber-500/40 text-amber-100'
                      : dark
                      ? 'bg-slate-900/90 border border-slate-800 text-slate-200'
                      : 'bg-slate-50 border border-slate-200 text-slate-800'
                  }`}
                >
                  {m.blockedReason && (
                    <div className="flex items-center gap-1.5 text-[11px] font-semibold text-amber-300 mb-1.5">
                      <ShieldAlert className="w-3.5 h-3.5" />
                      <span>Policy Enforcement</span>
                    </div>
                  )}

                  {m.role === 'user' ? (
                    <p className="whitespace-pre-wrap leading-relaxed">{m.text}</p>
                  ) : (
                    <MarkdownRenderer content={m.text} dark={dark} />
                  )}

                  {m.toolExecutions && m.toolExecutions.length > 0 && (
                    <div className={`mt-3 pt-2.5 border-t text-[11px] space-y-1 ${dark ? 'border-slate-800 text-cyan-300/80' : 'border-slate-200 text-blue-700'}`}>
                      {m.toolExecutions.map((t, idx) => (
                        <div key={idx} className="font-mono">
                          ↳ {t.summary}
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {m.role === 'assistant' && (
                  <div className={`flex items-center gap-3 mt-1.5 px-1 text-[11px] ${dark ? 'text-slate-500' : 'text-slate-400'}`}>
                    <button
                      type="button"
                      onClick={() => handleCopy(m.id, m.text)}
                      className="inline-flex items-center gap-1 hover:text-cyan-400 transition-colors"
                    >
                      {copiedId === m.id ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                      <span>{copiedId === m.id ? 'Copied' : 'Copy'}</span>
                    </button>
                    {lastUserPrompt && m.id === activeConvo.messages[activeConvo.messages.length - 1]?.id && (
                      <button
                        type="button"
                        onClick={() => sendPrompt(lastUserPrompt)}
                        className="inline-flex items-center gap-1 hover:text-cyan-400 transition-colors"
                      >
                        <RotateCcw className="w-3 h-3" />
                        <span>Regenerate</span>
                      </button>
                    )}
                    <span className="tabular-nums">
                      {new Date(m.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>
                )}
              </div>
            ))
          )}

          {sending && (
            <div className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl text-xs border ${
              dark ? 'bg-slate-900 border-slate-800 text-cyan-300' : 'bg-slate-50 border-slate-200 text-blue-700'
            }`}>
              <Sparkles className="w-3.5 h-3.5 animate-pulse" />
              <span>{isManasist ? 'Manasist AI is querying live records…' : 'Nova is organizing your answer…'}</span>
            </div>
          )}

          {error && (
            <div className="px-4 py-2.5 rounded-xl bg-red-950/40 border border-red-500/40 text-red-200 text-xs">
              {error}
            </div>
          )}
        </div>

        {/* Composer */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendPrompt(prompt);
          }}
          className={`p-3.5 border-t ${dark ? 'border-slate-800 bg-[#040916]/90' : 'border-slate-200 bg-white'}`}
        >
          {attachedDoc && (
            <div className={`mb-2 inline-flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs border ${
              dark ? 'bg-cyan-950/40 border-cyan-500/30 text-cyan-200' : 'bg-blue-50 border-blue-200 text-blue-800'
            }`}>
              <FileUp className="w-3.5 h-3.5" />
              <span className="truncate max-w-[200px]">{attachedDoc.name}</span>
              <button type="button" onClick={() => setAttachedDoc(null)} aria-label="Remove attachment">
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          <div className="flex items-center gap-2">
            <input
              ref={fileRef}
              type="file"
              accept=".txt,.md,.csv,.json"
              onChange={handleFileSelect}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              title="Attach text, CSV, or Markdown document for analysis"
              className={`p-2.5 rounded-xl border transition-colors shrink-0 ${
                dark
                  ? 'border-slate-700 text-slate-300 hover:bg-slate-800 hover:text-cyan-300'
                  : 'border-slate-300 text-slate-600 hover:bg-slate-50 hover:text-blue-600'
              }`}
            >
              <FileUp className="w-4 h-4" />
            </button>
            <input
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder={
                isManasist
                  ? 'Ask Manasist AI in English, Urdu, or Roman Urdu…'
                  : 'Ask Nova about attendance, fees, timetables, exams, or attach a file…'
              }
              className={`flex-1 px-4 py-2.5 rounded-xl border text-sm focus:outline-none ${inputCls}`}
            />
            <button
              type="submit"
              disabled={sending || !prompt.trim()}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-[11px] text-sm font-semibold whitespace-nowrap shrink-0 syn-btn-primary disabled:opacity-50"
            >
              <Send className="w-4 h-4" />
              <span className="hidden sm:inline">Send</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

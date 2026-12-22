import { useState } from 'react';
import {
  ArrowRight,
  BarChart3,
  BookOpen,
  Building2,
  CheckCircle2,
  ChevronDown,
  Fingerprint,
  GraduationCap,
  Layers,
  MessageSquare,
  Moon,
  Sparkles,
  Sun,
  TrendingUp,
  Users,
} from 'lucide-react';
import commandHeroImg from '../assets/images/synvora_command_hero_1797862190622.jpg';
import aiCoreImg from '../assets/images/synvora_ai_core_1797862189007.jpg';
import networkMeshImg from '../assets/images/synvora_network_mesh_1797862189968.jpg';
import { SYNVORA_BRANDING } from '../shared/branding';
import { ALL_MODULES } from '../shared/types';
import { apiPost } from '../utils/api';
import { CommandAmbientBackdrop, StatusIndicator, SynvoraMark } from './ui/DesignSystem';
import { HolographicGlobeCore, LiveClockHeader, WaveformBars } from './ui/HolographicHUD';

const JAVENTRA_LOGO_SRC = SYNVORA_BRANDING.parentLogoSrc;

interface LandingPageProps {
  onNavigate: (path: string) => void;
}

type ShowcaseKey = 'head_office' | 'institution' | 'principal' | 'teacher' | 'student' | 'parent' | 'nova';

const SHOWCASE_TABS: Array<{
  key: ShowcaseKey;
  label: string;
  role: string;
  headline: string;
  summary: string;
  bullets: string[];
}> = [
  {
    key: 'head_office',
    label: 'Head Office',
    role: 'Enterprise Network Control',
    headline: 'Organization → Region → Branch oversight from one screen',
    summary:
      'Compare campus attendance, enrollment, fee collection, and academic outcomes side by side. Publish targeted notices across regions and export clean CSV, Excel, or print-ready reports.',
    bullets: [
      'Regional drill-downs with clickable branch cards',
      'Central approval queue for admissions and staffing',
      'Independent network branding per institution group',
    ],
  },
  {
    key: 'institution',
    label: 'Branch ERP',
    role: '17-Module Campus Operations',
    headline: 'Every administrative workflow united inside one isolated workspace',
    summary:
      'Manage admissions, students, staff, attendance, examinations, fee challans, payroll, timetable conflict checks, library, transport, hostel, inventory, and official documents.',
    bullets: [
      'Configurable module toggles per school or college',
      'Automatic fee balance and GPA/grade calculations',
      'Full institutional brand color and logo customization',
    ],
  },
  {
    key: 'principal',
    label: 'Principal',
    role: 'Executive Leadership Workspace',
    headline: 'Decision-ready KPIs for academic standards and approvals',
    summary:
      'Monitor exam score distributions, leave and admission approvals, conduct summaries, parent concerns, and institutional notices without digging through disconnected spreadsheets.',
    bullets: [
      'Live subject-wise performance comparisons',
      'One-click leave and admission approval actions',
      'Supervised Parent–Teacher communication visibility',
    ],
  },
  {
    key: 'teacher',
    label: 'Teacher',
    role: 'Daily Classroom Console',
    headline: 'Fast attendance, homework, marking, and parent messaging',
    summary:
      'Designed around what teachers do every period — mark student attendance in seconds, post assignments, record exam scores, review timetable slots, and message authorized guardians.',
    bullets: [
      'Single-tap present, late, and absent marking',
      'Homework deadlines linked directly to student portals',
      'Child-scoped parent messaging with read receipts',
    ],
  },
  {
    key: 'student',
    label: 'Student',
    role: 'Focused Learning Portal',
    headline: 'Clarity on next class, grades, deadlines, and fee status',
    summary:
      'A distraction-free portal built for mobile and desktop screens so students immediately see their upcoming assignments, published exam results, attendance rate, and correction requests.',
    bullets: [
      'Mobile-first layout with clear academic progress card',
      'Published grades, CGPA summary, and timetables',
      'Self-service document & record correction requests',
    ],
  },
  {
    key: 'parent',
    label: 'Parent Hub',
    role: 'Multi-Child Guardian Experience',
    headline: 'Reassuring clarity across every enrolled child',
    summary:
      'Switch seamlessly between siblings from one guardian account, check daily attendance and fee receipts, view published exam outcomes, and message teachers securely.',
    bullets: [
      'Prominent multi-child switcher with live summaries',
      'Direct teacher conversations tied to the right child',
      'Transparent challan status and payment records',
    ],
  },
  {
    key: 'nova',
    label: 'Nova AI',
    role: 'Structured Institutional Intelligence',
    headline: 'Formatted executive reports in English, Urdu, and Roman Urdu',
    summary:
      'Ask Nova for attendance breakdowns, fee summaries, timetable conflict checks, or uploaded text-document analysis. Responses render cleanly with structured headings, tables, and lists.',
    bullets: [
      'Role-aware answers backed strictly by live records',
      'Markdown tables, numbered steps, and clear callouts',
      'Optional text/CSV document attachment analysis',
    ],
  },
];

const FAQS = [
  {
    q: 'Can one education network manage multiple branches and campuses?',
    a: 'Yes. Head Office accounts organize institutions into a clear hierarchy — Organization → Region → Branch — with branch comparison charts, consolidated CSV/Excel/print exports, and central approvals while keeping each campus’s records cleanly isolated.',
  },
  {
    q: 'Does every institution get its own identity and branding?',
    a: 'Yes. JAVENTRA Enterprises is the parent company behind SYNVORA, while every school, college, or university configures its own name, logo mark, brand color, academic year, and active modules.',
  },
  {
    q: 'How does biometric or passkey sign-in work?',
    a: 'Accounts can optionally enroll WebAuthn passkeys (Touch ID, Face ID, Windows Hello, or hardware security keys). Only cryptographic public-key metadata is stored on our servers — never raw fingerprint or face scans — and password sign-in remains available.',
  },
  {
    q: 'How does Nova AI assist institutional teams?',
    a: 'Nova delivers structured, executive-ready answers in English, Urdu, and Roman Urdu. It formats comparisons and fee/attendance summaries as readable tables, detects timetable conflicts, analyzes uploaded text documents, and respects each user’s permissions.',
  },
  {
    q: 'Is institutional data kept separated between campuses?',
    a: 'Yes. Each institution operates inside its own logically isolated workspace with strict role-based access control, protected session cookies, and audited administrative changes.',
  },
];

/** Authentic custom-built SYNVORA JARVIS command centerpiece for the hero (zero mock data). */
function HeroInterfacePreview({ dark }: { dark: boolean }) {
  const card = dark
    ? 'bg-[#091426]/90 border-[#1B3656] text-[#F1F6FF] backdrop-blur-md'
    : 'bg-white border-[#D6E0EE] text-[#0B1220] shadow-xs';
  const sub = dark ? 'text-[#91A4BD]' : 'text-[#4B5C75]';

  return (
    <div
      className={`relative rounded-[20px] p-4 sm:p-5 ${
        dark
          ? 'synvora-radial-hero hud-frame-quad backdrop-blur-xl shadow-2xl shadow-black/75'
          : 'bg-[#F8FAFD] border border-[#D6E0EE] shadow-xl shadow-slate-900/10'
      }`}
      aria-label="Preview of the SYNVORA futuristic command interface"
    >
      {/* HUD Top Chrome */}
      <div className={`flex flex-wrap items-center justify-between gap-2 pb-3 mb-3 border-b ${dark ? 'border-[#00D9FF]/22' : 'border-[#D6E0EE]'}`}>
        <div className="flex items-center gap-2 min-w-0">
          <SynvoraMark size={22} dark={dark} />
          <span className={`font-mono text-[10px] uppercase tracking-[0.18em] truncate ${dark ? 'text-[#00D9FF]' : 'text-[#287BFF]'}`}>
            SYSTEM STATUS · <span className={dark ? 'text-[#1EF0A8]' : 'text-emerald-600'}>● OPTIMAL</span>
          </span>
        </div>
        <div className="flex items-center gap-2">
          <StatusIndicator label="RBAC Active" tone="cyan" dark={dark} pulse />
        </div>
      </div>

      {/* Live 3D Holographic Wireframe Globe Centerpiece */}
      <div
        className={`relative rounded-[16px] border overflow-hidden flex flex-col items-center justify-center py-3 mb-3.5 ${
          dark
            ? 'bg-[#060C18]/92 border-[#00D9FF]/28 shadow-[inset_0_0_48px_rgba(0,217,255,0.08)]'
            : 'bg-gradient-to-b from-[#071121] to-[#0B1930] border-[#1B3656]'
        }`}
      >
        <HolographicGlobeCore
          title="SYNVORA"
          subtitle="COMMAND CORE"
          version="HUD v3.0"
          size={280}
        />
        <div className="w-full px-4 pb-2 flex items-center justify-between text-[9px] font-mono uppercase tracking-[0.18em] text-[#91A4BD]">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-[#00D9FF] shadow-[0_0_8px_#00D9FF]" />
            ORG → REG → BR
          </span>
          <WaveformBars count={12} color="#00D9FF" height={12} />
          <span className="text-[#00D9FF]">LIVE OS</span>
        </div>
      </div>

      {/* Real Platform Spec Row */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mb-3">
        {[
          { label: 'Modules', value: '17', color: 'text-[#00D9FF]' },
          { label: 'Portals', value: '8', color: 'text-[#287BFF]' },
          { label: 'Languages', value: '3', color: 'text-[#875BFF]' },
          { label: 'Sec Loops', value: '7', color: 'text-[#1EF0A8]' },
        ].map((spec) => (
          <div key={spec.label} className={`rounded-[12px] border p-2.5 min-w-0 text-center ${card}`}>
            <div className={`font-display text-lg sm:text-xl font-bold tabular-nums leading-none ${spec.color}`}>
              {spec.value}
            </div>
            <div className={`text-[10px] font-mono uppercase tracking-wider truncate mt-1.5 ${sub}`}>{spec.label}</div>
          </div>
        ))}
      </div>

      {/* Bottom 2-Column Command Readout */}
      <div className="grid sm:grid-cols-2 gap-2.5">
        <div className={`rounded-[12px] border p-3 ${card}`}>
          <div className="flex items-center justify-between text-[11px] font-semibold mb-1.5">
            <span className="inline-flex items-center gap-1.5">
              <MessageSquare className="w-3.5 h-3.5 text-[#00D9FF]" />
              Parent–Teacher Sync
            </span>
            <WaveformBars count={8} color="#287BFF" height={10} />
          </div>
          <div className={`text-[10px] leading-relaxed ${sub}`}>
            Child-scoped threads with read receipts &amp; supervision controls.
          </div>
        </div>
        <div className={`rounded-[12px] border p-3 flex items-center gap-2.5 ${dark ? 'bg-[#101830]/92 border-[#875BFF]/45 shadow-[0_0_20px_-8px_rgba(135,91,255,0.5)]' : 'bg-violet-50/70 border-violet-200'}`}>
          <div className="relative w-9 h-9 shrink-0 rounded-full overflow-hidden border border-[#00D9FF]/55 shadow-[0_0_16px_rgba(0,217,255,0.35)]">
            <img src={aiCoreImg} alt="" className="w-full h-full object-cover" />
          </div>
          <div className="min-w-0">
            <div className={`flex items-center gap-1 text-[11px] font-display font-bold tracking-wide ${dark ? 'text-[#00D9FF]' : 'text-violet-800'}`}>
              <Sparkles className="w-3 h-3" />
              NOVA AI CORE
            </div>
            <div className={`text-[10px] leading-snug mt-0.5 ${dark ? 'text-[#91A4BD]' : 'text-violet-900'}`}>
              EN · UR · Roman Urdu live briefs.
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/** Interactive Workspace Preview inside Product Showcase section. */
function ShowcasePreviewPanel({ activeKey, dark }: { activeKey: ShowcaseKey; dark: boolean }) {
  const surface = dark ? 'bg-[#081022]/85 border-[#223552] backdrop-blur-md' : 'bg-[#F8FAFD] border-[#D6E0EE]';
  const tile = dark ? 'bg-[#0E182B]/90 border-[#223552]' : 'bg-white border-[#D6E0EE]';
  const muted = dark ? 'text-[#9FB0C9]' : 'text-[#4B5C75]';

  if (activeKey === 'nova') {
    return (
      <div className={`rounded-[18px] border p-4 sm:p-5 space-y-4 ${surface}`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 text-xs font-semibold min-w-0">
            <div className="relative w-8 h-8 rounded-full overflow-hidden border border-[#8766F5]/60 shrink-0">
              <img src={aiCoreImg} alt="Nova AI Core" className="w-full h-full object-cover" />
            </div>
            <span className="truncate font-display">Nova AI · Optical Intelligence Core</span>
          </div>
          <StatusIndicator label="EN · UR · Roman Urdu" tone="violet" dark={dark} pulse />
        </div>

        <div className="grid sm:grid-cols-12 gap-3 items-center">
          <div className="sm:col-span-5 flex justify-center py-1 rounded-[14px] bg-[#060C18]/90 border border-[#00D9FF]/22">
            <HolographicGlobeCore title="NOVA" subtitle="AI CORE" compact size={168} />
          </div>

          <div className={`sm:col-span-7 rounded-[12px] border p-3.5 text-xs overflow-x-auto ${tile}`}>
            <div className="font-semibold mb-2">Structured Report Outputs</div>
            <table className="w-full text-left text-[11px] min-w-[240px]">
              <thead className={`border-b ${dark ? 'border-[#223552] text-[#9FB0C9]' : 'border-slate-200 text-slate-500'}`}>
                <tr>
                  <th className="pb-1.5 font-medium">Report Type</th>
                  <th className="pb-1.5 font-medium text-right">Source</th>
                  <th className="pb-1.5 font-medium text-right">Format</th>
                </tr>
              </thead>
              <tbody className={`divide-y ${dark ? 'divide-[#223552]/60' : 'divide-slate-100'}`}>
                <tr><td className="py-2">Attendance Report</td><td className="py-2 text-right text-[#25C98A]">Live Records</td><td className={`py-2 text-right ${muted}`}>Table</td></tr>
                <tr><td className="py-2">Fee Summary</td><td className="py-2 text-right text-[#25C98A]">Live Records</td><td className={`py-2 text-right ${muted}`}>Grouped</td></tr>
                <tr><td className="py-2">Timetable Check</td><td className="py-2 text-right text-[#20C9E8]">Conflict Scan</td><td className={`py-2 text-right ${muted}`}>Alerts</td></tr>
              </tbody>
            </table>
          </div>
        </div>

        <div className={`rounded-[10px] border px-3 py-2 text-[11px] flex items-center gap-2 ${dark ? 'border-[#223552] bg-[#050914]/80 text-[#9FB0C9]' : 'border-slate-200 bg-white text-slate-600'}`}>
          <CheckCircle2 className="w-3.5 h-3.5 text-[#25C98A] shrink-0" />
          <span>Pulls live authorized records only · respects every institutional role boundary.</span>
        </div>
      </div>
    );
  }

  return (
    <div className={`rounded-[18px] border p-4 sm:p-5 space-y-3.5 ${surface}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-semibold min-w-0">
          <Building2 className="w-4 h-4 text-[#20C9E8] shrink-0" />
          <span className="capitalize truncate font-display">{activeKey.replace('_', ' ')} Command View</span>
        </div>
        <StatusIndicator label="Responsive" tone="green" dark={dark} />
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        {['Overview', 'Records', 'Schedule', 'Reports'].map((k, idx) => (
          <div key={k} className={`rounded-[12px] border p-3 ${tile}`}>
            <div className={`text-[10px] font-mono uppercase tracking-wider ${muted}`}>{k}</div>
            <div className="mt-2.5 flex items-center gap-1.5">
              <span className={`w-1.5 h-1.5 rounded-full ${idx % 2 === 0 ? 'bg-[#3478F6]' : 'bg-[#20C9E8]'}`} />
              <span className={`text-[11px] font-medium ${dark ? 'text-[#F3F6FC]' : 'text-[#0B1220]'}`}>Active</span>
            </div>
          </div>
        ))}
      </div>
      <div className={`rounded-[12px] border p-4 space-y-2.5 ${tile}`}>
        <div className="flex items-center justify-between text-xs font-medium">
          <span>Role-tailored actions &amp; live backend records</span>
          <span className="text-[10px] font-mono text-[#20C9E8]">HTTPS · RBAC</span>
        </div>
        <div className="grid sm:grid-cols-3 gap-2">
          {['Attendance & Timetable', 'Fees & Payroll', 'Messaging & Passkeys'].map((item) => (
            <div
              key={item}
              className={`rounded-[8px] border px-2.5 py-2 text-[11px] flex items-center gap-1.5 ${
                dark ? 'bg-[#050914]/80 border-[#223552] text-[#9FB0C9]' : 'bg-slate-50 border-slate-200 text-slate-600'
              }`}
            >
              <CheckCircle2 className="w-3.5 h-3.5 text-[#25C98A] shrink-0" />
              <span className="truncate">{item}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function LandingPage({ onNavigate }: LandingPageProps) {
  const [dark, setDark] = useState(true);
  const [activeShowcase, setActiveShowcase] = useState<ShowcaseKey>('head_office');
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [contact, setContact] = useState({ name: '', email: '', organization: '', message: '' });
  const [contactState, setContactState] = useState<{ status: 'idle' | 'sending' | 'done' | 'err'; text?: string }>({ status: 'idle' });

  const currentShowcase = SHOWCASE_TABS.find((t) => t.key === activeShowcase) ?? SHOWCASE_TABS[0];

  async function handleContact(e: React.FormEvent) {
    e.preventDefault();
    setContactState({ status: 'sending' });
    try {
      const res = await apiPost<{ message: string }>('/api/public/contact', contact);
      setContact({ name: '', email: '', organization: '', message: '' });
      setContactState({ status: 'done', text: res.message });
    } catch (err) {
      setContactState({ status: 'err', text: err instanceof Error ? err.message : 'Unable to send inquiry.' });
    }
  }

  return (
    <div className={`relative overflow-x-hidden min-h-screen ${dark ? 'dark bg-[#070B14] text-[#F1F6FF]' : 'bg-[#F4F7FC] text-[#0B1220]'}`}>
      <CommandAmbientBackdrop dark={dark} />

      {/* Holographic Command Header */}
      <header
        className={`sticky top-0 z-40 border-b backdrop-blur-2xl transition-colors ${
          dark ? 'bg-[#070B14]/88 border-[#00D9FF]/22 shadow-[0_6px_28px_rgba(0,0,0,0.45)]' : 'bg-white/92 border-[#D6E0EE]'
        }`}
      >
        <div className="max-w-7xl mx-auto px-3.5 sm:px-5 h-[64px] sm:h-[70px] flex items-center justify-between gap-2 sm:gap-4">
          <button
            type="button"
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            className="flex items-center gap-2 shrink-0 min-w-0"
          >
            <SynvoraMark size={30} showWordmark dark={dark} />
            <span className="hidden lg:inline-block leading-none text-left -ml-1">
              <span
                className={`block font-mono text-[9px] tracking-[0.16em] uppercase mt-0.5 ${
                  dark ? 'text-[#00D9FF]/85' : 'text-[#4B5C75]'
                }`}
              >
                by JAVENTRA
              </span>
            </span>
          </button>

          <nav className={`hidden lg:flex items-center gap-6 text-[12.5px] font-medium ${dark ? 'text-[#91A4BD]' : 'text-[#4B5C75]'}`}>
            <a href="#solutions" className="hover:text-[#00D9FF] transition-colors whitespace-nowrap">Solutions</a>
            <a href="#modules" className="hover:text-[#00D9FF] transition-colors whitespace-nowrap">Modules</a>
            <a href="#about" className="hover:text-[#00D9FF] transition-colors whitespace-nowrap">About</a>
            <a href="#faq" className="hover:text-[#00D9FF] transition-colors whitespace-nowrap">FAQ</a>
            <a href="#contact" className="hover:text-[#00D9FF] transition-colors whitespace-nowrap">Contact</a>
          </nav>

          <div className="hidden xl:block">
            <LiveClockHeader dark={dark} />
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setDark((d) => !d)}
              aria-label={dark ? 'Switch to light theme' : 'Switch to dark theme'}
              className={`w-8 h-8 sm:w-9 sm:h-9 rounded-[10px] border flex items-center justify-center transition-colors shrink-0 ${
                dark
                  ? 'border-[#223552] bg-[#0B1323] text-[#20C9E8] hover:border-[#20C9E8]/50'
                  : 'border-[#D6E0EE] bg-white text-[#4B5C75] hover:bg-slate-100'
              }`}
            >
              {dark ? <Sun className="w-3.5 h-3.5 sm:w-4 sm:h-4" /> : <Moon className="w-3.5 h-3.5 sm:w-4 sm:h-4" />}
            </button>
            <button
              type="button"
              onClick={() => onNavigate('/login')}
              className={`px-2.5 sm:px-3.5 py-1.5 sm:py-2 rounded-[10px] text-[11px] sm:text-xs font-semibold whitespace-nowrap border transition-colors ${
                dark
                  ? 'border-[#223552] bg-[#0B1323]/60 text-[#F3F6FC] hover:border-[#20C9E8]/50'
                  : 'border-[#D6E0EE] text-[#0B1220] hover:bg-slate-100'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => onNavigate('/register')}
              className="px-2.5 sm:px-4 py-1.5 sm:py-2 rounded-[10px] text-[11px] sm:text-xs font-semibold whitespace-nowrap syn-btn-primary"
            >
              <span className="sm:hidden">Start</span>
              <span className="hidden sm:inline">Get Started</span>
            </button>
          </div>
        </div>
      </header>

      {/* Hero Section with Atmospheric Command Rotunda Backdrop */}
      <section className={`relative z-10 overflow-hidden border-b ${dark ? 'border-[#00D9FF]/20' : 'border-[#D6E0EE] bg-white'}`}>
        {dark && (
          <>
            <img
              src={commandHeroImg}
              alt=""
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 w-full h-full object-cover object-center opacity-42"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#070B14]/97 via-[#0B1220]/86 to-[#070B14]/56"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-[#070B14] to-transparent"
            />
            <div aria-hidden="true" className="pointer-events-none absolute inset-0 syn-circuit-bg opacity-55" />
          </>
        )}
        <div className="relative max-w-7xl mx-auto px-4 sm:px-5 py-14 sm:py-20 lg:py-24 grid lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          <div className="lg:col-span-6 min-w-0 space-y-5 sm:space-y-6 animate-fade-up">
            <div className="inline-flex items-center gap-2 max-w-full">
              <StatusIndicator label="One Platform · Complete Control" tone="cyan" dark={dark} pulse />
            </div>

            <h1 className="font-display text-[30px] sm:text-[44px] lg:text-[50px] font-bold tracking-tight leading-[1.08] break-words">
              The Enterprise Operating System for Modern Education Networks
            </h1>

            <p className={`text-[14px] sm:text-base leading-relaxed max-w-xl ${dark ? 'text-[#9FB0C9]' : 'text-[#4B5C75]'}`}>
              <strong className={dark ? 'text-[#F3F6FC]' : 'text-[#0B1220]'}>SYNVORA</strong> — Smart Unified Network for Vision, Operations, Resources &amp; Administration. Run single campuses or multi-branch groups with dedicated role workspaces, child-scoped family messaging, passkey login, and structured Nova AI intelligence.
            </p>

            <div className="flex flex-wrap items-center gap-2.5 sm:gap-3 pt-1">
              <button
                type="button"
                onClick={() => onNavigate('/register')}
                className="inline-flex items-center gap-2 px-5 sm:px-6 py-2.5 sm:py-3 rounded-[11px] syn-btn-primary text-xs sm:text-sm font-semibold"
              >
                <span>Register Institution</span>
                <ArrowRight className="w-4 h-4 shrink-0" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('/login')}
                className={`px-5 sm:px-6 py-2.5 sm:py-3 rounded-[11px] text-xs sm:text-sm font-semibold border transition-colors ${
                  dark
                    ? 'border-[#223552] bg-[#0B1323]/80 text-[#F3F6FC] hover:border-[#20C9E8]/55 backdrop-blur-md'
                    : 'border-[#D6E0EE] bg-slate-50 text-[#0B1220] hover:bg-slate-100'
                }`}
              >
                Sign In to Portal
              </button>
            </div>

            <div className={`grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-2 xl:grid-cols-4 gap-x-5 gap-y-4 pt-6 sm:pt-7 border-t ${dark ? 'border-[#223552]/80' : 'border-[#D6E0EE]'}`}>
              {[
                { val: '17', lbl: 'Unified Modules' },
                { val: 'Multi-Branch', lbl: 'Head Office Control' },
                { val: 'Passkeys', lbl: 'WebAuthn Sign-In' },
                { val: 'Nova AI', lbl: 'EN · UR · Roman Urdu' },
              ].map((stat) => (
                <div key={stat.lbl} className="min-w-0">
                  <div className="font-display text-base sm:text-lg font-bold whitespace-nowrap">{stat.val}</div>
                  <div className={`text-[11px] sm:text-xs mt-0.5 ${dark ? 'text-[#9FB0C9]' : 'text-[#4B5C75]'}`}>{stat.lbl}</div>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-6 min-w-0 animate-fade-up" style={{ animationDelay: '90ms' }}>
            <HeroInterfacePreview dark={dark} />
          </div>
        </div>
      </section>

      {/* Interactive Product Showcase (Tab-Driven Role Previews) */}
      <section id="solutions" className="relative z-10 max-w-7xl mx-auto px-5 py-20 lg:py-24">
        <div className="max-w-2xl mb-10">
          <div className="text-xs font-semibold uppercase tracking-[0.12em] text-[#20C9E8] mb-2">Role-Engineered Workspaces</div>
          <h2 className="font-display text-[26px] sm:text-[34px] font-bold tracking-tight">
            Designed around how each user actually works
          </h2>
          <p className={`text-sm sm:text-[15px] mt-3 leading-relaxed ${dark ? 'text-[#9FB0C9]' : 'text-[#4B5C75]'}`}>
            Select any workspace below to inspect how SYNVORA separates executive oversight, campus operations, classroom teaching, and family visibility.
          </p>
        </div>

        <div className="flex overflow-x-auto gap-2 pb-4 mb-6 synvora-scroll">
          {SHOWCASE_TABS.map((tab) => {
            const active = tab.key === activeShowcase;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setActiveShowcase(tab.key)}
                className={`px-4 py-2.5 rounded-[10px] text-xs font-semibold whitespace-nowrap shrink-0 border transition-all ${
                  active
                    ? 'syn-btn-primary border-transparent'
                    : dark
                    ? 'bg-[#0B1323]/80 border-[#223552] text-[#9FB0C9] hover:text-white hover:border-[#20C9E8]/40'
                    : 'bg-white border-[#D6E0EE] text-[#4B5C75] hover:text-[#0B1220]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className={`rounded-[20px] p-6 lg:p-8 grid lg:grid-cols-12 gap-8 items-center ${dark ? 'synvora-radial-hero hud-frame-quad backdrop-blur-xl' : 'bg-white border border-[#D6E0EE] shadow-sm'}`}>
          <div className="lg:col-span-5 space-y-4">
            <div className="text-xs font-semibold font-mono uppercase tracking-[0.14em] text-[#00D9FF]">{currentShowcase.role}</div>
            <h3 className="font-display text-[22px] sm:text-[26px] font-bold leading-snug">
              {currentShowcase.headline}
            </h3>
            <p className={`text-sm leading-relaxed ${dark ? 'text-[#91A4BD]' : 'text-[#4B5C75]'}`}>
              {currentShowcase.summary}
            </p>
            <ul className="space-y-2.5 pt-2">
              {currentShowcase.bullets.map((b) => (
                <li key={b} className="flex items-start gap-2.5 text-xs sm:text-[13px]">
                  <CheckCircle2 className="w-4 h-4 text-[#1EF0A8] shrink-0 mt-0.5" />
                  <span>{b}</span>
                </li>
              ))}
            </ul>
            <button
              type="button"
              onClick={() => onNavigate('/login')}
              className="mt-2 inline-flex items-center gap-1.5 text-xs font-semibold text-[#00D9FF] hover:underline"
            >
              Sign in to workspace
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="lg:col-span-7">
            <ShowcasePreviewPanel activeKey={activeShowcase} dark={dark} />
          </div>
        </div>
      </section>

      {/* Atmospheric Editorial Feature Pillars */}
      <section className={`relative z-10 overflow-hidden border-y ${dark ? 'bg-[#0B1220]/88 border-[#00D9FF]/18' : 'bg-white border-[#D6E0EE]'}`}>
        {dark && (
          <>
            <img
              src={networkMeshImg}
              alt=""
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 w-full h-full object-cover opacity-[0.16] mix-blend-screen"
            />
            <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#070B14]/78 via-[#0B1220]/70 to-[#070B14]/88" />
          </>
        )}
        <div className="relative max-w-7xl mx-auto px-5 py-20 grid md:grid-cols-3 gap-6">
          {[
            {
              icon: TrendingUp,
              tone: 'text-[#60A5FA] bg-[#287BFF]/15 border-[#287BFF]/40',
              title: 'Multi-Branch Executive Analytics',
              desc: 'Track admissions, fee collection, staff load, and examination performance across regions with CSV, Excel, and print-ready PDF exports.',
            },
            {
              icon: Fingerprint,
              tone: 'text-[#00D9FF] bg-[#00D9FF]/14 border-[#00D9FF]/45',
              title: 'Native Passkey & Access Controls',
              desc: 'Optional WebAuthn biometric sign-in stores only cryptographic public-key metadata — never raw biometrics — with seamless password fallback.',
            },
            {
              icon: MessageSquare,
              tone: 'text-[#1EF0A8] bg-[#1EF0A8]/14 border-[#1EF0A8]/38',
              title: 'Structured Family Communication',
              desc: 'Child-scoped Parent–Teacher messaging keeps discussions focused, readable, and properly moderated under institutional oversight.',
            },
          ].map((feat) => {
            const Icon = feat.icon;
            return (
              <div
                key={feat.title}
                className={`rounded-[16px] p-6 transition-all duration-200 hover:-translate-y-[2px] ${
                  dark ? 'hud-panel hover:border-[#00D9FF]/60' : 'bg-[#F8FAFD] border border-[#D6E0EE]'
                }`}
              >
                <div className={`w-10 h-10 rounded-[11px] border flex items-center justify-center mb-4 ${feat.tone}`}>
                  <Icon className="w-5 h-5" />
                </div>
                <h3 className="font-display text-[17px] font-semibold mb-2">{feat.title}</h3>
                <p className={`text-sm leading-relaxed ${dark ? 'text-[#91A4BD]' : 'text-[#4B5C75]'}`}>{feat.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* 17-Module Platform Matrix */}
      <section id="modules" className="relative z-10 max-w-7xl mx-auto px-5 py-20">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10">
          <div className="max-w-xl">
            <div className="text-xs font-mono font-semibold uppercase tracking-[0.16em] text-[#00D9FF] mb-2">Complete Institutional Suite</div>
            <h2 className="font-display text-[26px] sm:text-[32px] font-bold tracking-tight">
              All 17 operational modules, configurable per campus
            </h2>
          </div>
          <div className={`inline-flex items-center gap-2 text-xs font-medium ${dark ? 'text-[#91A4BD]' : 'text-[#4B5C75]'}`}>
            <Layers className="w-4 h-4 text-[#00D9FF]" />
            Toggle modules per institution anytime
          </div>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          {ALL_MODULES.map((m) => (
            <div
              key={m.key}
              className={`rounded-[14px] p-4 transition-all duration-200 hover:-translate-y-[1px] ${
                dark
                  ? 'hud-panel hover:border-[#00D9FF]/60'
                  : 'bg-white border border-[#D6E0EE] hover:border-blue-300'
              }`}
            >
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <span className="text-[13px] font-semibold font-display">{m.label}</span>
                <CheckCircle2 className="w-3.5 h-3.5 text-[#1EF0A8] shrink-0" />
              </div>
              <p className={`text-xs leading-relaxed ${dark ? 'text-[#91A4BD]' : 'text-[#4B5C75]'}`}>{m.description}</p>
            </div>
          ))}
        </div>
      </section>

      {/* About Parent Company — Official Uploaded JAVENTRA Logo Preserved */}
      <section id="about" className="relative z-10 max-w-7xl mx-auto px-5 pb-20">
        <div
          className={`relative overflow-hidden rounded-[20px] p-7 sm:p-10 grid md:grid-cols-12 gap-8 items-center ${
            dark ? 'synvora-radial-hero hud-frame-quad' : 'bg-white border border-[#D6E0EE] shadow-sm'
          }`}
        >
          <div className="md:col-span-5 flex justify-center">
            <div className="rounded-[16px] bg-[#040916] border border-[#223552] p-5 max-w-[340px] w-full flex items-center justify-center shadow-lg">
              <img
                src={JAVENTRA_LOGO_SRC}
                alt="JAVENTRA Global Technologies — Official Company Logo"
                className="w-full h-auto object-contain"
              />
            </div>
          </div>
          <div className="md:col-span-7 space-y-4">
            <div className="text-xs font-semibold uppercase tracking-[0.12em] text-[#20C9E8]">Parent Company</div>
            <h2 className="font-display text-[26px] sm:text-[32px] font-bold tracking-tight">
              JAVENTRA Enterprises
            </h2>
            <p className="text-sm font-semibold text-[#3478F6]">Building Beyond Boundaries.</p>
            <p className={`text-sm leading-relaxed max-w-2xl ${dark ? 'text-[#9FB0C9]' : 'text-[#4B5C75]'}`}>
              JAVENTRA Enterprises builds dependable enterprise software platforms for organizations worldwide. <strong className={dark ? 'text-[#F3F6FC]' : 'text-[#0B1220]'}>SYNVORA</strong> is our flagship Institutional Management System — empowering schools, colleges, and multi-branch education networks while allowing every institution to operate under its own independent branding.
            </p>
            <div className="flex flex-wrap gap-3 pt-2">
              <button
                type="button"
                onClick={() => onNavigate('/register')}
                className="px-5 py-2.5 rounded-[10px] syn-btn-primary text-xs font-semibold"
              >
                Apply for Onboarding
              </button>
              <button
                type="button"
                onClick={() => onNavigate('/about')}
                className={`px-5 py-2.5 rounded-[10px] text-xs font-semibold border transition-colors ${
                  dark ? 'border-[#223552] bg-[#081022]/70 text-[#F3F6FC] hover:border-[#20C9E8]/50' : 'border-[#D6E0EE] text-[#0B1220] hover:bg-slate-100'
                }`}
              >
                About {SYNVORA_BRANDING.productName}
              </button>
              <button
                type="button"
                onClick={() => onNavigate('/support')}
                className={`px-5 py-2.5 rounded-[10px] text-xs font-semibold border transition-colors ${
                  dark ? 'border-[#223552] bg-[#081022]/70 text-[#F3F6FC] hover:border-[#20C9E8]/50' : 'border-[#D6E0EE] text-[#0B1220] hover:bg-slate-100'
                }`}
              >
                Visit Support Center
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* FAQ + Onboarding Inquiry */}
      <section id="faq" className={`relative z-10 border-t ${dark ? 'bg-[#0B1220]/90 border-[#00D9FF]/18' : 'bg-white border-[#D6E0EE]'}`}>
        <div className="max-w-7xl mx-auto px-5 py-20 grid lg:grid-cols-12 gap-10">
          <div className="lg:col-span-6 space-y-3">
            <div className="text-xs font-mono font-semibold uppercase tracking-[0.16em] text-[#00D9FF]">Frequently Asked Questions</div>
            <h2 className="font-display text-[26px] font-bold tracking-tight mb-5">Answers for institutional leaders</h2>
            {FAQS.map((item, i) => {
              const open = openFaq === i;
              return (
                <div
                  key={item.q}
                  className={`rounded-[14px] overflow-hidden ${dark ? 'hud-panel' : 'bg-[#F8FAFD] border border-[#D6E0EE]'}`}
                >
                  <button
                    type="button"
                    onClick={() => setOpenFaq(open ? null : i)}
                    className="w-full px-5 py-4 text-left flex items-center justify-between gap-4 text-[13px] font-semibold"
                  >
                    <span>{item.q}</span>
                    <ChevronDown className={`w-4 h-4 shrink-0 text-[#00D9FF] transition-transform ${open ? 'rotate-180' : ''}`} />
                  </button>
                  {open && (
                    <div className={`px-5 pb-4 text-xs leading-relaxed ${dark ? 'text-[#91A4BD]' : 'text-[#4B5C75]'}`}>
                      {item.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <div id="contact" className="lg:col-span-6">
            <form
              onSubmit={handleContact}
              className={`rounded-[18px] p-6 sm:p-7 space-y-4 ${dark ? 'hud-panel-glow hud-frame-quad' : 'bg-[#F8FAFD] border border-[#D6E0EE]'}`}
            >
              <div>
                <h3 className="font-display text-[20px] font-bold">Speak with our onboarding team</h3>
                <p className={`text-xs mt-1 ${dark ? 'text-[#9FB0C9]' : 'text-[#4B5C75]'}`}>
                  Rolling out SYNVORA for a campus or multi-branch network? Send your details below.
                </p>
              </div>
              <div className="grid sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-[11px] font-medium mb-1">Full Name</label>
                  <input
                    required
                    value={contact.name}
                    onChange={(e) => setContact((p) => ({ ...p, name: e.target.value }))}
                    placeholder="Your name"
                    className={`w-full px-3.5 py-2.5 rounded-[10px] border text-xs ${
                      dark ? 'bg-[#070D1B] border-[#223552] text-[#F3F6FC]' : 'bg-white border-[#D6E0EE] text-[#0B1220]'
                    }`}
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium mb-1">Email</label>
                  <input
                    required
                    type="email"
                    value={contact.email}
                    onChange={(e) => setContact((p) => ({ ...p, email: e.target.value }))}
                    placeholder="name@institution.edu"
                    className={`w-full px-3.5 py-2.5 rounded-[10px] border text-xs ${
                      dark ? 'bg-[#070D1B] border-[#223552] text-[#F3F6FC]' : 'bg-white border-[#D6E0EE] text-[#0B1220]'
                    }`}
                  />
                </div>
              </div>
              <div>
                <label className="block text-[11px] font-medium mb-1">Institution / Network Name</label>
                <input
                  value={contact.organization}
                  onChange={(e) => setContact((p) => ({ ...p, organization: e.target.value }))}
                  placeholder="Optional"
                  className={`w-full px-3.5 py-2.5 rounded-[10px] border text-xs ${
                    dark ? 'bg-[#070D1B] border-[#223552] text-[#F3F6FC]' : 'bg-white border-[#D6E0EE] text-[#0B1220]'
                  }`}
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium mb-1">How can we help?</label>
                <textarea
                  required
                  rows={4}
                  value={contact.message}
                  onChange={(e) => setContact((p) => ({ ...p, message: e.target.value }))}
                  placeholder="Share campus count, modules needed, or rollout timeline…"
                  className={`w-full px-3.5 py-2.5 rounded-[10px] border text-xs ${
                    dark ? 'bg-[#070D1B] border-[#223552] text-[#F3F6FC]' : 'bg-white border-[#D6E0EE] text-[#0B1220]'
                  }`}
                />
              </div>
              {contactState.text && (
                <div
                  className={`px-3.5 py-2.5 rounded-[10px] text-xs border ${
                    contactState.status === 'done'
                      ? 'bg-[#25C98A]/10 border-[#25C98A]/35 text-[#7EE8BF]'
                      : 'bg-[#F06472]/10 border-[#F06472]/35 text-[#F8A5AE]'
                  }`}
                >
                  {contactState.text}
                </div>
              )}
              <button
                type="submit"
                disabled={contactState.status === 'sending'}
                className="w-full py-2.5 rounded-[10px] syn-btn-primary text-xs font-semibold disabled:opacity-50"
              >
                {contactState.status === 'sending' ? 'Sending inquiry…' : 'Send Onboarding Inquiry'}
              </button>
            </form>
          </div>
        </div>
      </section>

      {/* Clean Footer — zero private owner links */}
      <footer className={`relative z-10 border-t ${dark ? 'bg-[#070B14] border-[#00D9FF]/20' : 'bg-[#F4F7FC] border-[#D6E0EE]'}`}>
        <div className="max-w-7xl mx-auto px-5 py-10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
          <div className="flex items-center gap-3">
            <SynvoraMark size={30} showWordmark subtitle="One Platform. Complete Control." dark={dark} />
          </div>
          <div className={`flex flex-wrap items-center gap-5 text-xs ${dark ? 'text-[#9FB0C9]' : 'text-[#4B5C75]'}`}>
            <a href="#solutions" className="hover:text-[#20C9E8]">Solutions</a>
            <a href="#modules" className="hover:text-[#20C9E8]">Modules</a>
            <button type="button" onClick={() => onNavigate('/about')} className="hover:text-[#20C9E8]">About</button>
            <button type="button" onClick={() => onNavigate('/support')} className="hover:text-[#20C9E8]">Support</button>
            <button type="button" onClick={() => onNavigate('/login')} className="hover:text-[#20C9E8]">Sign In</button>
            <button type="button" onClick={() => onNavigate('/register')} className="hover:text-[#20C9E8]">Register</button>
          </div>
        </div>
        <div className={`border-t ${dark ? 'border-[#223552]' : 'border-[#D6E0EE]'}`}>
          <div className={`max-w-7xl mx-auto px-5 py-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px] ${dark ? 'text-[#9FB0C9]/80' : 'text-[#4B5C75]'}`}>
            <span>{SYNVORA_BRANDING.copyrightNotice}</span>
            <span className="inline-flex items-center gap-3">
              <span className="inline-flex items-center gap-1"><GraduationCap className="w-3.5 h-3.5" /> Schools</span>
              <span className="inline-flex items-center gap-1"><BookOpen className="w-3.5 h-3.5" /> Colleges</span>
              <span className="inline-flex items-center gap-1"><Users className="w-3.5 h-3.5" /> Universities</span>
              <span className="inline-flex items-center gap-1"><BarChart3 className="w-3.5 h-3.5" /> Networks</span>
            </span>
          </div>
        </div>
      </footer>
    </div>
  );
}

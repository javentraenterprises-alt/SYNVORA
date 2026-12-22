import { useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Activity,
  Building2,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  Database,
  DollarSign,
  Download,
  FileText,
  Fingerprint,
  GraduationCap,
  KeyRound,
  Lock,
  LogOut,
  Mail,
  Menu,
  RefreshCw,
  Search,
  Server,
  Settings,
  Shield,
  ShieldAlert,
  Sparkles,
  Terminal,
  Ticket,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { CopyrightFooter } from './CopyrightFooter';
import type {
  AuditLogEntry,
  BackupSnapshot,
  DefenseControl,
  EmailLogEntry,
  Institution,
  Organization,
  PasswordResetRequest,
  PlatformConfig,
  PublicUser,
  QuarantineItem,
  SecurityIncident,
  SecurityLoopInfo,
  SubscriptionPlan,
  SupportTicket,
} from '../shared/types';
import { apiGet, apiPatch, apiPost } from '../utils/api';
import { AIWorkspace } from './AIWorkspace';
import { PasskeyManager } from './PasskeyManager';
import { SevenCircleVisualizer } from './SevenCircleVisualizer';
import {
  ConfirmModal,
  OwnerEmailLogsTab,
  OwnerSettingsPanel,
  OwnerSubscriptionsTab,
  OwnerSystemHealthTab,
  OwnerUsersTab,
  type ConfirmDialogState,
} from './owner/OwnerExtraTabs';
import networkMeshImg from '../assets/images/synvora_network_mesh_1797862189968.jpg';
import {
  CommandAmbientBackdrop,
  ErrorBanner,
  Panel,
  SkeletonGrid,
  StatusIndicator,
  SynvoraMark,
} from './ui/DesignSystem';
import {
  ConstellationEmptyChart,
  HolographicGlobeCore,
  HudArcGauge,
  HudBottomDock,
  HudModuleNode,
  HudQuickCommand,
  LiveClockHeader,
  WaveformBars,
} from './ui/HolographicHUD';

interface OwnerOverview {
  vault: {
    encryptionAtRest: string;
    integrityVerified: boolean;
    integrityHash: string;
    lastIntegrityCheck: string;
    safeIsolationMode: boolean;
    sizeBytes: number;
    backupCount: number;
    demoDataPresent?: boolean;
  };
  organizations: Organization[];
  institutions: Institution[];
  subscriptionPlans: SubscriptionPlan[];
  stats: {
    totalOrganizations: number;
    totalInstitutions: number;
    activeInstitutions: number;
    suspendedInstitutions: number;
    pendingRegistrations: number;
    expiringSubscriptions: number;
    estimatedMRR: number;
    totalUsers: number;
    activeUsers: number;
    verifiedUsers: number;
    totalStudents: number;
    totalStaff: number;
    activePasskeys: number;
    activeSessions: number;
    unresolvedTickets: number;
    pendingResets: number;
    totalRequests: number;
    totalBlocked: number;
    activeIncidents: number;
    criticalIncidents: number;
    demoDataPresent: boolean;
  };
  aiConfigured: boolean;
  googleAuthConfigured: boolean;
  emailProviderConfigured: boolean;
  platformConfig: PlatformConfig;
  auditLogs: AuditLogEntry[];
  emailLogs: EmailLogEntry[];
  backups: BackupSnapshot[];
  passwordResets: PasswordResetRequest[];
  sessions: Array<{
    id: string;
    userId: string;
    name: string;
    role: string;
    userAgent: string;
    ip: string;
    createdAt: string;
    lastActiveAt: string;
    expiresAt: string;
    revoked: boolean;
  }>;
  supportTickets: SupportTicket[];
  security: {
    loops: SecurityLoopInfo[];
    controls: DefenseControl[];
    incidents: SecurityIncident[];
    quarantine: QuarantineItem[];
    safeIsolationMode: boolean;
    totalRequests: number;
    totalBlocked: number;
    activeIncidentCount: number;
    criticalIncidentCount: number;
  };
}

interface OwnerCommandCenterProps {
  user: PublicUser | null;
  onAuthenticated: (user: PublicUser) => void;
  onLogout: () => void;
  onNavigate: (path: string) => void;
}

type OwnerTab =
  | 'command'
  | 'manasist'
  | 'security'
  | 'institutions'
  | 'users'
  | 'subscriptions'
  | 'health'
  | 'email'
  | 'vault'
  | 'passkeys'
  | 'support'
  | 'sessions'
  | 'audit'
  | 'settings';

const PIE_COLORS = ['#1EF0A8', '#F5B942', '#FF566E', '#00D9FF'];

export function OwnerCommandCenter({ user, onAuthenticated, onLogout, onNavigate }: OwnerCommandCenterProps) {
  const isOwner = user?.role === 'PLATFORM_OWNER';
  const [authStatus, setAuthStatus] = useState<{ envConfigured: boolean; setupRequired: boolean; sessionDaysConfigured: number } | null>(null);
  const [ownerName, setOwnerName] = useState('');
  const [accessCode, setAccessCode] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState(false);

  const [overview, setOverview] = useState<OwnerOverview | null>(null);
  const [activeTab, setActiveTab] = useState<OwnerTab>('command');
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirmDialog, setConfirmDialog] = useState<ConfirmDialogState | null>(null);
  const [instSearch, setInstSearch] = useState('');
  const [instStatusFilter, setInstStatusFilter] = useState('ALL');
  const [auditSearch, setAuditSearch] = useState('');
  const [auditSeverityFilter, setAuditSeverityFilter] = useState('ALL');
  const [clock, setClock] = useState(() => new Date());
  const [incidentForm, setIncidentForm] = useState({
    classification: '',
    category: 'payload_probe' as SecurityIncident['category'],
    affectedLoop: 5,
    affectedComponent: 'API Gateway',
    severity: 'medium' as SecurityIncident['severity'],
    confidence: 75,
    bypassedControls: 4,
    evidence: '',
    quarantineComponent: '',
  });

  useEffect(() => {
    const t = window.setInterval(() => setClock(new Date()), 60000);
    return () => window.clearInterval(t);
  }, []);

  useEffect(() => {
    if (!isOwner) {
      apiGet<{ envConfigured: boolean; setupRequired: boolean; sessionDaysConfigured: number }>('/api/auth/owner/status')
        .then(setAuthStatus)
        .catch(() => undefined);
    }
  }, [isOwner]);

  async function loadOverview() {
    setError(null);
    try {
      const res = await apiGet<OwnerOverview>('/api/owner/overview');
      setOverview(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to fetch owner overview.');
    }
  }

  useEffect(() => {
    if (isOwner) loadOverview();
  }, [isOwner]);

  function notify(msg: string) {
    setToast(msg);
    window.setTimeout(() => setToast(null), 3500);
  }

  async function handleOwnerAuth(e: React.FormEvent) {
    e.preventDefault();
    setAuthError(null);
    setAuthLoading(true);
    try {
      const endpoint = authStatus?.setupRequired ? '/api/auth/owner/claim' : '/api/auth/owner/login';
      const res = await apiPost<{ user: PublicUser }>(endpoint, { ownerName, accessCode });
      setAccessCode('');
      onAuthenticated(res.user);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setAuthLoading(false);
    }
  }

  /* =========================== PRIVATE OWNER AUTH GATE =========================== */
  if (!isOwner) {
    return (
      <div className="min-h-screen bg-[#070B14] text-[#F1F6FF] flex items-center justify-center p-5 relative overflow-hidden">
        <CommandAmbientBackdrop dark />
        <img
          src={networkMeshImg}
          alt=""
          aria-hidden="true"
          referrerPolicy="no-referrer"
          className="pointer-events-none fixed inset-0 w-full h-full object-cover opacity-[0.14] mix-blend-screen"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 bg-gradient-to-b from-[#070B14]/78 via-[#070B14]/62 to-[#070B14]/94"
        />
        <div className="relative z-10 w-full max-w-md hud-panel-glow hud-frame-quad rounded-[22px] p-7 sm:p-8 shadow-2xl">
          <div className="flex items-center justify-between gap-3 mb-4">
            <SynvoraMark size={36} showWordmark subtitle="Private Command Deck" dark />
            <Lock className="w-5 h-5 text-[#00D9FF]" />
          </div>
          <div className="flex justify-center mb-3">
            <HolographicGlobeCore title="SYNVORA" subtitle="OWNER GATE" version="" size={184} compact />
          </div>

          <h1 className="font-display text-[22px] font-bold tracking-tight mb-1.5">Platform Owner Authentication</h1>
          {authStatus?.setupRequired ? (
            <div className="mb-5 p-3.5 rounded-[12px] bg-[#20C9E8]/10 border border-[#20C9E8]/30 text-xs text-[#A4B1C5] leading-relaxed">
              First-run setup: claim owner access once below. Credentials are stored hashed and locked permanently.
            </div>
          ) : (
            <p className="mb-5 text-xs text-[#A4B1C5] leading-relaxed">
              Authorized access only. Sessions are server-verified with HttpOnly security cookies
              {authStatus ? ` (${authStatus.sessionDaysConfigured}-day validity policy)` : ''}.
            </p>
          )}

          <form onSubmit={handleOwnerAuth} className="space-y-4">
            <div>
              <label htmlFor="owner-name" className="block text-xs font-medium text-[#A4B1C5] mb-1.5">Owner Name</label>
              <input
                id="owner-name"
                required
                value={ownerName}
                onChange={(e) => setOwnerName(e.target.value)}
                placeholder="Enter authorized owner name"
                className="w-full px-3.5 py-2.5 rounded-[10px] bg-[#070E1C] border border-[#1B3656] text-sm text-[#F1F6FF] focus:border-[#00D9FF] outline-none"
              />
            </div>
            <div>
              <label htmlFor="owner-code" className="block text-xs font-medium text-[#91A4BD] mb-1.5">
                {authStatus?.setupRequired ? 'Choose Access Code (min 8 chars)' : 'Access Code'}
              </label>
              <input
                id="owner-code"
                type="password"
                required
                minLength={authStatus?.setupRequired ? 8 : 1}
                value={accessCode}
                onChange={(e) => setAccessCode(e.target.value)}
                placeholder="Enter private access code"
                className="w-full px-3.5 py-2.5 rounded-[10px] bg-[#070E1C] border border-[#1B3656] text-sm text-[#F1F6FF] focus:border-[#00D9FF] outline-none"
              />
            </div>
            {authError && <ErrorBanner message={authError} />}
            <button
              type="submit"
              disabled={authLoading}
              className="w-full py-2.5 px-4 rounded-[10px] syn-btn-primary text-sm font-semibold disabled:opacity-50"
            >
              {authLoading ? 'Verifying…' : authStatus?.setupRequired ? 'Claim & Lock Owner Access' : 'Enter Command Center'}
            </button>
          </form>

          <button
            type="button"
            onClick={() => onNavigate('/')}
            className="mt-6 w-full text-center text-xs text-[#A4B1C5] hover:text-[#F3F6FC]"
          >
            Return to Public Site
          </button>
          <CopyrightFooter dark compact className="mt-5" onAboutClick={() => onNavigate('/about')} />
        </div>
      </div>
    );
  }

  /* =========================== REAL CHART SERIES =========================== */
  const loopChartData = overview
    ? overview.security.loops.map((l) => ({
        loop: `L${l.loopNumber}`,
        Inspected: l.inspectedCount,
        Blocked: l.blockedCount,
      }))
    : [];

  const statusDistribution = overview
    ? [
        { name: 'Active', value: overview.institutions.filter((i) => i.status === 'active').length },
        { name: 'Pending', value: overview.institutions.filter((i) => i.status === 'pending').length },
        { name: 'Suspended / Rejected', value: overview.institutions.filter((i) => ['suspended', 'rejected'].includes(i.status)).length },
      ].filter((d) => d.value > 0)
    : [];

  const navGroups: Array<{ group: string; items: Array<{ id: OwnerTab; label: string; icon: typeof Activity; badge?: number }> }> = [
    {
      group: 'Operations',
      items: [
        { id: 'command', label: 'Overview', icon: Activity },
        { id: 'manasist', label: 'Manasist AI', icon: Terminal },
        { id: 'security', label: 'Security Loops', icon: Shield, badge: overview?.stats.activeIncidents },
      ],
    },
    {
      group: 'Management',
      items: [
        { id: 'institutions', label: 'Institutions', icon: Building2, badge: overview?.stats.pendingRegistrations },
        { id: 'users', label: 'Users', icon: Users },
        { id: 'subscriptions', label: 'Subscriptions', icon: CreditCard, badge: overview?.stats.expiringSubscriptions },
        { id: 'support', label: 'Support Tickets', icon: Ticket, badge: overview?.stats.unresolvedTickets },
      ],
    },
    {
      group: 'Monitoring',
      items: [
        { id: 'health', label: 'System Health', icon: Server },
        { id: 'email', label: 'Email Logs', icon: Mail },
        { id: 'audit', label: 'Audit Logs', icon: FileText },
      ],
    },
    {
      group: 'System',
      items: [
        { id: 'vault', label: 'Vault & Backups', icon: Database },
        { id: 'passkeys', label: 'Owner Passkeys', icon: Fingerprint },
        { id: 'sessions', label: 'Sessions & Resets', icon: KeyRound, badge: overview?.stats.pendingResets },
        { id: 'settings', label: 'Platform Settings', icon: Settings },
      ],
    },
  ];

  const allNavItems = navGroups.flatMap((g) => g.items);
  const activeNavGroup = navGroups.find((g) => g.items.some((item) => item.id === activeTab))?.group ?? 'Operations';
  const activeNavItem = allNavItems.find((n) => n.id === activeTab);
  const currency = overview?.platformConfig.defaultCurrency || 'USD';
  const isVaultEncrypted = Boolean(overview?.vault.encryptionAtRest.toLowerCase().includes('aes-256-gcm'));

  const filteredInstitutions = (overview?.institutions ?? []).filter((inst) => {
    const q = instSearch.trim().toLowerCase();
    const matchText =
      !q ||
      inst.name.toLowerCase().includes(q) ||
      inst.code.toLowerCase().includes(q) ||
      inst.adminEmail.toLowerCase().includes(q) ||
      inst.city.toLowerCase().includes(q);
    const matchStatus = instStatusFilter === 'ALL' || inst.status === instStatusFilter;
    return matchText && matchStatus;
  });

  const filteredAuditLogs = (overview?.auditLogs ?? []).filter((log) => {
    const q = auditSearch.trim().toLowerCase();
    const matchText =
      !q ||
      log.action.toLowerCase().includes(q) ||
      log.actor.toLowerCase().includes(q) ||
      log.target.toLowerCase().includes(q) ||
      log.details.toLowerCase().includes(q);
    const matchSev = auditSeverityFilter === 'ALL' || log.severity === auditSeverityFilter;
    return matchText && matchSev;
  });

  const activeCampusRatio = overview && overview.stats.totalInstitutions > 0
    ? Math.round((overview.stats.activeInstitutions / overview.stats.totalInstitutions) * 100)
    : 0;
  const controlCoverage = overview && overview.security.controls.length > 0
    ? Math.round((overview.security.controls.filter((c) => c.status === 'active').length / overview.security.controls.length) * 100)
    : 0;
  const vaultScore = overview ? (overview.vault.integrityVerified ? 100 : 32) : 0;

  return (
    <div className="min-h-screen bg-[#070B14] text-[#F1F6FF] flex dark relative">
      <CommandAmbientBackdrop dark />
      {/* Collapsible Desktop Sidebar (256px / 76px) */}
      <aside
        className={`hidden lg:flex shrink-0 flex-col bg-[#070B14]/96 border-r border-[#1B3656] shadow-[4px_0_28px_-10px_rgba(0,0,0,0.75)] sticky top-0 h-screen z-20 transition-[width] duration-200 ${
          collapsed ? 'w-[76px]' : 'w-[256px]'
        }`}
      >
        <div className="h-[70px] px-4 border-b border-[#1B3656] flex items-center justify-between gap-2 shrink-0">
          <SynvoraMark size={32} showWordmark subtitle="Command Center" dark compact={collapsed} />
          {!collapsed && (
            <button
              type="button"
              onClick={() => setCollapsed(true)}
              aria-label="Collapse sidebar"
              className="p-1.5 rounded-[8px] border border-[#26364D] text-[#A4B1C5] hover:text-white hover:bg-[#18263B]"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {collapsed && (
          <div className="pt-2 flex justify-center">
            <button
              type="button"
              onClick={() => setCollapsed(false)}
              aria-label="Expand sidebar"
              className="p-1.5 rounded-[8px] border border-[#26364D] text-[#A4B1C5] hover:text-white hover:bg-[#18263B]"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        <nav className="flex-1 p-3 space-y-4 overflow-y-auto synvora-scroll">
          {navGroups.map((g) => (
            <div key={g.group} className="space-y-1">
              {!collapsed && (
                <div className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-[0.08em] text-[#A4B1C5]/60">
                  {g.group}
                </div>
              )}
              {g.items.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                const isAI = item.id === 'manasist';
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActiveTab(item.id)}
                    title={collapsed ? item.label : undefined}
                    className={`relative w-full flex items-center ${
                      collapsed ? 'justify-center px-0 py-2.5' : 'justify-between px-3 py-2.5'
                    } rounded-[10px] text-[13px] font-medium transition-all whitespace-nowrap border ${
                      active
                        ? isAI
                          ? 'bg-[#875BFF]/18 text-[#F1F6FF] border-[#875BFF]/45 shadow-[0_0_18px_-8px_rgba(135,91,255,0.65)]'
                          : 'bg-[#00D9FF]/12 text-[#F1F6FF] border-[#00D9FF]/40 shadow-[0_0_18px_-8px_rgba(0,217,255,0.65)]'
                        : 'text-[#91A4BD] hover:text-[#F1F6FF] hover:bg-[#0D1E38]/65 border-transparent'
                    }`}
                  >
                    {active && (
                      <span
                        className={`absolute left-0 top-2 bottom-2 w-[3px] rounded-r ${
                          isAI ? 'bg-[#875BFF] shadow-[0_0_8px_#875BFF]' : 'bg-[#00D9FF] shadow-[0_0_8px_#00D9FF]'
                        }`}
                      />
                    )}
                    <span className="flex items-center gap-2.5 min-w-0">
                      <Icon
                        className={`w-[17px] h-[17px] shrink-0 ${
                          active ? (isAI ? 'text-[#B39DFF]' : 'text-[#00D9FF]') : ''
                        }`}
                      />
                      {!collapsed && <span className="truncate">{item.label}</span>}
                    </span>
                    {!collapsed && item.badge !== undefined && item.badge > 0 && (
                      <span className="px-1.5 py-0.5 rounded-full bg-[#287BFF] text-white text-[10px] font-semibold tabular-nums min-w-[20px] text-center shadow-[0_0_8px_rgba(40,123,255,0.65)]">
                        {item.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          ))}
        </nav>

        {!collapsed && (
          <div className="mx-3 mb-2 p-3 rounded-[14px] border bg-[#0A1426]/90 border-[#1B3656]">
            <div className="flex items-center justify-between mb-2">
              <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#B39DFF]">Manasist Core</span>
              <span className={`w-1.5 h-1.5 rounded-full ${overview?.aiConfigured ? 'bg-[#1EF0A8] shadow-[0_0_8px_#1EF0A8]' : 'bg-[#F5B942]'}`} />
            </div>
            <div className="flex items-center justify-center mb-2.5">
              <WaveformBars count={18} color="#875BFF" height={18} />
            </div>
            <button
              type="button"
              onClick={() => setActiveTab('manasist')}
              className="w-full flex items-center justify-center gap-2 py-2 rounded-[10px] text-xs font-semibold bg-[#875BFF]/18 border border-[#875BFF]/50 text-[#D8CCFF] hover:bg-[#875BFF]/28 shadow-[0_0_16px_-4px_rgba(135,91,255,0.55)] transition-all"
            >
              <Sparkles className="w-3.5 h-3.5" />
              Ask Manasist AI
            </button>
          </div>
        )}

        <div className="p-3 border-t border-[#1B3656] space-y-2 shrink-0">
          {!collapsed && (
            <button
              type="button"
              onClick={() => onNavigate('/support-office')}
              className="w-full text-left px-3 py-2 rounded-[10px] text-xs text-[#91A4BD] hover:bg-[#0D1E38]/75 hover:text-white"
            >
              Open Support Office
            </button>
          )}
          <button
            type="button"
            onClick={onLogout}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-[10px] border border-[#FF566E]/25 text-xs font-medium text-[#FF8C9D] hover:bg-[#FF566E]/12"
          >
            <LogOut className="w-3.5 h-3.5 shrink-0" />
            {!collapsed && <span>Sign Out Owner</span>}
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-black/65" onClick={() => setMobileOpen(false)} />
          <div className="relative w-[272px] max-w-[84vw] bg-[#0D1424] border-r border-[#26364D] flex flex-col h-full">
            <div className="h-[64px] px-4 border-b border-[#26364D] flex items-center justify-between">
              <SynvoraMark size={28} showWordmark subtitle="Command Center" dark />
              <button type="button" onClick={() => setMobileOpen(false)} className="p-1.5 rounded-[8px] text-[#A4B1C5]">
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
              {allNavItems.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveTab(item.id);
                      setMobileOpen(false);
                    }}
                    className={`w-full min-h-[42px] flex items-center justify-between gap-2 px-3 py-2 rounded-[10px] text-[13px] font-medium ${
                      activeTab === item.id ? 'bg-[#3478F6]/20 text-white border border-[#3478F6]/35' : 'text-[#A4B1C5]'
                    }`}
                  >
                    <span className="flex items-center gap-2.5"><Icon className="w-4 h-4" />{item.label}</span>
                    {item.badge !== undefined && item.badge > 0 && (
                      <span className="px-1.5 py-0.5 rounded-full bg-[#3478F6] text-white text-[10px] font-semibold">{item.badge}</span>
                    )}
                  </button>
                );
              })}
            </nav>
            <div className="p-4 border-t border-[#26364D]">
              <button type="button" onClick={onLogout} className="w-full py-2.5 rounded-[10px] border border-[#26364D] text-xs text-[#F8A5AE] font-semibold">
                Sign Out Owner
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Command Canvas */}
      <div className="flex-1 min-w-0 flex flex-col relative z-10">
        {/* Top Bar (68px) */}
        <header className="h-[68px] sticky top-0 z-30 bg-[#070B14]/96 border-b border-[#1B3656] px-3 sm:px-4 lg:px-6 flex items-center justify-between gap-2 sm:gap-3">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation"
              className="lg:hidden w-9 h-9 rounded-[10px] border border-[#1B3656] flex items-center justify-center shrink-0"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="font-display text-[15px] sm:text-[18px] font-bold tracking-tight truncate">
                  {activeNavItem?.label}
                </h1>
                <span
                  className={`hidden sm:inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-[6px] border font-mono text-[10px] font-semibold tracking-[0.12em] uppercase shrink-0 ${
                    overview?.vault.safeIsolationMode
                      ? 'bg-[#FF566E]/12 border-[#FF566E]/45 text-[#FF8C9D]'
                      : 'bg-[#1EF0A8]/10 border-[#1EF0A8]/40 text-[#1EF0A8]'
                  }`}
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      overview?.vault.safeIsolationMode
                        ? 'bg-[#FF566E] shadow-[0_0_6px_#FF566E]'
                        : 'bg-[#1EF0A8] shadow-[0_0_6px_#1EF0A8]'
                    }`}
                  />
                  {overview?.vault.safeIsolationMode ? 'ISOLATED' : 'OPTIMAL'}
                </span>
              </div>
              <p className="hidden sm:block text-[11px] text-[#91A4BD] truncate">
                {clock.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })} · Owner Console
              </p>
            </div>
          </div>

          <LiveClockHeader dark />

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={loadOverview}
              aria-label="Refresh overview"
              className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-2 rounded-[10px] bg-[#0A1426] border border-[#1B3656] text-xs font-medium text-[#F1F6FF] hover:border-[#00D9FF]/60 transition-colors"
            >
              <RefreshCw className="w-3.5 h-3.5 text-[#00D9FF]" />
              <span className="hidden sm:inline">Refresh</span>
            </button>
            <button
              type="button"
              onClick={() => {
                const next = !(overview?.vault.safeIsolationMode ?? false);
                setConfirmDialog({
                  title: next ? 'Enable Safe Isolation Mode?' : 'Lift Safe Isolation Mode?',
                  description: next
                    ? 'Safe Isolation restricts write operations across tenant workspaces while you investigate an incident.'
                    : 'Normal institutional operations and write access will resume immediately across the platform.',
                  confirmLabel: next ? 'Enable Isolation' : 'Lift Isolation',
                  tone: next ? 'danger' : 'primary',
                  onConfirm: async () => {
                    await apiPost('/api/owner/security/safe-isolation', { active: next });
                    notify(next ? 'Safe-isolation recovery mode activated.' : 'Normal operations restored.');
                    await loadOverview();
                  },
                });
              }}
              className={`px-2.5 sm:px-3.5 py-2 rounded-[10px] text-xs font-semibold whitespace-nowrap transition-colors ${
                overview?.vault.safeIsolationMode
                  ? 'bg-[#1EF0A8] text-[#070B14] hover:bg-[#19d695]'
                  : 'bg-[#FF566E]/14 text-[#FF8C9D] border border-[#FF566E]/40 hover:bg-[#FF566E]/25'
              }`}
            >
              <span className="sm:hidden">{overview?.vault.safeIsolationMode ? 'Unlock' : 'Isolate'}</span>
              <span className="hidden sm:inline">{overview?.vault.safeIsolationMode ? 'Lift Isolation' : 'Safe Isolation'}</span>
            </button>
          </div>
        </header>

        <main className="p-3.5 sm:p-5 lg:p-6 space-y-5 max-w-[1440px] w-full mx-auto flex-1 animate-fade-up">
          {/* Breadcrumbs */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#91A4BD]">
            <nav aria-label="Breadcrumb" className="flex items-center gap-1.5">
              <button type="button" onClick={() => setActiveTab('command')} className="hover:text-[#00D9FF] transition-colors">
                Owner Console
              </button>
              <span className="opacity-50">/</span>
              <span>{activeNavGroup}</span>
              <span className="opacity-50">/</span>
              <span className="text-[#F1F6FF] font-medium">{activeNavItem?.label}</span>
            </nav>
            {overview && (
              <span className="hidden sm:inline font-mono text-[10px] text-[#91A4BD]">
                Vault: {overview.vault.integrityVerified ? 'Verified' : 'Check Needed'} · Google: {overview.googleAuthConfigured ? 'Ready' : 'Setup Needed'} · Email: {overview.emailProviderConfigured ? 'Ready' : 'Setup Needed'}
              </span>
            )}
          </div>

          {toast && (
            <div className="px-4 py-3 rounded-[12px] bg-[#1EF0A8]/10 border border-[#1EF0A8]/40 text-xs text-[#7EE8BF]">
              {toast}
            </div>
          )}
          {error && <ErrorBanner message={error} onRetry={loadOverview} />}

          {!overview ? (
            <SkeletonGrid count={8} dark />
          ) : activeTab === 'command' ? (
            <div className="space-y-5">
              {/* ROW 1: 3-COLUMN JARVIS OWNER COMMAND DECK */}
              <div className="grid xl:grid-cols-12 gap-4 items-stretch">
                {/* Left: Real Platform Overview Stack */}
                <div className="xl:col-span-3 hud-panel hud-frame-quad rounded-[18px] p-4 flex flex-col gap-2.5">
                  <div className="flex items-center justify-between mb-0.5">
                    <span className="font-mono text-[10px] uppercase tracking-[0.16em] font-semibold text-[#00D9FF]">
                      Platform Overview
                    </span>
                    <span className="font-mono text-[10px] text-[#91A4BD]">LIVE</span>
                  </div>
                  {[
                    { label: 'Organizations', value: `${overview.stats.totalOrganizations} / ${overview.stats.activeInstitutions} Active`, icon: Building2, color: '#00D9FF', tab: 'institutions' as OwnerTab },
                    { label: 'Monthly MRR', value: `${currency} ${(overview.stats.estimatedMRR ?? 0).toLocaleString()}`, icon: DollarSign, color: '#1EF0A8', tab: 'subscriptions' as OwnerTab },
                    { label: 'Students / Staff', value: `${overview.stats.totalStudents} / ${overview.stats.totalStaff}`, icon: GraduationCap, color: '#287BFF', tab: 'institutions' as OwnerTab },
                    { label: 'Users / Sessions', value: `${overview.stats.totalUsers} · ${overview.stats.activeSessions} Live`, icon: Users, color: '#875BFF', tab: 'users' as OwnerTab },
                    { label: 'Requests / Blocks', value: `${overview.stats.totalRequests} / ${overview.stats.totalBlocked}`, icon: Activity, color: '#00D9FF', tab: 'security' as OwnerTab },
                    { label: 'Vault Snapshots', value: `${overview.vault.backupCount} (${Math.round(overview.vault.sizeBytes / 1024)} KB)`, icon: Database, color: '#1EF0A8', tab: 'vault' as OwnerTab },
                  ].map((item) => {
                    const Icon = item.icon;
                    return (
                      <button
                        key={item.label}
                        type="button"
                        onClick={() => setActiveTab(item.tab)}
                        className="w-full flex items-center gap-3 px-3 py-2.5 rounded-[11px] border bg-[#070E1C]/88 border-[#1B3656] hover:border-[#00D9FF]/55 text-left transition-all"
                      >
                        <span
                          className="w-8 h-8 rounded-[9px] border flex items-center justify-center shrink-0"
                          style={{ backgroundColor: `${item.color}18`, borderColor: `${item.color}50`, color: item.color }}
                        >
                          <Icon className="w-4 h-4" />
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="text-[10px] font-mono uppercase tracking-wider text-[#91A4BD] truncate">{item.label}</div>
                          <div className="text-xs font-bold text-[#F1F6FF] truncate tabular-nums">{item.value}</div>
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Center: 3D Holographic Owner Core */}
                <div className="xl:col-span-6 hud-panel-glow hud-frame-quad hud-scanlines rounded-[18px] p-5 flex flex-col items-center justify-center relative overflow-hidden">
                  <div className="text-center mb-1">
                    <span className="font-mono text-[10px] uppercase tracking-[0.22em] text-[#00D9FF]">
                      Seven-Circle Defense Active
                    </span>
                    <h2 className="font-display text-lg sm:text-xl font-bold tracking-tight mt-0.5 text-[#F1F6FF]">
                      SYNVORA Owner Command Center
                    </h2>
                  </div>
                  <HolographicGlobeCore
                    title="SYNVORA"
                    subtitle="OWNER COMMAND"
                    version={isVaultEncrypted ? 'AES-256-GCM' : 'SHA-256 VAULT'}
                    size={256}
                  />
                  <div className="flex flex-wrap items-center justify-center gap-2 mt-2">
                    <StatusIndicator
                      label={overview.vault.integrityVerified ? 'Vault SHA-256 Verified' : 'Integrity Alert'}
                      tone={overview.vault.integrityVerified ? 'cyan' : 'red'}
                      dark
                    />
                    <StatusIndicator
                      label={overview.aiConfigured ? 'Manasist AI Ready' : 'AI Key Needed'}
                      tone={overview.aiConfigured ? 'violet' : 'amber'}
                      dark
                    />
                    <StatusIndicator
                      label={`${overview.stats.activeIncidents} Active Incidents`}
                      tone={overview.stats.activeIncidents > 0 ? 'amber' : 'green'}
                      dark
                    />
                  </div>
                </div>

                {/* Right: Live Security & Audit Intelligence Feed */}
                <div className="xl:col-span-3 hud-panel hud-frame-quad rounded-[18px] p-4 flex flex-col">
                  <div className="flex items-center justify-between mb-3">
                    <span className="font-mono text-[10px] uppercase tracking-[0.16em] font-semibold text-[#00D9FF]">
                      Live Intelligence Feed
                    </span>
                    <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#1EF0A8]/12 border border-[#1EF0A8]/35 font-mono text-[9px] text-[#1EF0A8]">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#1EF0A8]" /> LIVE
                    </span>
                  </div>
                  {overview.auditLogs.length === 0 && overview.security.incidents.length === 0 ? (
                    <ConstellationEmptyChart
                      title="No recent telemetry"
                      description="Platform audit records, incident triggers, and support ticket alerts appear here live."
                      dark
                    />
                  ) : (
                    <div className="space-y-2 overflow-y-auto synvora-scroll max-h-[320px] pr-0.5">
                      {overview.security.incidents.filter((i) => i.status !== 'resolved').slice(0, 2).map((inc) => (
                        <button
                          key={inc.id}
                          type="button"
                          onClick={() => setActiveTab('security')}
                          className="w-full text-left p-2.5 rounded-[10px] border bg-[#FF566E]/10 border-[#FF566E]/35"
                        >
                          <div className="font-mono text-[9px] uppercase tracking-wider text-[#FF8C9D]">
                            {inc.incidentNo} · Loop {inc.affectedLoop}
                          </div>
                          <div className="text-xs font-semibold text-[#F1F6FF] mt-0.5 truncate">{inc.classification}</div>
                        </button>
                      ))}
                      {overview.auditLogs.slice(0, 6).map((log) => (
                        <div key={log.id} className="p-2.5 rounded-[10px] border bg-[#070E1C]/88 border-[#1B3656]">
                          <div className="flex items-center justify-between gap-2 text-[9px] font-mono">
                            <span className={log.severity === 'critical' ? 'text-[#FF566E]' : log.severity === 'warning' ? 'text-[#F5B942]' : 'text-[#00D9FF]'}>
                              {log.action}
                            </span>
                            <span className="text-[#91A4BD]/80">{log.timestamp.slice(11, 16)}</span>
                          </div>
                          <p className="text-[11px] text-[#91A4BD] mt-0.5 line-clamp-2">{log.details}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* ROW 2: PLATFORM CONTROL NODES + QUICK COMMANDS */}
              <div className="grid xl:grid-cols-12 gap-4">
                <div className="xl:col-span-8 hud-panel rounded-[18px] p-4">
                  <div className="flex items-center justify-between mb-3">
                    <span className="font-mono text-[10px] uppercase tracking-[0.16em] font-semibold text-[#00D9FF]">
                      Platform Subsystems
                    </span>
                    <span className="text-[11px] font-mono text-[#91A4BD]">{overview.security.loops.length} defense loops</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    <HudModuleNode label="Manasist AI" statusLabel={overview.aiConfigured ? 'Ready' : 'Key Needed'} icon={Terminal} color="#875BFF" dark onClick={() => setActiveTab('manasist')} />
                    <HudModuleNode label="Seven-Circle" statusLabel={`${overview.stats.activeIncidents} active alerts`} icon={Shield} color="#00D9FF" dark onClick={() => setActiveTab('security')} />
                    <HudModuleNode label="Organizations" statusLabel={`${overview.stats.pendingRegistrations} pending`} icon={Building2} color="#287BFF" dark onClick={() => setActiveTab('institutions')} />
                    <HudModuleNode label="Core Vault" statusLabel={`${overview.vault.backupCount} snapshots`} icon={Database} color="#1EF0A8" dark onClick={() => setActiveTab('vault')} complete={overview.vault.integrityVerified} />
                    <HudModuleNode label="Support Queue" statusLabel={`${overview.stats.unresolvedTickets} open tickets`} icon={Ticket} color="#F5B942" dark onClick={() => setActiveTab('support')} />
                    <HudModuleNode label="Owner Passkeys" statusLabel={`${overview.stats.activePasskeys} enrolled`} icon={Fingerprint} color="#00D9FF" dark onClick={() => setActiveTab('passkeys')} />
                  </div>
                </div>

                <div className="xl:col-span-4 hud-panel rounded-[18px] p-4 flex flex-col gap-2.5">
                  <div className="font-mono text-[10px] uppercase tracking-[0.16em] font-semibold text-[#00D9FF] mb-0.5">
                    Quick Commands
                  </div>
                  <HudQuickCommand label="Launch Manasist AI" icon={Sparkles} dark onClick={() => setActiveTab('manasist')} />
                  <HudQuickCommand label="Inspect Security Loops" icon={ShieldAlert} dark onClick={() => setActiveTab('security')} />
                  <HudQuickCommand
                    label="Create Verified Vault Backup"
                    icon={Database}
                    dark
                    onClick={async () => {
                      await apiPost('/api/owner/backups');
                      notify('Verified vault snapshot created.');
                      loadOverview();
                    }}
                  />
                  <HudQuickCommand label="Review Audit & Config" icon={FileText} dark onClick={() => setActiveTab('audit')} />
                </div>
              </div>

              {/* ROW 3: 3x ARC GAUGES + SECURITY LOOP CHART */}
              <div className="grid xl:grid-cols-12 gap-4">
                <div className="xl:col-span-5 hud-panel hud-frame-quad rounded-[18px] p-4 sm:p-5 flex flex-col justify-between">
                  <div className="font-mono text-[10px] uppercase tracking-[0.16em] font-semibold text-[#00D9FF] mb-4">
                    Platform Integrity Gauges
                  </div>
                  <div className="grid grid-cols-3 gap-1.5 sm:gap-2 place-items-center">
                    <HudArcGauge percent={vaultScore} label="VAULT" sublabel="SHA-256" size={92} color="#1EF0A8" dark />
                    <HudArcGauge percent={controlCoverage} label="DEFENSE" sublabel="Controls active" size={92} color="#00D9FF" dark />
                    <HudArcGauge percent={activeCampusRatio} label="CAMPUS" sublabel={`${overview.stats.activeInstitutions}/${overview.stats.totalInstitutions} live`} size={92} color="#875BFF" dark />
                  </div>
                </div>

                <Panel
                  title="Security Loop Inspection Activity"
                  subtitle="Real request inspection and automated blocks per defense loop"
                  className="xl:col-span-7 overflow-hidden"
                  hudCorners
                >
                  {loopChartData.every((d) => d.Inspected === 0 && d.Blocked === 0) ? (
                    <ConstellationEmptyChart
                      title="No loop inspection spikes yet"
                      description="Live inspected requests and automated blocks across loops L1–L7 graph here in real time."
                      dark
                    />
                  ) : (
                    <div className="h-[220px] w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={loopChartData} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                          <defs>
                            <linearGradient id="ownerInspGrad" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="0%" stopColor="#00D9FF" stopOpacity={0.95} />
                              <stop offset="100%" stopColor="#287BFF" stopOpacity={0.4} />
                            </linearGradient>
                            <linearGradient id="ownerBlkGrad" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="0%" stopColor="#F5B942" stopOpacity={0.95} />
                              <stop offset="100%" stopColor="#FF566E" stopOpacity={0.45} />
                            </linearGradient>
                          </defs>
                          <CartesianGrid strokeDasharray="3 3" stroke="#1B3656" vertical={false} />
                          <XAxis dataKey="loop" tick={{ fontSize: 11, fill: '#91A4BD' }} axisLine={{ stroke: '#1B3656' }} tickLine={false} />
                          <YAxis tick={{ fontSize: 11, fill: '#91A4BD' }} axisLine={false} tickLine={false} />
                          <Tooltip
                            allowEscapeViewBox={{ x: false, y: false }}
                            wrapperStyle={{ zIndex: 30, maxWidth: 185, pointerEvents: 'none' }}
                            cursor={{ fill: 'rgba(0,217,255,0.08)' }}
                            contentStyle={{
                              backgroundColor: '#070E1C',
                              borderColor: '#00D9FF',
                              borderRadius: 12,
                              color: '#F1F6FF',
                              fontSize: 12,
                              padding: '8px 10px',
                            }}
                          />
                          <Legend wrapperStyle={{ fontSize: 11, paddingTop: 6 }} />
                          <Bar dataKey="Inspected" fill="url(#ownerInspGrad)" radius={[6, 6, 0, 0]} isAnimationActive={false} />
                          <Bar dataKey="Blocked" fill="url(#ownerBlkGrad)" radius={[6, 6, 0, 0]} isAnimationActive={false} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  )}
                </Panel>
              </div>

              {/* ROW 4: STATUS MIX + ENVIRONMENT GOVERNANCE */}
              <div className="grid xl:grid-cols-12 gap-4">
                <Panel
                  title="Institution Status Mix"
                  subtitle="Real distribution across registered campuses"
                  className="xl:col-span-5"
                >
                  {statusDistribution.length === 0 ? (
                    <ConstellationEmptyChart
                      title="No registered institutions yet"
                      description="Approved, pending, and suspended campuses plot here once institutions onboard."
                      dark
                    />
                  ) : (
                    <>
                      <div className="h-[190px] w-full">
                        <ResponsiveContainer width="100%" height="100%">
                          <PieChart>
                            <Pie
                              data={statusDistribution}
                              dataKey="value"
                              nameKey="name"
                              cx="50%"
                              cy="50%"
                              innerRadius={50}
                              outerRadius={76}
                              paddingAngle={3}
                              isAnimationActive={false}
                            >
                              {statusDistribution.map((_, idx) => (
                                <Cell key={idx} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                              ))}
                            </Pie>
                            <Tooltip
                              allowEscapeViewBox={{ x: false, y: false }}
                              wrapperStyle={{ zIndex: 30, maxWidth: 185, pointerEvents: 'none' }}
                              contentStyle={{
                                backgroundColor: '#070E1C',
                                borderColor: '#00D9FF',
                                borderRadius: 12,
                                color: '#F1F6FF',
                                fontSize: 12,
                              }}
                            />
                          </PieChart>
                        </ResponsiveContainer>
                      </div>
                      <div className="mt-2 space-y-1.5 text-xs">
                        {statusDistribution.map((d, idx) => (
                          <div key={d.name} className="flex items-center justify-between">
                            <span className="inline-flex items-center gap-2 text-[#91A4BD]">
                              <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: PIE_COLORS[idx % PIE_COLORS.length] }} />
                              {d.name}
                            </span>
                            <span className="font-mono font-semibold tabular-nums">{d.value}</span>
                          </div>
                        ))}
                      </div>
                    </>
                  )}
                </Panel>

                <Panel
                  title="Environment & Governance"
                  subtitle="Vault status and platform configuration"
                  className="xl:col-span-7 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-2.5 text-xs">
                    <div className="flex justify-between gap-2 py-1.5 border-b border-[#1B3656]/70">
                      <span className="text-[#91A4BD]">Vault Storage</span>
                      <span className="text-[#00D9FF] font-mono text-[11px] text-right">{overview.vault.encryptionAtRest}</span>
                    </div>
                    <div className="flex justify-between py-1.5 border-b border-[#1B3656]/70">
                      <span className="text-[#91A4BD]">Google Sign-In</span>
                      <span className={`font-mono ${overview.googleAuthConfigured ? 'text-[#1EF0A8]' : 'text-[#F5B942]'}`}>
                        {overview.googleAuthConfigured ? 'Configured' : 'Needs Setup'}
                      </span>
                    </div>
                    <div className="flex justify-between py-1.5 border-b border-[#1B3656]/70">
                      <span className="text-[#91A4BD]">Email Provider</span>
                      <span className={`font-mono ${overview.emailProviderConfigured ? 'text-[#1EF0A8]' : 'text-[#F5B942]'}`}>
                        {overview.emailProviderConfigured ? 'Configured' : 'Needs Setup'}
                      </span>
                    </div>
                    <div className="flex justify-between py-1.5 border-b border-[#1B3656]/70"><span className="text-[#91A4BD]">Active Passkeys</span><span className="font-mono">{overview.stats.activePasskeys} enrolled</span></div>
                    <div className="flex justify-between py-1.5"><span className="text-[#91A4BD]">Public Signup</span><span className={`font-mono ${overview.platformConfig.allowPublicRegistration ? 'text-[#1EF0A8]' : 'text-[#F5B942]'}`}>{overview.platformConfig.allowPublicRegistration ? 'Enabled' : 'Paused'}</span></div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => setActiveTab('health')}
                      className="px-3.5 py-2 rounded-[10px] hud-quick-btn text-xs font-semibold"
                    >
                      System Health Checks
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveTab('settings')}
                      className="px-3.5 py-2 rounded-[10px] border border-[#1B3656] bg-[#070E1C] text-[#91A4BD] hover:text-[#F1F6FF] hover:border-[#00D9FF]/45 text-xs font-semibold transition-colors"
                    >
                      Platform Settings
                    </button>
                  </div>

                  {overview.stats.demoDataPresent && (
                    <div className="p-4 rounded-[12px] bg-[#F4B84B]/10 border border-[#F4B84B]/30 space-y-3">
                      <div className="text-xs font-semibold text-[#F9D58F]">Demonstration Dataset Active</div>
                      <p className="text-[11px] text-[#A4B1C5] leading-relaxed">
                        Remove sample organizations, branches, students, and demo accounts before onboarding real institutions.
                      </p>
                      <button
                        type="button"
                        onClick={() =>
                          setConfirmDialog({
                            title: 'Clear Demonstration Dataset?',
                            description: 'This permanently deletes flagged sample organizations, branches, students, and demo user accounts from the vault.',
                            confirmLabel: 'Remove Demo Data',
                            tone: 'danger',
                            onConfirm: async () => {
                              const r = await apiPost<{ removedInstitutions: number; removedUsers: number }>('/api/owner/demo-data/clear', { confirm: true });
                              notify(`Removed ${r.removedInstitutions} demo branch(es) and ${r.removedUsers} demo user(s).`);
                              await loadOverview();
                            },
                          })
                        }
                        className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-[10px] border border-[#F4B84B]/40 text-[#F9D58F] text-xs font-semibold hover:bg-[#F4B84B]/15"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        Clear Demo Data
                      </button>
                    </div>
                  )}
                </Panel>
              </div>
            </div>
          ) : activeTab === 'manasist' ? (
            <AIWorkspace assistant="manasist" dark />
          ) : activeTab === 'security' ? (
            <div className="space-y-6">
              <SevenCircleVisualizer
                loops={overview.security.loops}
                controls={overview.security.controls}
                safeIsolationMode={overview.security.safeIsolationMode}
              />

              <div className="grid xl:grid-cols-12 gap-5">
                <Panel title="Record / Simulate Security Event" subtitle="Evaluate events against CTRL-075 escalation rules" className="xl:col-span-5">
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      await apiPost('/api/owner/security/incident', {
                        ...incidentForm,
                        affectedLoop: Number(incidentForm.affectedLoop),
                        confidence: Number(incidentForm.confidence),
                        bypassedControls: Number(incidentForm.bypassedControls),
                      });
                      setIncidentForm((p) => ({ ...p, classification: '', evidence: '', quarantineComponent: '' }));
                      notify('Security incident recorded and evaluated against threshold.');
                      loadOverview();
                    }}
                    className="space-y-3"
                  >
                    <input required placeholder="Classification (e.g. Unverified scan)" value={incidentForm.classification} onChange={(e) => setIncidentForm((p) => ({ ...p, classification: e.target.value }))} className="w-full px-3.5 py-2.5 rounded-[10px] bg-[#080D19] border border-[#26364D] text-xs text-[#F3F6FC]" />
                    <div className="grid grid-cols-2 gap-2.5">
                      <select value={incidentForm.affectedLoop} onChange={(e) => setIncidentForm((p) => ({ ...p, affectedLoop: Number(e.target.value) }))} className="px-3 py-2 rounded-[10px] bg-[#080D19] border border-[#26364D] text-xs text-[#F3F6FC]">
                        {[1, 2, 3, 4, 5, 6, 7].map((n) => <option key={n} value={n}>Loop {n}</option>)}
                      </select>
                      <select value={incidentForm.severity} onChange={(e) => setIncidentForm((p) => ({ ...p, severity: e.target.value as SecurityIncident['severity'] }))} className="px-3 py-2 rounded-[10px] bg-[#080D19] border border-[#26364D] text-xs text-[#F3F6FC]">
                        <option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option><option value="critical">Critical</option>
                      </select>
                    </div>
                    <div className="grid grid-cols-2 gap-2.5">
                      <div>
                        <label className="block text-[10px] text-[#A4B1C5] mb-1">Confidence (0–100)</label>
                        <input type="number" min={0} max={100} value={incidentForm.confidence} onChange={(e) => setIncidentForm((p) => ({ ...p, confidence: Number(e.target.value) }))} className="w-full px-3 py-2 rounded-[10px] bg-[#080D19] border border-[#26364D] text-xs text-[#F3F6FC]" />
                      </div>
                      <div>
                        <label className="block text-[10px] text-[#A4B1C5] mb-1">Bypassed Controls</label>
                        <input type="number" min={0} max={100} value={incidentForm.bypassedControls} onChange={(e) => setIncidentForm((p) => ({ ...p, bypassedControls: Number(e.target.value) }))} className="w-full px-3 py-2 rounded-[10px] bg-[#080D19] border border-[#26364D] text-xs text-[#F3F6FC]" />
                      </div>
                    </div>
                    <input required placeholder="Forensic evidence summary" value={incidentForm.evidence} onChange={(e) => setIncidentForm((p) => ({ ...p, evidence: e.target.value }))} className="w-full px-3.5 py-2.5 rounded-[10px] bg-[#080D19] border border-[#26364D] text-xs text-[#F3F6FC]" />
                    <input placeholder="Optional quarantine component" value={incidentForm.quarantineComponent} onChange={(e) => setIncidentForm((p) => ({ ...p, quarantineComponent: e.target.value }))} className="w-full px-3.5 py-2.5 rounded-[10px] bg-[#080D19] border border-[#26364D] text-xs text-[#F3F6FC]" />
                    <button type="submit" className="w-full py-2.5 rounded-[10px] bg-[#F4B84B] text-[#080D19] text-xs font-semibold hover:bg-[#e5a93d]">
                      Submit to Security Operations
                    </button>
                  </form>
                </Panel>

                <Panel title={`Security Incident Feed (${overview.security.incidents.length})`} className="xl:col-span-7">
                  <div className="divide-y divide-[#26364D]/60 max-h-[380px] overflow-y-auto synvora-scroll">
                    {overview.security.incidents.map((inc) => (
                      <div key={inc.id} className="py-3 space-y-1">
                        <div className="flex items-center justify-between text-[11px] font-mono">
                          <span className={inc.severity === 'critical' ? 'text-[#F06472] font-semibold' : inc.severity === 'high' ? 'text-[#F4B84B]' : 'text-[#20C9E8]'}>
                            {inc.incidentNo} · Loop {inc.affectedLoop} · {inc.severity.toUpperCase()} ({inc.confidence}%)
                          </span>
                          <span className="text-[#A4B1C5] capitalize">{inc.status}</span>
                        </div>
                        <p className="text-xs font-semibold text-[#F3F6FC]">{inc.classification}</p>
                        <p className="text-[11px] text-[#A4B1C5]">{inc.evidence}</p>
                        {inc.status !== 'resolved' && (
                          <button
                            type="button"
                            onClick={async () => {
                              await apiPatch(`/api/owner/security/incidents/${inc.id}`, { status: 'resolved', resolutionNotes: 'Verified contained by Platform Owner.' });
                              notify(`Resolved ${inc.incidentNo}.`);
                              loadOverview();
                            }}
                            className="text-[11px] font-semibold text-[#25C98A] hover:underline mt-1"
                          >
                            Mark Resolved
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </Panel>
              </div>
            </div>
          ) : activeTab === 'institutions' ? (
            <div className="space-y-6">
              {overview.organizations?.length > 0 && (
                <Panel title={`Enterprise Organizations (${overview.organizations.length})`}>
                  <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-3.5">
                    {overview.organizations.map((org) => (
                      <div key={org.id} className="p-4 rounded-[12px] bg-[#0D1424] border border-[#26364D] space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-mono text-[#20C9E8]">{org.code}</span>
                          {org.isDemoData && <StatusIndicator label="Demo" tone="amber" dark />}
                        </div>
                        <p className="text-sm font-semibold text-[#F3F6FC] pt-1">{org.name}</p>
                        <p className="text-[11px] text-[#A4B1C5]">HQ: {org.headquartersCity}, {org.country} · <span className="capitalize">{org.type.replace('_', ' ')}</span></p>
                        <p className="text-[11px] text-[#A4B1C5]/80">Regions: {org.regions.join(', ')}</p>
                      </div>
                    ))}
                  </div>
                </Panel>
              )}

              <Panel title={`Institutions & Branches (${filteredInstitutions.length})`} subtitle="Search, filter, approve, suspend, or reactivate tenant institutions.">
                <div className="flex flex-wrap items-center gap-2.5 mb-4">
                  <div className="relative flex-1 min-w-[200px]">
                    <Search className="w-3.5 h-3.5 text-[#91A4BD] absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="search"
                      value={instSearch}
                      onChange={(e) => setInstSearch(e.target.value)}
                      placeholder="Search name, code, city, or admin email…"
                      className="w-full pl-9 pr-3 py-2 rounded-[10px] bg-[#070E1C] border border-[#1B3656] text-xs text-[#F1F6FF] focus:border-[#00D9FF]/60 outline-none"
                    />
                  </div>
                  <select
                    value={instStatusFilter}
                    onChange={(e) => setInstStatusFilter(e.target.value)}
                    aria-label="Filter institutions by status"
                    className="px-3 py-2 rounded-[10px] bg-[#070E1C] border border-[#1B3656] text-xs text-[#F1F6FF]"
                  >
                    <option value="ALL">All Statuses</option>
                    <option value="active">Active</option>
                    <option value="pending">Pending</option>
                    <option value="suspended">Suspended</option>
                    <option value="rejected">Rejected</option>
                  </select>
                </div>

                {filteredInstitutions.length === 0 ? (
                  <div className="py-10 text-center text-xs text-[#91A4BD]">
                    {overview.institutions.length === 0 ? 'No institutions have registered yet.' : 'No institutions match your current filter.'}
                  </div>
                ) : (
                  <div className="overflow-x-auto synvora-scroll">
                    <table className="w-full text-left text-xs">
                      <thead className="border-b border-[#26364D] text-[#A4B1C5]">
                        <tr>
                          <th className="py-3 px-3.5">Code</th>
                          <th className="py-3 px-3.5">Institution / Branch</th>
                          <th className="py-3 px-3.5">Type / Location</th>
                          <th className="py-3 px-3.5">Admin</th>
                          <th className="py-3 px-3.5 text-right">MRR</th>
                          <th className="py-3 px-3.5">Status</th>
                          <th className="py-3 px-3.5 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#26364D]/60">
                        {filteredInstitutions.map((inst) => (
                          <tr key={inst.id} className="hover:bg-[#18263B]/40">
                            <td className="py-3 px-3.5 font-mono text-[#20C9E8]">{inst.code}</td>
                            <td className="py-3 px-3.5 font-semibold text-[#F3F6FC]">
                              {inst.name}
                              {inst.isDemoData && <span className="ml-2 text-[10px] font-mono text-[#F4B84B]">(demo)</span>}
                            </td>
                            <td className="py-3 px-3.5 text-[#A4B1C5] capitalize">{inst.type} · {inst.city}, {inst.country}</td>
                            <td className="py-3 px-3.5 text-[#A4B1C5]">{inst.adminName} · {inst.adminEmail}</td>
                            <td className="py-3 px-3.5 text-right font-mono tabular-nums text-[#25C98A]">
                              {currency} {(inst.monthlySubscriptionFee ?? 0).toLocaleString()}
                            </td>
                            <td className="py-3 px-3.5">
                              <StatusIndicator
                                label={inst.status}
                                tone={inst.status === 'active' ? 'green' : inst.status === 'pending' ? 'amber' : 'red'}
                                dark
                              />
                            </td>
                            <td className="py-3 px-3.5 text-right space-x-2 whitespace-nowrap">
                              {inst.status !== 'active' && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setConfirmDialog({
                                      title: `Approve ${inst.name}?`,
                                      description: 'The institution workspace will be activated and an email notification will be dispatched if email delivery is configured.',
                                      confirmLabel: 'Approve Institution',
                                      tone: 'primary',
                                      onConfirm: async () => {
                                        await apiPatch(`/api/owner/institutions/${inst.id}/status`, { status: 'active' });
                                        notify(`Approved ${inst.name}.`);
                                        await loadOverview();
                                      },
                                    })
                                  }
                                  className="text-[#25C98A] font-semibold hover:underline"
                                >
                                  {inst.status === 'suspended' ? 'Reactivate' : 'Approve'}
                                </button>
                              )}
                              {inst.status === 'pending' && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setConfirmDialog({
                                      title: `Reject ${inst.name}?`,
                                      description: 'This rejects the onboarding application and notifies the applicant if email delivery is configured.',
                                      confirmLabel: 'Reject Application',
                                      tone: 'danger',
                                      onConfirm: async () => {
                                        await apiPatch(`/api/owner/institutions/${inst.id}/status`, { status: 'rejected', reason: 'Incomplete verification details.' });
                                        notify(`Rejected ${inst.name}.`);
                                        await loadOverview();
                                      },
                                    })
                                  }
                                  className="text-[#F06472] font-semibold hover:underline"
                                >
                                  Reject
                                </button>
                              )}
                              {inst.status === 'active' && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setConfirmDialog({
                                      title: `Suspend ${inst.name}?`,
                                      description: 'Users from this institution will be blocked from signing in until reactivated.',
                                      confirmLabel: 'Suspend Institution',
                                      tone: 'warning',
                                      onConfirm: async () => {
                                        await apiPatch(`/api/owner/institutions/${inst.id}/status`, { status: 'suspended' });
                                        notify(`Suspended ${inst.name}.`);
                                        await loadOverview();
                                      },
                                    })
                                  }
                                  className="text-[#F4B84B] font-semibold hover:underline"
                                >
                                  Suspend
                                </button>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </Panel>
            </div>
          ) : activeTab === 'users' ? (
            <OwnerUsersTab notify={notify} requestConfirm={setConfirmDialog} onChanged={loadOverview} />
          ) : activeTab === 'subscriptions' ? (
            <OwnerSubscriptionsTab notify={notify} onChanged={loadOverview} currency={currency} />
          ) : activeTab === 'health' ? (
            <OwnerSystemHealthTab />
          ) : activeTab === 'email' ? (
            <OwnerEmailLogsTab notify={notify} />
          ) : activeTab === 'settings' ? (
            <OwnerSettingsPanel config={overview.platformConfig} onSaved={loadOverview} notify={notify} />
          ) : activeTab === 'vault' ? (
            <div className="space-y-6">
              <div className="synvora-radial-hero rounded-[20px] p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="min-w-0">
                  <h2 className="font-display text-lg font-bold text-[#F3F6FC]">Loop 1 Core Data Vault</h2>
                  <p className="text-xs text-[#A4B1C5] mt-1">{overview.vault.encryptionAtRest}</p>
                  <p className="text-[11px] font-mono text-[#20C9E8] mt-1.5 break-all">SHA-256: {overview.vault.integrityHash}</p>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    await apiPost('/api/owner/backups');
                    notify('Created and verified new backup snapshot.');
                    loadOverview();
                  }}
                  className="px-4 py-2.5 rounded-[10px] bg-[#3478F6] text-white text-xs font-semibold hover:bg-[#2968de] whitespace-nowrap shrink-0"
                >
                  Create Verified Snapshot
                </button>
              </div>
              <Panel title={`Snapshot Registry (${overview.backups.length})`}>
                <div className="overflow-x-auto synvora-scroll">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-[#26364D] text-[#A4B1C5]">
                      <tr><th className="py-3 px-3.5">Snapshot</th><th className="py-3 px-3.5">Created</th><th className="py-3 px-3.5 text-right">Records</th><th className="py-3 px-3.5 text-right">Bytes</th><th className="py-3 px-3.5 text-right">Integrity</th><th className="py-3 px-3.5 text-right">Actions</th></tr>
                    </thead>
                    <tbody className="divide-y divide-[#26364D]/60">
                      {overview.backups.map((b) => (
                        <tr key={b.id}>
                          <td className="py-3 px-3.5 font-mono text-[#F3F6FC]">{b.id}</td>
                          <td className="py-3 px-3.5 font-mono text-[#A4B1C5]">{b.createdAt.slice(0, 19).replace('T', ' ')}</td>
                          <td className="py-3 px-3.5 text-right font-mono tabular-nums">{b.recordCount}</td>
                          <td className="py-3 px-3.5 text-right font-mono tabular-nums">{b.sizeBytes.toLocaleString()}</td>
                          <td className={`py-3 px-3.5 text-right font-mono ${b.verified ? 'text-[#25C98A]' : 'text-[#F06472]'}`}>{b.verified ? 'Verified' : 'Failed'}</td>
                          <td className="py-3 px-3.5 text-right space-x-3">
                            <button type="button" onClick={async () => { const r = await apiPost<{ reason: string }>(`/api/owner/backups/${b.id}/verify`); notify(r.reason); }} className="text-[#20C9E8] hover:underline">Verify</button>
                            <button
                              type="button"
                              onClick={() =>
                                setConfirmDialog({
                                  title: `Restore Snapshot ${b.id}?`,
                                  description: 'This replaces the active vault state with the selected verified snapshot. Any changes recorded after this snapshot will be overwritten.',
                                  confirmLabel: 'Restore Snapshot',
                                  tone: 'danger',
                                  onConfirm: async () => {
                                    const r = await apiPost<{ reason: string }>(`/api/owner/backups/${b.id}/restore`);
                                    notify(r.reason);
                                    await loadOverview();
                                  },
                                })
                              }
                              className="text-[#F4B84B] hover:underline"
                            >
                              Restore
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Panel>
            </div>
          ) : activeTab === 'passkeys' ? (
            <PasskeyManager dark />
          ) : activeTab === 'sessions' ? (
            <div className="space-y-6">
              <Panel title={`Active & Historical Sessions (${overview.sessions.length})`}>
                <div className="overflow-x-auto synvora-scroll">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-[#26364D] text-[#A4B1C5]">
                      <tr><th className="py-3 px-3.5">User / Role</th><th className="py-3 px-3.5">Device</th><th className="py-3 px-3.5">Last Active</th><th className="py-3 px-3.5">Expires</th><th className="py-3 px-3.5 text-right">Action</th></tr>
                    </thead>
                    <tbody className="divide-y divide-[#26364D]/60">
                      {overview.sessions.map((s) => (
                        <tr key={s.id}>
                          <td className="py-3 px-3.5 font-medium text-[#F3F6FC]">{s.name} · <span className="font-mono text-[#20C9E8]">{s.role}</span></td>
                          <td className="py-3 px-3.5 text-[#A4B1C5] max-w-xs truncate">{s.userAgent}</td>
                          <td className="py-3 px-3.5 font-mono text-[#A4B1C5]">{s.lastActiveAt.slice(0, 16).replace('T', ' ')}</td>
                          <td className="py-3 px-3.5 font-mono text-[#A4B1C5]">{s.expiresAt.slice(0, 10)}</td>
                          <td className="py-3 px-3.5 text-right">
                            {s.revoked ? (
                              <span className="text-[#A4B1C5]/60 font-mono">Revoked</span>
                            ) : (
                              <button
                                type="button"
                                onClick={() =>
                                  setConfirmDialog({
                                    title: `Revoke session for ${s.name}?`,
                                    description: 'This signs out the device immediately and invalidates its session cookie.',
                                    confirmLabel: 'Revoke Session',
                                    tone: 'warning',
                                    onConfirm: async () => {
                                      await apiPost(`/api/owner/sessions/${s.id}/revoke`);
                                      notify('Session revoked immediately.');
                                      await loadOverview();
                                    },
                                  })
                                }
                                className="text-[#F06472] font-semibold hover:underline"
                              >
                                Revoke
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Panel>

              {overview.passwordResets?.length > 0 && (
                <Panel title={`Password Recovery Requests (${overview.passwordResets.length})`}>
                  <div className="overflow-x-auto synvora-scroll">
                    <table className="w-full text-left text-xs">
                      <thead className="border-b border-[#26364D] text-[#A4B1C5]">
                        <tr><th className="py-2.5 px-3.5">Email</th><th className="py-2.5 px-3.5">Requested</th><th className="py-2.5 px-3.5">Status</th></tr>
                      </thead>
                      <tbody className="divide-y divide-[#26364D]/60">
                        {overview.passwordResets.map((r) => (
                          <tr key={r.id}>
                            <td className="py-2.5 px-3.5 font-mono text-[#F3F6FC]">{r.email}</td>
                            <td className="py-2.5 px-3.5 font-mono text-[#A4B1C5]">{r.requestedAt.slice(0, 16).replace('T', ' ')}</td>
                            <td className="py-2.5 px-3.5 capitalize text-[#F4B84B]">{r.status}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </Panel>
              )}
            </div>
          ) : activeTab === 'support' ? (
            <div className="space-y-4">
              {overview.supportTickets.map((t) => (
                <Panel key={t.id}>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono text-[#A4B1C5] mb-2">
                    <span className="text-[#20C9E8]">{t.ticketNo} · {t.institutionName}</span>
                    <StatusIndicator label={`${t.status.replace('_', ' ')} · ${t.priority}`} tone={t.priority === 'urgent' || t.priority === 'high' ? 'amber' : 'blue'} dark />
                  </div>
                  <h3 className="font-display text-sm font-bold text-[#F3F6FC] mb-3">{t.subject}</h3>
                  <div className="space-y-2">
                    {t.messages.map((m) => (
                      <div key={m.id} className={`p-3 rounded-[10px] text-xs ${m.internal ? 'bg-[#F4B84B]/10 border border-[#F4B84B]/30 text-[#F9D58F]' : 'bg-[#0D1424] border border-[#26364D] text-[#A4B1C5]'}`}>
                        <span className="font-semibold text-[#F3F6FC]">{m.authorName} ({m.internal ? 'Internal Note' : m.authorRole}): </span>
                        {m.body}
                      </div>
                    ))}
                  </div>
                </Panel>
              ))}
            </div>
          ) : activeTab === 'audit' ? (
            <div className="space-y-6">
              <Panel
                title={`Audit Logs (${filteredAuditLogs.length})`}
                subtitle="Searchable record of platform logins, approvals, security actions, and configuration edits."
              >
                <div className="flex flex-wrap items-center gap-2.5 mb-4">
                  <div className="relative flex-1 min-w-[200px]">
                    <Search className="w-3.5 h-3.5 text-[#91A4BD] absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="search"
                      value={auditSearch}
                      onChange={(e) => setAuditSearch(e.target.value)}
                      placeholder="Search action, actor, target, or details…"
                      className="w-full pl-9 pr-3 py-2 rounded-[10px] bg-[#070E1C] border border-[#1B3656] text-xs text-[#F1F6FF] focus:border-[#00D9FF]/60 outline-none"
                    />
                  </div>
                  <select
                    value={auditSeverityFilter}
                    onChange={(e) => setAuditSeverityFilter(e.target.value)}
                    aria-label="Filter audit logs by severity"
                    className="px-3 py-2 rounded-[10px] bg-[#070E1C] border border-[#1B3656] text-xs text-[#F1F6FF]"
                  >
                    <option value="ALL">All Severities</option>
                    <option value="info">Info</option>
                    <option value="warning">Warning</option>
                    <option value="critical">Critical</option>
                  </select>
                  <a
                    href="/api/owner/audit/export"
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[10px] border border-[#00D9FF]/45 bg-[#00D9FF]/10 text-[#00D9FF] text-xs font-semibold hover:bg-[#00D9FF]/20"
                  >
                    <Download className="w-3.5 h-3.5" /> Export CSV
                  </a>
                </div>
                {filteredAuditLogs.length === 0 ? (
                  <div className="py-10 text-center text-xs text-[#91A4BD]">No audit events match your current filters.</div>
                ) : (
                  <div className="overflow-x-auto synvora-scroll">
                    <table className="w-full text-left text-xs">
                      <thead className="border-b border-[#26364D] text-[#A4B1C5]">
                        <tr><th className="py-3 px-3.5">Timestamp</th><th className="py-3 px-3.5">Action</th><th className="py-3 px-3.5">Actor</th><th className="py-3 px-3.5">Target</th><th className="py-3 px-3.5">Details</th></tr>
                      </thead>
                      <tbody className="divide-y divide-[#26364D]/60">
                        {filteredAuditLogs.map((log) => (
                          <tr key={log.id}>
                            <td className="py-2.5 px-3.5 font-mono text-[#A4B1C5] whitespace-nowrap">{log.timestamp.slice(0, 19).replace('T', ' ')}</td>
                            <td className={`py-2.5 px-3.5 font-mono whitespace-nowrap ${log.severity === 'critical' ? 'text-[#F06472]' : log.severity === 'warning' ? 'text-[#F4B84B]' : 'text-[#20C9E8]'}`}>{log.action}</td>
                            <td className="py-2.5 px-3.5 text-[#F3F6FC]">{log.actor}</td>
                            <td className="py-2.5 px-3.5 text-[#A4B1C5]">{log.target}</td>
                            <td className="py-2.5 px-3.5 text-[#A4B1C5]">{log.details}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </Panel>
            </div>
          ) : null}
        </main>
        <HudBottomDock
          dark
          leftItems={[
            { label: 'Active Nodes', value: `${overview?.stats.activeInstitutions ?? 0}` },
            { label: 'Security', value: `${overview?.stats.activeIncidents ?? 0} Alerts` },
            { label: 'Vault', value: overview?.vault.integrityVerified ? 'SHA-256 OK' : 'Checking' },
          ]}
          centerLabel="ASK MANASIST AI"
          centerSublabel="Executive Platform Intelligence"
          onCenterClick={() => setActiveTab('manasist')}
          rightLabel="Command Deck"
          onRightClick={() => setActiveTab('command')}
        />
        <CopyrightFooter dark className="mt-auto" onAboutClick={() => onNavigate('/about')} />
      </div>
      <ConfirmModal state={confirmDialog} onClose={() => setConfirmDialog(null)} />
    </div>
  );
}

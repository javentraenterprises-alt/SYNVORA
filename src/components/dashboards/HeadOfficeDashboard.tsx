import { useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Building2,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Fingerprint,
  Globe2,
  GraduationCap,
  LayoutDashboard,
  Megaphone,
  Plus,
  Printer,
  ShieldCheck,
  Sparkles,
  Users,
  Wallet,
} from 'lucide-react';
import networkMeshImg from '../../assets/images/synvora_network_mesh_1797862189968.jpg';
import type { AdmissionRecord, CorrectionRequestRecord, Institution, LeaveRequestRecord, NoticeRecord, Organization, PublicUser } from '../../shared/types';
import { apiGet, apiPatch, apiPost } from '../../utils/api';
import { AIWorkspace } from '../AIWorkspace';
import { PasskeyManager } from '../PasskeyManager';
import {
  CommandBanner,
  EmptyState,
  MetricCard,
  Panel,
  SkeletonGrid,
  StatusIndicator,
} from '../ui/DesignSystem';
import {
  ConstellationEmptyChart,
  HolographicGlobeCore,
  HudArcGauge,
  HudModuleNode,
  HudQuickCommand,
} from '../ui/HolographicHUD';
import { DashboardShell, type NavItem } from './DashboardShell';

interface BranchSummary extends Institution {
  metrics: {
    students: number;
    staff: number;
    attendanceRate: number;
    feeCollected: number;
    feeOutstanding: number;
    avgExamScore: number;
    pendingAdmissions: number;
    pendingLeaves: number;
  };
}

interface HeadOfficeData {
  organization: Organization;
  branches: BranchSummary[];
  totals: {
    branches: number;
    students: number;
    staff: number;
    feeCollected: number;
    feeOutstanding: number;
    pendingAdmissions: number;
    pendingLeaves: number;
  };
  pendingApprovals: {
    admissions: AdmissionRecord[];
    leaves: LeaveRequestRecord[];
    corrections: CorrectionRequestRecord[];
  };
  notices: NoticeRecord[];
  regionalAdmins: Array<{ id: string; name: string; email: string; role: string; tenantId: string | null; department?: string; active: boolean }>;
}

interface Props {
  user: PublicUser;
  darkMode: boolean;
  onToggleDark: () => void;
  onLogout: () => void;
}

export function HeadOfficeDashboard({ user, darkMode, onToggleDark, onLogout }: Props) {
  const [data, setData] = useState<HeadOfficeData | null>(null);
  const [tab, setTab] = useState('overview');
  const [regionFilter, setRegionFilter] = useState('All');
  const [toast, setToast] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [branchForm, setBranchForm] = useState({
    branchName: '',
    region: 'Punjab Region',
    type: 'school' as 'school' | 'college' | 'university',
    city: '',
    address: '',
    adminName: '',
    adminEmail: '',
    phone: '',
  });
  const [noticeForm, setNoticeForm] = useState({
    title: '',
    category: 'announcement' as NoticeRecord['category'],
    body: '',
    targetTenantIds: [] as string[],
  });

  async function load() {
    try {
      const res = await apiGet<HeadOfficeData>('/api/head-office/overview');
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load Head Office overview.');
    }
  }

  useEffect(() => {
    load();
  }, []);

  function notify(msg: string) {
    setToast(msg);
    window.setTimeout(() => setToast(null), 3500);
  }

  async function handleCreateBranch(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      await apiPost('/api/head-office/branches', branchForm);
      setBranchForm({ branchName: '', region: 'Punjab Region', type: 'school', city: '', address: '', adminName: '', adminEmail: '', phone: '' });
      notify('New branch added to organization network.');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not add branch.');
    }
  }

  async function handleNotice(e: React.FormEvent) {
    e.preventDefault();
    try {
      await apiPost('/api/head-office/notices', noticeForm);
      setNoticeForm({ title: '', category: 'announcement', body: '', targetTenantIds: [] });
      notify('Organization notice broadcast sent.');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not send notice.');
    }
  }

  async function handleLeaveDecision(id: string, status: 'approved' | 'rejected') {
    try {
      await apiPatch(`/api/tenant/leaves/${id}`, { status });
      notify(`Leave request ${status}.`);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Action failed.');
    }
  }

  const approvalsCount =
    (data?.pendingApprovals.admissions.length ?? 0) +
    (data?.pendingApprovals.leaves.length ?? 0) +
    (data?.pendingApprovals.corrections.length ?? 0);

  const navItems: NavItem[] = [
    { id: 'overview', label: 'Network Intelligence', icon: LayoutDashboard },
    { id: 'branches', label: 'Regions & Branches', icon: Building2 },
    { id: 'approvals', label: 'Central Approvals', icon: ShieldCheck, badge: approvalsCount },
    { id: 'notices', label: 'Targeted Notices', icon: Megaphone },
    { id: 'admins', label: 'Regional Leadership', icon: Users },
    { id: 'nova', label: 'Nova AI', icon: Sparkles },
    { id: 'security', label: 'Passkeys & Access', icon: Fingerprint },
  ];

  const cardCls = darkMode ? 'hud-panel p-5' : 'syn-panel-light p-5';
  const rowCardCls = darkMode
    ? 'bg-[#070E1C]/88 border-[#1B3656]'
    : 'bg-[#F8FAFD] border-[#D6E0EE]';
  const inputCls = darkMode
    ? 'bg-[#070E1C] border-[#1B3656] text-[#F1F6FF] placeholder:text-[#91A4BD]/55 focus:border-[#00D9FF]'
    : 'bg-white border-[#CBD7E8] text-[#0B1220] placeholder:text-slate-400 focus:border-[#287BFF]';
  const mutedCls = darkMode ? 'text-[#91A4BD]' : 'text-[#4B5C75]';
  const tableHeadCls = darkMode ? 'border-[#1B3656] text-[#91A4BD]' : 'border-[#D6E0EE] text-[#4B5C75]';
  const tableDivideCls = darkMode ? 'divide-[#1B3656]/60' : 'divide-[#E2E8F0]';

  const filteredBranches =
    data?.branches.filter((b) => regionFilter === 'All' || (b.region || b.city) === regionFilter) ?? [];

  const chartData = filteredBranches.map((b) => ({
    name: b.branchName || b.code,
    Collected: b.metrics.feeCollected,
    Outstanding: b.metrics.feeOutstanding,
    Attendance: b.metrics.attendanceRate,
  }));

  const isLoadingData = !data && tab !== 'nova' && tab !== 'security';

  return (
    <DashboardShell
      user={user}
      roleLabel="Head Office Executive"
      brandTitle={data?.organization.name ?? user.organizationName ?? 'Head Office'}
      brandSubtitle="Multi-Branch Network"
      brandAccentClass="bg-gradient-to-br from-[#3478F6] to-[#20C9E8]"
      brandInitials={data?.organization.logoText ?? 'HQ'}
      navItems={navItems}
      activeTab={tab}
      onSelectTab={setTab}
      darkMode={darkMode}
      onToggleDark={onToggleDark}
      onLogout={onLogout}
      headerRight={
        <div className="hidden sm:flex items-center gap-2">
          <a
            href="/api/head-office/reports/export?format=csv"
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[10px] text-xs font-semibold border whitespace-nowrap transition-colors ${
              darkMode ? 'border-[#223552] bg-[#0B152A]/80 text-[#F3F6FC] hover:border-[#20C9E8]/50' : 'border-[#D6E0EE] bg-white text-[#0B1220] hover:bg-slate-50'
            }`}
          >
            <Download className="w-3.5 h-3.5 text-[#20C9E8]" />
            <span>CSV</span>
          </a>
          <a
            href="/api/head-office/reports/export?format=excel"
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[10px] text-xs font-semibold border whitespace-nowrap transition-colors ${
              darkMode ? 'border-[#223552] bg-[#0B152A]/80 text-[#F3F6FC] hover:border-[#20C9E8]/50' : 'border-[#D6E0EE] bg-white text-[#0B1220] hover:bg-slate-50'
            }`}
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-[#25C98A]" />
            <span>Excel</span>
          </a>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-[10px] text-xs font-semibold syn-btn-primary whitespace-nowrap"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Print PDF</span>
          </button>
        </div>
      }
    >
      {toast && (
        <div className="mb-4 px-4 py-2.5 rounded-[12px] bg-[#25C98A]/12 border border-[#25C98A]/35 text-[#7EE8BF] text-xs flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{toast}</span>
        </div>
      )}
      {error && (
        <div className="mb-4 px-4 py-2.5 rounded-[12px] bg-[#F06472]/12 border border-[#F06472]/35 text-[#F8A5AE] text-xs">
          {error}
        </div>
      )}

      {isLoadingData && <SkeletonGrid count={4} dark={darkMode} />}

      {tab === 'overview' && data && (() => {
        const feeDenom = data.totals.feeCollected + data.totals.feeOutstanding;
        const collectionPct = feeDenom > 0 ? Math.round((data.totals.feeCollected / feeDenom) * 100) : 0;
        const avgAtt = filteredBranches.length > 0
          ? Math.round(filteredBranches.reduce((s, b) => s + b.metrics.attendanceRate, 0) / filteredBranches.length)
          : 0;
        const avgExam = filteredBranches.length > 0
          ? Math.round(filteredBranches.reduce((s, b) => s + b.metrics.avgExamScore, 0) / filteredBranches.length)
          : 0;

        return (
          <div className="space-y-5">
            {/* Row 1: Exact 3-Column JARVIS Bento Centerpiece */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
              {/* Left: System Overview Stack */}
              <div className={`lg:col-span-3 p-4 flex flex-col justify-between gap-2.5 ${darkMode ? 'hud-panel' : 'syn-panel-light'}`}>
                <div className={`text-[10px] font-mono uppercase tracking-[0.18em] font-semibold ${darkMode ? 'text-[#00D9FF]' : 'text-[#287BFF]'}`}>
                  Network Overview
                </div>
                {[
                  { label: 'Active Branches', val: `${data.totals.branches}`, sub: `${data.organization.regions.length} regions`, color: '#00D9FF', icon: Building2 },
                  { label: 'Total Students', val: `${data.totals.students}`, sub: `${data.totals.staff} staff`, color: '#287BFF', icon: GraduationCap },
                  { label: 'Fees Collected', val: `PKR ${data.totals.feeCollected.toLocaleString()}`, sub: `PKR ${data.totals.feeOutstanding.toLocaleString()} due`, color: '#1EF0A8', icon: Wallet },
                  { label: 'Pending Queue', val: `${approvalsCount}`, sub: `${data.pendingApprovals.leaves.length} leaves · ${data.pendingApprovals.admissions.length} adm.`, color: approvalsCount > 0 ? '#F5B942' : '#875BFF', icon: ShieldCheck },
                ].map((item) => {
                  const Icon = item.icon;
                  return (
                    <div key={item.label} className={`flex items-center gap-3 p-2.5 rounded-[11px] border ${rowCardCls}`}>
                      <span
                        className="w-8 h-8 rounded-[9px] border flex items-center justify-center shrink-0"
                        style={{ backgroundColor: `${item.color}18`, borderColor: `${item.color}48`, color: item.color }}
                      >
                        <Icon className="w-4 h-4" />
                      </span>
                      <div className="min-w-0">
                        <div className={`text-[10px] font-mono uppercase tracking-wider truncate ${mutedCls}`}>{item.label}</div>
                        <div className="font-display text-sm font-bold tabular-nums truncate">{item.val}</div>
                        <div className={`text-[10px] truncate ${mutedCls}`}>{item.sub}</div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Center: Live Holographic Globe Stage */}
              <div
                className={`lg:col-span-6 p-4 flex flex-col items-center justify-between relative overflow-hidden ${
                  darkMode ? 'synvora-radial-hero hud-frame-quad rounded-[18px]' : 'syn-panel-light'
                }`}
              >
                <div className="w-full flex flex-wrap items-center justify-between gap-2 z-10">
                  <span className={`font-mono text-[10px] uppercase tracking-[0.2em] ${darkMode ? 'text-[#00D9FF]' : 'text-[#287BFF]'}`}>
                    {data.organization.code} · {data.organization.headquartersCity}
                  </span>
                  <div className="flex flex-wrap gap-1">
                    {['All', ...data.organization.regions].slice(0, 4).map((r) => (
                      <button
                        key={r}
                        type="button"
                        onClick={() => setRegionFilter(r)}
                        className={`px-2 py-0.5 rounded-md text-[10px] font-mono border transition-colors ${
                          regionFilter === r
                            ? 'bg-[#00D9FF]/20 border-[#00D9FF]/60 text-[#00D9FF]'
                            : darkMode
                            ? 'border-[#1B3656] text-[#91A4BD] hover:text-white'
                            : 'border-[#D6E0EE] text-[#4B5C75]'
                        }`}
                      >
                        {r === 'All' ? 'ALL' : r.split(' ')[0].toUpperCase()}
                      </button>
                    ))}
                  </div>
                </div>
                <HolographicGlobeCore
                  title={data.organization.logoText || 'HQ'}
                  subtitle="NETWORK CORE"
                  version={`${data.totals.branches} BRANCH(ES)`}
                  size={270}
                />
                <div className="w-full flex items-center justify-between text-[10px] font-mono text-[#91A4BD] z-10">
                  <span>{data.organization.name}</span>
                  <span className="text-[#1EF0A8]">● SYNCED</span>
                </div>
              </div>

              {/* Right: Live Network Feed */}
              <div className={`lg:col-span-3 p-4 flex flex-col ${darkMode ? 'hud-panel' : 'syn-panel-light'}`}>
                <div className="flex items-center justify-between mb-3">
                  <span className={`text-[10px] font-mono uppercase tracking-[0.18em] font-semibold ${darkMode ? 'text-[#00D9FF]' : 'text-[#287BFF]'}`}>
                    Live Feed
                  </span>
                  <StatusIndicator label="Live" tone="green" dark={darkMode} pulse />
                </div>
                <div className="flex-1 space-y-2 overflow-y-auto max-h-[270px] synvora-scroll">
                  {data.notices.length === 0 && approvalsCount === 0 ? (
                    <div className={`p-4 rounded-[11px] border border-dashed text-center text-[11px] ${darkMode ? 'border-[#1B3656] text-[#91A4BD]' : 'border-[#D6E0EE] text-[#4B5C75]'}`}>
                      No recent notices or pending approvals. Network feed updates automatically.
                    </div>
                  ) : (
                    <>
                      {data.pendingApprovals.leaves.slice(0, 3).map((l) => (
                        <div key={l.id} className={`p-2.5 rounded-[10px] border text-[11px] ${rowCardCls}`}>
                          <div className="flex items-center justify-between gap-1 font-semibold">
                            <span className="truncate">{l.staffName}</span>
                            <span className="text-[9px] font-mono text-[#F5B942]">LEAVE</span>
                          </div>
                          <div className={`text-[10px] truncate ${mutedCls}`}>{l.fromDate} → {l.toDate}</div>
                        </div>
                      ))}
                      {data.notices.slice(0, 4).map((n) => (
                        <div key={n.id} className={`p-2.5 rounded-[10px] border text-[11px] ${rowCardCls}`}>
                          <div className="flex items-center justify-between gap-1 font-semibold">
                            <span className="truncate">{n.title}</span>
                            <span className="text-[9px] font-mono text-[#00D9FF] uppercase">{n.category.slice(0, 4)}</span>
                          </div>
                          <div className={`text-[10px] truncate ${mutedCls}`}>{n.body}</div>
                        </div>
                      ))}
                    </>
                  )}
                </div>
              </div>
            </div>

            {/* Row 2: Active Modules + Quick Commands */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
              <div className={`lg:col-span-8 p-4 ${darkMode ? 'hud-panel' : 'syn-panel-light'}`}>
                <div className="flex items-center justify-between mb-3">
                  <span className={`text-[10px] font-mono uppercase tracking-[0.18em] font-semibold ${darkMode ? 'text-[#00D9FF]' : 'text-[#287BFF]'}`}>
                    Active Command Modules
                  </span>
                  <span className={`text-[10px] font-mono ${mutedCls}`}>{navItems.length} Enabled</span>
                </div>
                <div className="grid sm:grid-cols-2 md:grid-cols-3 gap-2.5">
                  <HudModuleNode label="Regions & Branches" statusLabel={`${data.totals.branches} Campuses`} icon={Building2} color="#00D9FF" dark={darkMode} onClick={() => setTab('branches')} />
                  <HudModuleNode label="Central Approvals" statusLabel={`${approvalsCount} Pending`} icon={ShieldCheck} color="#F5B942" dark={darkMode} onClick={() => setTab('approvals')} />
                  <HudModuleNode label="Targeted Notices" statusLabel={`${data.notices.length} Published`} icon={Megaphone} color="#287BFF" dark={darkMode} onClick={() => setTab('notices')} />
                  <HudModuleNode label="Regional Leadership" statusLabel={`${data.regionalAdmins.length} Accounts`} icon={Users} color="#1EF0A8" dark={darkMode} onClick={() => setTab('admins')} />
                  <HudModuleNode label="Nova AI Advisor" statusLabel="Ready · EN/UR" icon={Sparkles} color="#875BFF" dark={darkMode} onClick={() => setTab('nova')} />
                  <HudModuleNode label="Passkeys & Access" statusLabel="WebAuthn" icon={Fingerprint} color="#00D9FF" dark={darkMode} onClick={() => setTab('security')} />
                </div>
              </div>
              <div className={`lg:col-span-4 p-4 flex flex-col justify-between gap-2 ${darkMode ? 'hud-panel' : 'syn-panel-light'}`}>
                <div className={`text-[10px] font-mono uppercase tracking-[0.18em] font-semibold mb-1 ${darkMode ? 'text-[#00D9FF]' : 'text-[#287BFF]'}`}>
                  Quick Commands
                </div>
                <div className="space-y-2 flex-1 flex flex-col justify-center">
                  <HudQuickCommand label="Provision New Branch" icon={Plus} dark={darkMode} onClick={() => setTab('branches')} />
                  <HudQuickCommand label="Open Approvals Queue" icon={ShieldCheck} dark={darkMode} onClick={() => setTab('approvals')} />
                  <HudQuickCommand label="Broadcast Directive" icon={Megaphone} dark={darkMode} onClick={() => setTab('notices')} />
                  <HudQuickCommand label="Query Nova AI" icon={Sparkles} dark={darkMode} onClick={() => setTab('nova')} />
                </div>
              </div>
            </div>

            {/* Row 3: Glowing Arc Gauges + Branch Financial Chart */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
              <div className={`lg:col-span-5 p-5 ${darkMode ? 'hud-panel' : 'syn-panel-light'}`}>
                <div className={`text-[10px] font-mono uppercase tracking-[0.18em] font-semibold mb-4 ${darkMode ? 'text-[#00D9FF]' : 'text-[#287BFF]'}`}>
                  Network Telemetry Monitor
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <HudArcGauge percent={avgAtt} label="Attend." sublabel="Avg across branches" color="#00D9FF" dark={darkMode} size={104} />
                  <HudArcGauge percent={collectionPct} label="Fees" sublabel="Collected ratio" color="#1EF0A8" dark={darkMode} size={104} />
                  <HudArcGauge percent={avgExam} label="Exams" sublabel="Mean score" color="#875BFF" dark={darkMode} size={104} />
                </div>
              </div>

              <div className={`lg:col-span-7 p-5 ${darkMode ? 'hud-panel' : 'syn-panel-light'}`}>
                <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                  <div>
                    <h3 className={`font-display text-xs font-bold uppercase tracking-[0.12em] ${darkMode ? 'text-[#00D9FF]' : 'text-[#0B1220]'}`}>
                      Branch Financial Comparison (PKR)
                    </h3>
                    <p className={`text-[11px] ${mutedCls}`}>Collected vs. outstanding · {regionFilter}</p>
                  </div>
                  <StatusIndicator label={`${filteredBranches.length} Branch(es)`} tone="cyan" dark={darkMode} />
                </div>
                {chartData.length === 0 ? (
                  <ConstellationEmptyChart
                    title="Awaiting branch financial records"
                    description="Provision a campus branch under Regions & Branches to illuminate real collection telemetry."
                    dark={darkMode}
                  />
                ) : (
                  <div className="h-52 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={chartData}>
                        <defs>
                          <linearGradient id="hoCyanGrad" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="#00D9FF" stopOpacity={0.95} />
                            <stop offset="100%" stopColor="#00D9FF" stopOpacity={0.25} />
                          </linearGradient>
                          <linearGradient id="hoBlueGrad" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="#287BFF" stopOpacity={0.95} />
                            <stop offset="100%" stopColor="#287BFF" stopOpacity={0.25} />
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" stroke={darkMode ? '#183254' : '#E2E8F0'} vertical={false} />
                        <XAxis dataKey="name" tick={{ fill: darkMode ? '#91A4BD' : '#4B5C75', fontSize: 11 }} axisLine={{ stroke: darkMode ? '#1B3656' : '#CBD7E8' }} tickLine={false} />
                        <YAxis tickFormatter={(v) => `${Math.round(v / 1000)}k`} tick={{ fill: darkMode ? '#91A4BD' : '#4B5C75', fontSize: 11 }} axisLine={false} tickLine={false} />
                        <Tooltip
                          cursor={{ fill: darkMode ? 'rgba(0,217,255,0.08)' : 'rgba(40,123,255,0.05)' }}
                          formatter={(v: unknown) => `PKR ${Number(v).toLocaleString()}`}
                          contentStyle={{
                            backgroundColor: darkMode ? '#091426' : '#ffffff',
                            borderColor: darkMode ? '#00D9FF' : '#D6E0EE',
                            borderRadius: 10,
                            color: darkMode ? '#F1F6FF' : '#0B1220',
                            fontSize: 12,
                          }}
                        />
                        <Legend wrapperStyle={{ fontSize: 11, paddingTop: 6 }} />
                        <Bar dataKey="Collected" fill="url(#hoCyanGrad)" radius={[5, 5, 0, 0]} />
                        <Bar dataKey="Outstanding" fill="url(#hoBlueGrad)" radius={[5, 5, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </div>
            </div>

          <Panel title="Branch Performance Matrix" subtitle="Live enrollment, attendance, examination, and collection metrics" dark={darkMode}>
            {filteredBranches.length === 0 ? (
              <EmptyState
                title="No branches match the selected filter"
                description="Select All Regions or create a new campus branch to populate the performance matrix."
                dark={darkMode}
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className={`border-b ${tableHeadCls}`}>
                      <th className="py-2.5 pr-4 font-medium">Branch</th>
                      <th className="py-2.5 pr-4 font-medium">Region</th>
                      <th className="py-2.5 pr-4 font-medium">Type</th>
                      <th className="py-2.5 pr-4 text-right font-medium">Students</th>
                      <th className="py-2.5 pr-4 text-right font-medium">Attendance</th>
                      <th className="py-2.5 pr-4 text-right font-medium">Avg Score</th>
                      <th className="py-2.5 text-right font-medium">Fee Collected</th>
                    </tr>
                  </thead>
                  <tbody className={`divide-y ${tableDivideCls}`}>
                    {filteredBranches.map((b) => (
                      <tr key={b.id} className={darkMode ? 'hover:bg-[#11203A]/45' : 'hover:bg-slate-50'}>
                        <td className="py-3 pr-4">
                          <div className="font-semibold">{b.branchName || b.name}</div>
                          <div className="text-[11px] font-mono text-[#20C9E8]">{b.code}</div>
                        </td>
                        <td className="py-3 pr-4">{b.region || b.city}</td>
                        <td className="py-3 pr-4 capitalize">{b.type}</td>
                        <td className="py-3 pr-4 text-right font-mono tabular-nums">{b.metrics.students}</td>
                        <td className="py-3 pr-4 text-right font-mono tabular-nums text-[#20C9E8]">{b.metrics.attendanceRate}%</td>
                        <td className="py-3 pr-4 text-right font-mono tabular-nums">{b.metrics.avgExamScore}%</td>
                        <td className="py-3 text-right font-mono tabular-nums font-semibold text-[#25C98A]">PKR {b.metrics.feeCollected.toLocaleString()}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            </Panel>
          </div>
        );
      })()}

      {tab === 'branches' && data && (
        <div className="space-y-6">
          {data.branches.length === 0 ? (
            <EmptyState
              title="No branch campuses provisioned"
              description="Use the form below to register your first regional branch inside the organization network."
              dark={darkMode}
            />
          ) : (
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
              {data.branches.map((b) => (
                <div key={b.id} className={`${cardCls} ${darkMode ? 'hover:border-[#20C9E8]/45' : 'hover:border-blue-300'} transition-colors`}>
                  <div className="flex items-start justify-between gap-3 mb-3">
                    <div className="min-w-0">
                      <div className="text-[11px] font-mono text-[#20C9E8]">{b.code}</div>
                      <h3 className="font-display text-base font-bold truncate">{b.branchName || b.name}</h3>
                      <div className={`text-xs flex items-center gap-1 mt-0.5 ${mutedCls}`}>
                        <Globe2 className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">{b.region || b.city} · {b.city}</span>
                      </div>
                    </div>
                    <StatusIndicator label={b.status} tone={b.status === 'active' ? 'green' : 'amber'} dark={darkMode} />
                  </div>
                  <div className={`grid grid-cols-3 gap-2 pt-3 border-t text-xs tabular-nums font-mono ${darkMode ? 'border-[#223552]' : 'border-[#E2E8F0]'}`}>
                    <div><div className={`font-sans text-[11px] ${mutedCls}`}>Students</div><div className="font-bold mt-0.5">{b.metrics.students}</div></div>
                    <div><div className={`font-sans text-[11px] ${mutedCls}`}>Staff</div><div className="font-bold mt-0.5">{b.metrics.staff}</div></div>
                    <div><div className={`font-sans text-[11px] ${mutedCls}`}>Att.</div><div className="font-bold mt-0.5 text-[#20C9E8]">{b.metrics.attendanceRate}%</div></div>
                  </div>
                </div>
              ))}
            </div>
          )}

          <Panel title="Provision New Branch Campus" subtitle="Create an isolated institutional tenant linked to your organization" dark={darkMode} hudCorners>
            <form onSubmit={handleCreateBranch} className="space-y-4">
              <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <input required placeholder="Branch Name (e.g., Campus North)" value={branchForm.branchName} onChange={(e) => setBranchForm({ ...branchForm, branchName: e.target.value })} className={`px-3.5 py-2.5 rounded-[10px] border text-xs outline-none ${inputCls}`} />
                <input required placeholder="Region (e.g., Punjab Region)" value={branchForm.region} onChange={(e) => setBranchForm({ ...branchForm, region: e.target.value })} className={`px-3.5 py-2.5 rounded-[10px] border text-xs outline-none ${inputCls}`} />
                <select value={branchForm.type} onChange={(e) => setBranchForm({ ...branchForm, type: e.target.value as 'school' | 'college' | 'university' })} className={`px-3.5 py-2.5 rounded-[10px] border text-xs outline-none ${inputCls}`}>
                  <option value="school">School</option>
                  <option value="college">College</option>
                  <option value="university">University</option>
                </select>
                <input required placeholder="City" value={branchForm.city} onChange={(e) => setBranchForm({ ...branchForm, city: e.target.value })} className={`px-3.5 py-2.5 rounded-[10px] border text-xs outline-none ${inputCls}`} />
                <input required placeholder="Street Address" value={branchForm.address} onChange={(e) => setBranchForm({ ...branchForm, address: e.target.value })} className={`px-3.5 py-2.5 rounded-[10px] border text-xs outline-none ${inputCls}`} />
                <input required placeholder="Branch Admin Name" value={branchForm.adminName} onChange={(e) => setBranchForm({ ...branchForm, adminName: e.target.value })} className={`px-3.5 py-2.5 rounded-[10px] border text-xs outline-none ${inputCls}`} />
                <input required type="email" placeholder="Admin Email" value={branchForm.adminEmail} onChange={(e) => setBranchForm({ ...branchForm, adminEmail: e.target.value })} className={`px-3.5 py-2.5 rounded-[10px] border text-xs outline-none ${inputCls}`} />
                <input required placeholder="Phone" value={branchForm.phone} onChange={(e) => setBranchForm({ ...branchForm, phone: e.target.value })} className={`px-3.5 py-2.5 rounded-[10px] border text-xs outline-none ${inputCls}`} />
              </div>
              <button type="submit" className="inline-flex items-center gap-2 px-5 py-2.5 rounded-[10px] syn-btn-primary text-xs font-semibold">
                <Plus className="w-4 h-4" />
                <span>Create Branch Campus</span>
              </button>
            </form>
          </Panel>
        </div>
      )}

      {tab === 'approvals' && data && (
        <div className="space-y-5">
          <Panel title={`Pending Staff Leave Approvals (${data.pendingApprovals.leaves.length})`} dark={darkMode}>
            {data.pendingApprovals.leaves.length === 0 ? (
              <EmptyState
                title="All leave requests cleared"
                description="No pending staff leave requests require central review across your branches."
                dark={darkMode}
              />
            ) : (
              <div className="space-y-2.5">
                {data.pendingApprovals.leaves.map((l) => (
                  <div key={l.id} className={`p-4 rounded-[12px] border flex flex-wrap items-center justify-between gap-3 ${rowCardCls}`}>
                    <div className="text-xs">
                      <div className="font-bold">{l.staffName} · <span className="uppercase text-[#20C9E8] font-mono">{l.leaveType}</span></div>
                      <div className={`${mutedCls} mt-0.5`}>{l.fromDate} → {l.toDate} · {l.reason}</div>
                    </div>
                    <div className="flex gap-2">
                      <button type="button" onClick={() => handleLeaveDecision(l.id, 'approved')} className="px-3.5 py-1.5 rounded-[8px] bg-[#25C98A] text-[#050914] text-xs font-semibold hover:bg-[#1fb67c]">Approve</button>
                      <button type="button" onClick={() => handleLeaveDecision(l.id, 'rejected')} className="px-3.5 py-1.5 rounded-[8px] bg-[#F06472]/18 border border-[#F06472]/40 text-[#F8A5AE] text-xs font-semibold hover:bg-[#F06472]/30">Reject</button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Panel>

          <Panel title={`Admissions Pipeline (${data.pendingApprovals.admissions.length})`} dark={darkMode}>
            {data.pendingApprovals.admissions.length === 0 ? (
              <EmptyState
                title="No pending admissions"
                description="Incoming admission applications awaiting head-office visibility will appear here."
                dark={darkMode}
              />
            ) : (
              <div className="space-y-2.5">
                {data.pendingApprovals.admissions.map((a) => (
                  <div key={a.id} className={`p-4 rounded-[12px] border text-xs ${rowCardCls}`}>
                    <div className="font-bold">{a.applicantName} — {a.targetProgram}</div>
                    <div className={`${mutedCls} mt-0.5`}>Guardian: {a.guardianName} · Status: <span className="capitalize">{a.status}</span> · Ref: <span className="font-mono text-[#20C9E8]">{a.applicationNo}</span></div>
                  </div>
                ))}
              </div>
            )}
          </Panel>
        </div>
      )}

      {tab === 'notices' && data && (
        <div className="grid lg:grid-cols-2 gap-6">
          <Panel title="Broadcast Organization Notice" subtitle="Send targeted directives to selected campuses or all branches" dark={darkMode} hudCorners>
            <form onSubmit={handleNotice} className="space-y-4">
              <input required placeholder="Notice Title" value={noticeForm.title} onChange={(e) => setNoticeForm({ ...noticeForm, title: e.target.value })} className={`w-full px-3.5 py-2.5 rounded-[10px] border text-xs outline-none ${inputCls}`} />
              <select value={noticeForm.category} onChange={(e) => setNoticeForm({ ...noticeForm, category: e.target.value as NoticeRecord['category'] })} className={`w-full px-3.5 py-2.5 rounded-[10px] border text-xs outline-none ${inputCls}`}>
                <option value="announcement">Announcement</option>
                <option value="academic">Academic</option>
                <option value="finance">Finance</option>
                <option value="urgent">Urgent</option>
              </select>
              <div>
                <div className={`text-[11px] mb-1.5 ${mutedCls}`}>Target Branches (leave empty for ALL branches)</div>
                <div className="flex flex-wrap gap-2">
                  {data.branches.map((b) => {
                    const selected = noticeForm.targetTenantIds.includes(b.id);
                    return (
                      <button
                        key={b.id}
                        type="button"
                        onClick={() =>
                          setNoticeForm((f) => ({
                            ...f,
                            targetTenantIds: selected ? f.targetTenantIds.filter((id) => id !== b.id) : [...f.targetTenantIds, b.id],
                          }))
                        }
                        className={`px-2.5 py-1 rounded-[8px] text-[11px] border transition-colors ${
                          selected
                            ? 'bg-[#20C9E8] text-[#050914] border-[#20C9E8] font-bold'
                            : darkMode
                            ? 'border-[#223552] text-[#9FB0C9] hover:text-white'
                            : 'border-[#CBD7E8] text-[#4B5C75]'
                        }`}
                      >
                        {b.branchName || b.name}
                      </button>
                    );
                  })}
                </div>
              </div>
              <textarea required rows={4} placeholder="Write the official Head Office directive…" value={noticeForm.body} onChange={(e) => setNoticeForm({ ...noticeForm, body: e.target.value })} className={`w-full px-3.5 py-2.5 rounded-[10px] border text-xs outline-none ${inputCls}`} />
              <button type="submit" className="px-5 py-2.5 rounded-[10px] syn-btn-primary text-xs font-semibold">
                Publish Notice
              </button>
            </form>
          </Panel>

          <Panel title="Recent Network Notices" dark={darkMode}>
            {data.notices.length === 0 ? (
              <EmptyState
                title="No notices broadcast yet"
                description="Official organization announcements will appear here once published."
                dark={darkMode}
              />
            ) : (
              <div className="space-y-3">
                {data.notices.map((n) => (
                  <div key={n.id} className={`p-4 rounded-[12px] border text-xs ${rowCardCls}`}>
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="font-bold">{n.title}</span>
                      <StatusIndicator label={n.category} tone={n.category === 'urgent' ? 'red' : 'cyan'} dark={darkMode} />
                    </div>
                    <p className={mutedCls}>{n.body}</p>
                    <div className={`text-[10px] font-mono mt-2 ${mutedCls}`}>By {n.postedBy} · {new Date(n.postedAt).toLocaleDateString()}</div>
                  </div>
                ))}
              </div>
            )}
          </Panel>
        </div>
      )}

      {tab === 'admins' && data && (
        <Panel title="Regional & Branch Leadership Directory" dark={darkMode}>
          {data.regionalAdmins.length === 0 ? (
            <EmptyState
              title="No regional administrators found"
              description="Administrators assigned to branch campuses will appear in this directory."
              dark={darkMode}
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className={`border-b ${tableHeadCls}`}>
                    <th className="py-2.5 pr-4 font-medium">Name</th>
                    <th className="py-2.5 pr-4 font-medium">Role</th>
                    <th className="py-2.5 pr-4 font-medium">Department</th>
                    <th className="py-2.5 pr-4 font-medium">Email</th>
                    <th className="py-2.5 font-medium">Status</th>
                  </tr>
                </thead>
                <tbody className={`divide-y ${tableDivideCls}`}>
                  {data.regionalAdmins.map((a) => (
                    <tr key={a.id} className={darkMode ? 'hover:bg-[#11203A]/45' : 'hover:bg-slate-50'}>
                      <td className="py-2.5 pr-4 font-semibold">{a.name}</td>
                      <td className="py-2.5 pr-4">{a.role}</td>
                      <td className="py-2.5 pr-4">{a.department || '—'}</td>
                      <td className="py-2.5 pr-4 font-mono text-[11px]">{a.email}</td>
                      <td className="py-2.5">
                        <StatusIndicator label={a.active ? 'Active' : 'Disabled'} tone={a.active ? 'green' : 'red'} dark={darkMode} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Panel>
      )}

      {tab === 'nova' && (
        <AIWorkspace
          assistant="nova"
          dark={darkMode}
          title="Nova AI — Head Office Network Advisor"
          suggestions={[
            'Compare all branches by enrollment, attendance, and fee collection in a Markdown table.',
            'Summarize pending fee balances across the organization.',
            'Draft a Q1 academic quality checklist for regional principals.',
          ]}
        />
      )}

      {tab === 'security' && <PasskeyManager dark={darkMode} />}
    </DashboardShell>
  );
}

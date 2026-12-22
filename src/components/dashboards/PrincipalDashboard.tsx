import { useEffect, useState } from 'react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import {
  CheckCircle2,
  ClipboardCheck,
  Fingerprint,
  GraduationCap,
  LayoutDashboard,
  Megaphone,
  MessageSquare,
  ShieldAlert,
  Sparkles,
  Users,
  Wallet,
} from 'lucide-react';
import networkMeshImg from '../../assets/images/synvora_network_mesh_1797862189968.jpg';
import { calculateAttendanceRate, calculateFeeBalance } from '../../shared/rules';
import type {
  AdmissionRecord,
  AttendanceRecord,
  DisciplineRecord,
  ExamRecord,
  FeeChallan,
  Institution,
  LeaveRequestRecord,
  NoticeRecord,
  PublicUser,
  StaffRecord,
  StudentRecord,
} from '../../shared/types';
import { apiGet, apiPatch, apiPost } from '../../utils/api';
import { AIWorkspace } from '../AIWorkspace';
import { MessagingWorkspace } from '../MessagingWorkspace';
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

interface TenantBundle {
  institution: Institution;
  students: StudentRecord[];
  staff: StaffRecord[];
  admissions: AdmissionRecord[];
  attendance: AttendanceRecord[];
  exams: ExamRecord[];
  fees: FeeChallan[];
  leaves: LeaveRequestRecord[];
  discipline: DisciplineRecord[];
  notices: NoticeRecord[];
}

interface Props {
  user: PublicUser;
  darkMode: boolean;
  onToggleDark: () => void;
  onLogout: () => void;
}

export function PrincipalDashboard({ user, darkMode, onToggleDark, onLogout }: Props) {
  const [data, setData] = useState<TenantBundle | null>(null);
  const [tab, setTab] = useState('overview');
  const [toast, setToast] = useState<string | null>(null);
  const [notice, setNotice] = useState({ title: '', category: 'academic' as NoticeRecord['category'], audience: 'all' as NoticeRecord['audience'], body: '' });

  async function load() {
    const res = await apiGet<TenantBundle>('/api/tenant/dashboard');
    setData(res);
  }

  useEffect(() => {
    load().catch(() => undefined);
  }, []);

  function notify(msg: string) {
    setToast(msg);
    window.setTimeout(() => setToast(null), 3000);
  }

  async function decideLeave(id: string, status: 'approved' | 'rejected') {
    await apiPatch(`/api/tenant/leaves/${id}`, { status });
    notify(`Staff leave ${status}.`);
    await load();
  }

  async function decideAdmission(id: string, status: 'approved' | 'rejected') {
    await apiPatch(`/api/tenant/admissions/${id}`, { status });
    notify(`Admission application ${status}.`);
    await load();
  }

  async function postNotice(e: React.FormEvent) {
    e.preventDefault();
    await apiPost('/api/tenant/notices', notice);
    setNotice({ title: '', category: 'academic', audience: 'all', body: '' });
    notify('Institutional notice published.');
    await load();
  }

  const pendingLeaves = data?.leaves.filter((l) => l.status === 'pending') ?? [];
  const pendingAdmissions = data?.admissions.filter((a) => a.status === 'pending' || a.status === 'under_review') ?? [];

  const navItems: NavItem[] = [
    { id: 'overview', label: 'Executive Summary', icon: LayoutDashboard },
    { id: 'approvals', label: 'Leaves & Admissions', icon: ClipboardCheck, badge: pendingLeaves.length + pendingAdmissions.length },
    { id: 'academics', label: 'Exams & Finance', icon: Wallet },
    { id: 'conduct', label: 'Student Issues & Merit', icon: ShieldAlert },
    { id: 'messages', label: 'Parent–Teacher Oversight', icon: MessageSquare },
    { id: 'notices', label: 'Notices', icon: Megaphone },
    { id: 'nova', label: 'Nova AI', icon: Sparkles },
    { id: 'security', label: 'Passkeys', icon: Fingerprint },
  ];

  const rowCardCls = darkMode ? 'bg-[#070E1C]/88 border-[#1B3656]' : 'bg-[#F8FAFD] border-[#D6E0EE]';
  const inputCls = darkMode
    ? 'bg-[#070E1C] border-[#1B3656] text-[#F1F6FF] placeholder:text-[#91A4BD]/55 focus:border-[#00D9FF]'
    : 'bg-white border-[#CBD7E8] text-[#0B1220] focus:border-[#287BFF]';
  const mutedCls = darkMode ? 'text-[#91A4BD]' : 'text-[#4B5C75]';
  const tableHeadCls = darkMode ? 'border-[#1B3656] text-[#91A4BD]' : 'border-[#D6E0EE] text-[#4B5C75]';
  const tableDivideCls = darkMode ? 'divide-[#1B3656]/60' : 'divide-[#E2E8F0]';

  const attRate = calculateAttendanceRate((data?.attendance ?? []).filter((a) => a.entityType === 'student').map((a) => a.status));
  const collected = (data?.fees ?? []).reduce((s, f) => s + f.paidAmount, 0);
  const outstanding = (data?.fees ?? []).reduce((s, f) => s + calculateFeeBalance(f), 0);
  const examChart = (data?.exams ?? []).map((e) => ({ name: `${e.studentName.split(' ')[0]} · ${e.subject.slice(0, 4)}`, Score: e.maxScore ? Math.round((e.score / e.maxScore) * 100) : 0 }));
  const isLoadingData = !data && tab !== 'nova' && tab !== 'messages' && tab !== 'security';

  return (
    <DashboardShell
      user={user}
      roleLabel="Principal Office"
      brandTitle={data?.institution?.name ?? user.institutionName ?? 'Institution'}
      brandSubtitle="Executive Leadership"
      brandAccentClass="bg-gradient-to-br from-[#3478F6] to-[#8766F5]"
      brandInitials={data?.institution?.logoText ?? 'PR'}
      navItems={navItems}
      activeTab={tab}
      onSelectTab={setTab}
      darkMode={darkMode}
      onToggleDark={onToggleDark}
      onLogout={onLogout}
    >
      {toast && (
        <div className="mb-4 px-4 py-2.5 rounded-[12px] bg-[#25C98A]/12 border border-[#25C98A]/35 text-[#7EE8BF] text-xs flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{toast}</span>
        </div>
      )}

      {isLoadingData && <SkeletonGrid count={4} dark={darkMode} />}

      {tab === 'overview' && data && (() => {
        const feePct = collected + outstanding > 0 ? Math.round((collected / (collected + outstanding)) * 100) : 0;
        const examAvg = examChart.length > 0 ? Math.round(examChart.reduce((s, e) => s + e.Score, 0) / examChart.length) : 0;

        return (
          <div className="space-y-5">
            {/* Row 1: 3-Column JARVIS Bento Overview */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
              <div className={`lg:col-span-3 p-4 flex flex-col justify-between gap-2.5 ${darkMode ? 'hud-panel' : 'syn-panel-light'}`}>
                <div className={`text-[10px] font-mono uppercase tracking-[0.18em] font-semibold ${darkMode ? 'text-[#00D9FF]' : 'text-[#287BFF]'}`}>
                  Executive Overview
                </div>
                {[
                  { label: 'Students', val: data.students.length, sub: `${pendingAdmissions.length} adm. review`, color: '#00D9FF', icon: GraduationCap },
                  { label: 'Faculty & Staff', val: data.staff.length, sub: `${pendingLeaves.length} leave req.`, color: '#875BFF', icon: Users },
                  { label: 'Attendance', val: `${attRate}%`, sub: 'Student average', color: '#1EF0A8', icon: ClipboardCheck },
                  { label: 'Fees Collected', val: `PKR ${collected.toLocaleString()}`, sub: `PKR ${outstanding.toLocaleString()} due`, color: '#287BFF', icon: Wallet },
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

              <div className={`lg:col-span-6 p-4 flex flex-col items-center justify-between relative overflow-hidden ${darkMode ? 'synvora-radial-hero hud-frame-quad rounded-[18px]' : 'syn-panel-light'}`}>
                <div className="w-full flex items-center justify-between text-[10px] font-mono uppercase tracking-[0.18em]">
                  <span className={darkMode ? 'text-[#00D9FF]' : 'text-[#287BFF]'}>Principal Command</span>
                  <span className={mutedCls}>AY {data.institution?.academicYear ?? '—'}</span>
                </div>
                <HolographicGlobeCore
                  title={data.institution?.logoText || 'PR'}
                  subtitle="CAMPUS CORE"
                  version={`${pendingLeaves.length + pendingAdmissions.length} PENDING`}
                  size={265}
                />
                <div className="w-full flex items-center justify-between text-[10px] font-mono text-[#91A4BD]">
                  <span className="truncate">{data.institution?.name ?? 'Institution'}</span>
                  <span className="text-[#1EF0A8] shrink-0">● ACTIVE</span>
                </div>
              </div>

              <div className={`lg:col-span-3 p-4 flex flex-col ${darkMode ? 'hud-panel' : 'syn-panel-light'}`}>
                <div className="flex items-center justify-between mb-3">
                  <span className={`text-[10px] font-mono uppercase tracking-[0.18em] font-semibold ${darkMode ? 'text-[#00D9FF]' : 'text-[#287BFF]'}`}>Action Queue</span>
                  <StatusIndicator label={`${pendingLeaves.length + pendingAdmissions.length} Open`} tone={pendingLeaves.length + pendingAdmissions.length > 0 ? 'amber' : 'green'} dark={darkMode} />
                </div>
                <div className="flex-1 space-y-2 overflow-y-auto max-h-[260px] synvora-scroll">
                  {pendingLeaves.length === 0 && pendingAdmissions.length === 0 && data.notices.length === 0 ? (
                    <div className={`p-4 rounded-[11px] border border-dashed text-center text-[11px] ${darkMode ? 'border-[#1B3656] text-[#91A4BD]' : 'border-[#D6E0EE] text-[#4B5C75]'}`}>
                      No pending decisions. Approvals and notices stream here.
                    </div>
                  ) : (
                    <>
                      {pendingLeaves.slice(0, 3).map((l) => (
                        <div key={l.id} className={`p-2.5 rounded-[10px] border text-[11px] ${rowCardCls}`}>
                          <div className="font-semibold truncate">{l.staffName}</div>
                          <div className={`text-[10px] ${mutedCls}`}>{l.leaveType} · {l.fromDate}</div>
                        </div>
                      ))}
                      {pendingAdmissions.slice(0, 2).map((a) => (
                        <div key={a.id} className={`p-2.5 rounded-[10px] border text-[11px] ${rowCardCls}`}>
                          <div className="font-semibold truncate">{a.applicantName}</div>
                          <div className={`text-[10px] ${mutedCls}`}>{a.targetProgram}</div>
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
                <div className={`text-[10px] font-mono uppercase tracking-[0.18em] font-semibold mb-3 ${darkMode ? 'text-[#00D9FF]' : 'text-[#287BFF]'}`}>Leadership Modules</div>
                <div className="grid sm:grid-cols-2 md:grid-cols-3 gap-2.5">
                  <HudModuleNode label="Leaves & Admissions" statusLabel={`${pendingLeaves.length + pendingAdmissions.length} Pending`} icon={ClipboardCheck} color="#F5B942" dark={darkMode} onClick={() => setTab('approvals')} />
                  <HudModuleNode label="Exams & Finance" statusLabel={`${data.exams.length} Results`} icon={Wallet} color="#1EF0A8" dark={darkMode} onClick={() => setTab('academics')} />
                  <HudModuleNode label="Issues & Merit" statusLabel={`${data.discipline.length} Entries`} icon={ShieldAlert} color="#00D9FF" dark={darkMode} onClick={() => setTab('conduct')} />
                  <HudModuleNode label="Parent Oversight" statusLabel="Supervised" icon={MessageSquare} color="#287BFF" dark={darkMode} onClick={() => setTab('messages')} />
                  <HudModuleNode label="Official Notices" statusLabel={`${data.notices.length} Posted`} icon={Megaphone} color="#00D9FF" dark={darkMode} onClick={() => setTab('notices')} />
                  <HudModuleNode label="Nova AI" statusLabel="Ready · EN/UR" icon={Sparkles} color="#875BFF" dark={darkMode} onClick={() => setTab('nova')} />
                </div>
              </div>
              <div className={`lg:col-span-4 p-4 flex flex-col justify-between gap-2 ${darkMode ? 'hud-panel' : 'syn-panel-light'}`}>
                <div className={`text-[10px] font-mono uppercase tracking-[0.18em] font-semibold ${darkMode ? 'text-[#00D9FF]' : 'text-[#287BFF]'}`}>Quick Commands</div>
                <HudQuickCommand label="Review Approvals" icon={ClipboardCheck} dark={darkMode} onClick={() => setTab('approvals')} />
                <HudQuickCommand label="Publish Notice" icon={Megaphone} dark={darkMode} onClick={() => setTab('notices')} />
                <HudQuickCommand label="Inspect Exams & Fees" icon={Wallet} dark={darkMode} onClick={() => setTab('academics')} />
                <HudQuickCommand label="Ask Nova AI" icon={Sparkles} dark={darkMode} onClick={() => setTab('nova')} />
              </div>
            </div>

            {/* Row 3: Gauges + Exam Performance Chart */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
              <div className={`lg:col-span-5 p-5 ${darkMode ? 'hud-panel' : 'syn-panel-light'}`}>
                <div className={`text-[10px] font-mono uppercase tracking-[0.18em] font-semibold mb-4 ${darkMode ? 'text-[#00D9FF]' : 'text-[#287BFF]'}`}>Campus Monitor</div>
                <div className="grid grid-cols-3 gap-2">
                  <HudArcGauge percent={attRate} label="Attend." sublabel="Student avg" color="#00D9FF" dark={darkMode} size={102} />
                  <HudArcGauge percent={feePct} label="Fees" sublabel="Collected" color="#1EF0A8" dark={darkMode} size={102} />
                  <HudArcGauge percent={examAvg} label="Exams" sublabel="Mean score" color="#875BFF" dark={darkMode} size={102} />
                </div>
              </div>
              <div className={`lg:col-span-7 p-5 ${darkMode ? 'hud-panel' : 'syn-panel-light'}`}>
                <div className={`text-[10px] font-mono uppercase tracking-[0.18em] font-semibold mb-3 ${darkMode ? 'text-[#00D9FF]' : 'text-[#287BFF]'}`}>
                  Recent Exam Performance (%)
                </div>
                {examChart.length === 0 ? (
                  <ConstellationEmptyChart
                    title="No examination records yet"
                    description="Once faculty submit exam marks, glowing performance telemetry renders automatically."
                    dark={darkMode}
                  />
                ) : (
                  <div className="h-52">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={examChart}>
                        <defs>
                          <linearGradient id="prCyanGrad" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="#00D9FF" stopOpacity={0.95} />
                            <stop offset="100%" stopColor="#287BFF" stopOpacity={0.28} />
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" stroke={darkMode ? '#183254' : '#E2E8F0'} vertical={false} />
                        <XAxis dataKey="name" tick={{ fill: darkMode ? '#91A4BD' : '#4B5C75', fontSize: 11 }} axisLine={{ stroke: darkMode ? '#1B3656' : '#CBD7E8' }} tickLine={false} />
                        <YAxis domain={[0, 100]} tick={{ fill: darkMode ? '#91A4BD' : '#4B5C75', fontSize: 11 }} axisLine={false} tickLine={false} />
                        <Tooltip
                          cursor={{ fill: darkMode ? 'rgba(0,217,255,0.08)' : 'rgba(40,123,255,0.05)' }}
                          contentStyle={{ backgroundColor: darkMode ? '#091426' : '#ffffff', borderColor: darkMode ? '#00D9FF' : '#D6E0EE', borderRadius: 10, color: darkMode ? '#F1F6FF' : '#0B1220', fontSize: 12 }}
                        />
                        <Bar dataKey="Score" fill="url(#prCyanGrad)" radius={[5, 5, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </div>
            </div>
          </div>
        );
      })()}

      {tab === 'approvals' && data && (
        <div className="space-y-6">
          <Panel title="Staff Leave Approvals" dark={darkMode}>
            {data.leaves.length === 0 ? (
              <EmptyState title="No leave requests" description="Submitted faculty leave requests will appear here for approval." dark={darkMode} />
            ) : (
              <div className="space-y-3">
                {data.leaves.map((l) => (
                  <div key={l.id} className={`p-4 rounded-[12px] border flex flex-wrap items-center justify-between gap-3 text-xs ${rowCardCls}`}>
                    <div>
                      <div className="font-bold">{l.staffName} · {l.department} · <span className="uppercase font-mono text-[#20C9E8]">{l.leaveType}</span></div>
                      <div className={`${mutedCls} mt-0.5`}>{l.fromDate} → {l.toDate} · {l.reason}</div>
                    </div>
                    {l.status === 'pending' ? (
                      <div className="flex gap-2">
                        <button type="button" onClick={() => decideLeave(l.id, 'approved')} className="px-3.5 py-1.5 rounded-[8px] bg-[#25C98A] text-[#050914] font-semibold">Approve</button>
                        <button type="button" onClick={() => decideLeave(l.id, 'rejected')} className="px-3.5 py-1.5 rounded-[8px] bg-[#F06472]/18 border border-[#F06472]/40 text-[#F8A5AE] font-semibold">Reject</button>
                      </div>
                    ) : (
                      <StatusIndicator label={l.status} tone={l.status === 'approved' ? 'green' : 'red'} dark={darkMode} />
                    )}
                  </div>
                ))}
              </div>
            )}
          </Panel>

          <Panel title="Admissions Review" dark={darkMode}>
            {data.admissions.length === 0 ? (
              <EmptyState title="No admission applications" description="Prospective student applications will appear here for decision." dark={darkMode} />
            ) : (
              <div className="space-y-3">
                {data.admissions.map((a) => (
                  <div key={a.id} className={`p-4 rounded-[12px] border flex flex-wrap items-center justify-between gap-3 text-xs ${rowCardCls}`}>
                    <div>
                      <div className="font-bold">{a.applicantName} → {a.targetProgram}</div>
                      <div className={`${mutedCls} mt-0.5`}>Ref <span className="font-mono text-[#20C9E8]">{a.applicationNo}</span> · Previous: {a.previousSchool}</div>
                    </div>
                    {a.status === 'pending' || a.status === 'under_review' ? (
                      <div className="flex gap-2">
                        <button type="button" onClick={() => decideAdmission(a.id, 'approved')} className="px-3.5 py-1.5 rounded-[8px] bg-[#25C98A] text-[#050914] font-semibold">Approve</button>
                        <button type="button" onClick={() => decideAdmission(a.id, 'rejected')} className="px-3.5 py-1.5 rounded-[8px] bg-[#F06472]/18 border border-[#F06472]/40 text-[#F8A5AE] font-semibold">Reject</button>
                      </div>
                    ) : (
                      <StatusIndicator label={a.status} tone="cyan" dark={darkMode} />
                    )}
                  </div>
                ))}
              </div>
            )}
          </Panel>
        </div>
      )}

      {tab === 'academics' && data && (
        <div className="grid lg:grid-cols-2 gap-5">
          <Panel title="Exam Result Registry" dark={darkMode}>
            {data.exams.length === 0 ? (
              <EmptyState title="No exam results recorded" description="Student assessment scores will appear in this registry." dark={darkMode} />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className={`border-b ${tableHeadCls}`}>
                      <th className="py-2 pr-3 font-medium">Student</th><th className="py-2 pr-3 font-medium">Subject</th><th className="py-2 text-right font-medium">Score</th><th className="py-2 text-right font-medium">Grade</th>
                    </tr>
                  </thead>
                  <tbody className={`divide-y ${tableDivideCls}`}>
                    {data.exams.map((e) => (
                      <tr key={e.id}>
                        <td className="py-2.5 pr-3 font-medium">{e.studentName}</td>
                        <td className="py-2.5 pr-3">{e.subject}</td>
                        <td className="py-2.5 text-right font-mono tabular-nums">{e.score}/{e.maxScore}</td>
                        <td className="py-2.5 text-right font-mono font-bold text-[#20C9E8]">{e.grade}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Panel>
          <Panel title="Fee Summary" dark={darkMode}>
            {data.fees.length === 0 ? (
              <EmptyState title="No fee challans issued" description="Issued tuition and institutional fee challans will populate here." dark={darkMode} />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className={`border-b ${tableHeadCls}`}>
                      <th className="py-2 pr-3 font-medium">Student</th><th className="py-2 pr-3 font-medium">Challan</th><th className="py-2 text-right font-medium">Paid</th><th className="py-2 text-right font-medium">Balance</th>
                    </tr>
                  </thead>
                  <tbody className={`divide-y ${tableDivideCls}`}>
                    {data.fees.map((f) => (
                      <tr key={f.id}>
                        <td className="py-2.5 pr-3 font-medium">{f.studentName}</td>
                        <td className="py-2.5 pr-3 font-mono text-[11px]">{f.challanNo}</td>
                        <td className="py-2.5 text-right font-mono tabular-nums text-[#25C98A]">{f.paidAmount.toLocaleString()}</td>
                        <td className="py-2.5 text-right font-mono tabular-nums">{calculateFeeBalance(f).toLocaleString()}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Panel>
        </div>
      )}

      {tab === 'conduct' && data && (
        <Panel title="Student Issues & Commendations" dark={darkMode}>
          {data.discipline.length === 0 ? (
            <EmptyState title="No conduct entries logged" description="Student commendations and discipline records will appear here." dark={darkMode} />
          ) : (
            <div className="space-y-3">
              {data.discipline.map((d) => (
                <div key={d.id} className={`p-4 rounded-[12px] border text-xs ${rowCardCls}`}>
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="font-bold">{d.studentName} · {d.classOrProgram}</span>
                    <StatusIndicator label={`${d.category} (${d.severity})`} tone={d.severity === 'positive' ? 'green' : 'amber'} dark={darkMode} />
                  </div>
                  <p className={mutedCls}>{d.summary}</p>
                  <div className={`text-[11px] font-mono mt-1.5 ${mutedCls}`}>Action: {d.actionTaken} · Reported by {d.reportedBy} ({d.date})</div>
                </div>
              ))}
            </div>
          )}
        </Panel>
      )}

      {tab === 'messages' && <MessagingWorkspace user={user} dark={darkMode} />}

      {tab === 'notices' && data && (
        <div className="grid lg:grid-cols-2 gap-5">
          <Panel title="Issue Official Notice" dark={darkMode} hudCorners>
            <form onSubmit={postNotice} className="space-y-3">
              <input required placeholder="Title" value={notice.title} onChange={(e) => setNotice({ ...notice, title: e.target.value })} className={`w-full px-3.5 py-2.5 rounded-[10px] border text-xs outline-none ${inputCls}`} />
              <div className="grid grid-cols-2 gap-3">
                <select value={notice.category} onChange={(e) => setNotice({ ...notice, category: e.target.value as NoticeRecord['category'] })} className={`px-3.5 py-2.5 rounded-[10px] border text-xs outline-none ${inputCls}`}>
                  <option value="academic">Academic</option><option value="announcement">Announcement</option><option value="urgent">Urgent</option><option value="finance">Finance</option>
                </select>
                <select value={notice.audience} onChange={(e) => setNotice({ ...notice, audience: e.target.value as NoticeRecord['audience'] })} className={`px-3.5 py-2.5 rounded-[10px] border text-xs outline-none ${inputCls}`}>
                  <option value="all">All</option><option value="parents">Parents</option><option value="staff">Staff</option><option value="students">Students</option>
                </select>
              </div>
              <textarea required rows={4} placeholder="Message…" value={notice.body} onChange={(e) => setNotice({ ...notice, body: e.target.value })} className={`w-full px-3.5 py-2.5 rounded-[10px] border text-xs outline-none ${inputCls}`} />
              <button type="submit" className="px-5 py-2.5 rounded-[10px] syn-btn-primary text-xs font-semibold">Publish Notice</button>
            </form>
          </Panel>
          <Panel title="Published Notices" dark={darkMode}>
            {data.notices.length === 0 ? (
              <EmptyState title="No notices published" description="Announcements published from the Principal Office appear here." dark={darkMode} />
            ) : (
              <div className="space-y-3">
                {data.notices.map((n) => (
                  <div key={n.id} className={`p-3.5 rounded-[12px] border text-xs ${rowCardCls}`}>
                    <div className="font-bold">{n.title}</div>
                    <p className={`${mutedCls} mt-1`}>{n.body}</p>
                  </div>
                ))}
              </div>
            )}
          </Panel>
        </div>
      )}

      {tab === 'nova' && <AIWorkspace assistant="nova" dark={darkMode} />}
      {tab === 'security' && <PasskeyManager dark={darkMode} />}
    </DashboardShell>
  );
}

import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  ClipboardList,
  Fingerprint,
  GraduationCap,
  LayoutDashboard,
  MessageSquare,
  ShieldAlert,
  Sparkles,
  Users,
} from 'lucide-react';
import networkMeshImg from '../../assets/images/synvora_network_mesh_1797862189968.jpg';
import { calculateAttendanceRate, type TimetableConflict } from '../../shared/rules';
import type {
  AttendanceRecord,
  DisciplineRecord,
  Institution,
  LeaveRequestRecord,
  PublicUser,
  StaffRecord,
  StudentRecord,
  TimetableEntry,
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
  HolographicGlobeCore,
  HudArcGauge,
  HudModuleNode,
  HudQuickCommand,
} from '../ui/HolographicHUD';
import { DashboardShell, type NavItem } from './DashboardShell';

interface Bundle {
  institution: Institution;
  students: StudentRecord[];
  staff: StaffRecord[];
  attendance: AttendanceRecord[];
  timetables: TimetableEntry[];
  conflicts: TimetableConflict[];
  discipline: DisciplineRecord[];
  leaves: LeaveRequestRecord[];
}

interface Props {
  user: PublicUser;
  darkMode: boolean;
  onToggleDark: () => void;
  onLogout: () => void;
}

export function VicePrincipalDashboard({ user, darkMode, onToggleDark, onLogout }: Props) {
  const [data, setData] = useState<Bundle | null>(null);
  const [tab, setTab] = useState('ops');
  const [toast, setToast] = useState<string | null>(null);
  const [slot, setSlot] = useState({ day: 'Thu' as TimetableEntry['day'], period: '08:30–09:15', classOrProgram: '', subject: '', teacher: '', room: '' });
  const [discForm, setDiscForm] = useState({ studentId: '', category: 'conduct' as DisciplineRecord['category'], severity: 'low' as DisciplineRecord['severity'], summary: '', actionTaken: '' });

  async function load() {
    const res = await apiGet<Bundle>('/api/tenant/dashboard');
    setData(res);
    if (res.students.length > 0) {
      setDiscForm((f) => ({ ...f, studentId: f.studentId || res.students[0].id }));
    }
  }

  useEffect(() => {
    load().catch(() => undefined);
  }, []);

  function notify(msg: string) {
    setToast(msg);
    window.setTimeout(() => setToast(null), 3000);
  }

  async function addTimetable(e: React.FormEvent) {
    e.preventDefault();
    await apiPost('/api/tenant/timetables', slot);
    setSlot((s) => ({ ...s, subject: '' }));
    notify('Timetable entry saved & checked for conflicts.');
    await load();
  }

  async function addDiscipline(e: React.FormEvent) {
    e.preventDefault();
    const stu = data?.students.find((s) => s.id === discForm.studentId);
    if (!stu) return;
    await apiPost('/api/tenant/discipline', {
      studentId: stu.id,
      studentName: stu.name,
      classOrProgram: stu.classOrProgram,
      category: discForm.category,
      severity: discForm.severity,
      summary: discForm.summary,
      actionTaken: discForm.actionTaken,
    });
    setDiscForm((f) => ({ ...f, summary: '', actionTaken: '' }));
    notify('Conduct record logged.');
    await load();
  }

  async function handleLeave(id: string, status: 'approved' | 'rejected') {
    await apiPatch(`/api/tenant/leaves/${id}`, { status });
    notify(`Leave request ${status}.`);
    await load();
  }

  const navItems: NavItem[] = [
    { id: 'ops', label: 'Daily Operations', icon: LayoutDashboard },
    { id: 'timetable', label: 'Timetable & Conflicts', icon: CalendarClock, badge: data?.conflicts.length },
    { id: 'discipline', label: 'Discipline Log', icon: ShieldAlert },
    { id: 'attendance', label: 'Attendance Monitor', icon: ClipboardList },
    { id: 'messages', label: 'Parent–Teacher', icon: MessageSquare },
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

  const stuRate = calculateAttendanceRate((data?.attendance ?? []).filter((a) => a.entityType === 'student').map((a) => a.status));
  const staffRate = calculateAttendanceRate((data?.attendance ?? []).filter((a) => a.entityType === 'staff').map((a) => a.status));
  const isLoadingData = !data && tab !== 'nova' && tab !== 'messages' && tab !== 'security';

  return (
    <DashboardShell
      user={user}
      roleLabel="Vice Principal · Operations"
      brandTitle={data?.institution?.name ?? user.institutionName ?? 'Institution'}
      brandSubtitle="Academic Operations"
      brandAccentClass="bg-gradient-to-br from-[#20C9E8] to-[#25C98A]"
      brandInitials="VP"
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

      {tab === 'ops' && data && (() => {
        const conflictPct = data.timetables.length > 0 ? Math.max(0, Math.round(((data.timetables.length - data.conflicts.length) / data.timetables.length) * 100)) : 100;
        const pendingLeaves = data.leaves.filter((l) => l.status === 'pending');

        return (
          <div className="space-y-5">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
              <div className={`lg:col-span-3 p-4 flex flex-col justify-between gap-2.5 ${darkMode ? 'hud-panel' : 'syn-panel-light'}`}>
                <div className={`text-[10px] font-mono uppercase tracking-[0.18em] font-semibold ${darkMode ? 'text-[#00D9FF]' : 'text-[#287BFF]'}`}>Operations Overview</div>
                {[
                  { label: 'Students', val: `${stuRate}%`, sub: `${data.students.length} enrolled`, color: '#00D9FF', icon: GraduationCap },
                  { label: 'Staff Att.', val: `${staffRate}%`, sub: `${data.staff.length} faculty`, color: '#1EF0A8', icon: Users },
                  { label: 'Conflicts', val: `${data.conflicts.length}`, sub: data.conflicts.length > 0 ? 'Needs fix' : 'Schedule clean', color: data.conflicts.length > 0 ? '#F5B942' : '#1EF0A8', icon: CalendarClock },
                  { label: 'Conduct Log', val: `${data.discipline.length}`, sub: 'Merits & incidents', color: '#875BFF', icon: ShieldAlert },
                ].map((item) => {
                  const Icon = item.icon;
                  return (
                    <div key={item.label} className={`flex items-center gap-3 p-2.5 rounded-[11px] border ${rowCardCls}`}>
                      <span className="w-8 h-8 rounded-[9px] border flex items-center justify-center shrink-0" style={{ backgroundColor: `${item.color}18`, borderColor: `${item.color}48`, color: item.color }}>
                        <Icon className="w-4 h-4" />
                      </span>
                      <div className="min-w-0">
                        <div className={`text-[10px] font-mono uppercase tracking-wider truncate ${mutedCls}`}>{item.label}</div>
                        <div className="font-display text-sm font-bold tabular-nums">{item.val}</div>
                        <div className={`text-[10px] truncate ${mutedCls}`}>{item.sub}</div>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className={`lg:col-span-6 p-4 flex flex-col items-center justify-between ${darkMode ? 'synvora-radial-hero hud-frame-quad rounded-[18px]' : 'syn-panel-light'}`}>
                <div className="w-full flex items-center justify-between text-[10px] font-mono uppercase tracking-[0.18em]">
                  <span className={darkMode ? 'text-[#00D9FF]' : 'text-[#287BFF]'}>Daily Operations Core</span>
                  <span className={mutedCls}>{data.timetables.length} Periods</span>
                </div>
                <HolographicGlobeCore title="OPS" subtitle="COMMAND DECK" version={`${data.conflicts.length} CONFLICTS`} size={260} />
                <div className="w-full flex items-center justify-between text-[10px] font-mono text-[#91A4BD]">
                  <span>{data.institution?.name ?? 'Campus'}</span>
                  <span className="text-[#1EF0A8]">● MONITORING</span>
                </div>
              </div>

              <div className={`lg:col-span-3 p-4 flex flex-col ${darkMode ? 'hud-panel' : 'syn-panel-light'}`}>
                <div className="flex items-center justify-between mb-3">
                  <span className={`text-[10px] font-mono uppercase tracking-[0.18em] font-semibold ${darkMode ? 'text-[#00D9FF]' : 'text-[#287BFF]'}`}>Live Coordination</span>
                  <StatusIndicator label={`${pendingLeaves.length} Req`} tone={pendingLeaves.length > 0 ? 'amber' : 'green'} dark={darkMode} />
                </div>
                <div className="flex-1 space-y-2 overflow-y-auto max-h-[250px] synvora-scroll">
                  {pendingLeaves.length === 0 && data.discipline.length === 0 ? (
                    <div className={`p-4 rounded-[11px] border border-dashed text-center text-[11px] ${darkMode ? 'border-[#1B3656] text-[#91A4BD]' : 'border-[#D6E0EE] text-[#4B5C75]'}`}>
                      No pending leaves or recent conduct logs.
                    </div>
                  ) : (
                    <>
                      {pendingLeaves.map((l) => (
                        <div key={l.id} className={`p-2.5 rounded-[10px] border text-[11px] space-y-1.5 ${rowCardCls}`}>
                          <div className="font-semibold truncate">{l.staffName} · <span className="font-mono text-[#F5B942]">{l.leaveType}</span></div>
                          <div className="flex gap-1.5">
                            <button type="button" onClick={() => handleLeave(l.id, 'approved')} className="px-2 py-0.5 rounded bg-[#1EF0A8] text-[#070B14] text-[10px] font-bold">Approve</button>
                            <button type="button" onClick={() => handleLeave(l.id, 'rejected')} className="px-2 py-0.5 rounded bg-[#FF566E]/20 border border-[#FF566E]/45 text-[#FF9FAE] text-[10px] font-bold">Reject</button>
                          </div>
                        </div>
                      ))}
                      {data.discipline.slice(0, 3).map((d) => (
                        <div key={d.id} className={`p-2.5 rounded-[10px] border text-[11px] ${rowCardCls}`}>
                          <div className="font-semibold truncate">{d.studentName}</div>
                          <div className={`text-[10px] truncate ${mutedCls}`}>{d.summary}</div>
                        </div>
                      ))}
                    </>
                  )}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
              <div className={`lg:col-span-5 p-5 ${darkMode ? 'hud-panel' : 'syn-panel-light'}`}>
                <div className={`text-[10px] font-mono uppercase tracking-[0.18em] font-semibold mb-3 ${darkMode ? 'text-[#00D9FF]' : 'text-[#287BFF]'}`}>Operations Monitor</div>
                <div className="grid grid-cols-3 gap-2">
                  <HudArcGauge percent={stuRate} label="Students" color="#00D9FF" dark={darkMode} size={100} />
                  <HudArcGauge percent={staffRate} label="Faculty" color="#1EF0A8" dark={darkMode} size={100} />
                  <HudArcGauge percent={conflictPct} label="Schedule" sublabel="Conflict-free" color="#875BFF" dark={darkMode} size={100} />
                </div>
              </div>
              <div className={`lg:col-span-4 p-4 ${darkMode ? 'hud-panel' : 'syn-panel-light'}`}>
                <div className={`text-[10px] font-mono uppercase tracking-[0.18em] font-semibold mb-3 ${darkMode ? 'text-[#00D9FF]' : 'text-[#287BFF]'}`}>Active Operations</div>
                <div className="grid grid-cols-2 gap-2">
                  <HudModuleNode label="Timetable" statusLabel={`${data.timetables.length} Slots`} icon={CalendarClock} color="#00D9FF" dark={darkMode} onClick={() => setTab('timetable')} />
                  <HudModuleNode label="Conduct" statusLabel={`${data.discipline.length} Logs`} icon={ShieldAlert} color="#F5B942" dark={darkMode} onClick={() => setTab('discipline')} />
                </div>
              </div>
              <div className={`lg:col-span-3 p-4 flex flex-col justify-between gap-2 ${darkMode ? 'hud-panel' : 'syn-panel-light'}`}>
                <div className={`text-[10px] font-mono uppercase tracking-[0.18em] font-semibold ${darkMode ? 'text-[#00D9FF]' : 'text-[#287BFF]'}`}>Quick Commands</div>
                <HudQuickCommand label="Check Conflicts" icon={CalendarClock} dark={darkMode} onClick={() => setTab('timetable')} />
                <HudQuickCommand label="Log Conduct Entry" icon={ShieldAlert} dark={darkMode} onClick={() => setTab('discipline')} />
                <HudQuickCommand label="Open Attendance" icon={ClipboardList} dark={darkMode} onClick={() => setTab('attendance')} />
              </div>
            </div>
          </div>
        );
      })()}

      {tab === 'timetable' && data && (
        <div className="space-y-5">
          {data.conflicts.length > 0 && (
            <div className="p-4 rounded-[16px] bg-[#F4B84B]/12 border border-[#F4B84B]/35 text-[#F9D58F] text-xs space-y-1">
              <div className="flex items-center gap-2 font-bold"><AlertTriangle className="w-4 h-4" /><span>{data.conflicts.length} Timetable Conflict(s) Detected</span></div>
              {data.conflicts.map((c, idx) => <div key={idx}>• {c.day} {c.period}: {c.reason}</div>)}
            </div>
          )}
          <Panel title="Add Timetable Slot" subtitle="Automatically validated for teacher & class overlaps" dark={darkMode} hudCorners>
            <form onSubmit={addTimetable} className="grid sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
              <select value={slot.day} onChange={(e) => setSlot({ ...slot, day: e.target.value as TimetableEntry['day'] })} className={`px-3 py-2.5 rounded-[10px] border text-xs outline-none ${inputCls}`}>
                {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => <option key={d} value={d}>{d}</option>)}
              </select>
              <input required value={slot.period} onChange={(e) => setSlot({ ...slot, period: e.target.value })} placeholder="Period" className={`px-3 py-2.5 rounded-[10px] border text-xs outline-none ${inputCls}`} />
              <input required value={slot.classOrProgram} onChange={(e) => setSlot({ ...slot, classOrProgram: e.target.value })} placeholder="Class" className={`px-3 py-2.5 rounded-[10px] border text-xs outline-none ${inputCls}`} />
              <input required value={slot.subject} onChange={(e) => setSlot({ ...slot, subject: e.target.value })} placeholder="Subject" className={`px-3 py-2.5 rounded-[10px] border text-xs outline-none ${inputCls}`} />
              <input required value={slot.teacher} onChange={(e) => setSlot({ ...slot, teacher: e.target.value })} placeholder="Teacher" className={`px-3 py-2.5 rounded-[10px] border text-xs outline-none ${inputCls}`} />
              <button type="submit" className="px-4 py-2.5 rounded-[10px] syn-btn-primary text-xs font-semibold">Add Slot</button>
            </form>
          </Panel>
          <Panel title="Master Weekly Schedule" dark={darkMode}>
            {data.timetables.length === 0 ? (
              <EmptyState title="No timetable entries yet" description="Add schedule slots above to construct the master weekly timetable." dark={darkMode} />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead><tr className={`border-b ${tableHeadCls}`}><th className="py-2 pr-3 font-medium">Day</th><th className="py-2 pr-3 font-medium">Period</th><th className="py-2 pr-3 font-medium">Class</th><th className="py-2 pr-3 font-medium">Subject</th><th className="py-2 pr-3 font-medium">Teacher</th><th className="py-2 font-medium">Room</th></tr></thead>
                  <tbody className={`divide-y ${tableDivideCls}`}>
                    {data.timetables.map((t) => (
                      <tr key={t.id}><td className="py-2.5 pr-3 font-bold">{t.day}</td><td className="py-2.5 pr-3 font-mono tabular-nums">{t.period}</td><td className="py-2.5 pr-3">{t.classOrProgram}</td><td className="py-2.5 pr-3">{t.subject}</td><td className="py-2.5 pr-3">{t.teacher}</td><td className="py-2.5 font-mono text-[#20C9E8]">{t.room}</td></tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Panel>
        </div>
      )}

      {tab === 'discipline' && data && (
        <div className="grid lg:grid-cols-2 gap-5">
          <Panel title="Log Incident or Commendation" dark={darkMode} hudCorners>
            <form onSubmit={addDiscipline} className="space-y-3">
              <select value={discForm.studentId} onChange={(e) => setDiscForm({ ...discForm, studentId: e.target.value })} className={`w-full px-3.5 py-2.5 rounded-[10px] border text-xs outline-none ${inputCls}`}>
                {data.students.map((s) => <option key={s.id} value={s.id}>{s.name} ({s.classOrProgram})</option>)}
              </select>
              <div className="grid grid-cols-2 gap-3">
                <select value={discForm.category} onChange={(e) => setDiscForm({ ...discForm, category: e.target.value as DisciplineRecord['category'] })} className={`px-3.5 py-2.5 rounded-[10px] border text-xs outline-none ${inputCls}`}>
                  <option value="conduct">Conduct</option><option value="attendance">Attendance</option><option value="uniform">Uniform</option><option value="academic_integrity">Academic Integrity</option><option value="commendation">Commendation</option>
                </select>
                <select value={discForm.severity} onChange={(e) => setDiscForm({ ...discForm, severity: e.target.value as DisciplineRecord['severity'] })} className={`px-3.5 py-2.5 rounded-[10px] border text-xs outline-none ${inputCls}`}>
                  <option value="positive">Positive</option><option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option>
                </select>
              </div>
              <textarea required rows={3} placeholder="Summary of observation…" value={discForm.summary} onChange={(e) => setDiscForm({ ...discForm, summary: e.target.value })} className={`w-full px-3.5 py-2.5 rounded-[10px] border text-xs outline-none ${inputCls}`} />
              <input required placeholder="Action taken / follow-up" value={discForm.actionTaken} onChange={(e) => setDiscForm({ ...discForm, actionTaken: e.target.value })} className={`w-full px-3.5 py-2.5 rounded-[10px] border text-xs outline-none ${inputCls}`} />
              <button type="submit" disabled={!discForm.studentId} className="px-5 py-2.5 rounded-[10px] syn-btn-primary text-xs font-semibold disabled:opacity-50">Record Entry</button>
            </form>
          </Panel>
          <Panel title={`Conduct Registry (${data.discipline.length})`} dark={darkMode}>
            {data.discipline.length === 0 ? (
              <EmptyState title="No conduct entries" description="Logged student merits and incidents will appear here." dark={darkMode} />
            ) : (
              <div className="space-y-3">
                {data.discipline.map((d) => (
                  <div key={d.id} className={`p-3.5 rounded-[12px] border text-xs ${rowCardCls}`}>
                    <div className="flex justify-between items-center font-bold"><span>{d.studentName}</span><StatusIndicator label={d.severity} tone={d.severity === 'positive' ? 'green' : 'amber'} dark={darkMode} /></div>
                    <p className={`${mutedCls} mt-1`}>{d.summary}</p>
                    <div className={`text-[11px] font-mono mt-1 ${mutedCls}`}>{d.actionTaken}</div>
                  </div>
                ))}
              </div>
            )}
          </Panel>
        </div>
      )}

      {tab === 'attendance' && data && (
        <Panel title="Daily Attendance Log" dark={darkMode}>
          {data.attendance.length === 0 ? (
            <EmptyState title="No attendance records logged" description="Marked student and staff attendance records will appear here." dark={darkMode} />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead><tr className={`border-b ${tableHeadCls}`}><th className="py-2 pr-3 font-medium">Date</th><th className="py-2 pr-3 font-medium">Name</th><th className="py-2 pr-3 font-medium">Type</th><th className="py-2 pr-3 font-medium">Class/Dept</th><th className="py-2 font-medium">Status</th></tr></thead>
                <tbody className={`divide-y ${tableDivideCls}`}>
                  {data.attendance.map((a) => (
                    <tr key={a.id}><td className="py-2.5 pr-3 font-mono tabular-nums">{a.date}</td><td className="py-2.5 pr-3 font-medium">{a.entityName}</td><td className="py-2.5 pr-3 capitalize">{a.entityType}</td><td className="py-2.5 pr-3">{a.classOrDept}</td><td className="py-2.5"><StatusIndicator label={a.status} tone={a.status === 'present' ? 'green' : a.status === 'absent' ? 'red' : 'amber'} dark={darkMode} /></td></tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Panel>
      )}

      {tab === 'messages' && <MessagingWorkspace user={user} dark={darkMode} />}
      {tab === 'nova' && <AIWorkspace assistant="nova" dark={darkMode} />}
      {tab === 'security' && <PasskeyManager dark={darkMode} />}
    </DashboardShell>
  );
}

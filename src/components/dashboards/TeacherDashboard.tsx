import { useEffect, useState } from 'react';
import {
  BookOpen,
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  Fingerprint,
  GraduationCap,
  LayoutDashboard,
  Megaphone,
  MessageSquare,
  PlaneTakeoff,
  Sparkles,
} from 'lucide-react';
import networkMeshImg from '../../assets/images/synvora_network_mesh_1797862189968.jpg';
import type {
  AssignmentRecord,
  AttendanceRecord,
  ExamRecord,
  Institution,
  LeaveRequestRecord,
  NoticeRecord,
  PublicUser,
  StudentRecord,
  TimetableEntry,
} from '../../shared/types';
import { apiGet, apiPost } from '../../utils/api';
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
  HudModuleNode,
  HudQuickCommand,
} from '../ui/HolographicHUD';
import { DashboardShell, type NavItem } from './DashboardShell';

interface Bundle {
  institution: Institution;
  students: StudentRecord[];
  attendance: AttendanceRecord[];
  timetables: TimetableEntry[];
  assignments: AssignmentRecord[];
  exams: ExamRecord[];
  leaves: LeaveRequestRecord[];
  notices: NoticeRecord[];
}

interface Props {
  user: PublicUser;
  darkMode: boolean;
  onToggleDark: () => void;
  onLogout: () => void;
}

export function TeacherDashboard({ user, darkMode, onToggleDark, onLogout }: Props) {
  const [data, setData] = useState<Bundle | null>(null);
  const [tab, setTab] = useState('classroom');
  const [toast, setToast] = useState<string | null>(null);
  const [hwForm, setHwForm] = useState({ title: '', subject: user.assignedSubjects?.[0] || 'Physics', classOrProgram: user.assignedClasses?.[0] || 'Grade 10-A', dueDate: '2026-12-30', instructions: '' });
  const [examForm, setExamForm] = useState({ examTitle: 'Class Quiz 4', term: 'Term 2', subject: user.assignedSubjects?.[0] || 'Physics', studentId: '', score: 85, maxScore: 100 });
  const [leaveForm, setLeaveForm] = useState({ leaveType: 'casual' as LeaveRequestRecord['leaveType'], fromDate: '2026-12-28', toDate: '2026-12-28', reason: '' });

  async function load() {
    const res = await apiGet<Bundle>('/api/tenant/dashboard');
    setData(res);
    if (res.students.length > 0) {
      setExamForm((f) => ({ ...f, studentId: f.studentId || res.students[0].id }));
    }
  }

  useEffect(() => {
    load().catch(() => undefined);
  }, []);

  function notify(msg: string) {
    setToast(msg);
    window.setTimeout(() => setToast(null), 3000);
  }

  async function markAttendance(stu: StudentRecord, status: AttendanceRecord['status']) {
    await apiPost('/api/tenant/attendance', {
      date: new Date().toISOString().slice(0, 10),
      entityType: 'student',
      entityId: stu.id,
      entityName: stu.name,
      classOrDept: stu.classOrProgram,
      status,
    });
    notify(`Marked ${stu.name} as ${status}.`);
    await load();
  }

  async function submitHomework(e: React.FormEvent) {
    e.preventDefault();
    await apiPost('/api/tenant/assignments', hwForm);
    setHwForm((f) => ({ ...f, title: '', instructions: '' }));
    notify('Assignment published to class.');
    await load();
  }

  async function submitMarks(e: React.FormEvent) {
    e.preventDefault();
    const stu = data?.students.find((s) => s.id === examForm.studentId);
    if (!stu) return;
    await apiPost('/api/tenant/exams', {
      ...examForm,
      studentName: stu.name,
      classOrProgram: stu.classOrProgram,
      score: Number(examForm.score),
      maxScore: Number(examForm.maxScore),
    });
    notify(`Saved marks for ${stu.name}.`);
    await load();
  }

  async function submitLeave(e: React.FormEvent) {
    e.preventDefault();
    await apiPost('/api/tenant/leaves', leaveForm);
    setLeaveForm((f) => ({ ...f, reason: '' }));
    notify('Leave request submitted for approval.');
    await load();
  }

  const navItems: NavItem[] = [
    { id: 'classroom', label: 'My Classroom', icon: LayoutDashboard },
    { id: 'attendance', label: 'Mark Attendance', icon: ClipboardCheck },
    { id: 'assignments', label: 'Homework & Tasks', icon: BookOpen },
    { id: 'exams', label: 'Exam Marks', icon: GraduationCap },
    { id: 'timetable', label: 'My Timetable', icon: CalendarClock },
    { id: 'messages', label: 'Parent Messages', icon: MessageSquare },
    { id: 'leaves', label: 'Leave Requests', icon: PlaneTakeoff },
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

  const mySlots = (data?.timetables ?? []).filter((t) => t.teacher.toLowerCase().includes(user.name.split(' ')[0].toLowerCase()));
  const myLeaves = (data?.leaves ?? []).filter((l) => l.staffUserId === user.id);
  const isLoadingData = !data && tab !== 'nova' && tab !== 'messages' && tab !== 'security';

  return (
    <DashboardShell
      user={user}
      roleLabel={`Faculty · ${user.department || 'Teaching'}`}
      brandTitle={data?.institution?.name ?? user.institutionName ?? 'Institution'}
      brandSubtitle="Educator Workspace"
      brandAccentClass="bg-gradient-to-br from-[#25C98A] to-[#20C9E8]"
      brandInitials={user.name.split(' ').map((n) => n[0]).join('').slice(0, 2)}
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

      {tab === 'classroom' && data && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
            <div className={`lg:col-span-3 p-4 flex flex-col justify-between gap-2.5 ${darkMode ? 'hud-panel' : 'syn-panel-light'}`}>
              <div className={`text-[10px] font-mono uppercase tracking-[0.18em] font-semibold ${darkMode ? 'text-[#00D9FF]' : 'text-[#287BFF]'}`}>Faculty Overview</div>
              {[
                { label: 'Students', val: data.students.length, sub: 'Authorized roster', color: '#00D9FF', icon: GraduationCap },
                { label: 'Periods', val: mySlots.length || data.timetables.length, sub: 'Weekly timetable', color: '#287BFF', icon: CalendarClock },
                { label: 'Homework', val: data.assignments.filter((a) => a.status === 'open').length, sub: 'Open tasks', color: '#1EF0A8', icon: BookOpen },
                { label: 'Notices', val: data.notices.length, sub: 'Campus alerts', color: '#875BFF', icon: Megaphone },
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
                <span className={darkMode ? 'text-[#00D9FF]' : 'text-[#287BFF]'}>Educator Command</span>
                <span className={mutedCls}>{user.department || 'Teaching'}</span>
              </div>
              <HolographicGlobeCore title="CLASS" subtitle="EDUCATOR CORE" version={user.name.split(' ')[0].toUpperCase()} size={255} />
              <div className="w-full flex items-center justify-between text-[10px] font-mono text-[#91A4BD]">
                <span className="truncate">{(user.assignedSubjects ?? [user.department || 'General']).join(', ')}</span>
                <span className="text-[#1EF0A8] shrink-0">● ONLINE</span>
              </div>
            </div>

            <div className={`lg:col-span-3 p-4 flex flex-col ${darkMode ? 'hud-panel' : 'syn-panel-light'}`}>
              <div className="flex items-center justify-between mb-3">
                <span className={`text-[10px] font-mono uppercase tracking-[0.18em] font-semibold ${darkMode ? 'text-[#00D9FF]' : 'text-[#287BFF]'}`}>Announcements</span>
                <StatusIndicator label={`${data.notices.length}`} tone="cyan" dark={darkMode} />
              </div>
              <div className="flex-1 space-y-2 overflow-y-auto max-h-[250px] synvora-scroll">
                {data.notices.length === 0 ? (
                  <div className={`p-4 rounded-[11px] border border-dashed text-center text-[11px] ${darkMode ? 'border-[#1B3656] text-[#91A4BD]' : 'border-[#D6E0EE] text-[#4B5C75]'}`}>
                    No official faculty notices yet.
                  </div>
                ) : (
                  data.notices.slice(0, 4).map((n) => (
                    <div key={n.id} className={`p-2.5 rounded-[10px] border text-[11px] ${rowCardCls}`}>
                      <div className="font-semibold truncate">{n.title}</div>
                      <div className={`text-[10px] line-clamp-2 ${mutedCls}`}>{n.body}</div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className={`lg:col-span-8 p-4 ${darkMode ? 'hud-panel' : 'syn-panel-light'}`}>
              <div className={`text-[10px] font-mono uppercase tracking-[0.18em] font-semibold mb-3 ${darkMode ? 'text-[#00D9FF]' : 'text-[#287BFF]'}`}>Classroom Modules</div>
              <div className="grid sm:grid-cols-2 md:grid-cols-3 gap-2.5">
                <HudModuleNode label="Mark Attendance" statusLabel={`${data.students.length} Students`} icon={ClipboardCheck} color="#1EF0A8" dark={darkMode} onClick={() => setTab('attendance')} />
                <HudModuleNode label="Homework & Tasks" statusLabel={`${data.assignments.length} Posted`} icon={BookOpen} color="#00D9FF" dark={darkMode} onClick={() => setTab('assignments')} />
                <HudModuleNode label="Exam Marks" statusLabel={`${data.exams.length} Recorded`} icon={GraduationCap} color="#287BFF" dark={darkMode} onClick={() => setTab('exams')} />
                <HudModuleNode label="My Timetable" statusLabel={`${mySlots.length || data.timetables.length} Slots`} icon={CalendarClock} color="#00D9FF" dark={darkMode} onClick={() => setTab('timetable')} />
                <HudModuleNode label="Parent Messages" statusLabel="Child-Scoped" icon={MessageSquare} color="#F5B942" dark={darkMode} onClick={() => setTab('messages')} />
                <HudModuleNode label="Nova AI" statusLabel="Ready · EN/UR" icon={Sparkles} color="#875BFF" dark={darkMode} onClick={() => setTab('nova')} />
              </div>
            </div>
            <div className={`lg:col-span-4 p-4 flex flex-col justify-between gap-2 ${darkMode ? 'hud-panel' : 'syn-panel-light'}`}>
              <div className={`text-[10px] font-mono uppercase tracking-[0.18em] font-semibold ${darkMode ? 'text-[#00D9FF]' : 'text-[#287BFF]'}`}>Quick Commands</div>
              <HudQuickCommand label="Record Attendance" icon={ClipboardCheck} dark={darkMode} onClick={() => setTab('attendance')} />
              <HudQuickCommand label="Assign Homework" icon={BookOpen} dark={darkMode} onClick={() => setTab('assignments')} />
              <HudQuickCommand label="Enter Exam Marks" icon={GraduationCap} dark={darkMode} onClick={() => setTab('exams')} />
              <HudQuickCommand label="Message Parents" icon={MessageSquare} dark={darkMode} onClick={() => setTab('messages')} />
            </div>
          </div>
        </div>
      )}

      {tab === 'attendance' && data && (
        <Panel title="Fast Daily Student Attendance" subtitle="One-click attendance recording for assigned classes" dark={darkMode}>
          {data.students.length === 0 ? (
            <EmptyState title="No students assigned" description="Once students are enrolled in your classes, you can record daily attendance here." dark={darkMode} />
          ) : (
            <div className="space-y-3">
              {data.students.map((s) => (
                <div key={s.id} className={`p-4 rounded-[12px] border flex flex-wrap items-center justify-between gap-3 text-xs ${rowCardCls}`}>
                  <div>
                    <div className="font-bold">{s.name}</div>
                    <div className={mutedCls}><span className="font-mono text-[#20C9E8]">{s.admissionNo}</span> · {s.classOrProgram} {s.sectionOrSemester}</div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {(['present', 'absent', 'late', 'excused'] as const).map((st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => markAttendance(s, st)}
                        className={`px-3 py-1.5 rounded-[8px] capitalize font-semibold border transition-colors ${
                          st === 'present'
                            ? 'border-[#25C98A]/45 text-[#25C98A] hover:bg-[#25C98A] hover:text-[#050914]'
                            : st === 'absent'
                            ? 'border-[#F06472]/45 text-[#F06472] hover:bg-[#F06472] hover:text-white'
                            : 'border-[#F4B84B]/45 text-[#F4B84B] hover:bg-[#F4B84B] hover:text-[#050914]'
                        }`}
                      >
                        {st}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </Panel>
      )}

      {tab === 'assignments' && data && (
        <div className="grid lg:grid-cols-2 gap-5">
          <Panel title="Publish Homework / Assignment" dark={darkMode} hudCorners>
            <form onSubmit={submitHomework} className="space-y-3">
              <input required placeholder="Title" value={hwForm.title} onChange={(e) => setHwForm({ ...hwForm, title: e.target.value })} className={`w-full px-3.5 py-2.5 rounded-[10px] border text-xs outline-none ${inputCls}`} />
              <div className="grid grid-cols-3 gap-2">
                <input required placeholder="Subject" value={hwForm.subject} onChange={(e) => setHwForm({ ...hwForm, subject: e.target.value })} className={`px-3 py-2.5 rounded-[10px] border text-xs outline-none ${inputCls}`} />
                <input required placeholder="Class" value={hwForm.classOrProgram} onChange={(e) => setHwForm({ ...hwForm, classOrProgram: e.target.value })} className={`px-3 py-2.5 rounded-[10px] border text-xs outline-none ${inputCls}`} />
                <input required type="date" value={hwForm.dueDate} onChange={(e) => setHwForm({ ...hwForm, dueDate: e.target.value })} className={`px-3 py-2.5 rounded-[10px] border text-xs outline-none ${inputCls}`} />
              </div>
              <textarea required rows={3} placeholder="Instructions for students…" value={hwForm.instructions} onChange={(e) => setHwForm({ ...hwForm, instructions: e.target.value })} className={`w-full px-3.5 py-2.5 rounded-[10px] border text-xs outline-none ${inputCls}`} />
              <button type="submit" className="px-5 py-2.5 rounded-[10px] syn-btn-primary text-xs font-semibold">Assign to Class</button>
            </form>
          </Panel>
          <Panel title="Active Assignments" dark={darkMode}>
            {data.assignments.length === 0 ? (
              <EmptyState title="No assignments published" description="Homework posted for your classes will appear here." dark={darkMode} />
            ) : (
              <div className="space-y-3">
                {data.assignments.map((a) => (
                  <div key={a.id} className={`p-3.5 rounded-[12px] border text-xs ${rowCardCls}`}>
                    <div className="flex justify-between font-bold"><span>{a.title}</span><span className="font-mono text-[#20C9E8]">Due {a.dueDate}</span></div>
                    <div className={`${mutedCls} mt-1`}>{a.subject} · {a.classOrProgram} · {a.submissionsCount}/{a.totalStudents} submitted</div>
                  </div>
                ))}
              </div>
            )}
          </Panel>
        </div>
      )}

      {tab === 'exams' && data && (
        <div className="grid lg:grid-cols-2 gap-5">
          <Panel title="Enter Assessment Marks" dark={darkMode} hudCorners>
            <form onSubmit={submitMarks} className="space-y-3">
              <input required placeholder="Exam Title" value={examForm.examTitle} onChange={(e) => setExamForm({ ...examForm, examTitle: e.target.value })} className={`w-full px-3.5 py-2.5 rounded-[10px] border text-xs outline-none ${inputCls}`} />
              <div className="grid grid-cols-2 gap-2">
                <input required placeholder="Term" value={examForm.term} onChange={(e) => setExamForm({ ...examForm, term: e.target.value })} className={`px-3.5 py-2.5 rounded-[10px] border text-xs outline-none ${inputCls}`} />
                <input required placeholder="Subject" value={examForm.subject} onChange={(e) => setExamForm({ ...examForm, subject: e.target.value })} className={`px-3.5 py-2.5 rounded-[10px] border text-xs outline-none ${inputCls}`} />
              </div>
              <select value={examForm.studentId} onChange={(e) => setExamForm({ ...examForm, studentId: e.target.value })} className={`w-full px-3.5 py-2.5 rounded-[10px] border text-xs outline-none ${inputCls}`}>
                {data.students.map((s) => <option key={s.id} value={s.id}>{s.name} ({s.classOrProgram})</option>)}
              </select>
              <div className="grid grid-cols-2 gap-2">
                <input type="number" min={0} required value={examForm.score} onChange={(e) => setExamForm({ ...examForm, score: Number(e.target.value) })} className={`px-3.5 py-2.5 rounded-[10px] border text-xs outline-none ${inputCls}`} placeholder="Score" />
                <input type="number" min={1} required value={examForm.maxScore} onChange={(e) => setExamForm({ ...examForm, maxScore: Number(e.target.value) })} className={`px-3.5 py-2.5 rounded-[10px] border text-xs outline-none ${inputCls}`} placeholder="Max Score" />
              </div>
              <button type="submit" disabled={!examForm.studentId} className="px-5 py-2.5 rounded-[10px] syn-btn-primary text-xs font-semibold disabled:opacity-50">Save Marks</button>
            </form>
          </Panel>
          <Panel title="Recorded Scores" dark={darkMode}>
            {data.exams.length === 0 ? (
              <EmptyState title="No scores entered" description="Saved assessment scores and computed grades will appear here." dark={darkMode} />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead><tr className={`border-b ${tableHeadCls}`}><th className="py-2 pr-2 font-medium">Student</th><th className="py-2 pr-2 font-medium">Subject</th><th className="py-2 text-right font-medium">Score</th><th className="py-2 text-right font-medium">Grade</th></tr></thead>
                  <tbody className={`divide-y ${tableDivideCls}`}>
                    {data.exams.map((e) => (
                      <tr key={e.id}><td className="py-2 pr-2">{e.studentName}</td><td className="py-2 pr-2">{e.subject}</td><td className="py-2 text-right font-mono tabular-nums">{e.score}/{e.maxScore}</td><td className="py-2 text-right font-mono font-bold text-[#25C98A]">{e.grade}</td></tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Panel>
        </div>
      )}

      {tab === 'timetable' && data && (
        <Panel title="Class & Teaching Schedule" dark={darkMode}>
          {data.timetables.length === 0 ? (
            <EmptyState title="No timetable available" description="Your assigned teaching periods will populate here." dark={darkMode} />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead><tr className={`border-b ${tableHeadCls}`}><th className="py-2 pr-3 font-medium">Day</th><th className="py-2 pr-3 font-medium">Period</th><th className="py-2 pr-3 font-medium">Class</th><th className="py-2 pr-3 font-medium">Subject</th><th className="py-2 font-medium">Room</th></tr></thead>
                <tbody className={`divide-y ${tableDivideCls}`}>
                  {data.timetables.map((t) => (
                    <tr key={t.id}><td className="py-2.5 pr-3 font-bold">{t.day}</td><td className="py-2.5 pr-3 font-mono tabular-nums">{t.period}</td><td className="py-2.5 pr-3">{t.classOrProgram}</td><td className="py-2.5 pr-3">{t.subject}</td><td className="py-2.5 font-mono text-[#20C9E8]">{t.room}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Panel>
      )}

      {tab === 'messages' && <MessagingWorkspace user={user} dark={darkMode} />}

      {tab === 'leaves' && data && (
        <div className="grid lg:grid-cols-2 gap-5">
          <Panel title="Request Leave" dark={darkMode} hudCorners>
            <form onSubmit={submitLeave} className="space-y-3">
              <select value={leaveForm.leaveType} onChange={(e) => setLeaveForm({ ...leaveForm, leaveType: e.target.value as LeaveRequestRecord['leaveType'] })} className={`w-full px-3.5 py-2.5 rounded-[10px] border text-xs outline-none ${inputCls}`}>
                <option value="casual">Casual</option><option value="sick">Sick</option><option value="annual">Annual</option><option value="emergency">Emergency</option>
              </select>
              <div className="grid grid-cols-2 gap-2">
                <input type="date" required value={leaveForm.fromDate} onChange={(e) => setLeaveForm({ ...leaveForm, fromDate: e.target.value })} className={`px-3.5 py-2.5 rounded-[10px] border text-xs outline-none ${inputCls}`} />
                <input type="date" required value={leaveForm.toDate} onChange={(e) => setLeaveForm({ ...leaveForm, toDate: e.target.value })} className={`px-3.5 py-2.5 rounded-[10px] border text-xs outline-none ${inputCls}`} />
              </div>
              <textarea required rows={3} placeholder="Reason…" value={leaveForm.reason} onChange={(e) => setLeaveForm({ ...leaveForm, reason: e.target.value })} className={`w-full px-3.5 py-2.5 rounded-[10px] border text-xs outline-none ${inputCls}`} />
              <button type="submit" className="px-5 py-2.5 rounded-[10px] syn-btn-primary text-xs font-semibold">Submit Leave Request</button>
            </form>
          </Panel>
          <Panel title="My Leave History" dark={darkMode}>
            {myLeaves.length === 0 ? (
              <EmptyState title="No leave requests submitted" description="Your submitted leave requests and approval statuses appear here." dark={darkMode} />
            ) : (
              <div className="space-y-2.5">
                {myLeaves.map((l) => (
                  <div key={l.id} className={`p-3.5 rounded-[12px] border text-xs flex justify-between items-center ${rowCardCls}`}>
                    <div><div className="font-bold capitalize">{l.leaveType}</div><div className={mutedCls}>{l.fromDate} → {l.toDate}</div></div>
                    <StatusIndicator label={l.status} tone={l.status === 'approved' ? 'green' : l.status === 'rejected' ? 'red' : 'amber'} dark={darkMode} />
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

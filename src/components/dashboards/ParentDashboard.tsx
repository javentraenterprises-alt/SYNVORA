import { useEffect, useState } from 'react';
import {
  Award,
  BookOpen,
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  FileEdit,
  FileText,
  Fingerprint,
  LayoutDashboard,
  Megaphone,
  MessageSquare,
  Sparkles,
  Users,
  Wallet,
} from 'lucide-react';
import networkMeshImg from '../../assets/images/synvora_network_mesh_1797862189968.jpg';
import { calculateAttendanceRate, calculateFeeBalance } from '../../shared/rules';
import type {
  AssignmentRecord,
  AttendanceRecord,
  CorrectionRequestRecord,
  DocumentRecord,
  ExamRecord,
  FeeChallan,
  Institution,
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
  HudArcGauge,
  HudQuickCommand,
} from '../ui/HolographicHUD';
import { DashboardShell, type NavItem } from './DashboardShell';

interface Bundle {
  institution: Institution;
  students: StudentRecord[];
  attendance: AttendanceRecord[];
  exams: ExamRecord[];
  fees: FeeChallan[];
  timetables: TimetableEntry[];
  assignments: AssignmentRecord[];
  notices: NoticeRecord[];
  documents: DocumentRecord[];
  correctionRequests: CorrectionRequestRecord[];
}

interface Props {
  user: PublicUser;
  darkMode: boolean;
  onToggleDark: () => void;
  onLogout: () => void;
}

export function ParentDashboard({ user, darkMode, onToggleDark, onLogout }: Props) {
  const [data, setData] = useState<Bundle | null>(null);
  const [selectedChildId, setSelectedChildId] = useState<string>('');
  const [tab, setTab] = useState('family');
  const [toast, setToast] = useState<string | null>(null);
  const [corrArea, setCorrArea] = useState<CorrectionRequestRecord['recordArea']>('attendance');
  const [corrText, setCorrText] = useState('');

  async function load() {
    const res = await apiGet<Bundle>('/api/tenant/dashboard');
    setData(res);
    if (res.students.length > 0) {
      setSelectedChildId((prev) => prev || res.students[0].id);
    }
  }

  useEffect(() => {
    load().catch(() => undefined);
  }, []);

  const children = data?.students ?? [];
  const activeChild = children.find((c) => c.id === selectedChildId) ?? children[0];
  const childAttendance = (data?.attendance ?? []).filter((a) => a.entityId === activeChild?.id);
  const childExams = (data?.exams ?? []).filter((e) => e.studentId === activeChild?.id);
  const childFees = (data?.fees ?? []).filter((f) => f.studentId === activeChild?.id);
  const childDocs = (data?.documents ?? []).filter((d) => d.entityName === activeChild?.name);
  const childCorrections = (data?.correctionRequests ?? []).filter((c) => c.studentId === activeChild?.id);
  const attRate = calculateAttendanceRate(childAttendance.map((a) => a.status));
  const outstanding = childFees.reduce((s, f) => s + calculateFeeBalance(f), 0);

  async function submitCorrection(e: React.FormEvent) {
    e.preventDefault();
    if (!activeChild) return;
    await apiPost('/api/tenant/corrections', {
      studentId: activeChild.id,
      recordArea: corrArea,
      description: corrText,
    });
    setCorrText('');
    setToast(`Correction request submitted for ${activeChild.name}.`);
    window.setTimeout(() => setToast(null), 3500);
    await load();
  }

  const navItems: NavItem[] = [
    { id: 'family', label: 'Family Overview', icon: LayoutDashboard },
    { id: 'academics', label: 'Results & Homework', icon: Award },
    { id: 'fees', label: 'Fees & History', icon: Wallet },
    { id: 'messages', label: 'Message Teachers', icon: MessageSquare },
    { id: 'timetable', label: 'Timetable', icon: CalendarClock },
    { id: 'requests', label: 'Docs & Corrections', icon: FileEdit },
    { id: 'notices', label: 'School Notices', icon: Megaphone },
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
  const isLoadingData = !data && tab !== 'nova' && tab !== 'messages' && tab !== 'security';

  return (
    <DashboardShell
      user={user}
      roleLabel="Parent / Guardian Hub"
      brandTitle={data?.institution?.name ?? user.institutionName ?? 'Family Portal'}
      brandSubtitle={`${children.length} Linked Child${children.length === 1 ? '' : 'ren'}`}
      brandAccentClass="bg-gradient-to-br from-[#20C9E8] to-[#3478F6]"
      brandInitials="PG"
      navItems={navItems}
      activeTab={tab}
      onSelectTab={setTab}
      darkMode={darkMode}
      onToggleDark={onToggleDark}
      onLogout={onLogout}
      headerRight={
        children.length > 0 ? (
          <div className="hidden sm:flex items-center gap-1.5">
            <Users className="w-3.5 h-3.5 text-[#20C9E8]" />
            <select
              aria-label="Switch active child"
              value={activeChild?.id ?? ''}
              onChange={(e) => setSelectedChildId(e.target.value)}
              className={`px-2.5 py-1.5 rounded-[10px] border text-xs font-semibold outline-none ${inputCls}`}
            >
              {children.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.classOrProgram})
                </option>
              ))}
            </select>
          </div>
        ) : undefined
      }
    >
      {toast && (
        <div className="mb-4 px-4 py-2.5 rounded-[12px] bg-[#25C98A]/12 border border-[#25C98A]/35 text-[#7EE8BF] text-xs flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{toast}</span>
        </div>
      )}

      {isLoadingData && <SkeletonGrid count={4} dark={darkMode} />}

      {data && !activeChild && tab !== 'nova' && tab !== 'messages' && tab !== 'security' && tab !== 'notices' && (
        <EmptyState
          title="No linked student records"
          description="Your institution has not linked a student profile to this guardian account yet."
          dark={darkMode}
        />
      )}

      {children.length > 1 && (
        <div className={`${darkMode ? 'syn-panel-dark' : 'syn-panel-light'} p-4 mb-5 flex flex-wrap items-center justify-between gap-3`}>
          <div className={`text-xs font-semibold ${mutedCls}`}>Viewing records for:</div>
          <div className="flex flex-wrap gap-2">
            {children.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setSelectedChildId(c.id)}
                className={`px-4 py-2 rounded-[10px] text-xs font-bold transition-all border ${
                  activeChild?.id === c.id
                    ? 'syn-btn-primary border-transparent'
                    : darkMode
                    ? 'bg-[#070D1B]/80 border-[#223552] text-[#9FB0C9] hover:border-[#20C9E8]/50 hover:text-white'
                    : 'bg-white border-[#CBD7E8] text-[#4B5C75] hover:border-blue-400'
                }`}
              >
                {c.name} · {c.classOrProgram}
              </button>
            ))}
          </div>
        </div>
      )}

      {tab === 'family' && activeChild && data && (() => {
        const examAvg = childExams.length > 0
          ? Math.round(childExams.reduce((s, e) => s + (e.maxScore ? (e.score / e.maxScore) * 100 : 0), 0) / childExams.length)
          : 0;
        const paidTotal = childFees.reduce((s, f) => s + f.paidAmount, 0);
        const feePct = paidTotal + outstanding > 0 ? Math.round((paidTotal / (paidTotal + outstanding)) * 100) : 0;

        return (
          <div className="space-y-5">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
              <div className={`lg:col-span-3 p-4 flex flex-col justify-between gap-2.5 ${darkMode ? 'hud-panel' : 'syn-panel-light'}`}>
                <div className={`text-[10px] font-mono uppercase tracking-[0.18em] font-semibold ${darkMode ? 'text-[#00D9FF]' : 'text-[#287BFF]'}`}>Family Snapshot</div>
                {[
                  { label: 'Active Child', val: activeChild.name.split(' ')[0], sub: `${activeChild.classOrProgram} ${activeChild.sectionOrSemester}`, color: '#00D9FF', icon: Users },
                  { label: 'Attendance', val: `${attRate}%`, sub: `${childAttendance.length} logged days`, color: '#1EF0A8', icon: ClipboardCheck },
                  { label: 'Current CGPA', val: activeChild.cgpa?.toFixed(2) ?? '—', sub: `${childExams.length} exam(s)`, color: '#875BFF', icon: Award },
                  { label: 'Fee Balance', val: `PKR ${outstanding.toLocaleString()}`, sub: `${childFees.length} challan(s)`, color: outstanding > 0 ? '#F5B942' : '#1EF0A8', icon: Wallet },
                ].map((item) => {
                  const Icon = item.icon;
                  return (
                    <div key={item.label} className={`flex items-center gap-3 p-2.5 rounded-[11px] border ${rowCardCls}`}>
                      <span className="w-8 h-8 rounded-[9px] border flex items-center justify-center shrink-0" style={{ backgroundColor: `${item.color}18`, borderColor: `${item.color}48`, color: item.color }}>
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

              <div className={`lg:col-span-6 p-4 flex flex-col items-center justify-between ${darkMode ? 'synvora-radial-hero hud-frame-quad rounded-[18px]' : 'syn-panel-light'}`}>
                <div className="w-full flex items-center justify-between text-[10px] font-mono uppercase tracking-[0.18em]">
                  <span className={darkMode ? 'text-[#00D9FF]' : 'text-[#287BFF]'}>Guardian Command</span>
                  <span className={mutedCls}>{activeChild.admissionNo}</span>
                </div>
                <HolographicGlobeCore title="FAMILY" subtitle="GUARDIAN HUB" version={`${children.length} LINKED`} size={255} />
                <div className="w-full flex items-center justify-between text-[10px] font-mono text-[#91A4BD]">
                  <span className="truncate">{activeChild.name}</span>
                  <span className="text-[#1EF0A8] shrink-0">● LINKED</span>
                </div>
              </div>

              <div className={`lg:col-span-3 p-4 flex flex-col justify-between gap-2 ${darkMode ? 'hud-panel' : 'syn-panel-light'}`}>
                <div className={`text-[10px] font-mono uppercase tracking-[0.18em] font-semibold ${darkMode ? 'text-[#00D9FF]' : 'text-[#287BFF]'}`}>Quick Commands</div>
                <HudQuickCommand label="Message Teacher" icon={MessageSquare} dark={darkMode} onClick={() => setTab('messages')} />
                <HudQuickCommand label="Fees & Receipts" icon={Wallet} dark={darkMode} onClick={() => setTab('fees')} />
                <HudQuickCommand label="Results & Homework" icon={Award} dark={darkMode} onClick={() => setTab('academics')} />
                <HudQuickCommand label="Ask Nova AI" icon={Sparkles} dark={darkMode} onClick={() => setTab('nova')} />
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
              <div className={`lg:col-span-5 p-5 ${darkMode ? 'hud-panel' : 'syn-panel-light'}`}>
                <div className={`text-[10px] font-mono uppercase tracking-[0.18em] font-semibold mb-3 ${darkMode ? 'text-[#00D9FF]' : 'text-[#287BFF]'}`}>Student Monitor</div>
                <div className="grid grid-cols-3 gap-2">
                  <HudArcGauge percent={attRate} label="Attend." color="#00D9FF" dark={darkMode} size={100} />
                  <HudArcGauge percent={examAvg} label="Exams" color="#875BFF" dark={darkMode} size={100} />
                  <HudArcGauge percent={feePct} label="Fees" sublabel="Paid ratio" color="#1EF0A8" dark={darkMode} size={100} />
                </div>
              </div>
              <div className="lg:col-span-7 grid sm:grid-cols-2 gap-4">
                <Panel title="Exam Results" action={<Award className="w-4 h-4 text-[#00D9FF]" />} dark={darkMode}>
                  {childExams.length === 0 ? (
                    <EmptyState title="No exam records" description="Released results will display here." dark={darkMode} />
                  ) : (
                    <div className="space-y-2 text-xs">
                      {childExams.slice(0, 3).map((e) => (
                        <div key={e.id} className={`p-3 rounded-[10px] border flex justify-between items-center ${rowCardCls}`}>
                          <span className="font-bold truncate pr-2">{e.subject}</span>
                          <span className="font-mono font-bold text-[#00D9FF]">{e.grade}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </Panel>
                <Panel title="Attendance Log" action={<BookOpen className="w-4 h-4 text-[#1EF0A8]" />} dark={darkMode}>
                  {childAttendance.length === 0 ? (
                    <EmptyState title="No attendance logged" description="Daily records appear automatically." dark={darkMode} />
                  ) : (
                    <div className="space-y-2 text-xs">
                      {childAttendance.slice(0, 3).map((a) => (
                        <div key={a.id} className={`p-3 rounded-[10px] border flex justify-between items-center ${rowCardCls}`}>
                          <span className="font-mono tabular-nums">{a.date}</span>
                          <StatusIndicator label={a.status} tone={a.status === 'present' ? 'green' : a.status === 'absent' ? 'red' : 'amber'} dark={darkMode} />
                        </div>
                      ))}
                    </div>
                  )}
                </Panel>
              </div>
            </div>
          </div>
        );
      })()}

      {tab === 'academics' && data && activeChild && (
        <div className="grid lg:grid-cols-2 gap-5">
          <Panel title={`${activeChild.name} — Exam Grades`} dark={darkMode}>
            {childExams.length === 0 ? (
              <EmptyState title="No exam grades yet" description="Published scores will display in this table." dark={darkMode} />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead><tr className={`border-b ${tableHeadCls}`}><th className="py-2 pr-3 font-medium">Subject</th><th className="py-2 pr-3 font-medium">Term</th><th className="py-2 text-right font-medium">Score</th><th className="py-2 text-right font-medium">Grade</th></tr></thead>
                  <tbody className={`divide-y ${tableDivideCls}`}>
                    {childExams.map((e) => (
                      <tr key={e.id}><td className="py-2.5 pr-3 font-medium">{e.subject}</td><td className="py-2.5 pr-3">{e.term}</td><td className="py-2.5 text-right font-mono tabular-nums">{e.score}/{e.maxScore}</td><td className="py-2.5 text-right font-mono font-bold text-[#20C9E8]">{e.grade}</td></tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Panel>
          <Panel title="Class Homework & Assignments" dark={darkMode}>
            {data.assignments.length === 0 ? (
              <EmptyState title="No homework posted" description="Class assignments and due dates appear here." dark={darkMode} />
            ) : (
              <div className="space-y-3">
                {data.assignments.map((a) => (
                  <div key={a.id} className={`p-3.5 rounded-[12px] border text-xs ${rowCardCls}`}>
                    <div className="flex justify-between font-bold"><span>{a.title}</span><span className="font-mono text-[#20C9E8]">Due {a.dueDate}</span></div>
                    <p className={`${mutedCls} mt-1`}>{a.subject} · {a.instructions}</p>
                  </div>
                ))}
              </div>
            )}
          </Panel>
        </div>
      )}

      {tab === 'fees' && activeChild && (
        <Panel title={`${activeChild.name} — Fee Challans & Payment History`} dark={darkMode}>
          {childFees.length === 0 ? (
            <EmptyState title="No fee challans on record" description="Issued tuition challans and receipt confirmations appear here." dark={darkMode} />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead><tr className={`border-b ${tableHeadCls}`}><th className="py-2 pr-3 font-medium">Challan</th><th className="py-2 pr-3 font-medium">Category</th><th className="py-2 pr-3 text-right font-medium">Net</th><th className="py-2 pr-3 text-right font-medium">Paid</th><th className="py-2 pr-3 text-right font-medium">Balance</th><th className="py-2 font-medium">Status / Receipt</th></tr></thead>
                <tbody className={`divide-y ${tableDivideCls}`}>
                  {childFees.map((f) => (
                    <tr key={f.id}>
                      <td className="py-2.5 pr-3 font-mono text-[11px]">{f.challanNo}</td>
                      <td className="py-2.5 pr-3">{f.category} ({f.term})</td>
                      <td className="py-2.5 pr-3 text-right font-mono tabular-nums">{Math.max(0, f.amount - f.discount).toLocaleString()}</td>
                      <td className="py-2.5 pr-3 text-right font-mono tabular-nums text-[#25C98A]">{f.paidAmount.toLocaleString()}</td>
                      <td className="py-2.5 pr-3 text-right font-mono tabular-nums">{calculateFeeBalance(f).toLocaleString()}</td>
                      <td className="py-2.5">
                        <StatusIndicator label={`${f.status}${f.receiptNo ? ` · ${f.receiptNo}` : ''}`} tone={calculateFeeBalance(f) === 0 ? 'green' : 'amber'} dark={darkMode} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Panel>
      )}

      {tab === 'messages' && <MessagingWorkspace user={user} dark={darkMode} preselectedChildId={activeChild?.id} />}

      {tab === 'timetable' && data && (
        <Panel title="Weekly Timetable" dark={darkMode}>
          {data.timetables.length === 0 ? (
            <EmptyState title="No timetable published" description="Weekly schedule periods will appear here once finalized." dark={darkMode} />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead><tr className={`border-b ${tableHeadCls}`}><th className="py-2 pr-3 font-medium">Day</th><th className="py-2 pr-3 font-medium">Time</th><th className="py-2 pr-3 font-medium">Class</th><th className="py-2 pr-3 font-medium">Subject</th><th className="py-2 font-medium">Teacher</th></tr></thead>
                <tbody className={`divide-y ${tableDivideCls}`}>
                  {data.timetables.map((t) => (
                    <tr key={t.id}><td className="py-2.5 pr-3 font-bold">{t.day}</td><td className="py-2.5 pr-3 font-mono tabular-nums">{t.period}</td><td className="py-2.5 pr-3">{t.classOrProgram}</td><td className="py-2.5 pr-3">{t.subject}</td><td className="py-2.5">{t.teacher}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Panel>
      )}

      {tab === 'requests' && activeChild && (
        <div className="grid lg:grid-cols-2 gap-5">
          <Panel title={`Request Record Correction (${activeChild.name})`} dark={darkMode} hudCorners>
            <form onSubmit={submitCorrection} className="space-y-3">
              <select value={corrArea} onChange={(e) => setCorrArea(e.target.value as CorrectionRequestRecord['recordArea'])} className={`w-full px-3.5 py-2.5 rounded-[10px] border text-xs outline-none ${inputCls}`}>
                <option value="attendance">Attendance Correction</option><option value="profile">Profile Information</option><option value="exam_result">Exam Result Review</option><option value="fee_challan">Fee Challan Query</option><option value="document">Official Document</option>
              </select>
              <textarea required minLength={8} rows={3} placeholder="Describe the correction needed…" value={corrText} onChange={(e) => setCorrText(e.target.value)} className={`w-full px-3.5 py-2.5 rounded-[10px] border text-xs outline-none ${inputCls}`} />
              <button type="submit" className="px-5 py-2.5 rounded-[10px] syn-btn-primary text-xs font-semibold">Submit Correction Request</button>
            </form>
          </Panel>

          <div className="space-y-4">
            <Panel title="Official Documents" action={<FileText className="w-4 h-4 text-[#20C9E8]" />} dark={darkMode}>
              {childDocs.length === 0 ? (
                <EmptyState title="No documents issued" description={`No official certificates have been issued yet for ${activeChild.name}.`} dark={darkMode} />
              ) : (
                <div className="space-y-2">
                  {childDocs.map((d) => (
                    <div key={d.id} className={`p-3.5 rounded-[12px] border text-xs ${rowCardCls}`}>
                      <div className="font-bold">{d.title}</div>
                      <div className={`${mutedCls} font-mono text-[11px] mt-0.5`}>{d.docCode} · {d.issuedAt}</div>
                    </div>
                  ))}
                </div>
              )}
            </Panel>
            <Panel title="Correction Request Status" dark={darkMode}>
              {childCorrections.length === 0 ? (
                <EmptyState title="No open requests" description="Your submitted correction requests and review status appear here." dark={darkMode} />
              ) : (
                <div className="space-y-2">
                  {childCorrections.map((c) => (
                    <div key={c.id} className={`p-3.5 rounded-[12px] border text-xs ${rowCardCls}`}>
                      <div className="flex justify-between items-center font-bold"><span className="capitalize">{c.recordArea.replace('_', ' ')}</span><StatusIndicator label={c.status} tone="amber" dark={darkMode} /></div>
                      <p className={`${mutedCls} mt-1`}>{c.description}</p>
                    </div>
                  ))}
                </div>
              )}
            </Panel>
          </div>
        </div>
      )}

      {tab === 'notices' && data && (
        data.notices.length === 0 ? (
          <EmptyState title="No school notices posted" description="Announcements and reminders from the school office will display here." dark={darkMode} />
        ) : (
          <div className="space-y-3">
            {data.notices.map((n) => (
              <Panel key={n.id} dark={darkMode}>
                <div className="flex justify-between items-center mb-1.5"><h3 className="font-display text-sm font-bold">{n.title}</h3><StatusIndicator label={n.category} tone={n.category === 'urgent' ? 'red' : 'cyan'} dark={darkMode} /></div>
                <p className={`text-xs ${mutedCls}`}>{n.body}</p>
              </Panel>
            ))}
          </div>
        )
      )}

      {tab === 'nova' && (
        <AIWorkspace
          assistant="nova"
          dark={darkMode}
          title="Nova — Family Academic Advisor"
          suggestions={[
            `Summarize ${activeChild?.name ?? 'my children'}’s attendance and exam results in a table.`,
            'List all unpaid or upcoming fee challans for my linked children.',
            'Mere bachon ka fee aur attendance status Roman Urdu mein samjhao.',
          ]}
        />
      )}

      {tab === 'security' && <PasskeyManager dark={darkMode} />}
    </DashboardShell>
  );
}

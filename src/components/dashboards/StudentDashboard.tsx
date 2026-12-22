import { useEffect, useState } from 'react';
import {
  Award,
  BookOpen,
  CalendarClock,
  CheckCircle2,
  FileText,
  Fingerprint,
  LayoutDashboard,
  Megaphone,
  Sparkles,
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
import { PasskeyManager } from '../PasskeyManager';
import {
  CommandBanner,
  EmptyState,
  Panel,
  SkeletonGrid,
  StatusIndicator,
  TelemetryRing,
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

export function StudentDashboard({ user, darkMode, onToggleDark, onLogout }: Props) {
  const [data, setData] = useState<Bundle | null>(null);
  const [tab, setTab] = useState('home');
  const [toast, setToast] = useState<string | null>(null);
  const [reqArea, setReqArea] = useState<CorrectionRequestRecord['recordArea']>('profile');
  const [reqDesc, setReqDesc] = useState('');

  async function load() {
    const res = await apiGet<Bundle>('/api/tenant/dashboard');
    setData(res);
  }

  useEffect(() => {
    load().catch(() => undefined);
  }, []);

  const me = data?.students[0];
  const attRate = calculateAttendanceRate((data?.attendance ?? []).map((a) => a.status));
  const feeDue = (data?.fees ?? []).reduce((s, f) => s + calculateFeeBalance(f), 0);

  async function submitCorrection(e: React.FormEvent) {
    e.preventDefault();
    if (!me) return;
    await apiPost('/api/tenant/corrections', { studentId: me.id, recordArea: reqArea, description: reqDesc });
    setReqDesc('');
    setToast('Support / correction request submitted to your school office.');
    window.setTimeout(() => setToast(null), 3500);
    await load();
  }

  const navItems: NavItem[] = [
    { id: 'home', label: 'My Learning Hub', icon: LayoutDashboard },
    { id: 'academics', label: 'Results & Homework', icon: Award },
    { id: 'timetable', label: 'Timetable', icon: CalendarClock },
    { id: 'fees', label: 'Fees & Receipts', icon: Wallet },
    { id: 'docs', label: 'Certificates & Help', icon: FileText },
    { id: 'notices', label: 'Notices', icon: Megaphone },
    { id: 'nova', label: 'Nova Study AI', icon: Sparkles },
    { id: 'security', label: 'Passkeys', icon: Fingerprint },
  ];

  const rowCardCls = darkMode ? 'bg-[#070E1C]/88 border-[#1B3656]' : 'bg-[#F8FAFD] border-[#D6E0EE]';
  const inputCls = darkMode
    ? 'bg-[#070E1C] border-[#1B3656] text-[#F1F6FF] placeholder:text-[#91A4BD]/55 focus:border-[#00D9FF]'
    : 'bg-white border-[#CBD7E8] text-[#0B1220] focus:border-[#287BFF]';
  const mutedCls = darkMode ? 'text-[#91A4BD]' : 'text-[#4B5C75]';
  const tableHeadCls = darkMode ? 'border-[#1B3656] text-[#91A4BD]' : 'border-[#D6E0EE] text-[#4B5C75]';
  const tableDivideCls = darkMode ? 'divide-[#1B3656]/60' : 'divide-[#E2E8F0]';
  const isLoadingData = !data && tab !== 'nova' && tab !== 'security';

  return (
    <DashboardShell
      user={user}
      roleLabel="Student Portal"
      brandTitle={data?.institution?.name ?? user.institutionName ?? 'Student Portal'}
      brandSubtitle={me ? `${me.classOrProgram} · ${me.sectionOrSemester}` : 'My Campus'}
      brandAccentClass="bg-gradient-to-br from-[#8766F5] to-[#3478F6]"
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

      {isLoadingData && <SkeletonGrid count={3} dark={darkMode} />}

      {tab === 'home' && data && (() => {
        const examAvg = data.exams.length > 0
          ? Math.round(data.exams.reduce((s, e) => s + (e.maxScore ? (e.score / e.maxScore) * 100 : 0), 0) / data.exams.length)
          : 0;
        const cgpaPct = me?.cgpa ? Math.min(100, Math.round((me.cgpa / 4) * 100)) : 0;

        return (
          <div className="space-y-5">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
              <div className={`lg:col-span-3 p-4 flex flex-col justify-between gap-2.5 ${darkMode ? 'hud-panel' : 'syn-panel-light'}`}>
                <div className={`text-[10px] font-mono uppercase tracking-[0.18em] font-semibold ${darkMode ? 'text-[#00D9FF]' : 'text-[#287BFF]'}`}>Student Snapshot</div>
                <div className={`p-3 rounded-[11px] border ${rowCardCls}`}>
                  <div className={`text-[10px] font-mono uppercase ${mutedCls}`}>CGPA</div>
                  <div className="font-display text-2xl font-bold font-mono tabular-nums mt-0.5">{me?.cgpa?.toFixed(2) ?? '—'}</div>
                </div>
                <div className={`p-3 rounded-[11px] border ${rowCardCls}`}>
                  <div className={`text-[10px] font-mono uppercase ${mutedCls}`}>Attendance Rate</div>
                  <div className="font-display text-xl font-bold font-mono tabular-nums text-[#00D9FF] mt-0.5">{attRate}%</div>
                </div>
                <div className={`p-3 rounded-[11px] border ${rowCardCls}`}>
                  <div className={`text-[10px] font-mono uppercase ${mutedCls}`}>Pending Fee Due</div>
                  <div className="font-display text-lg font-bold font-mono tabular-nums text-[#F5B942] mt-0.5">PKR {feeDue.toLocaleString()}</div>
                </div>
              </div>

              <div className={`lg:col-span-6 p-4 flex flex-col items-center justify-between ${darkMode ? 'synvora-radial-hero hud-frame-quad rounded-[18px]' : 'syn-panel-light'}`}>
                <div className="w-full flex items-center justify-between text-[10px] font-mono uppercase tracking-[0.18em]">
                  <span className={darkMode ? 'text-[#00D9FF]' : 'text-[#287BFF]'}>Learning Hub</span>
                  <span className={mutedCls}>{me?.admissionNo ?? 'PORTAL'}</span>
                </div>
                <HolographicGlobeCore title="LEARN" subtitle="STUDENT CORE" version={me?.classOrProgram || 'ACTIVE'} size={255} />
                <div className="w-full flex items-center justify-between text-[10px] font-mono text-[#91A4BD]">
                  <span className="truncate">{me?.name ?? user.name}</span>
                  <span className="text-[#1EF0A8] shrink-0">● ACTIVE</span>
                </div>
              </div>

              <div className={`lg:col-span-3 p-4 flex flex-col justify-between gap-2 ${darkMode ? 'hud-panel' : 'syn-panel-light'}`}>
                <div className={`text-[10px] font-mono uppercase tracking-[0.18em] font-semibold ${darkMode ? 'text-[#00D9FF]' : 'text-[#287BFF]'}`}>Quick Commands</div>
                <HudQuickCommand label="Results & Homework" icon={Award} dark={darkMode} onClick={() => setTab('academics')} />
                <HudQuickCommand label="Class Timetable" icon={CalendarClock} dark={darkMode} onClick={() => setTab('timetable')} />
                <HudQuickCommand label="Fees & Receipts" icon={Wallet} dark={darkMode} onClick={() => setTab('fees')} />
                <HudQuickCommand label="Ask Nova Study AI" icon={Sparkles} dark={darkMode} onClick={() => setTab('nova')} />
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
              <div className={`lg:col-span-5 p-5 ${darkMode ? 'hud-panel' : 'syn-panel-light'}`}>
                <div className={`text-[10px] font-mono uppercase tracking-[0.18em] font-semibold mb-3 ${darkMode ? 'text-[#00D9FF]' : 'text-[#287BFF]'}`}>Academic Progress</div>
                <div className="grid grid-cols-3 gap-2">
                  <HudArcGauge percent={attRate} label="Attend." color="#00D9FF" dark={darkMode} size={100} />
                  <HudArcGauge percent={examAvg} label="Exams" color="#1EF0A8" dark={darkMode} size={100} />
                  <HudArcGauge percent={cgpaPct} label="CGPA" sublabel={me?.cgpa ? `${me.cgpa.toFixed(2)}/4.0` : 'Pending'} color="#875BFF" dark={darkMode} size={100} />
                </div>
              </div>
              <div className={`lg:col-span-7 grid sm:grid-cols-2 gap-4`}>
                <Panel title="Upcoming Assignments" action={<BookOpen className="w-4 h-4 text-[#00D9FF]" />} dark={darkMode}>
                  {data.assignments.length === 0 ? (
                    <EmptyState title="No upcoming assignments" description="Homework posted by your teachers appears here." dark={darkMode} />
                  ) : (
                    <div className="space-y-2 text-xs">
                      {data.assignments.slice(0, 3).map((a) => (
                        <div key={a.id} className={`p-3 rounded-[10px] border ${rowCardCls}`}>
                          <div className="font-bold truncate">{a.title}</div>
                          <div className={`font-mono text-[10px] text-[#00D9FF] mt-0.5`}>Due {a.dueDate}</div>
                        </div>
                      ))}
                    </div>
                  )}
                </Panel>
                <Panel title="Published Grades" action={<Award className="w-4 h-4 text-[#875BFF]" />} dark={darkMode}>
                  {data.exams.length === 0 ? (
                    <EmptyState title="No grades yet" description="Released exam grades appear here automatically." dark={darkMode} />
                  ) : (
                    <div className="space-y-2 text-xs">
                      {data.exams.slice(0, 3).map((e) => (
                        <div key={e.id} className={`p-3 rounded-[10px] border flex justify-between items-center ${rowCardCls}`}>
                          <span className="font-bold truncate pr-2">{e.subject}</span>
                          <span className="font-mono font-bold text-[#00D9FF] shrink-0">{e.grade}</span>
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

      {tab === 'academics' && data && (
        <div className="grid lg:grid-cols-2 gap-5">
          <Panel title="Published Exam Results" dark={darkMode}>
            {data.exams.length === 0 ? (
              <EmptyState title="No results published" description="Your term results and grades will appear here once released." dark={darkMode} />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead><tr className={`border-b ${tableHeadCls}`}><th className="py-2 pr-3 font-medium">Subject</th><th className="py-2 pr-3 font-medium">Term</th><th className="py-2 text-right font-medium">Score</th><th className="py-2 text-right font-medium">Grade</th></tr></thead>
                  <tbody className={`divide-y ${tableDivideCls}`}>
                    {data.exams.map((e) => (
                      <tr key={e.id}><td className="py-2.5 pr-3 font-medium">{e.subject}</td><td className="py-2.5 pr-3">{e.term}</td><td className="py-2.5 text-right font-mono tabular-nums">{e.score}/{e.maxScore}</td><td className="py-2.5 text-right font-mono font-bold text-[#20C9E8]">{e.grade}</td></tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Panel>
          <Panel title="Homework & Deadlines" dark={darkMode}>
            {data.assignments.length === 0 ? (
              <EmptyState title="No homework deadlines" description="All assigned tasks and deadlines will show here." dark={darkMode} />
            ) : (
              <div className="space-y-3">
                {data.assignments.map((a) => (
                  <div key={a.id} className={`p-3.5 rounded-[12px] border text-xs ${rowCardCls}`}>
                    <div className="flex justify-between font-bold"><span>{a.title}</span><StatusIndicator label={a.status} tone="cyan" dark={darkMode} /></div>
                    <p className={`${mutedCls} mt-1`}>{a.instructions}</p>
                    <div className={`text-[11px] font-mono mt-1.5 ${mutedCls}`}>Due {a.dueDate} · Teacher: {a.teacher}</div>
                  </div>
                ))}
              </div>
            )}
          </Panel>
        </div>
      )}

      {tab === 'timetable' && data && (
        <Panel title="My Class Timetable" dark={darkMode}>
          {data.timetables.length === 0 ? (
            <EmptyState title="No timetable assigned" description="Your weekly class schedule will appear here once published." dark={darkMode} />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead><tr className={`border-b ${tableHeadCls}`}><th className="py-2 pr-3 font-medium">Day</th><th className="py-2 pr-3 font-medium">Time</th><th className="py-2 pr-3 font-medium">Subject</th><th className="py-2 pr-3 font-medium">Teacher</th><th className="py-2 font-medium">Room</th></tr></thead>
                <tbody className={`divide-y ${tableDivideCls}`}>
                  {data.timetables.map((t) => (
                    <tr key={t.id}><td className="py-2.5 pr-3 font-bold">{t.day}</td><td className="py-2.5 pr-3 font-mono tabular-nums">{t.period}</td><td className="py-2.5 pr-3">{t.subject}</td><td className="py-2.5 pr-3">{t.teacher}</td><td className="py-2.5 font-mono text-[#20C9E8]">{t.room}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Panel>
      )}

      {tab === 'fees' && data && (
        <Panel title="Authorized Fee Challans" dark={darkMode}>
          {data.fees.length === 0 ? (
            <EmptyState title="No fee challans issued" description="Issued tuition challans and payment receipts appear here." dark={darkMode} />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead><tr className={`border-b ${tableHeadCls}`}><th className="py-2 pr-3 font-medium">Challan</th><th className="py-2 pr-3 font-medium">Term</th><th className="py-2 pr-3 text-right font-medium">Net</th><th className="py-2 pr-3 text-right font-medium">Paid</th><th className="py-2 pr-3 text-right font-medium">Balance</th><th className="py-2 font-medium">Status</th></tr></thead>
                <tbody className={`divide-y ${tableDivideCls}`}>
                  {data.fees.map((f) => (
                    <tr key={f.id}>
                      <td className="py-2.5 pr-3 font-mono text-[11px]">{f.challanNo}</td>
                      <td className="py-2.5 pr-3">{f.term}</td>
                      <td className="py-2.5 pr-3 text-right font-mono tabular-nums">{Math.max(0, f.amount - f.discount).toLocaleString()}</td>
                      <td className="py-2.5 pr-3 text-right font-mono tabular-nums text-[#25C98A]">{f.paidAmount.toLocaleString()}</td>
                      <td className="py-2.5 pr-3 text-right font-mono tabular-nums">{calculateFeeBalance(f).toLocaleString()}</td>
                      <td className="py-2.5"><StatusIndicator label={f.status} tone={calculateFeeBalance(f) === 0 ? 'green' : 'amber'} dark={darkMode} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Panel>
      )}

      {tab === 'docs' && data && (
        <div className="grid lg:grid-cols-2 gap-5">
          <Panel title="My Certificates & Documents" dark={darkMode}>
            {data.documents.length === 0 ? (
              <EmptyState title="No issued documents yet" description="Official transcripts and certificates issued to you will appear here." dark={darkMode} />
            ) : (
              <div className="space-y-2.5">
                {data.documents.map((d) => (
                  <div key={d.id} className={`p-3.5 rounded-[12px] border text-xs ${rowCardCls}`}>
                    <div className="font-bold">{d.title}</div>
                    <div className={`${mutedCls} mt-0.5 font-mono text-[11px]`}>{d.docCode} · Issued {d.issuedAt}</div>
                  </div>
                ))}
              </div>
            )}
          </Panel>
          <Panel title="Submit Support / Correction Request" dark={darkMode} hudCorners>
            <form onSubmit={submitCorrection} className="space-y-3">
              <select value={reqArea} onChange={(e) => setReqArea(e.target.value as CorrectionRequestRecord['recordArea'])} className={`w-full px-3.5 py-2.5 rounded-[10px] border text-xs outline-none ${inputCls}`}>
                <option value="profile">Profile Details</option><option value="attendance">Attendance Record</option><option value="exam_result">Exam Result</option><option value="document">Certificate / Document</option>
              </select>
              <textarea required minLength={8} rows={3} placeholder="Explain what needs review…" value={reqDesc} onChange={(e) => setReqDesc(e.target.value)} className={`w-full px-3.5 py-2.5 rounded-[10px] border text-xs outline-none ${inputCls}`} />
              <button type="submit" disabled={!me} className="px-5 py-2.5 rounded-[10px] syn-btn-primary text-xs font-semibold disabled:opacity-50">Submit Request</button>
            </form>
          </Panel>
        </div>
      )}

      {tab === 'notices' && data && (
        data.notices.length === 0 ? (
          <EmptyState title="No notices posted" description="Campus announcements and urgent alerts will display here." dark={darkMode} />
        ) : (
          <div className="space-y-3">
            {data.notices.map((n) => (
              <Panel key={n.id} dark={darkMode}>
                <div className="flex justify-between items-center mb-1.5">
                  <h3 className="font-display text-sm font-bold">{n.title}</h3>
                  <StatusIndicator label={n.category} tone={n.category === 'urgent' ? 'red' : 'cyan'} dark={darkMode} />
                </div>
                <p className={`text-xs leading-relaxed ${mutedCls}`}>{n.body}</p>
              </Panel>
            ))}
          </div>
        )
      )}

      {tab === 'nova' && (
        <AIWorkspace
          assistant="nova"
          dark={darkMode}
          title="Nova — Your Study & Portal Assistant"
          suggestions={[
            'Summarize my published exam grades in a table and calculate my average.',
            'What is my current attendance rate and fee status?',
            'Mera timetable aur homework deadlines batao.',
          ]}
        />
      )}

      {tab === 'security' && <PasskeyManager dark={darkMode} />}
    </DashboardShell>
  );
}

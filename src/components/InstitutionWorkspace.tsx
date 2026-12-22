import { useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Activity,
  AlertTriangle,
  BookOpen,
  ClipboardCheck,
  Download,
  Eye,
  FileText,
  Fingerprint,
  GraduationCap,
  HelpCircle,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  Moon,
  Pencil,
  Plus,
  Printer,
  Search,
  Settings,
  Sparkles,
  Sun,
  Trash2,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { calculateAttendanceRate, calculateFeeBalance, hasPermission } from '../shared/rules';
import { CopyrightFooter } from './CopyrightFooter';
import {
  ALL_MODULES,
  type AcademicUnit,
  type AdmissionRecord,
  type AssignmentRecord,
  type AttendanceRecord,
  type DocumentRecord,
  type ExamRecord,
  type FeeChallan,
  type HostelRoom,
  type Institution,
  type InventoryItem,
  type LibraryBook,
  type ModuleKey,
  type NoticeRecord,
  type PayrollRecord,
  type PublicUser,
  type StaffRecord,
  type StudentRecord,
  type TimetableEntry,
  type TransportRoute,
} from '../shared/types';
import { apiDelete, apiGet, apiPatch, apiPost } from '../utils/api';
import { AIWorkspace } from './AIWorkspace';
import { MessagingWorkspace } from './MessagingWorkspace';
import { PasskeyManager } from './PasskeyManager';
import { ConfirmModal, type ConfirmDialogState } from './owner/OwnerExtraTabs';
import { EditStaffModal, EditStudentModal, FeeReceiptModal, StudentDetailModal } from './institution/InstitutionModals';
import {
  CommandAmbientBackdrop,
  EmptyState,
  MetricCard,
  Panel,
  SkeletonGrid,
  StatusIndicator,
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

interface DashboardPayload {
  institution: Institution;
  students: StudentRecord[];
  staff: StaffRecord[];
  admissions: AdmissionRecord[];
  attendance: AttendanceRecord[];
  academics: AcademicUnit[];
  exams: ExamRecord[];
  fees: FeeChallan[];
  timetables: TimetableEntry[];
  assignments: AssignmentRecord[];
  notices: NoticeRecord[];
  library: LibraryBook[];
  transport: TransportRoute[];
  payroll: PayrollRecord[];
  inventory: InventoryItem[];
  hostel: HostelRoom[];
  documents: DocumentRecord[];
  conflicts: Array<{ entryA: string; entryB: string; day: string; period: string; reason: string }>;
}

interface InstitutionWorkspaceProps {
  user: PublicUser;
  darkMode: boolean;
  onToggleDark: () => void;
  onLogout: () => void;
  onNavigate: (path: string) => void;
}

type ViewTab = 'overview' | ModuleKey | 'nova' | 'messages' | 'passkeys' | 'settings';

export function InstitutionWorkspace({
  user,
  darkMode,
  onToggleDark,
  onLogout,
  onNavigate,
}: InstitutionWorkspaceProps) {
  const [data, setData] = useState<DashboardPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<ViewTab>('overview');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [moduleFilter, setModuleFilter] = useState('');

  // Simple inline form states
  const [studentForm, setStudentForm] = useState({ name: '', gender: 'Male', dob: '2011-05-10', classOrProgram: 'Grade 10', sectionOrSemester: 'Section A', guardianName: '', guardianPhone: '', email: '' });
  const [staffForm, setStaffForm] = useState({ name: '', roleTitle: 'Teacher', department: 'Academics', email: '', phone: '', baseSalary: 50000, allowances: 0, deductions: 0 });
  const [admissionForm, setAdmissionForm] = useState({ applicantName: '', guardianName: '', targetProgram: 'Grade 9', email: '', phone: '', previousSchool: '' });
  const [noticeForm, setNoticeForm] = useState({ title: '', category: 'announcement' as NoticeRecord['category'], audience: 'all' as NoticeRecord['audience'], body: '' });
  const [feeForm, setFeeForm] = useState({ studentId: '', studentName: '', category: 'Tuition Fee', term: 'Q1 2027', amount: 25000, discount: 0, dueDate: '2027-01-15' });
  const [examForm, setExamForm] = useState({ examTitle: 'Final Term', term: 'Term 2', subject: 'Physics', studentId: '', studentName: '', classOrProgram: 'Grade 10', score: 85, maxScore: 100 });
  const [timetableForm, setTimetableForm] = useState({ day: 'Mon' as TimetableEntry['day'], period: '08:30–09:15', classOrProgram: '', subject: '', teacher: '', room: '' });
  const [bookForm, setBookForm] = useState({ isbn: '', title: '', author: '', category: 'Science', copiesTotal: 5 });
  const [assignForm, setAssignForm] = useState({ title: '', subject: 'Physics', classOrProgram: 'Grade 10-A', dueDate: '2027-01-10', instructions: '' });
  const [brandColor, setBrandColor] = useState('#1E40AF');

  // Search, filter, detail, edit & confirmation modal states
  const [studentSearch, setStudentSearch] = useState('');
  const [staffSearch, setStaffSearch] = useState('');
  const [attSearch, setAttSearch] = useState('');
  const [examSearch, setExamSearch] = useState('');
  const [feeSearch, setFeeSearch] = useState('');
  const [feeStatusFilter, setFeeStatusFilter] = useState('ALL');
  const [librarySearch, setLibrarySearch] = useState('');
  const [viewingStudent, setViewingStudent] = useState<StudentRecord | null>(null);
  const [editingStudent, setEditingStudent] = useState<StudentRecord | null>(null);
  const [editingStaff, setEditingStaff] = useState<StaffRecord | null>(null);
  const [receiptChallan, setReceiptChallan] = useState<FeeChallan | null>(null);
  const [confirmDialog, setConfirmDialog] = useState<ConfirmDialogState | null>(null);

  const isPortalUser = user.role === 'STUDENT' || user.role === 'PARENT';

  async function loadDashboard() {
    setLoading(true);
    setError(null);
    try {
      const res = await apiGet<DashboardPayload>('/api/tenant/dashboard');
      setData(res);
      setBrandColor(res.institution.primaryColor);
      if (res.students.length > 0 && !feeForm.studentId) {
        setFeeForm((p) => ({ ...p, studentId: res.students[0].id, studentName: res.students[0].name }));
        setExamForm((p) => ({ ...p, studentId: res.students[0].id, studentName: res.students[0].name, classOrProgram: res.students[0].classOrProgram }));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load workspace data.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadDashboard();
  }, [user.id]);

  function showToast(msg: string) {
    setFeedback(msg);
    window.setTimeout(() => setFeedback(null), 3500);
  }

  const enabledModules = (data?.institution?.enabledModules ?? user.enabledModules ?? []).filter((modKey) => {
    if (isPortalUser) {
      return ['attendance', 'timetables', 'assignments', 'examinations', 'fees', 'communication', 'library', 'documents'].includes(modKey);
    }
    return true;
  });

  const navModules = ALL_MODULES.filter((m) => enabledModules.includes(m.key));

  async function handleAddStudent(e: React.FormEvent) {
    e.preventDefault();
    try {
      await apiPost('/api/tenant/students', studentForm);
      setStudentForm({ name: '', gender: 'Male', dob: '2011-05-10', classOrProgram: 'Grade 10', sectionOrSemester: 'Section A', guardianName: '', guardianPhone: '', email: '' });
      showToast('Student enrolled inside isolated tenant vault.');
      await loadDashboard();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to enroll student.');
    }
  }

  async function handleAddAdmission(e: React.FormEvent) {
    e.preventDefault();
    try {
      await apiPost('/api/tenant/admissions', admissionForm);
      setAdmissionForm({ applicantName: '', guardianName: '', targetProgram: 'Grade 9', email: '', phone: '', previousSchool: '' });
      showToast('Admission application created.');
      await loadDashboard();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create admission.');
    }
  }

  async function handleAdmissionStatus(id: string, status: AdmissionRecord['status']) {
    try {
      await apiPatch(`/api/tenant/admissions/${id}`, { status });
      showToast(`Admission status updated to ${status}.`);
      await loadDashboard();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update status.');
    }
  }

  async function handleMarkAttendance(student: StudentRecord, status: AttendanceRecord['status']) {
    try {
      await apiPost('/api/tenant/attendance', {
        date: new Date().toISOString().slice(0, 10),
        entityType: 'student',
        entityId: student.id,
        entityName: student.name,
        classOrDept: `${student.classOrProgram}-${student.sectionOrSemester}`,
        status,
      });
      showToast(`Marked ${student.name} as ${status}.`);
      await loadDashboard();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to mark attendance.');
    }
  }

  async function handleRecordPayment(challan: FeeChallan) {
    const due = calculateFeeBalance(challan);
    if (due <= 0) return;
    try {
      await apiPost(`/api/tenant/fees/${challan.id}/pay`, { amount: due });
      showToast(`Payment recorded for ${challan.challanNo}.`);
      await loadDashboard();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to record payment.');
    }
  }

  async function handlePublishExam(id: string) {
    try {
      await apiPatch(`/api/tenant/exams/${id}/publish`);
      showToast('Result published to Student and Parent portals.');
      await loadDashboard();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to publish exam.');
    }
  }

  async function handleAddStaff(e: React.FormEvent) {
    e.preventDefault();
    try {
      await apiPost('/api/tenant/staff', {
        ...staffForm,
        baseSalary: Number(staffForm.baseSalary),
        allowances: Number(staffForm.allowances),
        deductions: Number(staffForm.deductions),
      });
      setStaffForm({ name: '', roleTitle: 'Teacher', department: 'Academics', email: '', phone: '', baseSalary: 50000, allowances: 0, deductions: 0 });
      showToast('Staff member added to institutional directory.');
      await loadDashboard();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add staff member.');
    }
  }

  async function handleUpdateStudent(id: string, patch: Partial<StudentRecord>) {
    try {
      await apiPatch(`/api/tenant/students/${id}`, patch);
      showToast('Student record updated.');
      await loadDashboard();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update student.');
    }
  }

  async function handleUpdateStaff(id: string, patch: Partial<StaffRecord>) {
    try {
      await apiPatch(`/api/tenant/staff/${id}`, patch);
      showToast('Staff record updated.');
      await loadDashboard();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update staff record.');
    }
  }

  async function handleToggleModule(modKey: ModuleKey) {
    if (!data) return;
    const current = data.institution.enabledModules;
    const next = current.includes(modKey) ? current.filter((k) => k !== modKey) : [...current, modKey];
    if (next.length === 0) return;
    try {
      await apiPatch('/api/tenant/settings', { enabledModules: next });
      showToast('Institution module configuration updated.');
      await loadDashboard();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update modules.');
    }
  }

  const canExport = hasPermission(user.role, 'reports:export');
  const exportBtnCls = darkMode
    ? 'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[9px] border border-[#00D9FF]/45 bg-[#00D9FF]/10 text-[#00D9FF] text-xs font-semibold hover:bg-[#00D9FF]/20'
    : 'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[9px] border border-[#287BFF]/40 bg-blue-50 text-[#287BFF] text-xs font-semibold hover:bg-blue-100';

  const filteredStudents = (data?.students ?? []).filter((s) => {
    const q = studentSearch.trim().toLowerCase();
    return !q || s.name.toLowerCase().includes(q) || s.admissionNo.toLowerCase().includes(q) || s.classOrProgram.toLowerCase().includes(q) || s.guardianPhone.toLowerCase().includes(q);
  });
  const filteredStaff = (data?.staff ?? []).filter((s) => {
    const q = staffSearch.trim().toLowerCase();
    return !q || s.name.toLowerCase().includes(q) || s.employeeNo.toLowerCase().includes(q) || s.department.toLowerCase().includes(q) || s.roleTitle.toLowerCase().includes(q);
  });
  const filteredAttendance = (data?.attendance ?? []).filter((a) => {
    const q = attSearch.trim().toLowerCase();
    return !q || a.entityName.toLowerCase().includes(q) || a.classOrDept.toLowerCase().includes(q) || a.date.includes(q);
  });
  const filteredExams = (data?.exams ?? []).filter((ex) => {
    const q = examSearch.trim().toLowerCase();
    return !q || ex.studentName.toLowerCase().includes(q) || ex.subject.toLowerCase().includes(q) || ex.examTitle.toLowerCase().includes(q);
  });
  const filteredFees = (data?.fees ?? []).filter((f) => {
    const q = feeSearch.trim().toLowerCase();
    const matchText = !q || f.studentName.toLowerCase().includes(q) || f.challanNo.toLowerCase().includes(q) || f.category.toLowerCase().includes(q);
    const matchStatus = feeStatusFilter === 'ALL' || f.status === feeStatusFilter;
    return matchText && matchStatus;
  });
  const filteredLibrary = (data?.library ?? []).filter((b) => {
    const q = librarySearch.trim().toLowerCase();
    return !q || b.title.toLowerCase().includes(q) || b.author.toLowerCase().includes(q) || b.isbn.toLowerCase().includes(q);
  });

  const attendanceRate = data ? calculateAttendanceRate(data.attendance.filter((a) => a.entityType === 'student').map((a) => a.status)) : 0;
  const feeCollected = data ? data.fees.reduce((s, f) => s + f.paidAmount, 0) : 0;
  const feeOutstanding = data ? data.fees.reduce((s, f) => s + calculateFeeBalance(f), 0) : 0;

  const feeChartData = data
    ? data.fees.slice(0, 6).map((f) => ({
        name: f.studentName.split(' ')[0],
        paid: f.paidAmount,
        balance: calculateFeeBalance(f),
      }))
    : [];

  const feeTotalBilled = feeCollected + feeOutstanding;
  const feeCollectionRate = feeTotalBilled > 0 ? Math.round((feeCollected / feeTotalBilled) * 100) : 0;
  const moduleActivationRate = data
    ? Math.round((data.institution.enabledModules.length / ALL_MODULES.length) * 100)
    : 0;
  const pendingAdmissions = data ? data.admissions.filter((a) => a.status === 'pending').length : 0;

  const filteredNavModules = moduleFilter.trim()
    ? navModules.filter((m) => m.label.toLowerCase().includes(moduleFilter.trim().toLowerCase()))
    : navModules;

  const inputCls = darkMode
    ? 'px-3.5 py-2.5 rounded-[10px] border border-[#1B3656] bg-[#070E1C] text-[#F1F6FF] placeholder:text-[#91A4BD]/55 text-xs outline-none focus:border-[#00D9FF] focus:shadow-[0_0_12px_-4px_rgba(0,217,255,0.45)] transition-all'
    : 'px-3.5 py-2.5 rounded-[10px] border border-[#CBD7E8] bg-white text-[#0B1220] placeholder:text-slate-400 text-xs outline-none focus:border-[#287BFF]';
  const rowCardCls = darkMode
    ? 'bg-[#070E1C]/88 border-[#1B3656] hover:border-[#00D9FF]/45 transition-colors'
    : 'bg-[#F8FAFD] border-[#D6E0EE]';
  const mutedCls = darkMode ? 'text-[#91A4BD]' : 'text-[#4B5C75]';
  const tableHeadCls = darkMode
    ? 'border-[#1B3656] text-[#91A4BD] bg-[#0A1426]/65'
    : 'border-[#D6E0EE] text-[#4B5C75] bg-slate-50/80';
  const tableDivideCls = darkMode ? 'divide-[#1B3656]/55' : 'divide-[#E2E8F0]';
  const rowHoverCls = darkMode ? 'hover:bg-[#0D1E38]/55 transition-colors' : 'hover:bg-slate-50';

  function navBtnCls(active: boolean, isAI = false) {
    if (active) {
      return isAI
        ? darkMode
          ? 'bg-[#875BFF]/18 text-[#F1F6FF] border border-[#875BFF]/45 shadow-[0_0_18px_-8px_rgba(135,91,255,0.65)]'
          : 'bg-violet-50 text-violet-800 border border-violet-200'
        : darkMode
        ? 'bg-[#00D9FF]/12 text-[#F1F6FF] border border-[#00D9FF]/40 shadow-[0_0_18px_-8px_rgba(0,217,255,0.65)]'
        : 'bg-blue-50 text-blue-800 border border-blue-200';
    }
    return darkMode
      ? 'text-[#91A4BD] hover:text-[#F1F6FF] hover:bg-[#0D1E38]/65 border border-transparent'
      : 'text-[#4B5C75] hover:text-[#0B1220] hover:bg-slate-100 border border-transparent';
  }

  return (
    <div className={`min-h-screen flex relative ${darkMode ? 'bg-[#070B14] text-[#F1F6FF]' : 'bg-[#F4F7FC] text-[#0B1220]'}`}>
      <CommandAmbientBackdrop dark={darkMode} />

      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/65 backdrop-blur-xs lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Institution Sidebar — strictly INSTITUTION branding (never JAVENTRA logo or owner name) */}
      <aside
        className={`fixed lg:sticky top-0 left-0 z-50 h-screen w-[258px] shrink-0 border-r flex flex-col transition-transform ${
          darkMode
            ? 'bg-[#070B14]/96 border-[#1B3656] shadow-[4px_0_28px_-10px_rgba(0,0,0,0.75)]'
            : 'bg-white border-[#D6E0EE]'
        } ${sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}`}
      >
        <div className={`h-[70px] px-4 border-b flex items-center justify-between gap-2 ${darkMode ? 'border-[#1B3656]' : 'border-[#D6E0EE]'}`}>
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="relative w-10 h-10 shrink-0 flex items-center justify-center">
              {darkMode && (
                <span className="absolute inset-0 rounded-[11px] border border-[#00D9FF]/45 shadow-[0_0_16px_-4px_rgba(0,217,255,0.65)] pointer-events-none" />
              )}
              <div
                className="w-9 h-9 rounded-[10px] flex items-center justify-center text-white text-xs font-bold"
                style={{ backgroundColor: data?.institution?.primaryColor || '#287BFF' }}
              >
                {data?.institution?.logoText || 'SY'}
              </div>
            </div>
            <div className="min-w-0">
              <p className="font-display text-[13px] font-bold tracking-wide truncate">{data?.institution?.name || 'Institution'}</p>
              <p className={`text-[10px] font-mono uppercase tracking-[0.14em] truncate ${darkMode ? 'text-[#00D9FF]' : mutedCls}`}>
                {user.role.replace('_', ' ')}
              </p>
            </div>
          </div>
          <button type="button" onClick={() => setSidebarOpen(false)} className={`lg:hidden p-1.5 rounded-lg ${mutedCls}`}>
            <X className="w-4 h-4" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto synvora-scroll p-3 space-y-1">
          {[
            { id: 'overview' as ViewTab, label: isPortalUser ? 'My Portal' : 'Command Center', icon: LayoutDashboard, isAI: false },
            { id: 'nova' as ViewTab, label: 'Nova AI Core', icon: Sparkles, isAI: true },
            { id: 'messages' as ViewTab, label: 'Messaging Oversight', icon: MessageSquare, isAI: false },
            { id: 'passkeys' as ViewTab, label: 'Biometrics / Passkeys', icon: Fingerprint, isAI: false },
          ].map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => { setActiveTab(item.id); setSidebarOpen(false); }}
                className={`relative w-full flex items-center gap-2.5 px-3 py-2.5 rounded-[10px] text-[13px] font-medium transition-all ${navBtnCls(active, item.isAI)}`}
              >
                {active && (
                  <span
                    className={`absolute left-0 top-2 bottom-2 w-[3px] rounded-r ${
                      item.isAI
                        ? 'bg-[#875BFF] shadow-[0_0_8px_#875BFF]'
                        : 'bg-[#00D9FF] shadow-[0_0_8px_#00D9FF]'
                    }`}
                  />
                )}
                <Icon className={`w-4 h-4 shrink-0 ${active ? (item.isAI ? 'text-[#B39DFF]' : 'text-[#00D9FF]') : ''}`} />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}

          <p className={`px-3 pt-4 pb-1 text-[10px] font-mono font-semibold uppercase tracking-[0.14em] ${darkMode ? 'text-[#91A4BD]/65' : 'text-slate-400'}`}>
            {isPortalUser ? 'Authorized Records' : `Active Modules (${filteredNavModules.length})`}
          </p>
          {filteredNavModules.map((mod) => {
            const active = activeTab === mod.key;
            return (
              <button
                key={mod.key}
                type="button"
                onClick={() => { setActiveTab(mod.key); setSidebarOpen(false); }}
                className={`relative w-full text-left px-3 py-2 rounded-[10px] text-xs font-medium transition-all truncate ${navBtnCls(active)}`}
              >
                {active && <span className="absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-r bg-[#00D9FF] shadow-[0_0_8px_#00D9FF]" />}
                {mod.label}
              </button>
            );
          })}

          {hasPermission(user.role, 'settings:manage') && (
            <>
              <p className={`px-3 pt-4 pb-1 text-[10px] font-mono font-semibold uppercase tracking-[0.14em] ${darkMode ? 'text-[#91A4BD]/65' : 'text-slate-400'}`}>
                Administration
              </p>
              <button
                type="button"
                onClick={() => { setActiveTab('settings'); setSidebarOpen(false); }}
                className={`relative w-full flex items-center gap-2.5 px-3 py-2 rounded-[10px] text-xs font-medium transition-all ${navBtnCls(activeTab === 'settings')}`}
              >
                {activeTab === 'settings' && <span className="absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-r bg-[#00D9FF] shadow-[0_0_8px_#00D9FF]" />}
                <Settings className={`w-4 h-4 ${activeTab === 'settings' ? 'text-[#00D9FF]' : ''}`} />
                Branding &amp; Modules
              </button>
            </>
          )}
        </nav>

        {/* Bottom AI Core Status Panel (matches reference layout) */}
        <div className={`mx-3 mb-2 p-3 rounded-[14px] border ${darkMode ? 'bg-[#0A1426]/90 border-[#1B3656]' : 'bg-[#F8FAFD] border-[#D6E0EE]'}`}>
          <div className="flex items-center justify-between mb-2">
            <span className={`font-mono text-[10px] uppercase tracking-[0.14em] ${darkMode ? 'text-[#00D9FF]' : 'text-[#287BFF]'}`}>
              AI Core Status
            </span>
            <span className="w-1.5 h-1.5 rounded-full bg-[#1EF0A8] shadow-[0_0_8px_#1EF0A8]" />
          </div>
          <div className="flex items-center justify-center mb-2.5">
            <WaveformBars count={18} color={darkMode ? '#00D9FF' : '#287BFF'} height={18} />
          </div>
          <button
            type="button"
            onClick={() => { setActiveTab('nova'); setSidebarOpen(false); }}
            className={`w-full flex items-center justify-center gap-2 py-2 rounded-[10px] text-xs font-semibold transition-all ${
              darkMode
                ? 'bg-[#00D9FF]/14 border border-[#00D9FF]/45 text-[#00D9FF] hover:bg-[#00D9FF]/22 shadow-[0_0_16px_-4px_rgba(0,217,255,0.5)]'
                : 'bg-[#287BFF] text-white hover:bg-[#1f6ae0]'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            Ask Nova AI
          </button>
        </div>

        <div className={`p-3 border-t space-y-1.5 ${darkMode ? 'border-[#1B3656]' : 'border-[#D6E0EE]'}`}>
          <button
            type="button"
            onClick={() => onNavigate('/support')}
            className={`w-full flex items-center gap-2 px-3 py-2 rounded-[10px] text-xs transition-colors ${
              darkMode ? 'text-[#91A4BD] hover:text-white hover:bg-[#0D1E38]/75' : 'text-[#4B5C75] hover:bg-slate-100'
            }`}
          >
            <HelpCircle className="w-4 h-4" />
            Support Center
          </button>
          <button
            type="button"
            onClick={onLogout}
            className={`w-full flex items-center gap-2 px-3 py-2 rounded-[10px] text-xs font-medium transition-colors ${
              darkMode ? 'text-[#FF8C9D] hover:bg-[#FF566E]/12 border border-[#FF566E]/25' : 'text-red-600 hover:bg-red-50'
            }`}
          >
            <LogOut className="w-4 h-4" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col relative z-10">
        <header
          className={`h-[68px] sticky top-0 z-30 border-b px-3 sm:px-4 lg:px-6 flex items-center justify-between gap-2 sm:gap-3 ${
            darkMode ? 'bg-[#070B14]/96 border-[#1B3656]' : 'bg-white border-[#D6E0EE]'
          }`}
        >
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open menu"
              className={`lg:hidden w-10 h-10 rounded-[10px] border flex items-center justify-center shrink-0 ${
                darkMode ? 'border-[#1B3656] text-[#F1F6FF]' : 'border-[#D6E0EE] text-[#0B1220]'
              }`}
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-2.5">
                <h1 className="font-display text-[16px] sm:text-[18px] font-bold tracking-tight truncate">
                  {activeTab === 'overview'
                    ? isPortalUser
                      ? `${user.role === 'PARENT' ? 'Parent' : 'Student'} Portal`
                      : 'Command Center'
                    : activeTab === 'nova'
                    ? 'Nova AI Assistant'
                    : activeTab === 'messages'
                    ? 'Parent–Teacher Messaging'
                    : activeTab === 'passkeys'
                    ? 'Biometric / Passkey Security'
                    : activeTab === 'settings'
                    ? 'Institution Settings & Modules'
                    : ALL_MODULES.find((m) => m.key === activeTab)?.label}
                </h1>
                <span
                  className={`hidden xl:inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-[6px] border font-mono text-[10px] font-semibold tracking-[0.12em] uppercase shrink-0 ${
                    darkMode
                      ? 'bg-[#1EF0A8]/10 border-[#1EF0A8]/40 text-[#1EF0A8]'
                      : 'bg-emerald-50 border-emerald-200 text-emerald-700'
                  }`}
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-[#1EF0A8] shadow-[0_0_6px_#1EF0A8]" />
                  {data?.conflicts?.length ? 'ADVISORY' : 'OPTIMAL'}
                </span>
              </div>
              <p className={`text-[11px] truncate ${mutedCls}`}>
                {data?.institution?.name} · {data?.institution?.academicYear} · {user.name}
              </p>
            </div>
          </div>

          <LiveClockHeader dark={darkMode} />

          <div className="flex items-center gap-2 shrink-0">
            <div className="hidden sm:flex items-center relative">
              <Search className={`w-3.5 h-3.5 absolute left-3 pointer-events-none ${darkMode ? 'text-[#00D9FF]/75' : 'text-slate-400'}`} />
              <input
                type="search"
                value={moduleFilter}
                onChange={(e) => setModuleFilter(e.target.value)}
                placeholder="Filter modules…"
                className={`w-[155px] xl:w-[190px] pl-8 pr-3 py-1.5 rounded-[9px] border text-xs outline-none transition-all ${
                  darkMode
                    ? 'bg-[#0A1426]/90 border-[#1B3656] text-[#F1F6FF] placeholder:text-[#91A4BD]/55 focus:border-[#00D9FF]'
                    : 'bg-[#F8FAFD] border-[#D6E0EE] text-[#0B1220] focus:border-[#287BFF]'
                }`}
              />
            </div>
            <button
              type="button"
              onClick={onToggleDark}
              aria-label="Toggle light and dark theme"
              className={`w-9 h-9 rounded-[10px] border flex items-center justify-center transition-colors ${
                darkMode
                  ? 'border-[#1B3656] bg-[#0A1426]/90 text-[#91A4BD] hover:text-[#00D9FF] hover:border-[#00D9FF]/50'
                  : 'border-[#D6E0EE] bg-white text-[#4B5C75] hover:text-[#0B1220]'
              }`}
            >
              {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </header>

        <main className="p-4 sm:p-5 lg:p-6 space-y-5 max-w-[1440px] w-full mx-auto flex-1">
          {feedback && (
            <div className="px-4 py-3 rounded-[12px] bg-[#1EF0A8]/10 border border-[#1EF0A8]/40 text-xs text-[#7EE8BF]">
              {feedback}
            </div>
          )}
          {error && (
            <div className="px-4 py-3 rounded-[12px] bg-[#FF566E]/12 border border-[#FF566E]/40 text-xs text-[#FF99A8]">
              {error}
            </div>
          )}

          {loading ? (
            <SkeletonGrid count={4} dark={darkMode} />
          ) : !data ? null : activeTab === 'nova' ? (
            <AIWorkspace assistant="nova" dark={darkMode} />
          ) : activeTab === 'messages' ? (
            <MessagingWorkspace user={user} dark={darkMode} />
          ) : activeTab === 'passkeys' ? (
            <PasskeyManager dark={darkMode} />
          ) : activeTab === 'overview' ? (
            <div className="space-y-5">
              {/* ROW 1: 3-COLUMN JARVIS BENTO COMMAND CENTER */}
              <div className="grid xl:grid-cols-12 gap-4 items-stretch">
                {/* Left: Live Institution Overview Stack */}
                <div className={`xl:col-span-3 rounded-[18px] p-4 flex flex-col gap-2.5 ${darkMode ? 'hud-panel hud-frame-quad' : 'syn-panel-light'}`}>
                  <div className="flex items-center justify-between mb-0.5">
                    <span className={`font-mono text-[10px] uppercase tracking-[0.16em] font-semibold ${darkMode ? 'text-[#00D9FF]' : 'text-[#287BFF]'}`}>
                      Campus Overview
                    </span>
                    <span className={`font-mono text-[10px] ${mutedCls}`}>{data.institution.academicYear}</span>
                  </div>
                  {[
                    { label: isPortalUser ? 'Linked Students' : 'Students', value: `${data.students.length} Enrolled`, icon: GraduationCap, color: '#00D9FF', target: 'students' as ViewTab },
                    { label: 'Faculty & Staff', value: `${data.staff.length} Active`, icon: Users, color: '#287BFF', target: 'staff' as ViewTab },
                    { label: 'Attendance', value: `${attendanceRate}% Rate`, icon: ClipboardCheck, color: '#1EF0A8', target: 'attendance' as ViewTab },
                    { label: 'Fees Collected', value: `PKR ${feeCollected.toLocaleString()}`, icon: Wallet, color: '#1EF0A8', target: 'fees' as ViewTab },
                    { label: 'Outstanding', value: `PKR ${feeOutstanding.toLocaleString()}`, icon: Activity, color: feeOutstanding > 0 ? '#F5B942' : '#1EF0A8', target: 'fees' as ViewTab },
                    { label: 'Active Modules', value: `${data.institution.enabledModules.length} / ${ALL_MODULES.length}`, icon: Settings, color: '#875BFF', target: 'settings' as ViewTab },
                  ].map((item) => {
                    const Icon = item.icon;
                    return (
                      <button
                        key={item.label}
                        type="button"
                        onClick={() => enabledModules.includes(item.target as ModuleKey) || item.target === 'settings' ? setActiveTab(item.target) : undefined}
                        className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-[11px] border text-left transition-all ${
                          darkMode
                            ? 'bg-[#070E1C]/88 border-[#1B3656] hover:border-[#00D9FF]/55'
                            : 'bg-[#F8FAFD] border-[#D6E0EE] hover:border-[#287BFF]'
                        }`}
                      >
                        <span
                          className="w-8 h-8 rounded-[9px] border flex items-center justify-center shrink-0"
                          style={{ backgroundColor: `${item.color}18`, borderColor: `${item.color}50`, color: item.color }}
                        >
                          <Icon className="w-4 h-4" />
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className={`text-[10px] font-mono uppercase tracking-wider truncate ${mutedCls}`}>{item.label}</div>
                          <div className="text-xs font-bold truncate tabular-nums">{item.value}</div>
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Center: Holographic 3D Core */}
                <div className={`xl:col-span-6 rounded-[18px] p-5 flex flex-col items-center justify-center relative overflow-hidden ${darkMode ? 'hud-panel-glow hud-frame-quad hud-scanlines' : 'syn-panel-light'}`}>
                  <div className="text-center mb-1">
                    <span className={`font-mono text-[10px] uppercase tracking-[0.2em] ${darkMode ? 'text-[#00D9FF]' : 'text-[#287BFF]'}`}>
                      {isPortalUser ? 'Authorized Portal Workspace' : 'Isolated Institutional Vault'}
                    </span>
                    <h2 className="font-display text-lg sm:text-xl font-bold tracking-tight mt-0.5 truncate max-w-md mx-auto">
                      {data.institution.name}
                    </h2>
                  </div>
                  <HolographicGlobeCore
                    title={(data.institution.logoText || 'SY').toUpperCase().slice(0, 6)}
                    subtitle={isPortalUser ? 'PORTAL CORE' : 'CAMPUS CORE'}
                    version={data.institution.academicYear}
                    size={260}
                  />
                  <div className="flex flex-wrap items-center justify-center gap-2 mt-2">
                    <StatusIndicator label={`${data.institution.enabledModules.length}/${ALL_MODULES.length} Modules`} tone="cyan" dark={darkMode} />
                    <StatusIndicator label={`${pendingAdmissions} Pending Admissions`} tone={pendingAdmissions > 0 ? 'amber' : 'green'} dark={darkMode} />
                    {data.conflicts.length > 0 && (
                      <StatusIndicator label={`${data.conflicts.length} Conflicts`} tone="red" dark={darkMode} />
                    )}
                  </div>
                </div>

                {/* Right: Live Notices & Activity Feed */}
                <div className={`xl:col-span-3 rounded-[18px] p-4 flex flex-col ${darkMode ? 'hud-panel hud-frame-quad' : 'syn-panel-light'}`}>
                  <div className="flex items-center justify-between mb-3">
                    <span className={`font-mono text-[10px] uppercase tracking-[0.16em] font-semibold ${darkMode ? 'text-[#00D9FF]' : 'text-[#287BFF]'}`}>
                      Live Intelligence Feed
                    </span>
                    <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#1EF0A8]/12 border border-[#1EF0A8]/35 font-mono text-[9px] text-[#1EF0A8]">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#1EF0A8]" /> LIVE
                    </span>
                  </div>
                  {data.notices.length === 0 && data.conflicts.length === 0 && pendingAdmissions === 0 ? (
                    <ConstellationEmptyChart
                      title="All channels quiet"
                      description="Campus notices, schedule conflicts, and pending admission alerts stream here live."
                      dark={darkMode}
                    />
                  ) : (
                    <div className="space-y-2 overflow-y-auto synvora-scroll max-h-[310px] pr-0.5">
                      {data.conflicts.slice(0, 2).map((c, idx) => (
                        <div key={`cf-${idx}`} className={`p-2.5 rounded-[10px] border text-[11px] ${darkMode ? 'bg-[#FF566E]/10 border-[#FF566E]/35' : 'bg-red-50 border-red-200'}`}>
                          <div className="font-mono text-[9px] uppercase tracking-wider text-[#FF566E]">Schedule Conflict · {c.day}</div>
                          <div className="font-semibold mt-0.5 truncate">{c.reason}</div>
                        </div>
                      ))}
                      {pendingAdmissions > 0 && (
                        <button
                          type="button"
                          onClick={() => setActiveTab('admissions')}
                          className={`w-full text-left p-2.5 rounded-[10px] border text-[11px] ${darkMode ? 'bg-[#F5B942]/10 border-[#F5B942]/35' : 'bg-amber-50 border-amber-200'}`}
                        >
                          <div className="font-mono text-[9px] uppercase tracking-wider text-[#F5B942]">Admissions Queue</div>
                          <div className="font-semibold mt-0.5">{pendingAdmissions} application(s) awaiting review</div>
                        </button>
                      )}
                      {data.notices.slice(0, 4).map((n) => (
                        <div key={n.id} className={`p-2.5 rounded-[10px] border ${darkMode ? 'bg-[#070E1C]/88 border-[#1B3656]' : 'bg-[#F8FAFD] border-[#D6E0EE]'}`}>
                          <div className="flex items-center justify-between gap-2 text-[9px] font-mono uppercase tracking-wider">
                            <span className={n.category === 'urgent' ? 'text-[#FF566E]' : 'text-[#00D9FF]'}>{n.category}</span>
                            <span className={mutedCls}>{n.postedAt.slice(0, 10)}</span>
                          </div>
                          <p className="text-xs font-semibold mt-0.5 truncate">{n.title}</p>
                          <p className={`text-[11px] mt-0.5 line-clamp-2 ${mutedCls}`}>{n.body}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* ROW 2: ACTIVE MODULE NODES + QUICK COMMANDS */}
              <div className="grid xl:grid-cols-12 gap-4">
                <div className={`xl:col-span-8 rounded-[18px] p-4 ${darkMode ? 'hud-panel' : 'syn-panel-light'}`}>
                  <div className="flex items-center justify-between mb-3">
                    <span className={`font-mono text-[10px] uppercase tracking-[0.16em] font-semibold ${darkMode ? 'text-[#00D9FF]' : 'text-[#287BFF]'}`}>
                      Active Command Modules
                    </span>
                    <span className={`text-[11px] font-mono ${mutedCls}`}>{navModules.length} enabled</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {[
                      { key: 'students' as ViewTab, label: 'Students', status: `${data.students.length} records`, icon: GraduationCap, color: '#00D9FF' },
                      { key: 'attendance' as ViewTab, label: 'Attendance', status: `${attendanceRate}% rate`, icon: ClipboardCheck, color: '#1EF0A8' },
                      { key: 'fees' as ViewTab, label: 'Fee Ledger', status: `${data.fees.length} challans`, icon: Wallet, color: '#287BFF' },
                      { key: 'examinations' as ViewTab, label: 'Examinations', status: `${data.exams.length} results`, icon: FileText, color: '#875BFF' },
                      { key: 'library' as ViewTab, label: 'Library', status: `${data.library.length} titles`, icon: BookOpen, color: '#F5B942' },
                      { key: 'communication' as ViewTab, label: 'Notices', status: `${data.notices.length} published`, icon: MessageSquare, color: '#00D9FF' },
                    ]
                      .filter((m) => enabledModules.includes(m.key as ModuleKey))
                      .slice(0, 6)
                      .map((m) => (
                        <HudModuleNode
                          key={m.key}
                          label={m.label}
                          statusLabel={m.status}
                          icon={m.icon}
                          color={m.color}
                          dark={darkMode}
                          onClick={() => setActiveTab(m.key)}
                        />
                      ))}
                  </div>
                </div>

                <div className={`xl:col-span-4 rounded-[18px] p-4 flex flex-col gap-2.5 ${darkMode ? 'hud-panel' : 'syn-panel-light'}`}>
                  <div className={`font-mono text-[10px] uppercase tracking-[0.16em] font-semibold mb-0.5 ${darkMode ? 'text-[#00D9FF]' : 'text-[#287BFF]'}`}>
                    Quick Commands
                  </div>
                  <HudQuickCommand label="Open Nova AI Assistant" icon={Sparkles} dark={darkMode} onClick={() => setActiveTab('nova')} />
                  <HudQuickCommand label="Open Messaging Oversight" icon={MessageSquare} dark={darkMode} onClick={() => setActiveTab('messages')} />
                  {enabledModules.includes('attendance') && (
                    <HudQuickCommand label="Mark Daily Attendance" icon={ClipboardCheck} dark={darkMode} onClick={() => setActiveTab('attendance')} />
                  )}
                  {hasPermission(user.role, 'settings:manage') && (
                    <HudQuickCommand label="Branding & Modules" icon={Settings} dark={darkMode} onClick={() => setActiveTab('settings')} />
                  )}
                </div>
              </div>

              {/* ROW 3: 3x ARC GAUGES + GLOWING FEE CHART */}
              <div className="grid xl:grid-cols-12 gap-4">
                <div className={`xl:col-span-5 rounded-[18px] p-5 flex flex-col justify-between ${darkMode ? 'hud-panel hud-frame-quad' : 'syn-panel-light'}`}>
                  <div className={`font-mono text-[10px] uppercase tracking-[0.16em] font-semibold mb-4 ${darkMode ? 'text-[#00D9FF]' : 'text-[#287BFF]'}`}>
                    Campus Telemetry Rings
                  </div>
                  <div className="grid grid-cols-3 gap-1.5 sm:gap-2 place-items-center">
                    <HudArcGauge percent={attendanceRate} label="ATTEND" sublabel="Daily avg" size={92} color="#1EF0A8" dark={darkMode} />
                    <HudArcGauge percent={feeCollectionRate} label="FEES" sublabel="Collected" size={92} color="#00D9FF" dark={darkMode} />
                    <HudArcGauge percent={moduleActivationRate} label="MODULES" sublabel={`${data.institution.enabledModules.length}/${ALL_MODULES.length} active`} size={92} color="#875BFF" dark={darkMode} />
                  </div>
                </div>

                <Panel
                  title="Fee Collection vs. Remaining Balance"
                  subtitle="Live comparison across recent institutional challans"
                  className="xl:col-span-7 overflow-hidden"
                  dark={darkMode}
                  hudCorners
                >
                  {feeChartData.length === 0 ? (
                    <ConstellationEmptyChart
                      title="No fee ledger activity yet"
                      description="Issue fee challans inside the Fees module to display collection versus balance telemetry."
                      dark={darkMode}
                    />
                  ) : (
                    <div className="h-56">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={feeChartData} margin={{ top: 8, right: 8, left: -8, bottom: 0 }}>
                          <defs>
                            <linearGradient id="instPaidGrad" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="0%" stopColor="#00D9FF" stopOpacity={0.95} />
                              <stop offset="100%" stopColor="#287BFF" stopOpacity={0.45} />
                            </linearGradient>
                            <linearGradient id="instBalGrad" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="0%" stopColor="#F5B942" stopOpacity={0.95} />
                              <stop offset="100%" stopColor="#F5B942" stopOpacity={0.35} />
                            </linearGradient>
                          </defs>
                          <CartesianGrid strokeDasharray="3 3" stroke={darkMode ? '#1B3656' : '#E2E8F0'} vertical={false} />
                          <XAxis dataKey="name" tick={{ fontSize: 11, fill: darkMode ? '#91A4BD' : '#4B5C75' }} axisLine={{ stroke: darkMode ? '#1B3656' : '#CBD7E8' }} tickLine={false} />
                          <YAxis
                            tick={{ fontSize: 11, fill: darkMode ? '#91A4BD' : '#4B5C75' }}
                            axisLine={false}
                            tickLine={false}
                            tickFormatter={(v: number) => v.toLocaleString()}
                          />
                          <Tooltip
                            allowEscapeViewBox={{ x: false, y: false }}
                            wrapperStyle={{ zIndex: 30, maxWidth: 185, pointerEvents: 'none' }}
                            cursor={{ fill: darkMode ? 'rgba(0,217,255,0.08)' : 'rgba(40,123,255,0.05)' }}
                            formatter={(val: unknown) => `PKR ${Number(val ?? 0).toLocaleString()}`}
                            contentStyle={{
                              backgroundColor: darkMode ? '#070E1C' : '#ffffff',
                              borderColor: darkMode ? '#00D9FF' : '#D6E0EE',
                              borderRadius: 12,
                              color: darkMode ? '#F1F6FF' : '#0B1220',
                              fontSize: 12,
                            }}
                          />
                          <Bar dataKey="paid" name="Paid" fill="url(#instPaidGrad)" radius={[6, 6, 0, 0]} isAnimationActive={false} />
                          <Bar dataKey="balance" name="Balance" fill="url(#instBalGrad)" radius={[6, 6, 0, 0]} isAnimationActive={false} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  )}
                </Panel>
              </div>
            </div>
          ) : activeTab === 'students' ? (
            <div className="space-y-6">
              {hasPermission(user.role, 'students:write') && (
                <Panel title="Enroll New Student" dark={darkMode} hudCorners>
                  <form onSubmit={handleAddStudent} className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    <input required placeholder="Student full name" value={studentForm.name} onChange={(e) => setStudentForm((p) => ({ ...p, name: e.target.value }))} className={inputCls} />
                    <input required placeholder="Class / Program" value={studentForm.classOrProgram} onChange={(e) => setStudentForm((p) => ({ ...p, classOrProgram: e.target.value }))} className={inputCls} />
                    <input required placeholder="Guardian name" value={studentForm.guardianName} onChange={(e) => setStudentForm((p) => ({ ...p, guardianName: e.target.value }))} className={inputCls} />
                    <input required placeholder="Guardian phone" value={studentForm.guardianPhone} onChange={(e) => setStudentForm((p) => ({ ...p, guardianPhone: e.target.value }))} className={inputCls} />
                    <input required type="email" placeholder="Student email" value={studentForm.email} onChange={(e) => setStudentForm((p) => ({ ...p, email: e.target.value }))} className={`${inputCls} sm:col-span-2`} />
                    <input required placeholder="Section / Semester" value={studentForm.sectionOrSemester} onChange={(e) => setStudentForm((p) => ({ ...p, sectionOrSemester: e.target.value }))} className={inputCls} />
                    <button type="submit" className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-[10px] syn-btn-primary text-xs font-semibold">
                      <Plus className="w-4 h-4" /> Enroll Student
                    </button>
                  </form>
                </Panel>
              )}
              <Panel title={`Student Registry (${filteredStudents.length})`} dark={darkMode}>
                <div className="flex flex-wrap items-center gap-2.5 mb-4">
                  <div className="relative flex-1 min-w-[200px]">
                    <Search className={`w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 ${mutedCls}`} />
                    <input
                      type="search"
                      value={studentSearch}
                      onChange={(e) => setStudentSearch(e.target.value)}
                      placeholder="Search by name, admission no, class, or phone…"
                      className={`${inputCls} w-full pl-9`}
                    />
                  </div>
                  {canExport && (
                    <a href="/api/tenant/export/students" className={exportBtnCls}>
                      <Download className="w-3.5 h-3.5" /> Export CSV
                    </a>
                  )}
                </div>
                {filteredStudents.length === 0 ? (
                  <EmptyState
                    title={data.students.length === 0 ? 'No students enrolled' : 'No matching students'}
                    description={data.students.length === 0 ? 'Enroll your first student using the form above to populate this directory.' : 'Adjust your search query to see other students.'}
                    dark={darkMode}
                  />
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead>
                        <tr className={`border-b ${tableHeadCls}`}>
                          <th className="py-3 px-4 font-medium">Admission No</th>
                          <th className="py-3 px-4 font-medium">Student Name</th>
                          <th className="py-3 px-4 font-medium">Class / Program</th>
                          <th className="py-3 px-4 font-medium">Guardian</th>
                          <th className="py-3 px-4 text-right font-medium">Status</th>
                          <th className="py-3 px-4 text-right font-medium">Actions</th>
                        </tr>
                      </thead>
                      <tbody className={`divide-y ${tableDivideCls}`}>
                        {filteredStudents.map((s) => (
                          <tr key={s.id} className={rowHoverCls}>
                            <td className="py-3 px-4 font-mono text-[#20C9E8]">{s.admissionNo}</td>
                            <td className="py-3 px-4 font-semibold">{s.name}</td>
                            <td className={`py-3 px-4 ${mutedCls}`}>{s.classOrProgram} · {s.sectionOrSemester}</td>
                            <td className={`py-3 px-4 ${mutedCls}`}>{s.guardianName} · {s.guardianPhone}</td>
                            <td className="py-3 px-4 text-right"><StatusIndicator label={s.status} tone={s.status === 'active' ? 'green' : 'amber'} dark={darkMode} /></td>
                            <td className="py-3 px-4 text-right whitespace-nowrap space-x-2">
                              <button type="button" onClick={() => setViewingStudent(s)} title="View profile & report card" className="text-[#00D9FF] hover:opacity-80 inline-flex items-center">
                                <Eye className="w-3.5 h-3.5" />
                              </button>
                              {hasPermission(user.role, 'students:write') && (
                                <button type="button" onClick={() => setEditingStudent(s)} title="Edit student" className="text-[#F5B942] hover:opacity-80 inline-flex items-center">
                                  <Pencil className="w-3.5 h-3.5" />
                                </button>
                              )}
                              {hasPermission(user.role, 'students:delete') && (
                                <button
                                  type="button"
                                  title="Remove student"
                                  onClick={() =>
                                    setConfirmDialog({
                                      title: `Remove ${s.name}?`,
                                      description: 'This removes the student from the active directory and records the removal in the audit trail.',
                                      confirmLabel: 'Remove Student',
                                      tone: 'danger',
                                      onConfirm: async () => {
                                        await apiDelete(`/api/tenant/students/${s.id}`);
                                        showToast(`Removed ${s.name}.`);
                                        await loadDashboard();
                                      },
                                    })
                                  }
                                  className="text-[#FF566E] hover:opacity-80 inline-flex items-center"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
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
          ) : activeTab === 'admissions' ? (
            <div className="space-y-6">
              {hasPermission(user.role, 'admissions:write') && (
                <Panel title="New Admission Application" dark={darkMode} hudCorners>
                  <form onSubmit={handleAddAdmission} className="grid sm:grid-cols-3 gap-3">
                    <input required placeholder="Applicant name" value={admissionForm.applicantName} onChange={(e) => setAdmissionForm((p) => ({ ...p, applicantName: e.target.value }))} className={inputCls} />
                    <input required placeholder="Guardian name" value={admissionForm.guardianName} onChange={(e) => setAdmissionForm((p) => ({ ...p, guardianName: e.target.value }))} className={inputCls} />
                    <input required placeholder="Target program" value={admissionForm.targetProgram} onChange={(e) => setAdmissionForm((p) => ({ ...p, targetProgram: e.target.value }))} className={inputCls} />
                    <input required type="email" placeholder="Contact email" value={admissionForm.email} onChange={(e) => setAdmissionForm((p) => ({ ...p, email: e.target.value }))} className={inputCls} />
                    <input required placeholder="Previous school" value={admissionForm.previousSchool} onChange={(e) => setAdmissionForm((p) => ({ ...p, previousSchool: e.target.value }))} className={inputCls} />
                    <input required placeholder="Phone" value={admissionForm.phone} onChange={(e) => setAdmissionForm((p) => ({ ...p, phone: e.target.value }))} className={inputCls} />
                    <button type="submit" className="sm:col-span-3 justify-self-start px-5 py-2.5 rounded-[10px] syn-btn-primary text-xs font-semibold">
                      Add Application
                    </button>
                  </form>
                </Panel>
              )}
              <Panel title={`Admissions Pipeline (${data.admissions.length})`} dark={darkMode}>
                {data.admissions.length === 0 ? (
                  <EmptyState title="No admission applications" description="Submitted applications will display here for review and approval." dark={darkMode} />
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead>
                        <tr className={`border-b ${tableHeadCls}`}>
                          <th className="py-3 px-4 font-medium">Application No</th>
                          <th className="py-3 px-4 font-medium">Applicant</th>
                          <th className="py-3 px-4 font-medium">Program</th>
                          <th className="py-3 px-4 font-medium">Status</th>
                          <th className="py-3 px-4 text-right font-medium">Actions</th>
                        </tr>
                      </thead>
                      <tbody className={`divide-y ${tableDivideCls}`}>
                        {data.admissions.map((a) => (
                          <tr key={a.id} className={rowHoverCls}>
                            <td className="py-3 px-4 font-mono text-[#20C9E8]">{a.applicationNo}</td>
                            <td className="py-3 px-4 font-semibold">{a.applicantName}</td>
                            <td className={`py-3 px-4 ${mutedCls}`}>{a.targetProgram}</td>
                            <td className="py-3 px-4"><StatusIndicator label={a.status.replace('_', ' ')} tone={a.status === 'approved' ? 'green' : a.status === 'rejected' ? 'red' : 'amber'} dark={darkMode} /></td>
                            <td className="py-3 px-4 text-right space-x-3">
                              {hasPermission(user.role, 'admissions:approve') && a.status !== 'approved' && (
                                <button type="button" onClick={() => handleAdmissionStatus(a.id, 'approved')} className="text-xs font-semibold text-[#25C98A] hover:underline">Approve</button>
                              )}
                              {hasPermission(user.role, 'admissions:approve') && a.status !== 'rejected' && (
                                <button type="button" onClick={() => handleAdmissionStatus(a.id, 'rejected')} className="text-xs font-semibold text-[#F06472] hover:underline">Reject</button>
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
          ) : activeTab === 'staff' ? (
            <div className="space-y-6">
              {hasPermission(user.role, 'staff:write') && (
                <Panel title="Add Staff Member" dark={darkMode} hudCorners>
                  <form onSubmit={handleAddStaff} className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    <input required placeholder="Full name" value={staffForm.name} onChange={(e) => setStaffForm((p) => ({ ...p, name: e.target.value }))} className={inputCls} />
                    <input required placeholder="Role title" value={staffForm.roleTitle} onChange={(e) => setStaffForm((p) => ({ ...p, roleTitle: e.target.value }))} className={inputCls} />
                    <input required placeholder="Department" value={staffForm.department} onChange={(e) => setStaffForm((p) => ({ ...p, department: e.target.value }))} className={inputCls} />
                    <input required type="email" placeholder="Email address" value={staffForm.email} onChange={(e) => setStaffForm((p) => ({ ...p, email: e.target.value }))} className={inputCls} />
                    <input required placeholder="Phone number" value={staffForm.phone} onChange={(e) => setStaffForm((p) => ({ ...p, phone: e.target.value }))} className={inputCls} />
                    <input required type="number" min={0} placeholder="Base salary" value={staffForm.baseSalary} onChange={(e) => setStaffForm((p) => ({ ...p, baseSalary: Number(e.target.value) }))} className={inputCls} />
                    <input required type="number" min={0} placeholder="Allowances" value={staffForm.allowances} onChange={(e) => setStaffForm((p) => ({ ...p, allowances: Number(e.target.value) }))} className={inputCls} />
                    <button type="submit" className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-[10px] syn-btn-primary text-xs font-semibold">
                      <Plus className="w-4 h-4" /> Add Staff
                    </button>
                  </form>
                </Panel>
              )}
              <Panel title={`Staff & HR Directory (${filteredStaff.length})`} dark={darkMode}>
                <div className="flex flex-wrap items-center gap-2.5 mb-4">
                  <div className="relative flex-1 min-w-[200px]">
                    <Search className={`w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 ${mutedCls}`} />
                    <input type="search" value={staffSearch} onChange={(e) => setStaffSearch(e.target.value)} placeholder="Search staff name, ID, role, or department…" className={`${inputCls} w-full pl-9`} />
                  </div>
                  {canExport && (
                    <a href="/api/tenant/export/staff" className={exportBtnCls}>
                      <Download className="w-3.5 h-3.5" /> Export CSV
                    </a>
                  )}
                </div>
                {filteredStaff.length === 0 ? (
                  <EmptyState title={data.staff.length === 0 ? 'No staff records yet' : 'No matching staff'} description="Faculty and administrative staff records appear here." dark={darkMode} />
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead>
                        <tr className={`border-b ${tableHeadCls}`}>
                          <th className="py-3 px-4 font-medium">ID</th>
                          <th className="py-3 px-4 font-medium">Employee</th>
                          <th className="py-3 px-4 font-medium">Department</th>
                          <th className="py-3 px-4 text-right font-medium">Base Salary</th>
                          <th className="py-3 px-4 text-right font-medium">Status</th>
                          <th className="py-3 px-4 text-right font-medium">Actions</th>
                        </tr>
                      </thead>
                      <tbody className={`divide-y ${tableDivideCls}`}>
                        {filteredStaff.map((st) => (
                          <tr key={st.id} className={rowHoverCls}>
                            <td className="py-3 px-4 font-mono text-[#20C9E8]">{st.employeeNo}</td>
                            <td className="py-3 px-4 font-semibold">{st.name} · <span className={`font-normal ${mutedCls}`}>{st.roleTitle}</span></td>
                            <td className={`py-3 px-4 ${mutedCls}`}>{st.department}</td>
                            <td className="py-3 px-4 text-right font-mono tabular-nums">PKR {st.baseSalary.toLocaleString()}</td>
                            <td className="py-3 px-4 text-right"><StatusIndicator label={st.status.replace('_', ' ')} tone={st.status === 'active' ? 'green' : 'amber'} dark={darkMode} /></td>
                            <td className="py-3 px-4 text-right whitespace-nowrap space-x-2">
                              {hasPermission(user.role, 'staff:write') && (
                                <>
                                  <button type="button" onClick={() => setEditingStaff(st)} title="Edit staff" className="text-[#F5B942] hover:opacity-80 inline-flex items-center">
                                    <Pencil className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    title="Remove staff"
                                    onClick={() =>
                                      setConfirmDialog({
                                        title: `Remove ${st.name}?`,
                                        description: 'This removes the employee from the staff directory and logs the action in the audit trail.',
                                        confirmLabel: 'Remove Staff',
                                        tone: 'danger',
                                        onConfirm: async () => {
                                          await apiDelete(`/api/tenant/staff/${st.id}`);
                                          showToast(`Removed ${st.name}.`);
                                          await loadDashboard();
                                        },
                                      })
                                    }
                                    className="text-[#FF566E] hover:opacity-80 inline-flex items-center"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </>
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
          ) : activeTab === 'attendance' ? (
            <div className="space-y-6">
              {hasPermission(user.role, 'attendance:write') && data.students.length > 0 && (
                <Panel title={`Quick Daily Mark (${new Date().toISOString().slice(0, 10)})`} dark={darkMode} hudCorners>
                  <div className={`divide-y ${tableDivideCls}`}>
                    {data.students.map((st) => (
                      <div key={st.id} className="py-2.5 flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <span className="text-xs font-semibold">{st.name}</span>
                          <span className={`ml-2 text-[11px] ${mutedCls}`}>{st.classOrProgram}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          {(['present', 'late', 'absent'] as const).map((status) => (
                            <button
                              key={status}
                              type="button"
                              onClick={() => handleMarkAttendance(st, status)}
                              className={`px-3 py-1 rounded-[8px] border text-xs capitalize font-semibold transition-colors ${
                                status === 'present'
                                  ? 'border-[#25C98A]/45 text-[#25C98A] hover:bg-[#25C98A] hover:text-[#050914]'
                                  : status === 'absent'
                                  ? 'border-[#F06472]/45 text-[#F06472] hover:bg-[#F06472] hover:text-white'
                                  : 'border-[#F4B84B]/45 text-[#F4B84B] hover:bg-[#F4B84B] hover:text-[#050914]'
                              }`}
                            >
                              {status}
                            </button>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </Panel>
              )}
              <Panel title={`Attendance Ledger (${filteredAttendance.length})`} dark={darkMode}>
                <div className="flex flex-wrap items-center gap-2.5 mb-4">
                  <div className="relative flex-1 min-w-[200px]">
                    <Search className={`w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 ${mutedCls}`} />
                    <input type="search" value={attSearch} onChange={(e) => setAttSearch(e.target.value)} placeholder="Search by name, group, or date (YYYY-MM-DD)…" className={`${inputCls} w-full pl-9`} />
                  </div>
                  {canExport && (
                    <a href="/api/tenant/export/attendance" className={exportBtnCls}>
                      <Download className="w-3.5 h-3.5" /> Export CSV
                    </a>
                  )}
                </div>
                {filteredAttendance.length === 0 ? (
                  <EmptyState title="No attendance records" description="Recorded daily student and staff attendance will display here." dark={darkMode} />
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead>
                        <tr className={`border-b ${tableHeadCls}`}>
                          <th className="py-3 px-4 font-medium">Date</th><th className="py-3 px-4 font-medium">Name</th><th className="py-3 px-4 font-medium">Type</th><th className="py-3 px-4 font-medium">Group</th><th className="py-3 px-4 text-right font-medium">Status</th>
                        </tr>
                      </thead>
                      <tbody className={`divide-y ${tableDivideCls}`}>
                        {filteredAttendance.map((a) => (
                          <tr key={a.id} className={rowHoverCls}>
                            <td className="py-3 px-4 font-mono">{a.date}</td>
                            <td className="py-3 px-4 font-semibold">{a.entityName}</td>
                            <td className={`py-3 px-4 capitalize ${mutedCls}`}>{a.entityType}</td>
                            <td className={`py-3 px-4 ${mutedCls}`}>{a.classOrDept}</td>
                            <td className="py-3 px-4 text-right"><StatusIndicator label={a.status} tone={a.status === 'present' ? 'green' : a.status === 'absent' ? 'red' : 'amber'} dark={darkMode} /></td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </Panel>
            </div>
          ) : activeTab === 'academics' ? (
            <Panel title={`Academic Units & Programs (${data.academics.length})`} dark={darkMode}>
              {data.academics.length === 0 ? (
                <EmptyState title="No academic units configured" description="Classes, faculties, departments, and credit programs appear here." dark={darkMode} />
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className={`border-b ${tableHeadCls}`}>
                        <th className="py-3 px-4 font-medium">Code</th><th className="py-3 px-4 font-medium">Type</th><th className="py-3 px-4 font-medium">Name</th><th className="py-3 px-4 font-medium">Lead / Head</th><th className="py-3 px-4 text-right font-medium">Credits / Term</th>
                      </tr>
                    </thead>
                    <tbody className={`divide-y ${tableDivideCls}`}>
                      {data.academics.map((u) => (
                        <tr key={u.id} className={rowHoverCls}>
                          <td className="py-3 px-4 font-mono text-[#20C9E8]">{u.code}</td>
                          <td className={`py-3 px-4 capitalize ${mutedCls}`}>{u.kind}</td>
                          <td className="py-3 px-4 font-semibold">{u.name}</td>
                          <td className={`py-3 px-4 ${mutedCls}`}>{u.head || '—'}</td>
                          <td className="py-3 px-4 text-right font-mono">{u.credits ? `${u.credits} cr · ` : ''}{u.termOrYear}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Panel>
          ) : activeTab === 'examinations' ? (
            <div className="space-y-6">
              {hasPermission(user.role, 'exams:write') && (
                <Panel title="Record Exam Marks" dark={darkMode} hudCorners>
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      await apiPost('/api/tenant/exams', { ...examForm, score: Number(examForm.score), maxScore: Number(examForm.maxScore) });
                      showToast('Exam marks saved with automatic grade & GPA calculation.');
                      loadDashboard();
                    }}
                    className="grid sm:grid-cols-3 lg:grid-cols-6 gap-3"
                  >
                    <input required placeholder="Exam title" value={examForm.examTitle} onChange={(e) => setExamForm((p) => ({ ...p, examTitle: e.target.value }))} className={inputCls} />
                    <input required placeholder="Subject" value={examForm.subject} onChange={(e) => setExamForm((p) => ({ ...p, subject: e.target.value }))} className={inputCls} />
                    <select value={examForm.studentId} onChange={(e) => { const s = data.students.find((x) => x.id === e.target.value); if (s) setExamForm((p) => ({ ...p, studentId: s.id, studentName: s.name, classOrProgram: s.classOrProgram })); }} className={inputCls}>
                      {data.students.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                    </select>
                    <input required type="number" min={0} placeholder="Score" value={examForm.score} onChange={(e) => setExamForm((p) => ({ ...p, score: Number(e.target.value) }))} className={inputCls} />
                    <input required type="number" min={1} placeholder="Max" value={examForm.maxScore} onChange={(e) => setExamForm((p) => ({ ...p, maxScore: Number(e.target.value) }))} className={inputCls} />
                    <button type="submit" disabled={!examForm.studentId} className="px-4 py-2.5 rounded-[10px] syn-btn-primary text-xs font-semibold disabled:opacity-50">Record Marks</button>
                  </form>
                </Panel>
              )}
              <Panel title={`Examination Ledger (${filteredExams.length})`} dark={darkMode}>
                <div className="flex flex-wrap items-center gap-2.5 mb-4">
                  <div className="relative flex-1 min-w-[200px]">
                    <Search className={`w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 ${mutedCls}`} />
                    <input type="search" value={examSearch} onChange={(e) => setExamSearch(e.target.value)} placeholder="Search student, exam title, or subject…" className={`${inputCls} w-full pl-9`} />
                  </div>
                  {canExport && (
                    <a href="/api/tenant/export/exams" className={exportBtnCls}>
                      <Download className="w-3.5 h-3.5" /> Export CSV
                    </a>
                  )}
                </div>
                {filteredExams.length === 0 ? (
                  <EmptyState title="No exam records yet" description="Saved assessment scores, computed grades, and GPA points appear here." dark={darkMode} />
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead>
                        <tr className={`border-b ${tableHeadCls}`}>
                          <th className="py-3 px-4 font-medium">Student</th><th className="py-3 px-4 font-medium">Exam / Subject</th><th className="py-3 px-4 text-right font-medium">Score</th><th className="py-3 px-4 text-right font-medium">Grade / GPA</th><th className="py-3 px-4 text-right font-medium">Actions</th>
                        </tr>
                      </thead>
                      <tbody className={`divide-y ${tableDivideCls}`}>
                        {filteredExams.map((ex) => (
                          <tr key={ex.id} className={rowHoverCls}>
                            <td className="py-3 px-4 font-semibold">{ex.studentName}</td>
                            <td className={`py-3 px-4 ${mutedCls}`}>{ex.examTitle} · {ex.subject}</td>
                            <td className="py-3 px-4 text-right font-mono tabular-nums">{ex.score}/{ex.maxScore}</td>
                            <td className="py-3 px-4 text-right font-mono tabular-nums text-[#20C9E8]">{ex.grade} ({ex.gpaPoint.toFixed(1)})</td>
                            <td className="py-3 px-4 text-right whitespace-nowrap space-x-2">
                              {ex.published ? (
                                <StatusIndicator label="Published" tone="green" dark={darkMode} />
                              ) : hasPermission(user.role, 'exams:publish') ? (
                                <button type="button" onClick={() => handlePublishExam(ex.id)} className="text-xs font-semibold text-[#20C9E8] hover:underline">Publish</button>
                              ) : (
                                <StatusIndicator label="Draft" tone="neutral" dark={darkMode} />
                              )}
                              {hasPermission(user.role, 'exams:write') && (
                                <button
                                  type="button"
                                  title="Delete exam record"
                                  onClick={() =>
                                    setConfirmDialog({
                                      title: `Delete ${ex.subject} mark for ${ex.studentName}?`,
                                      description: 'This permanently removes this exam score entry.',
                                      confirmLabel: 'Delete Record',
                                      tone: 'danger',
                                      onConfirm: async () => {
                                        await apiDelete(`/api/tenant/exams/${ex.id}`);
                                        showToast('Exam record removed.');
                                        await loadDashboard();
                                      },
                                    })
                                  }
                                  className="text-[#FF566E] hover:opacity-80 inline-flex items-center"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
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
          ) : activeTab === 'fees' ? (
            <div className="space-y-6">
              {hasPermission(user.role, 'fees:write') && (
                <Panel title="Issue Fee Challan" dark={darkMode} hudCorners>
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      await apiPost('/api/tenant/fees', { ...feeForm, amount: Number(feeForm.amount), discount: Number(feeForm.discount) });
                      showToast('Fee challan issued.');
                      loadDashboard();
                    }}
                    className="grid sm:grid-cols-3 lg:grid-cols-5 gap-3"
                  >
                    <select value={feeForm.studentId} onChange={(e) => { const s = data.students.find((x) => x.id === e.target.value); if (s) setFeeForm((p) => ({ ...p, studentId: s.id, studentName: s.name })); }} className={inputCls}>
                      {data.students.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                    </select>
                    <input required placeholder="Category" value={feeForm.category} onChange={(e) => setFeeForm((p) => ({ ...p, category: e.target.value }))} className={inputCls} />
                    <input required type="number" min={1} placeholder="Amount" value={feeForm.amount} onChange={(e) => setFeeForm((p) => ({ ...p, amount: Number(e.target.value) }))} className={inputCls} />
                    <input required type="number" min={0} placeholder="Discount" value={feeForm.discount} onChange={(e) => setFeeForm((p) => ({ ...p, discount: Number(e.target.value) }))} className={inputCls} />
                    <button type="submit" disabled={!feeForm.studentId} className="px-4 py-2.5 rounded-[10px] syn-btn-primary text-xs font-semibold disabled:opacity-50">Issue Challan</button>
                  </form>
                </Panel>
              )}
              <Panel title={`Fee Challans (${filteredFees.length})`} dark={darkMode}>
                <div className="flex flex-wrap items-center gap-2.5 mb-4">
                  <div className="relative flex-1 min-w-[200px]">
                    <Search className={`w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 ${mutedCls}`} />
                    <input type="search" value={feeSearch} onChange={(e) => setFeeSearch(e.target.value)} placeholder="Search student, challan no, or fee category…" className={`${inputCls} w-full pl-9`} />
                  </div>
                  <select value={feeStatusFilter} onChange={(e) => setFeeStatusFilter(e.target.value)} aria-label="Filter fees by status" className={inputCls}>
                    <option value="ALL">All Statuses</option>
                    <option value="paid">Paid</option>
                    <option value="partial">Partial</option>
                    <option value="unpaid">Unpaid</option>
                    <option value="overdue">Overdue</option>
                  </select>
                  {canExport && (
                    <a href="/api/tenant/export/fees" className={exportBtnCls}>
                      <Download className="w-3.5 h-3.5" /> Export CSV
                    </a>
                  )}
                </div>
                {filteredFees.length === 0 ? (
                  <EmptyState title="No fee challans issued" description="Issued tuition and activity challans will appear here." dark={darkMode} />
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead>
                        <tr className={`border-b ${tableHeadCls}`}>
                          <th className="py-3 px-4 font-medium">Challan</th><th className="py-3 px-4 font-medium">Student</th><th className="py-3 px-4 text-right font-medium">Net</th><th className="py-3 px-4 text-right font-medium">Paid</th><th className="py-3 px-4 text-right font-medium">Balance</th><th className="py-3 px-4 text-right font-medium">Action</th>
                        </tr>
                      </thead>
                      <tbody className={`divide-y ${tableDivideCls}`}>
                        {filteredFees.map((f) => {
                          const bal = calculateFeeBalance(f);
                          return (
                            <tr key={f.id} className={rowHoverCls}>
                              <td className="py-3 px-4 font-mono text-[#20C9E8]">{f.challanNo}</td>
                              <td className="py-3 px-4 font-semibold">{f.studentName} · <span className={`font-normal ${mutedCls}`}>{f.category}</span></td>
                              <td className="py-3 px-4 text-right font-mono tabular-nums">{Math.max(0, f.amount - f.discount).toLocaleString()}</td>
                              <td className="py-3 px-4 text-right font-mono tabular-nums text-[#25C98A]">{f.paidAmount.toLocaleString()}</td>
                              <td className="py-3 px-4 text-right font-mono tabular-nums">{bal.toLocaleString()}</td>
                              <td className="py-3 px-4 text-right whitespace-nowrap space-x-2">
                                {bal === 0 ? (
                                  <>
                                    <StatusIndicator label={`Paid${f.receiptNo ? ` · ${f.receiptNo}` : ''}`} tone="green" dark={darkMode} />
                                    <button type="button" onClick={() => setReceiptChallan(f)} title="Print fee receipt" className="text-[#00D9FF] hover:opacity-80 inline-flex items-center">
                                      <Printer className="w-3.5 h-3.5" />
                                    </button>
                                  </>
                                ) : hasPermission(user.role, 'fees:write') ? (
                                  <button type="button" onClick={() => handleRecordPayment(f)} className="text-xs font-semibold text-[#20C9E8] hover:underline">Mark Paid</button>
                                ) : (
                                  <StatusIndicator label={f.status} tone="amber" dark={darkMode} />
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </Panel>
            </div>
          ) : activeTab === 'timetables' ? (
            <div className="space-y-6">
              {data.conflicts.length > 0 && (
                <div className="p-4 rounded-[16px] border border-[#F4B84B]/35 bg-[#F4B84B]/12 text-xs text-[#F9D58F] space-y-1">
                  <div className="flex items-center gap-2 font-bold">
                    <AlertTriangle className="w-4 h-4" />
                    {data.conflicts.length} Schedule Conflict(s) Detected
                  </div>
                  {data.conflicts.map((c, i) => <p key={i}>{c.day} {c.period}: {c.reason}</p>)}
                </div>
              )}
              {hasPermission(user.role, 'timetables:write') && (
                <Panel title="Add Timetable Slot" dark={darkMode} hudCorners>
                  <form onSubmit={async (e) => { e.preventDefault(); await apiPost('/api/tenant/timetables', timetableForm); showToast('Timetable slot added and conflict-checked.'); loadDashboard(); }} className="grid sm:grid-cols-3 lg:grid-cols-6 gap-3">
                    <select value={timetableForm.day} onChange={(e) => setTimetableForm((p) => ({ ...p, day: e.target.value as TimetableEntry['day'] }))} className={inputCls}>
                      {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => <option key={d}>{d}</option>)}
                    </select>
                    <input required value={timetableForm.period} onChange={(e) => setTimetableForm((p) => ({ ...p, period: e.target.value }))} className={inputCls} />
                    <input required placeholder="Class" value={timetableForm.classOrProgram} onChange={(e) => setTimetableForm((p) => ({ ...p, classOrProgram: e.target.value }))} className={inputCls} />
                    <input required placeholder="Subject" value={timetableForm.subject} onChange={(e) => setTimetableForm((p) => ({ ...p, subject: e.target.value }))} className={inputCls} />
                    <input required placeholder="Teacher" value={timetableForm.teacher} onChange={(e) => setTimetableForm((p) => ({ ...p, teacher: e.target.value }))} className={inputCls} />
                    <button type="submit" className="px-4 py-2.5 rounded-[10px] syn-btn-primary text-xs font-semibold">Add Slot</button>
                  </form>
                </Panel>
              )}
              <Panel title={`Timetable (${data.timetables.length})`} dark={darkMode}>
                {data.timetables.length === 0 ? (
                  <EmptyState title="No schedule slots yet" description="Add timetable entries above to check conflicts and publish schedules." dark={darkMode} />
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead>
                        <tr className={`border-b ${tableHeadCls}`}>
                          <th className="py-3 px-4 font-medium">Day / Period</th><th className="py-3 px-4 font-medium">Class</th><th className="py-3 px-4 font-medium">Subject</th><th className="py-3 px-4 font-medium">Teacher</th><th className="py-3 px-4 text-right font-medium">Room</th>
                        </tr>
                      </thead>
                      <tbody className={`divide-y ${tableDivideCls}`}>
                        {data.timetables.map((t) => (
                          <tr key={t.id} className={rowHoverCls}>
                            <td className="py-3 px-4 font-mono">{t.day} · {t.period}</td>
                            <td className="py-3 px-4">{t.classOrProgram}</td>
                            <td className="py-3 px-4 font-semibold">{t.subject}</td>
                            <td className={`py-3 px-4 ${mutedCls}`}>{t.teacher}</td>
                            <td className="py-3 px-4 text-right font-mono text-[#20C9E8] whitespace-nowrap">
                              <span className="mr-2">{t.room}</span>
                              {hasPermission(user.role, 'timetables:write') && (
                                <button
                                  type="button"
                                  title="Delete timetable entry"
                                  onClick={() =>
                                    setConfirmDialog({
                                      title: 'Delete Timetable Slot?',
                                      description: `Remove ${t.subject} (${t.day} ${t.period}) from the schedule?`,
                                      confirmLabel: 'Delete Slot',
                                      tone: 'danger',
                                      onConfirm: async () => {
                                        await apiDelete(`/api/tenant/timetables/${t.id}`);
                                        showToast('Timetable slot deleted.');
                                        await loadDashboard();
                                      },
                                    })
                                  }
                                  className="text-[#FF566E] hover:opacity-80 inline-flex items-center"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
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
          ) : activeTab === 'assignments' ? (
            <div className="space-y-6">
              {hasPermission(user.role, 'assignments:write') && (
                <Panel title="Post Assignment" dark={darkMode} hudCorners>
                  <form onSubmit={async (e) => { e.preventDefault(); await apiPost('/api/tenant/assignments', assignForm); setAssignForm({ title: '', subject: 'Physics', classOrProgram: 'Grade 10-A', dueDate: '2027-01-10', instructions: '' }); showToast('Assignment posted.'); loadDashboard(); }} className="grid sm:grid-cols-2 gap-3">
                    <input required placeholder="Assignment title" value={assignForm.title} onChange={(e) => setAssignForm((p) => ({ ...p, title: e.target.value }))} className={inputCls} />
                    <input required type="date" value={assignForm.dueDate} onChange={(e) => setAssignForm((p) => ({ ...p, dueDate: e.target.value }))} className={inputCls} />
                    <input required placeholder="Instructions" value={assignForm.instructions} onChange={(e) => setAssignForm((p) => ({ ...p, instructions: e.target.value }))} className={`${inputCls} sm:col-span-2`} />
                    <button type="submit" className="justify-self-start px-5 py-2.5 rounded-[10px] syn-btn-primary text-xs font-semibold">Post Assignment</button>
                  </form>
                </Panel>
              )}
              {data.assignments.length === 0 ? (
                <EmptyState title="No assignments posted" description="Posted coursework and homework deadlines will appear here." dark={darkMode} />
              ) : (
                <div className="grid md:grid-cols-2 gap-4">
                  {data.assignments.map((a) => (
                    <div key={a.id} className={`p-5 rounded-[16px] border ${rowCardCls}`}>
                      <p className="text-[11px] font-mono text-[#20C9E8]">{a.subject} · {a.classOrProgram} · Due {a.dueDate}</p>
                      <h3 className="font-display text-base font-bold mt-1">{a.title}</h3>
                      <p className={`text-xs mt-1.5 ${mutedCls}`}>{a.instructions}</p>
                      <p className={`text-[11px] font-mono mt-3 ${mutedCls}`}>Submissions: {a.submissionsCount}/{a.totalStudents} · {a.status}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ) : activeTab === 'communication' ? (
            <div className="space-y-6">
              {hasPermission(user.role, 'communication:write') && (
                <Panel title="Publish Notice" dark={darkMode} hudCorners>
                  <form onSubmit={async (e) => { e.preventDefault(); await apiPost('/api/tenant/notices', noticeForm); setNoticeForm({ title: '', category: 'announcement', audience: 'all', body: '' }); showToast('Notice published.'); loadDashboard(); }} className="space-y-3">
                    <div className="grid sm:grid-cols-3 gap-3">
                      <input required placeholder="Notice title" value={noticeForm.title} onChange={(e) => setNoticeForm((p) => ({ ...p, title: e.target.value }))} className={`${inputCls} sm:col-span-2`} />
                      <select value={noticeForm.audience} onChange={(e) => setNoticeForm((p) => ({ ...p, audience: e.target.value as NoticeRecord['audience'] }))} className={inputCls}>
                        <option value="all">All</option><option value="students">Students</option><option value="parents">Parents</option><option value="staff">Staff</option>
                      </select>
                    </div>
                    <textarea required rows={2} placeholder="Announcement text…" value={noticeForm.body} onChange={(e) => setNoticeForm((p) => ({ ...p, body: e.target.value }))} className={`${inputCls} w-full`} />
                    <button type="submit" className="px-5 py-2.5 rounded-[10px] syn-btn-primary text-xs font-semibold">Publish Notice</button>
                  </form>
                </Panel>
              )}
              {data.notices.length === 0 ? (
                <EmptyState title="No notices published" description="Broadcast institutional updates to students, parents, and staff." dark={darkMode} />
              ) : (
                <div className="space-y-3">
                  {data.notices.map((n) => (
                    <Panel key={n.id} dark={darkMode}>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className={`text-[11px] font-mono capitalize ${mutedCls}`}>{n.category} · {n.audience} · {n.postedBy} · {n.postedAt.slice(0, 10)}</p>
                        <div className="flex items-center gap-2">
                          <StatusIndicator label={n.category} tone={n.category === 'urgent' ? 'red' : 'cyan'} dark={darkMode} />
                          {hasPermission(user.role, 'communication:write') && (
                            <button
                              type="button"
                              title="Delete notice"
                              onClick={() =>
                                setConfirmDialog({
                                  title: `Delete "${n.title}"?`,
                                  description: 'This removes the notice for all audiences immediately.',
                                  confirmLabel: 'Delete Notice',
                                  tone: 'danger',
                                  onConfirm: async () => {
                                    await apiDelete(`/api/tenant/notices/${n.id}`);
                                    showToast('Notice deleted.');
                                    await loadDashboard();
                                  },
                                })
                              }
                              className="text-[#FF566E] hover:opacity-80"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                      <h3 className="font-display text-base font-bold mt-1.5">{n.title}</h3>
                      <p className={`text-xs mt-1.5 leading-relaxed ${mutedCls}`}>{n.body}</p>
                    </Panel>
                  ))}
                </div>
              )}
            </div>
          ) : activeTab === 'library' ? (
            <div className="space-y-6">
              {hasPermission(user.role, 'library:write') && (
                <Panel title="Add Book to Catalog" dark={darkMode} hudCorners>
                  <form onSubmit={async (e) => { e.preventDefault(); await apiPost('/api/tenant/library', { ...bookForm, copiesTotal: Number(bookForm.copiesTotal) }); setBookForm({ isbn: '', title: '', author: '', category: 'Science', copiesTotal: 5 }); showToast('Book added to catalog.'); loadDashboard(); }} className="grid sm:grid-cols-5 gap-3">
                    <input required placeholder="ISBN" value={bookForm.isbn} onChange={(e) => setBookForm((p) => ({ ...p, isbn: e.target.value }))} className={inputCls} />
                    <input required placeholder="Title" value={bookForm.title} onChange={(e) => setBookForm((p) => ({ ...p, title: e.target.value }))} className={inputCls} />
                    <input required placeholder="Author" value={bookForm.author} onChange={(e) => setBookForm((p) => ({ ...p, author: e.target.value }))} className={inputCls} />
                    <input required type="number" min={1} value={bookForm.copiesTotal} onChange={(e) => setBookForm((p) => ({ ...p, copiesTotal: Number(e.target.value) }))} className={inputCls} />
                    <button type="submit" className="px-4 py-2.5 rounded-[10px] syn-btn-primary text-xs font-semibold">Add Book</button>
                  </form>
                </Panel>
              )}
              <Panel title={`Library Catalog (${filteredLibrary.length})`} dark={darkMode}>
                <div className="flex flex-wrap items-center gap-2.5 mb-4">
                  <div className="relative flex-1 min-w-[200px]">
                    <Search className={`w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 ${mutedCls}`} />
                    <input type="search" value={librarySearch} onChange={(e) => setLibrarySearch(e.target.value)} placeholder="Search title, author, or ISBN…" className={`${inputCls} w-full pl-9`} />
                  </div>
                </div>
                {filteredLibrary.length === 0 ? (
                  <EmptyState title="Library catalog is empty" description="Add books and ISBN records above to begin cataloging." dark={darkMode} />
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead>
                        <tr className={`border-b ${tableHeadCls}`}>
                          <th className="py-3 px-4 font-medium">ISBN</th><th className="py-3 px-4 font-medium">Title</th><th className="py-3 px-4 font-medium">Author</th><th className="py-3 px-4 text-right font-medium">Available</th><th className="py-3 px-4 text-right font-medium">Status</th>
                        </tr>
                      </thead>
                      <tbody className={`divide-y ${tableDivideCls}`}>
                        {filteredLibrary.map((b) => (
                          <tr key={b.id} className={rowHoverCls}>
                            <td className="py-3 px-4 font-mono text-[#20C9E8]">{b.isbn}</td>
                            <td className="py-3 px-4 font-semibold">{b.title}</td>
                            <td className={`py-3 px-4 ${mutedCls}`}>{b.author}</td>
                            <td className="py-3 px-4 text-right font-mono tabular-nums">{b.copiesAvailable}/{b.copiesTotal}</td>
                            <td className="py-3 px-4 text-right whitespace-nowrap space-x-2">
                              <StatusIndicator label={b.status} tone="cyan" dark={darkMode} />
                              {hasPermission(user.role, 'library:write') && (
                                <button
                                  type="button"
                                  title="Delete book"
                                  onClick={() =>
                                    setConfirmDialog({
                                      title: `Remove "${b.title}"?`,
                                      description: 'This permanently deletes this title from the catalog.',
                                      confirmLabel: 'Remove Book',
                                      tone: 'danger',
                                      onConfirm: async () => {
                                        await apiDelete(`/api/tenant/library/${b.id}`);
                                        showToast('Book removed from catalog.');
                                        await loadDashboard();
                                      },
                                    })
                                  }
                                  className="text-[#FF566E] hover:opacity-80 inline-flex items-center"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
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
          ) : activeTab === 'payroll' ? (
            <div className="space-y-4">
              {hasPermission(user.role, 'payroll:write') && (
                <button type="button" onClick={async () => { await apiPost('/api/tenant/payroll/generate', { month: 'January 2027' }); showToast('Payroll statements generated for active staff.'); loadDashboard(); }} className="px-5 py-2.5 rounded-[10px] syn-btn-primary text-xs font-semibold">
                  Generate January 2027 Payroll
                </button>
              )}
              <Panel title={`Payroll Ledger (${data.payroll.length})`} dark={darkMode}>
                {data.payroll.length === 0 ? (
                  <EmptyState title="No payroll statements generated" description="Generate monthly payroll statements for active faculty and staff." dark={darkMode} />
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead>
                        <tr className={`border-b ${tableHeadCls}`}>
                          <th className="py-3 px-4 font-medium">Staff</th><th className="py-3 px-4 font-medium">Month</th><th className="py-3 px-4 text-right font-medium">Base</th><th className="py-3 px-4 text-right font-medium">Allowances</th><th className="py-3 px-4 text-right font-medium">Deductions</th><th className="py-3 px-4 text-right font-medium">Net Salary</th>
                        </tr>
                      </thead>
                      <tbody className={`divide-y ${tableDivideCls}`}>
                        {data.payroll.map((p) => (
                          <tr key={p.id} className={rowHoverCls}><td className="py-3 px-4 font-semibold">{p.staffName}</td><td className={`py-3 px-4 ${mutedCls}`}>{p.month}</td><td className="py-3 px-4 text-right font-mono tabular-nums">{p.baseSalary.toLocaleString()}</td><td className="py-3 px-4 text-right font-mono tabular-nums">{p.allowances.toLocaleString()}</td><td className="py-3 px-4 text-right font-mono tabular-nums">{p.deductions.toLocaleString()}</td><td className="py-3 px-4 text-right font-mono font-semibold tabular-nums text-[#25C98A]">PKR {p.netSalary.toLocaleString()}</td></tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </Panel>
            </div>
          ) : activeTab === 'transport' ? (
            data.transport.length === 0 ? (
              <EmptyState title="No transport routes configured" description="Campus vehicle routes, stops, and monthly transport fees will display here." dark={darkMode} />
            ) : (
              <div className="grid md:grid-cols-2 gap-4">
                {data.transport.map((r) => (
                  <Panel key={r.id} dark={darkMode}>
                    <p className="text-[11px] font-mono text-[#20C9E8]">{r.routeCode} · {r.vehicleNo} · {r.assignedStudents}/{r.capacity} seated</p>
                    <h3 className="font-display text-base font-bold mt-1">{r.routeName}</h3>
                    <p className={`text-xs mt-1 ${mutedCls}`}>Driver: {r.driverName} · {r.driverPhone}</p>
                    <p className={`text-xs mt-2 ${mutedCls}`}>Stops: {r.stops.join(' → ')}</p>
                    <p className="text-xs font-mono mt-3 text-[#25C98A]">Monthly Fee: PKR {r.monthlyFee.toLocaleString()}</p>
                  </Panel>
                ))}
              </div>
            )
          ) : activeTab === 'inventory' ? (
            <Panel title={`Asset Inventory (${data.inventory.length})`} dark={darkMode}>
              {data.inventory.length === 0 ? (
                <EmptyState title="No inventory items logged" description="Track campus assets, labs, equipment quantities, and condition status here." dark={darkMode} />
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className={`border-b ${tableHeadCls}`}>
                        <th className="py-3 px-4 font-medium">Asset Code</th><th className="py-3 px-4 font-medium">Item</th><th className="py-3 px-4 font-medium">Location</th><th className="py-3 px-4 text-right font-medium">Qty</th><th className="py-3 px-4 text-right font-medium">Condition</th>
                      </tr>
                    </thead>
                    <tbody className={`divide-y ${tableDivideCls}`}>
                      {data.inventory.map((i) => (
                        <tr key={i.id} className={rowHoverCls}><td className="py-3 px-4 font-mono text-[#20C9E8]">{i.assetCode}</td><td className="py-3 px-4 font-semibold">{i.name}</td><td className={`py-3 px-4 ${mutedCls}`}>{i.location}</td><td className="py-3 px-4 text-right font-mono tabular-nums">{i.quantity} {i.unit}</td><td className="py-3 px-4 text-right"><StatusIndicator label={i.condition} tone="cyan" dark={darkMode} /></td></tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Panel>
          ) : activeTab === 'hostel' ? (
            data.hostel.length === 0 ? (
              <EmptyState title="No hostel rooms configured" description="Campus residence halls, room occupancy, and monthly fees appear here." dark={darkMode} />
            ) : (
              <div className="grid md:grid-cols-2 gap-4">
                {data.hostel.map((h) => (
                  <Panel key={h.id} dark={darkMode}>
                    <p className="text-[11px] font-mono text-[#20C9E8]">{h.building} · Room {h.roomNo} · {h.occupied}/{h.capacity} occupied</p>
                    <p className="text-sm font-medium mt-2">Residents: {h.residents.join(', ') || 'None'}</p>
                    <p className={`text-xs font-mono mt-3 ${mutedCls}`}>Fee: PKR {h.monthlyFee.toLocaleString()}/month · {h.status}</p>
                  </Panel>
                ))}
              </div>
            )
          ) : activeTab === 'documents' ? (
            <Panel title={`Issued Certificates & Documents (${data.documents.length})`} dark={darkMode}>
              {data.documents.length === 0 ? (
                <EmptyState title="No documents issued" description="Verified certificates, transcripts, and letters appear in this register." dark={darkMode} />
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className={`border-b ${tableHeadCls}`}>
                        <th className="py-3 px-4 font-medium">Code</th><th className="py-3 px-4 font-medium">Title</th><th className="py-3 px-4 font-medium">Recipient</th><th className="py-3 px-4 font-medium">Issued By</th><th className="py-3 px-4 text-right font-medium">Date</th>
                      </tr>
                    </thead>
                    <tbody className={`divide-y ${tableDivideCls}`}>
                      {data.documents.map((d) => (
                        <tr key={d.id} className={rowHoverCls}><td className="py-3 px-4 font-mono text-[#20C9E8]">{d.docCode}</td><td className="py-3 px-4 font-semibold">{d.title}</td><td className={`py-3 px-4 ${mutedCls}`}>{d.entityName}</td><td className={`py-3 px-4 ${mutedCls}`}>{d.issuedBy}</td><td className="py-3 px-4 text-right font-mono">{d.issuedAt}</td></tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Panel>
          ) : activeTab === 'reports' ? (
            <div className="space-y-6">
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                <MetricCard label="Total Students" value={data.students.length} icon={GraduationCap} tone="blue" dark={darkMode} />
                <MetricCard label="Total Staff" value={data.staff.length} icon={Users} tone="violet" dark={darkMode} />
                <MetricCard label="Attendance Rate" value={`${attendanceRate}%`} icon={ClipboardCheck} tone="cyan" ringPercent={attendanceRate} dark={darkMode} />
                <MetricCard label="Pending Admissions" value={data.admissions.filter((a) => a.status === 'pending').length} icon={Users} tone="amber" dark={darkMode} />
                <MetricCard label="Fees Collected" value={`PKR ${feeCollected.toLocaleString()}`} icon={Wallet} tone="green" dark={darkMode} />
                <MetricCard label="Monthly Payroll Volume" value={`PKR ${data.payroll.reduce((s, p) => s + p.netSalary, 0).toLocaleString()}`} icon={Wallet} tone="blue" dark={darkMode} />
              </div>
              {canExport && (
                <Panel title="Export Institutional Reports (CSV)" subtitle="Download clean, formula-safe CSV exports scoped strictly to your institution." dark={darkMode}>
                  <div className="flex flex-wrap gap-2.5">
                    {(['students', 'staff', 'attendance', 'fees', 'exams'] as const).map((ent) => (
                      <a key={ent} href={`/api/tenant/export/${ent}`} className={exportBtnCls}>
                        <Download className="w-3.5 h-3.5" /> Export {ent.charAt(0).toUpperCase() + ent.slice(1)}
                      </a>
                    ))}
                  </div>
                </Panel>
              )}
            </div>
          ) : activeTab === 'settings' ? (
            <Panel title="Institution Branding & Modules" subtitle="Configure your isolated campus identity and enabled ERP modules" dark={darkMode} hudCorners className="space-y-6">
              <div>
                <h2 className="font-display text-sm font-bold">Institution Accent Color</h2>
                <div className="mt-3 flex flex-wrap items-center gap-4">
                  <input type="color" value={brandColor} onChange={(e) => setBrandColor(e.target.value)} className={`h-10 w-16 rounded-[10px] border cursor-pointer ${darkMode ? 'border-[#223552] bg-[#070D1B]' : 'border-[#CBD7E8]'}`} />
                  <span className="font-mono text-xs text-[#20C9E8]">{brandColor}</span>
                  <button type="button" onClick={async () => { await apiPatch('/api/tenant/settings', { primaryColor: brandColor }); showToast('Institution brand color saved.'); loadDashboard(); }} className="px-4 py-2 rounded-[10px] syn-btn-primary text-xs font-semibold">
                    Save Branding
                  </button>
                </div>
              </div>
              <div className={`pt-5 border-t ${darkMode ? 'border-[#223552]' : 'border-[#D6E0EE]'}`}>
                <h2 className="font-display text-sm font-bold mb-3">Module Activation ({data.institution.enabledModules.length}/{ALL_MODULES.length})</h2>
                <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                  {ALL_MODULES.map((m) => {
                    const active = data.institution.enabledModules.includes(m.key);
                    return (
                      <label
                        key={m.key}
                        className={`flex items-center gap-2.5 p-3 rounded-[10px] border text-xs cursor-pointer transition-colors ${
                          active
                            ? darkMode
                              ? 'border-[#20C9E8]/45 bg-[#20C9E8]/10 text-[#F3F6FC]'
                              : 'border-blue-500 bg-blue-50/70 text-[#0B1220]'
                            : darkMode
                            ? 'border-[#223552] bg-[#070D1B]/60 text-[#9FB0C9]'
                            : 'border-[#D6E0EE] text-[#4B5C75]'
                        }`}
                      >
                        <input type="checkbox" checked={active} onChange={() => handleToggleModule(m.key)} className="accent-[#20C9E8]" />
                        <span className="font-medium">{m.label}</span>
                      </label>
                    );
                  })}
                </div>
              </div>
            </Panel>
          ) : null}
        </main>
        <HudBottomDock
          dark={darkMode}
          leftItems={[
            { label: 'Students', value: `${data?.students.length ?? 0}` },
            { label: 'Attendance', value: `${attendanceRate}%` },
            { label: 'Modules', value: `${data?.institution.enabledModules.length ?? 0}/${ALL_MODULES.length}` },
          ]}
          centerLabel="ASK NOVA AI"
          centerSublabel="Institutional AI Command"
          onCenterClick={() => setActiveTab('nova')}
          rightLabel="Campus Overview"
          onRightClick={() => setActiveTab('overview')}
        />
        <CopyrightFooter dark={darkMode} className="mt-auto" />
      </div>

      {data && (
        <>
          <StudentDetailModal
            student={viewingStudent}
            institution={data.institution}
            attendance={data.attendance}
            exams={data.exams}
            fees={data.fees}
            dark={darkMode}
            onClose={() => setViewingStudent(null)}
          />
          <EditStudentModal
            student={editingStudent}
            dark={darkMode}
            onClose={() => setEditingStudent(null)}
            onSave={handleUpdateStudent}
          />
          <EditStaffModal
            staff={editingStaff}
            dark={darkMode}
            onClose={() => setEditingStaff(null)}
            onSave={handleUpdateStaff}
          />
          <FeeReceiptModal
            challan={receiptChallan}
            institution={data.institution}
            dark={darkMode}
            onClose={() => setReceiptChallan(null)}
          />
        </>
      )}
      <ConfirmModal state={confirmDialog} onClose={() => setConfirmDialog(null)} />
    </div>
  );
}

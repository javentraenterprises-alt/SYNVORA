import { useEffect, useState } from 'react';
import { Printer, X } from 'lucide-react';
import { calculateAttendanceRate, calculateFeeBalance } from '../../shared/rules';
import type {
  AttendanceRecord,
  ExamRecord,
  FeeChallan,
  Institution,
  StaffRecord,
  StudentRecord,
} from '../../shared/types';
import { StatusIndicator } from '../ui/DesignSystem';

export function StudentDetailModal({
  student,
  institution,
  attendance,
  exams,
  fees,
  dark,
  onClose,
}: {
  student: StudentRecord | null;
  institution: Institution;
  attendance: AttendanceRecord[];
  exams: ExamRecord[];
  fees: FeeChallan[];
  dark: boolean;
  onClose: () => void;
}) {
  if (!student) return null;

  const stuAtt = attendance.filter((a) => a.entityType === 'student' && a.entityId === student.id);
  const stuRate = calculateAttendanceRate(stuAtt.map((a) => a.status));
  const stuExams = exams.filter((e) => e.studentId === student.id);
  const avgGpa =
    stuExams.length > 0
      ? stuExams.reduce((sum, ex) => sum + ex.gpaPoint, 0) / stuExams.length
      : student.cgpa ?? 0;
  const stuFees = fees.filter((f) => f.studentId === student.id);
  const balance = stuFees.reduce((sum, f) => sum + calculateFeeBalance(f), 0);

  const shellCls = dark
    ? 'bg-[#0B1220] border-[#1B3656] text-[#F1F6FF]'
    : 'bg-white border-[#CBD7E8] text-[#0B1220]';
  const mutedCls = dark ? 'text-[#91A4BD]' : 'text-[#4B5C75]';
  const cardCls = dark ? 'bg-[#070E1C] border-[#1B3656]' : 'bg-[#F8FAFD] border-[#D6E0EE]';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 overflow-y-auto" role="dialog" aria-modal="true" aria-label="Student Profile and Report Card">
      <div className={`w-full max-w-2xl rounded-[18px] border shadow-2xl p-6 space-y-5 my-8 ${shellCls}`}>
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#00D9FF]">
              {institution.name} · {student.admissionNo}
            </p>
            <h2 className="font-display text-xl font-bold mt-1">{student.name}</h2>
            <p className={`text-xs mt-0.5 ${mutedCls}`}>
              {student.classOrProgram} · {student.sectionOrSemester} · Enrolled {student.enrollmentDate}
            </p>
          </div>
          <div className="flex items-center gap-2 no-print">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[9px] border border-[#00D9FF]/45 bg-[#00D9FF]/10 text-[#00D9FF] text-xs font-semibold hover:bg-[#00D9FF]/20"
            >
              <Printer className="w-3.5 h-3.5" /> Print
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close student profile"
              className={`p-1.5 rounded-[9px] border ${dark ? 'border-[#1B3656] text-[#91A4BD]' : 'border-[#CBD7E8] text-slate-600'}`}
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
          <div className={`p-3 rounded-[12px] border ${cardCls}`}>
            <div className={`text-[10px] font-mono uppercase ${mutedCls}`}>Attendance</div>
            <div className="font-display text-lg font-bold text-[#1EF0A8] tabular-nums mt-0.5">{stuRate}%</div>
            <div className={`text-[10px] ${mutedCls}`}>{stuAtt.length} entries</div>
          </div>
          <div className={`p-3 rounded-[12px] border ${cardCls}`}>
            <div className={`text-[10px] font-mono uppercase ${mutedCls}`}>GPA / Avg</div>
            <div className="font-display text-lg font-bold text-[#00D9FF] tabular-nums mt-0.5">{avgGpa.toFixed(2)}</div>
            <div className={`text-[10px] ${mutedCls}`}>{stuExams.length} exams</div>
          </div>
          <div className={`p-3 rounded-[12px] border ${cardCls}`}>
            <div className={`text-[10px] font-mono uppercase ${mutedCls}`}>Fee Balance</div>
            <div className="font-display text-lg font-bold text-[#F5B942] tabular-nums mt-0.5">
              PKR {balance.toLocaleString()}
            </div>
            <div className={`text-[10px] ${mutedCls}`}>{stuFees.length} challans</div>
          </div>
          <div className={`p-3 rounded-[12px] border ${cardCls}`}>
            <div className={`text-[10px] font-mono uppercase ${mutedCls}`}>Status</div>
            <div className="mt-1.5">
              <StatusIndicator label={student.status} tone={student.status === 'active' ? 'green' : 'amber'} dark={dark} />
            </div>
          </div>
        </div>

        <div className={`p-4 rounded-[12px] border text-xs grid sm:grid-cols-2 gap-2 ${cardCls}`}>
          <div><span className={mutedCls}>Guardian: </span><span className="font-medium">{student.guardianName}</span></div>
          <div><span className={mutedCls}>Phone: </span><span className="font-mono">{student.guardianPhone}</span></div>
          <div className="sm:col-span-2"><span className={mutedCls}>Email: </span><span className="font-mono">{student.email}</span></div>
        </div>

        <div>
          <h3 className="font-display text-xs font-bold uppercase tracking-wider text-[#00D9FF] mb-2">
            Exam Results & Report Card
          </h3>
          {stuExams.length === 0 ? (
            <p className={`text-xs ${mutedCls}`}>No exam results recorded for this student yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className={`border-b ${dark ? 'border-[#1B3656] text-[#91A4BD]' : 'border-[#CBD7E8] text-[#4B5C75]'}`}>
                    <th className="py-2 pr-3">Exam</th>
                    <th className="py-2 pr-3">Subject</th>
                    <th className="py-2 pr-3 text-right">Score</th>
                    <th className="py-2 pr-3 text-right">Grade</th>
                    <th className="py-2 text-right">GPA</th>
                  </tr>
                </thead>
                <tbody className={`divide-y ${dark ? 'divide-[#1B3656]/50' : 'divide-slate-200'}`}>
                  {stuExams.map((ex) => (
                    <tr key={ex.id}>
                      <td className="py-2 pr-3">{ex.examTitle}</td>
                      <td className="py-2 pr-3 font-medium">{ex.subject}</td>
                      <td className="py-2 pr-3 text-right font-mono tabular-nums">{ex.score}/{ex.maxScore}</td>
                      <td className="py-2 pr-3 text-right font-mono text-[#00D9FF]">{ex.grade}</td>
                      <td className="py-2 text-right font-mono tabular-nums">{ex.gpaPoint.toFixed(1)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div>
          <h3 className="font-display text-xs font-bold uppercase tracking-wider text-[#00D9FF] mb-2">
            Fee Ledger
          </h3>
          {stuFees.length === 0 ? (
            <p className={`text-xs ${mutedCls}`}>No fee challans issued for this student yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className={`border-b ${dark ? 'border-[#1B3656] text-[#91A4BD]' : 'border-[#CBD7E8] text-[#4B5C75]'}`}>
                    <th className="py-2 pr-3">Challan</th>
                    <th className="py-2 pr-3">Category</th>
                    <th className="py-2 pr-3 text-right">Paid</th>
                    <th className="py-2 text-right">Balance</th>
                  </tr>
                </thead>
                <tbody className={`divide-y ${dark ? 'divide-[#1B3656]/50' : 'divide-slate-200'}`}>
                  {stuFees.map((f) => (
                    <tr key={f.id}>
                      <td className="py-2 pr-3 font-mono text-[#00D9FF]">{f.challanNo}</td>
                      <td className="py-2 pr-3">{f.category} ({f.term})</td>
                      <td className="py-2 pr-3 text-right font-mono tabular-nums text-[#1EF0A8]">{f.paidAmount.toLocaleString()}</td>
                      <td className="py-2 text-right font-mono tabular-nums">{calculateFeeBalance(f).toLocaleString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export function EditStudentModal({
  student,
  dark,
  onClose,
  onSave,
}: {
  student: StudentRecord | null;
  dark: boolean;
  onClose: () => void;
  onSave: (id: string, patch: Partial<StudentRecord>) => Promise<void>;
}) {
  const [form, setForm] = useState({
    name: '',
    classOrProgram: '',
    sectionOrSemester: '',
    guardianName: '',
    guardianPhone: '',
    email: '',
    status: 'active' as StudentRecord['status'],
  });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (student) {
      setForm({
        name: student.name,
        classOrProgram: student.classOrProgram,
        sectionOrSemester: student.sectionOrSemester,
        guardianName: student.guardianName,
        guardianPhone: student.guardianPhone,
        email: student.email,
        status: student.status,
      });
    }
  }, [student]);

  if (!student) return null;

  const inputCls = dark
    ? 'w-full px-3 py-2 rounded-[10px] border border-[#1B3656] bg-[#070E1C] text-[#F1F6FF] text-xs outline-none focus:border-[#00D9FF]'
    : 'w-full px-3 py-2 rounded-[10px] border border-[#CBD7E8] bg-white text-[#0B1220] text-xs outline-none focus:border-[#287BFF]';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75" role="dialog" aria-modal="true" aria-label="Edit Student">
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          setSaving(true);
          try {
            await onSave(student.id, form);
            onClose();
          } finally {
            setSaving(false);
          }
        }}
        className={`w-full max-w-md rounded-[18px] border p-6 space-y-4 shadow-2xl ${
          dark ? 'bg-[#0B1220] border-[#00D9FF]/35 text-[#F1F6FF]' : 'bg-white border-[#CBD7E8] text-[#0B1220]'
        }`}
      >
        <div className="flex items-center justify-between">
          <h3 className="font-display text-base font-bold">Edit Student · {student.admissionNo}</h3>
          <button type="button" onClick={onClose} className="p-1 text-[#91A4BD]"><X className="w-4 h-4" /></button>
        </div>
        <div className="grid grid-cols-2 gap-3 text-xs">
          <div className="col-span-2">
            <label className="block text-[#91A4BD] mb-1">Full Name</label>
            <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className={inputCls} />
          </div>
          <div>
            <label className="block text-[#91A4BD] mb-1">Class / Program</label>
            <input required value={form.classOrProgram} onChange={(e) => setForm({ ...form, classOrProgram: e.target.value })} className={inputCls} />
          </div>
          <div>
            <label className="block text-[#91A4BD] mb-1">Section / Semester</label>
            <input required value={form.sectionOrSemester} onChange={(e) => setForm({ ...form, sectionOrSemester: e.target.value })} className={inputCls} />
          </div>
          <div>
            <label className="block text-[#91A4BD] mb-1">Guardian Name</label>
            <input required value={form.guardianName} onChange={(e) => setForm({ ...form, guardianName: e.target.value })} className={inputCls} />
          </div>
          <div>
            <label className="block text-[#91A4BD] mb-1">Guardian Phone</label>
            <input required value={form.guardianPhone} onChange={(e) => setForm({ ...form, guardianPhone: e.target.value })} className={inputCls} />
          </div>
          <div className="col-span-2">
            <label className="block text-[#91A4BD] mb-1">Email</label>
            <input required type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className={inputCls} />
          </div>
          <div className="col-span-2">
            <label className="block text-[#91A4BD] mb-1">Status</label>
            <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as StudentRecord['status'] })} className={inputCls}>
              <option value="active">Active</option>
              <option value="transferred">Transferred</option>
              <option value="graduated">Graduated</option>
              <option value="suspended">Suspended</option>
            </select>
          </div>
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <button type="button" onClick={onClose} className="px-4 py-2 rounded-[10px] border border-[#1B3656] text-xs text-[#91A4BD]">Cancel</button>
          <button type="submit" disabled={saving} className="px-4 py-2 rounded-[10px] syn-btn-primary text-xs font-semibold disabled:opacity-50">
            {saving ? 'Saving…' : 'Save Changes'}
          </button>
        </div>
      </form>
    </div>
  );
}

export function EditStaffModal({
  staff,
  dark,
  onClose,
  onSave,
}: {
  staff: StaffRecord | null;
  dark: boolean;
  onClose: () => void;
  onSave: (id: string, patch: Partial<StaffRecord>) => Promise<void>;
}) {
  const [form, setForm] = useState({
    name: '',
    roleTitle: '',
    department: '',
    phone: '',
    baseSalary: 0,
    allowances: 0,
    deductions: 0,
    status: 'active' as StaffRecord['status'],
  });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (staff) {
      setForm({
        name: staff.name,
        roleTitle: staff.roleTitle,
        department: staff.department,
        phone: staff.phone,
        baseSalary: staff.baseSalary,
        allowances: staff.allowances,
        deductions: staff.deductions,
        status: staff.status,
      });
    }
  }, [staff]);

  if (!staff) return null;

  const inputCls = dark
    ? 'w-full px-3 py-2 rounded-[10px] border border-[#1B3656] bg-[#070E1C] text-[#F1F6FF] text-xs outline-none focus:border-[#00D9FF]'
    : 'w-full px-3 py-2 rounded-[10px] border border-[#CBD7E8] bg-white text-[#0B1220] text-xs outline-none focus:border-[#287BFF]';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75" role="dialog" aria-modal="true" aria-label="Edit Staff">
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          setSaving(true);
          try {
            await onSave(staff.id, {
              ...form,
              baseSalary: Number(form.baseSalary),
              allowances: Number(form.allowances),
              deductions: Number(form.deductions),
            });
            onClose();
          } finally {
            setSaving(false);
          }
        }}
        className={`w-full max-w-md rounded-[18px] border p-6 space-y-4 shadow-2xl ${
          dark ? 'bg-[#0B1220] border-[#00D9FF]/35 text-[#F1F6FF]' : 'bg-white border-[#CBD7E8] text-[#0B1220]'
        }`}
      >
        <div className="flex items-center justify-between">
          <h3 className="font-display text-base font-bold">Edit Staff · {staff.employeeNo}</h3>
          <button type="button" onClick={onClose} className="p-1 text-[#91A4BD]"><X className="w-4 h-4" /></button>
        </div>
        <div className="grid grid-cols-2 gap-3 text-xs">
          <div className="col-span-2">
            <label className="block text-[#91A4BD] mb-1">Full Name</label>
            <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className={inputCls} />
          </div>
          <div>
            <label className="block text-[#91A4BD] mb-1">Role Title</label>
            <input required value={form.roleTitle} onChange={(e) => setForm({ ...form, roleTitle: e.target.value })} className={inputCls} />
          </div>
          <div>
            <label className="block text-[#91A4BD] mb-1">Department</label>
            <input required value={form.department} onChange={(e) => setForm({ ...form, department: e.target.value })} className={inputCls} />
          </div>
          <div>
            <label className="block text-[#91A4BD] mb-1">Phone</label>
            <input required value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className={inputCls} />
          </div>
          <div>
            <label className="block text-[#91A4BD] mb-1">Base Salary</label>
            <input required type="number" min={0} value={form.baseSalary} onChange={(e) => setForm({ ...form, baseSalary: Number(e.target.value) })} className={inputCls} />
          </div>
          <div>
            <label className="block text-[#91A4BD] mb-1">Allowances</label>
            <input required type="number" min={0} value={form.allowances} onChange={(e) => setForm({ ...form, allowances: Number(e.target.value) })} className={inputCls} />
          </div>
          <div>
            <label className="block text-[#91A4BD] mb-1">Deductions</label>
            <input required type="number" min={0} value={form.deductions} onChange={(e) => setForm({ ...form, deductions: Number(e.target.value) })} className={inputCls} />
          </div>
          <div className="col-span-2">
            <label className="block text-[#91A4BD] mb-1">Status</label>
            <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as StaffRecord['status'] })} className={inputCls}>
              <option value="active">Active</option>
              <option value="on_leave">On Leave</option>
              <option value="resigned">Resigned</option>
            </select>
          </div>
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <button type="button" onClick={onClose} className="px-4 py-2 rounded-[10px] border border-[#1B3656] text-xs text-[#91A4BD]">Cancel</button>
          <button type="submit" disabled={saving} className="px-4 py-2 rounded-[10px] syn-btn-primary text-xs font-semibold disabled:opacity-50">
            {saving ? 'Saving…' : 'Save Changes'}
          </button>
        </div>
      </form>
    </div>
  );
}

export function FeeReceiptModal({
  challan,
  institution,
  dark,
  onClose,
}: {
  challan: FeeChallan | null;
  institution: Institution;
  dark: boolean;
  onClose: () => void;
}) {
  if (!challan) return null;
  const net = Math.max(0, challan.amount - challan.discount);
  const balance = calculateFeeBalance(challan);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75" role="dialog" aria-modal="true" aria-label="Fee Receipt">
      <div className={`w-full max-w-md rounded-[18px] border p-6 space-y-4 shadow-2xl ${dark ? 'bg-[#0B1220] border-[#1B3656] text-[#F1F6FF]' : 'bg-white border-[#CBD7E8] text-[#0B1220]'}`}>
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#00D9FF]">Official Fee Receipt</div>
            <h3 className="font-display text-lg font-bold mt-0.5">{institution.name}</h3>
            <p className="text-[11px] text-[#91A4BD]">{institution.city}, {institution.country}</p>
          </div>
          <button type="button" onClick={onClose} className="p-1 text-[#91A4BD] no-print"><X className="w-4 h-4" /></button>
        </div>

        <div className={`rounded-[12px] border p-4 text-xs space-y-2 ${dark ? 'bg-[#070E1C] border-[#1B3656]' : 'bg-[#F8FAFD] border-[#D6E0EE]'}`}>
          <div className="flex justify-between"><span className="text-[#91A4BD]">Receipt No</span><span className="font-mono text-[#1EF0A8]">{challan.receiptNo || '—'}</span></div>
          <div className="flex justify-between"><span className="text-[#91A4BD]">Challan No</span><span className="font-mono">{challan.challanNo}</span></div>
          <div className="flex justify-between"><span className="text-[#91A4BD]">Student</span><span className="font-semibold">{challan.studentName}</span></div>
          <div className="flex justify-between"><span className="text-[#91A4BD]">Category / Term</span><span>{challan.category} · {challan.term}</span></div>
          <div className="flex justify-between border-t border-[#1B3656]/50 pt-2"><span className="text-[#91A4BD]">Gross Amount</span><span className="font-mono">PKR {challan.amount.toLocaleString()}</span></div>
          <div className="flex justify-between"><span className="text-[#91A4BD]">Discount</span><span className="font-mono">PKR {challan.discount.toLocaleString()}</span></div>
          <div className="flex justify-between"><span className="text-[#91A4BD]">Net Payable</span><span className="font-mono font-semibold">PKR {net.toLocaleString()}</span></div>
          <div className="flex justify-between"><span className="text-[#91A4BD]">Total Paid</span><span className="font-mono text-[#1EF0A8] font-semibold">PKR {challan.paidAmount.toLocaleString()}</span></div>
          <div className="flex justify-between"><span className="text-[#91A4BD]">Balance Due</span><span className="font-mono">PKR {balance.toLocaleString()}</span></div>
          {challan.paidAt && (
            <div className="flex justify-between"><span className="text-[#91A4BD]">Paid Date</span><span className="font-mono">{challan.paidAt.slice(0, 10)}</span></div>
          )}
        </div>

        <div className="flex justify-end gap-2 no-print">
          <button type="button" onClick={onClose} className="px-4 py-2 rounded-[10px] border border-[#1B3656] text-xs text-[#91A4BD]">Close</button>
          <button type="button" onClick={() => window.print()} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-[10px] syn-btn-primary text-xs font-semibold">
            <Printer className="w-3.5 h-3.5" /> Print Receipt
          </button>
        </div>
      </div>
    </div>
  );
}

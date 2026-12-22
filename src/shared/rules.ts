import type {
  FeeChallan,
  Institution,
  PasskeyCredential,
  Permission,
  TimetableEntry,
  UserAccount,
  UserRole,
} from './types';

export const ROLE_PERMISSIONS: Record<UserRole, Permission[]> = {
  PLATFORM_OWNER: ['owner:all', 'support:office', 'reports:read', 'reports:export', 'head_office:manage'],
  SUPPORT_AGENT: ['support:office', 'support:create'],
  HEAD_OFFICE_ADMIN: [
    'head_office:manage',
    'students:read',
    'admissions:read', 'admissions:approve',
    'staff:read',
    'leaves:read', 'leaves:approve',
    'attendance:read',
    'academics:read',
    'exams:read',
    'fees:read', 'fees:approve',
    'communication:read', 'communication:write',
    'messages:moderate',
    'discipline:read',
    'corrections:read', 'corrections:resolve',
    'reports:read', 'reports:export',
    'settings:manage',
    'support:create',
  ],
  INSTITUTION_ADMIN: [
    'students:read', 'students:write', 'students:delete',
    'admissions:read', 'admissions:write', 'admissions:approve',
    'staff:read', 'staff:write',
    'leaves:read', 'leaves:write', 'leaves:approve',
    'attendance:read', 'attendance:write',
    'academics:read', 'academics:write',
    'exams:read', 'exams:write', 'exams:publish',
    'fees:read', 'fees:write', 'fees:approve',
    'timetables:read', 'timetables:write',
    'assignments:read', 'assignments:write',
    'communication:read', 'communication:write',
    'messages:use', 'messages:moderate',
    'discipline:read', 'discipline:write',
    'corrections:read', 'corrections:resolve',
    'library:read', 'library:write',
    'transport:read', 'transport:write',
    'payroll:read', 'payroll:write',
    'inventory:read', 'inventory:write',
    'hostel:read', 'hostel:write',
    'documents:read', 'documents:write',
    'reports:read', 'reports:export',
    'settings:manage',
    'support:create',
  ],
  PRINCIPAL: [
    'students:read', 'students:write',
    'admissions:read', 'admissions:write', 'admissions:approve',
    'staff:read', 'staff:write',
    'leaves:read', 'leaves:write', 'leaves:approve',
    'attendance:read', 'attendance:write',
    'academics:read', 'academics:write',
    'exams:read', 'exams:write', 'exams:publish',
    'fees:read', 'fees:approve',
    'timetables:read', 'timetables:write',
    'assignments:read',
    'communication:read', 'communication:write',
    'messages:use', 'messages:moderate',
    'discipline:read', 'discipline:write',
    'corrections:read', 'corrections:resolve',
    'library:read', 'transport:read', 'payroll:read',
    'inventory:read', 'hostel:read',
    'documents:read', 'documents:write',
    'reports:read', 'reports:export',
    'support:create',
  ],
  VICE_PRINCIPAL: [
    'students:read', 'students:write',
    'admissions:read', 'admissions:write',
    'staff:read',
    'leaves:read', 'leaves:write', 'leaves:approve',
    'attendance:read', 'attendance:write',
    'academics:read', 'academics:write',
    'exams:read', 'exams:write',
    'timetables:read', 'timetables:write',
    'assignments:read',
    'communication:read', 'communication:write',
    'messages:use', 'messages:moderate',
    'discipline:read', 'discipline:write',
    'corrections:read',
    'documents:read',
    'reports:read',
    'support:create',
  ],
  TEACHER: [
    'students:read',
    'leaves:read', 'leaves:write',
    'attendance:read', 'attendance:write',
    'academics:read',
    'exams:read', 'exams:write',
    'timetables:read',
    'assignments:read', 'assignments:write',
    'communication:read', 'communication:write',
    'messages:use',
    'discipline:read', 'discipline:write',
    'library:read',
    'documents:read',
    'support:create',
  ],
  ACCOUNTANT: [
    'students:read',
    'fees:read', 'fees:write', 'fees:approve',
    'payroll:read', 'payroll:write',
    'transport:read', 'hostel:read',
    'reports:read', 'reports:export',
    'communication:read',
    'leaves:read', 'leaves:write',
    'support:create',
  ],
  LIBRARIAN: ['library:read', 'library:write', 'students:read', 'communication:read', 'leaves:write', 'support:create'],
  TRANSPORT_MANAGER: ['transport:read', 'transport:write', 'students:read', 'communication:read', 'leaves:write', 'support:create'],
  HR_MANAGER: [
    'staff:read', 'staff:write',
    'leaves:read', 'leaves:write', 'leaves:approve',
    'payroll:read', 'payroll:write',
    'attendance:read',
    'documents:read', 'documents:write',
    'reports:read',
    'communication:read',
    'support:create',
  ],
  RECEPTION: [
    'admissions:read', 'admissions:write',
    'students:read',
    'communication:read',
    'documents:read',
    'leaves:write',
    'support:create',
  ],
  EMPLOYEE: ['communication:read', 'timetables:read', 'attendance:read', 'documents:read', 'leaves:write', 'support:create'],
  STUDENT: ['timetables:read', 'assignments:read', 'exams:read', 'fees:read', 'communication:read', 'library:read', 'documents:read', 'attendance:read', 'corrections:write', 'support:create'],
  PARENT: ['timetables:read', 'assignments:read', 'exams:read', 'fees:read', 'communication:read', 'messages:use', 'attendance:read', 'documents:read', 'corrections:write', 'support:create'],
};

export function hasPermission(role: UserRole, permission: Permission): boolean {
  const perms = ROLE_PERMISSIONS[role] ?? [];
  return perms.includes('owner:all') || perms.includes(permission);
}

export function calculateGradeAndGpa(score: number, maxScore: number): { percentage: number; grade: string; gpaPoint: number } {
  if (maxScore <= 0) {
    return { percentage: 0, grade: 'F', gpaPoint: 0 };
  }
  const safeScore = Math.max(0, Math.min(score, maxScore));
  const percentage = Math.round((safeScore / maxScore) * 1000) / 10;
  if (percentage >= 90) return { percentage, grade: 'A+', gpaPoint: 4.0 };
  if (percentage >= 85) return { percentage, grade: 'A', gpaPoint: 3.8 };
  if (percentage >= 80) return { percentage, grade: 'A-', gpaPoint: 3.5 };
  if (percentage >= 75) return { percentage, grade: 'B+', gpaPoint: 3.2 };
  if (percentage >= 70) return { percentage, grade: 'B', gpaPoint: 3.0 };
  if (percentage >= 65) return { percentage, grade: 'C+', gpaPoint: 2.6 };
  if (percentage >= 60) return { percentage, grade: 'C', gpaPoint: 2.2 };
  if (percentage >= 50) return { percentage, grade: 'D', gpaPoint: 1.5 };
  return { percentage, grade: 'F', gpaPoint: 0.0 };
}

export function calculateAttendanceRate(statuses: Array<'present' | 'absent' | 'late' | 'excused'>): number {
  if (statuses.length === 0) return 0;
  const counted = statuses.filter((s) => s === 'present' || s === 'late' || s === 'excused').length;
  return Math.round((counted / statuses.length) * 1000) / 10;
}

export function calculateFeeBalance(challan: Pick<FeeChallan, 'amount' | 'discount' | 'paidAmount'>): number {
  const net = Math.max(0, challan.amount - challan.discount);
  return Math.max(0, net - challan.paidAmount);
}

export function calculatePayrollNet(baseSalary: number, allowances: number, deductions: number): number {
  return Math.max(0, Math.round((baseSalary + allowances - deductions) * 100) / 100);
}

export interface TimetableConflict {
  entryA: string;
  entryB: string;
  reason: string;
  day: string;
  period: string;
}

export function detectTimetableConflicts(entries: TimetableEntry[]): TimetableConflict[] {
  const conflicts: TimetableConflict[] = [];
  for (let i = 0; i < entries.length; i += 1) {
    for (let j = i + 1; j < entries.length; j += 1) {
      const a = entries[i];
      const b = entries[j];
      if (a.day !== b.day || a.period !== b.period) continue;
      if (a.teacher.trim().toLowerCase() === b.teacher.trim().toLowerCase()) {
        conflicts.push({
          entryA: a.id,
          entryB: b.id,
          day: a.day,
          period: a.period,
          reason: `Teacher ${a.teacher} scheduled in both ${a.classOrProgram} and ${b.classOrProgram}`,
        });
      }
      if (a.room.trim().toLowerCase() === b.room.trim().toLowerCase()) {
        conflicts.push({
          entryA: a.id,
          entryB: b.id,
          day: a.day,
          period: a.period,
          reason: `Room ${a.room} double-booked for ${a.subject} and ${b.subject}`,
        });
      }
      if (a.classOrProgram.trim().toLowerCase() === b.classOrProgram.trim().toLowerCase()) {
        conflicts.push({
          entryA: a.id,
          entryB: b.id,
          day: a.day,
          period: a.period,
          reason: `Class ${a.classOrProgram} has overlapping subjects (${a.subject} / ${b.subject})`,
        });
      }
    }
  }
  return conflicts;
}

export function filterRecordsByTenant<T extends { tenantId: string }>(records: T[], tenantId: string): T[] {
  return records.filter((item) => item.tenantId === tenantId);
}

/**
 * Ensures Head Office users only see branches belonging to their own organization.
 */
export function filterInstitutionsByOrganization(
  institutions: Institution[],
  organizationId: string
): Institution[] {
  return institutions.filter((inst) => inst.organizationId === organizationId);
}

/**
 * Ensures a parent can only open/message a thread for their own linked child
 * with an active teacher inside the exact same branch/tenant.
 */
export function canParentMessageTeacher(params: {
  parent: Pick<UserAccount, 'role' | 'tenantId' | 'linkedStudentIds'>;
  teacher: Pick<UserAccount, 'role' | 'tenantId' | 'active'>;
  studentId: string;
}): { allowed: boolean; reason?: string } {
  const { parent, teacher, studentId } = params;
  if (parent.role !== 'PARENT') {
    return { allowed: false, reason: 'Only parent accounts may initiate parent-teacher threads.' };
  }
  if (!parent.tenantId || teacher.tenantId !== parent.tenantId) {
    return { allowed: false, reason: 'Cross-institution messaging is not permitted.' };
  }
  if (teacher.role !== 'TEACHER' || !teacher.active) {
    return { allowed: false, reason: 'Selected recipient is not an active authorized teacher.' };
  }
  const linked = new Set(parent.linkedStudentIds ?? []);
  if (!linked.has(studentId)) {
    return { allowed: false, reason: 'You may only message teachers regarding your own linked children.' };
  }
  return { allowed: true };
}

/**
 * RFC-4180 CSV cell formatter with formula-injection protection
 * (neutralizes leading =, +, -, @, tab, CR characters for Excel/Sheets safety).
 */
export function escapeCsvCell(value: unknown): string {
  let text = value === null || value === undefined ? '' : String(value);
  if (/^[=+\-@\t\r]/.test(text)) {
    text = `'${text}`;
  }
  if (/[",\n\r]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`;
  }
  return text;
}

/**
 * Validates that stored passkey records contain public-key metadata only
 * and never raw biometric payload blobs.
 */
export function isValidPasskeyMetadata(cred: Partial<PasskeyCredential>): boolean {
  if (!cred.credentialId || cred.credentialId.length < 8) return false;
  if (!cred.deviceName || cred.deviceName.length < 2 || cred.deviceName.length > 80) return false;
  if (!cred.publicKeySpki || cred.publicKeySpki.length < 16 || cred.publicKeySpki.length > 4096) return false;
  if (/fingerprint_raw|face_mesh|biometric_image/i.test(cred.publicKeySpki)) return false;
  return true;
}

/**
 * Evaluates the owner's 75th-control escalation threshold from the innermost side
 * (equivalent to passing 74 inner/outer defensive checks toward control #75 / outer #25).
 * Low-confidence alerts or ordinary probes MUST NOT falsely trigger critical shutdown.
 */
export function evaluateEscalationThreshold(
  bypassedControls: number,
  confidence: number,
  evidenceVerified: boolean,
  threshold = 75
): { escalated: boolean; severity: 'low' | 'medium' | 'high' | 'critical'; recommendation: string } {
  if (evidenceVerified && confidence >= 85 && bypassedControls >= threshold - 1) {
    return {
      escalated: true,
      severity: 'critical',
      recommendation:
        'Activate critical security response: alert Platform Owner, isolate affected services, freeze privileged sessions, restrict Core Data Vault access, verify backups, and prepare safe-isolation lockdown.',
    };
  }
  if (confidence >= 60 && bypassedControls >= 40) {
    return {
      escalated: false,
      severity: 'high',
      recommendation:
        'Escalate incident priority, quarantine suspicious component, preserve forensic evidence, and continue inner-loop verification without triggering platform shutdown.',
    };
  }
  if (confidence >= 40 && bypassedControls >= 10) {
    return {
      escalated: false,
      severity: 'medium',
      recommendation:
        'Monitor closely, keep incident open in Security Operations Manager, and confirm evidence before changing loop status.',
    };
  }
  return {
    escalated: false,
    severity: 'low',
    recommendation: 'Log as unverified or low-confidence signal. Do not treat as a 75th-control breach.',
  };
}

/**
 * Enforces Manasist AI's strict prohibition on generating, drawing, creating,
 * or rendering any image depicting real or imaginary human beings.
 */
export function checkHumanImageGenerationRequest(prompt: string): { allowed: boolean; reason?: string } {
  const text = prompt.toLowerCase();
  const imageVerb =
    /\b(generate|draw|create|render|paint|sketch|make|design|produce|illustrate|depict|show me a picture|generate an image|create a photo|make a portrait)\b/.test(
      text
    );
  const imageNoun =
    /\b(image|picture|photo|photograph|portrait|illustration|artwork|drawing|sketch|painting|avatar|headshot|character|cartoon|anime|selfie|figure|wallpaper|poster|render)\b/.test(
      text
    );
  const humanRef =
    /\b(human|humanoid|person|people|man|men|woman|women|male|female|guy|dude|gentleman|lady|boy|girl|child|children|kid|baby|toddler|teen|teenager|youth|adult|elder|face|portrait|headshot|character|celebrity|actor|actress|politician|student|teacher|professor|doctor|nurse|engineer|scientist|businessman|businesswoman|officer|worker|farmer|chef|pilot|athlete|player|soldier|model|artist|leader|king|queen|princess|prince|hero|superhero|father|mother|brother|sister|son|daughter|grandfather|grandmother|girlfriend|boyfriend|wife|husband|family|crowd|someone|anybody|individual|body|silhouette|selfie|cartoon person|anime girl|anime boy|husnain)\b/.test(
      text
    );

  const nonHumanOnly =
    /\b(chart|graph|diagram|flowchart|architecture|dashboard|heatmap|plot|timeline|abstract geometric|logo|icon|blueprint)\b/.test(
      text
    ) && !/\b(face|portrait|headshot|person|people|man|woman|boy|girl|human|character|selfie|cartoon|anime)\b/.test(text);

  if (!nonHumanOnly && ((imageVerb && humanRef) || (imageNoun && humanRef))) {
    return {
      allowed: false,
      reason:
        'Image-generation policy violation: Manasist AI strictly prohibits generating, drawing, creating, or rendering pictures depicting any real or imaginary human being. Non-human charts, diagrams, dashboards, and abstract graphics are permitted.',
    };
  }
  return { allowed: true };
}

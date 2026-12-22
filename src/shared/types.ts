export type UserRole =
  | 'PLATFORM_OWNER'
  | 'SUPPORT_AGENT'
  | 'HEAD_OFFICE_ADMIN'
  | 'INSTITUTION_ADMIN'
  | 'PRINCIPAL'
  | 'VICE_PRINCIPAL'
  | 'TEACHER'
  | 'ACCOUNTANT'
  | 'LIBRARIAN'
  | 'TRANSPORT_MANAGER'
  | 'HR_MANAGER'
  | 'RECEPTION'
  | 'EMPLOYEE'
  | 'STUDENT'
  | 'PARENT';

export type InstitutionType = 'school' | 'college' | 'university';

export type InstitutionStatus = 'pending' | 'active' | 'suspended' | 'rejected';

export type ModuleKey =
  | 'admissions'
  | 'students'
  | 'staff'
  | 'attendance'
  | 'academics'
  | 'examinations'
  | 'fees'
  | 'timetables'
  | 'assignments'
  | 'communication'
  | 'library'
  | 'transport'
  | 'payroll'
  | 'inventory'
  | 'hostel'
  | 'documents'
  | 'reports';

export const ALL_MODULES: Array<{ key: ModuleKey; label: string; description: string }> = [
  { key: 'admissions', label: 'Admissions', description: 'Applications, applicant profiles, reviews & enrollment history' },
  { key: 'students', label: 'Students', description: 'Student profiles, guardians, classes, transfers & records' },
  { key: 'staff', label: 'Staff & HR', description: 'Employee profiles, departments, leave, performance & HR files' },
  { key: 'attendance', label: 'Attendance', description: 'Daily student & staff attendance, summaries & corrections' },
  { key: 'academics', label: 'Academics', description: 'Classes/sections or faculties/programs/courses/GPA' },
  { key: 'examinations', label: 'Examinations', description: 'Schedules, marks, grading, GPA & report cards' },
  { key: 'fees', label: 'Fees & Finance', description: 'Structures, challans, payments, discounts & balances' },
  { key: 'timetables', label: 'Timetables', description: 'Class & teacher schedules, room allocation & conflict checks' },
  { key: 'assignments', label: 'Homework & Assignments', description: 'Instructions, due dates, submissions & feedback' },
  { key: 'communication', label: 'Communication', description: 'Notices, parent-teacher messaging & announcements' },
  { key: 'library', label: 'Library', description: 'Catalog, categories, issuing, returns & reservations' },
  { key: 'transport', label: 'Transport', description: 'Vehicles, drivers, routes, stops & student assignments' },
  { key: 'payroll', label: 'Payroll', description: 'Salary structures, allowances, deductions & statements' },
  { key: 'inventory', label: 'Inventory', description: 'Assets, stock, purchases, issuance & maintenance' },
  { key: 'hostel', label: 'Hostel', description: 'Buildings, rooms, beds, residents & hostel fees' },
  { key: 'documents', label: 'Documents & Certificates', description: 'Transfer, bonafide certificates & secure archive' },
  { key: 'reports', label: 'Reports & Analytics', description: 'Academic, financial, attendance & consolidated exports' },
];

export type Permission =
  | 'head_office:manage'
  | 'students:read' | 'students:write' | 'students:delete'
  | 'admissions:read' | 'admissions:write' | 'admissions:approve'
  | 'staff:read' | 'staff:write'
  | 'leaves:read' | 'leaves:write' | 'leaves:approve'
  | 'attendance:read' | 'attendance:write'
  | 'academics:read' | 'academics:write'
  | 'exams:read' | 'exams:write' | 'exams:publish'
  | 'fees:read' | 'fees:write' | 'fees:approve'
  | 'timetables:read' | 'timetables:write'
  | 'assignments:read' | 'assignments:write'
  | 'communication:read' | 'communication:write'
  | 'messages:use' | 'messages:moderate'
  | 'discipline:read' | 'discipline:write'
  | 'corrections:read' | 'corrections:write' | 'corrections:resolve'
  | 'library:read' | 'library:write'
  | 'transport:read' | 'transport:write'
  | 'payroll:read' | 'payroll:write'
  | 'inventory:read' | 'inventory:write'
  | 'hostel:read' | 'hostel:write'
  | 'documents:read' | 'documents:write'
  | 'reports:read' | 'reports:export'
  | 'settings:manage'
  | 'support:create' | 'support:office'
  | 'owner:all';

export interface Organization {
  id: string;
  name: string;
  code: string;
  type: 'school_network' | 'college_group' | 'university_system' | 'mixed_group';
  headquartersCity: string;
  country: string;
  email: string;
  phone: string;
  regions: string[];
  primaryColor: string;
  logoText: string;
  createdAt: string;
  isDemoData?: boolean;
}

export type SubscriptionPlanKey = 'starter' | 'growth' | 'enterprise' | 'custom';
export type SubscriptionStatus = 'trial' | 'active' | 'grace' | 'past_due' | 'cancelled' | 'expired';

export interface SubscriptionPlan {
  id: SubscriptionPlanKey;
  name: string;
  description: string;
  monthlyPrice: number;
  billingPeriod: 'monthly' | 'annual';
  maxStudents: number;
  maxStaff: number;
  features: string[];
}

export interface InstitutionSubscriptionHistoryEntry {
  id: string;
  planId: SubscriptionPlanKey;
  status: SubscriptionStatus;
  monthlyPrice: number;
  changedBy: string;
  note: string;
  changedAt: string;
}

export interface Institution {
  id: string;
  organizationId?: string;
  region?: string;
  branchName?: string;
  isHeadOffice?: boolean;
  name: string;
  code: string;
  type: InstitutionType;
  status: InstitutionStatus;
  city: string;
  country: string;
  email: string;
  phone: string;
  address: string;
  primaryColor: string;
  logoText: string;
  academicYear: string;
  enabledModules: ModuleKey[];
  adminName: string;
  adminEmail: string;
  monthlySubscriptionFee?: number;
  subscriptionPlan?: SubscriptionPlanKey;
  subscriptionStatus?: SubscriptionStatus;
  subscriptionBillingPeriod?: 'monthly' | 'annual';
  subscriptionStartDate?: string;
  subscriptionExpiresAt?: string;
  graceEndsAt?: string;
  subscriptionHistory?: InstitutionSubscriptionHistoryEntry[];
  createdAt: string;
  approvedAt?: string;
  rejectionReason?: string;
  isDemoData?: boolean;
}

export interface UserAccount {
  id: string;
  tenantId: string | null;
  organizationId?: string | null;
  email: string;
  name: string;
  role: UserRole;
  passwordHash: string;
  authProvider?: 'password' | 'google' | 'both';
  googleSub?: string;
  emailVerified?: boolean;
  emailVerifiedAt?: string;
  verificationTokenHash?: string;
  verificationExpiresAt?: string;
  resetTokenHash?: string;
  resetExpiresAt?: string;
  welcomeEmailSentAt?: string;
  emailNotifications?: boolean;
  department?: string;
  assignedClasses?: string[];
  assignedSubjects?: string[];
  studentId?: string;
  linkedStudentIds?: string[];
  active: boolean;
  createdAt: string;
  lastLoginAt?: string;
  isDemoData?: boolean;
}

export interface PublicUser {
  id: string;
  tenantId: string | null;
  organizationId?: string | null;
  organizationName?: string;
  email: string;
  name: string;
  role: UserRole;
  authProvider?: 'password' | 'google' | 'both';
  emailVerified?: boolean;
  emailNotifications?: boolean;
  department?: string;
  assignedClasses?: string[];
  assignedSubjects?: string[];
  studentId?: string;
  linkedStudentIds?: string[];
  institutionName?: string;
  institutionType?: InstitutionType;
  institutionColor?: string;
  institutionLogoText?: string;
  branchName?: string;
  region?: string;
  enabledModules?: ModuleKey[];
  isDemoData?: boolean;
}

export interface SessionRecord {
  id: string;
  tokenHash: string;
  userId: string;
  tenantId: string | null;
  organizationId?: string | null;
  role: UserRole;
  name: string;
  userAgent: string;
  ip: string;
  createdAt: string;
  lastActiveAt: string;
  expiresAt: string;
  revoked: boolean;
}

export interface PasskeyCredential {
  id: string;
  credentialId: string;
  userId: string;
  userEmail: string;
  role: UserRole;
  tenantId: string | null;
  deviceName: string;
  publicKeySpki: string; // Base64 public key metadata only — NEVER raw biometric scans
  counter: number;
  transports: string[];
  createdAt: string;
  lastUsedAt?: string;
  revoked: boolean;
}

export interface WebAuthnChallengeRecord {
  id: string;
  challenge: string;
  purpose: 'register' | 'login';
  userId?: string;
  email?: string;
  expiresAt: string;
  used: boolean;
}

export interface PasswordResetRequest {
  id: string;
  userId: string;
  email: string;
  name: string;
  tenantId: string | null;
  status: 'pending' | 'resolved';
  requestedAt: string;
  resolvedAt?: string;
}

export interface AdmissionRecord {
  id: string;
  tenantId: string;
  applicationNo: string;
  applicantName: string;
  guardianName: string;
  targetProgram: string;
  email: string;
  phone: string;
  previousSchool: string;
  documents: string[];
  status: 'pending' | 'under_review' | 'approved' | 'rejected';
  notes: string;
  submittedAt: string;
  isDemoData?: boolean;
}

export interface StudentRecord {
  id: string;
  tenantId: string;
  admissionNo: string;
  name: string;
  gender: string;
  dob: string;
  classOrProgram: string;
  sectionOrSemester: string;
  guardianName: string;
  guardianPhone: string;
  email: string;
  status: 'active' | 'transferred' | 'graduated' | 'suspended';
  enrollmentDate: string;
  cgpa?: number;
  isDemoData?: boolean;
}

export interface StaffRecord {
  id: string;
  tenantId: string;
  employeeNo: string;
  name: string;
  roleTitle: string;
  department: string;
  email: string;
  phone: string;
  joinDate: string;
  baseSalary: number;
  allowances: number;
  deductions: number;
  leaveBalance: number;
  status: 'active' | 'on_leave' | 'resigned';
  isDemoData?: boolean;
}

export interface LeaveRequestRecord {
  id: string;
  tenantId: string;
  staffUserId: string;
  staffName: string;
  department: string;
  leaveType: 'sick' | 'casual' | 'annual' | 'emergency';
  fromDate: string;
  toDate: string;
  reason: string;
  status: 'pending' | 'approved' | 'rejected';
  reviewedBy?: string;
  createdAt: string;
  isDemoData?: boolean;
}

export interface DisciplineRecord {
  id: string;
  tenantId: string;
  studentId: string;
  studentName: string;
  classOrProgram: string;
  category: 'conduct' | 'attendance' | 'uniform' | 'academic_integrity' | 'commendation';
  severity: 'positive' | 'low' | 'medium' | 'high';
  summary: string;
  actionTaken: string;
  reportedBy: string;
  date: string;
  isDemoData?: boolean;
}

export interface CorrectionRequestRecord {
  id: string;
  tenantId: string;
  studentId: string;
  studentName: string;
  requestedByUserId: string;
  requestedByName: string;
  recordArea: 'profile' | 'attendance' | 'exam_result' | 'fee_challan' | 'document';
  description: string;
  status: 'pending' | 'under_review' | 'resolved' | 'rejected';
  adminNote?: string;
  createdAt: string;
  isDemoData?: boolean;
}

export interface AttendanceRecord {
  id: string;
  tenantId: string;
  date: string;
  entityType: 'student' | 'staff';
  entityId: string;
  entityName: string;
  classOrDept: string;
  status: 'present' | 'absent' | 'late' | 'excused';
  markedBy: string;
  remarks?: string;
  isDemoData?: boolean;
}

export interface AcademicUnit {
  id: string;
  tenantId: string;
  kind: 'class' | 'section' | 'subject' | 'faculty' | 'department' | 'program' | 'course';
  code: string;
  name: string;
  parent?: string;
  credits?: number;
  termOrYear: string;
  head?: string;
  isDemoData?: boolean;
}

export interface ExamRecord {
  id: string;
  tenantId: string;
  examTitle: string;
  term: string;
  subject: string;
  studentId: string;
  studentName: string;
  classOrProgram: string;
  score: number;
  maxScore: number;
  grade: string;
  gpaPoint: number;
  published: boolean;
  date: string;
  isDemoData?: boolean;
}

export interface FeePaymentEntry {
  id: string;
  amount: number;
  method: string;
  receiptNo: string;
  recordedBy: string;
  paidAt: string;
  note?: string;
}

export interface FeeChallan {
  id: string;
  tenantId: string;
  challanNo: string;
  studentId: string;
  studentName: string;
  category: string;
  term: string;
  amount: number;
  discount: number;
  lateFee?: number;
  paidAmount: number;
  dueDate: string;
  status: 'paid' | 'partial' | 'unpaid' | 'overdue';
  receiptNo?: string;
  paidAt?: string;
  paymentHistory?: FeePaymentEntry[];
  isDemoData?: boolean;
}

export interface TimetableEntry {
  id: string;
  tenantId: string;
  day: 'Mon' | 'Tue' | 'Wed' | 'Thu' | 'Fri' | 'Sat';
  period: string;
  classOrProgram: string;
  subject: string;
  teacher: string;
  room: string;
  isDemoData?: boolean;
}

export interface AssignmentRecord {
  id: string;
  tenantId: string;
  title: string;
  subject: string;
  classOrProgram: string;
  teacher: string;
  dueDate: string;
  instructions: string;
  submissionsCount: number;
  totalStudents: number;
  status: 'open' | 'graded' | 'closed';
  isDemoData?: boolean;
}

export interface NoticeRecord {
  id: string;
  tenantId: string;
  organizationId?: string;
  targetTenantIds?: string[]; // For Head Office branch-targeted notices
  title: string;
  category: 'announcement' | 'reminder' | 'academic' | 'finance' | 'urgent';
  audience: 'all' | 'students' | 'parents' | 'staff' | 'branches';
  body: string;
  postedBy: string;
  postedAt: string;
  isDemoData?: boolean;
}

export interface MessageThread {
  id: string;
  tenantId: string;
  studentId: string;
  studentName: string;
  parentUserId: string;
  parentName: string;
  teacherUserId: string;
  teacherName: string;
  subjectContext: string;
  status: 'active' | 'blocked' | 'flagged';
  blockedReason?: string;
  lastMessageAt: string;
  createdAt: string;
  isDemoData?: boolean;
}

export interface DirectMessage {
  id: string;
  threadId: string;
  tenantId: string;
  senderUserId: string;
  senderName: string;
  senderRole: UserRole;
  body: string;
  attachmentName?: string;
  readAt?: string;
  flagged?: boolean;
  flagReason?: string;
  createdAt: string;
  isDemoData?: boolean;
}

export interface LibraryBook {
  id: string;
  tenantId: string;
  isbn: string;
  title: string;
  author: string;
  category: string;
  copiesTotal: number;
  copiesAvailable: number;
  issuedTo?: string;
  dueDate?: string;
  status: 'available' | 'issued' | 'reserved' | 'overdue';
  isDemoData?: boolean;
}

export interface TransportRoute {
  id: string;
  tenantId: string;
  routeCode: string;
  routeName: string;
  vehicleNo: string;
  driverName: string;
  driverPhone: string;
  stops: string[];
  capacity: number;
  assignedStudents: number;
  monthlyFee: number;
  isDemoData?: boolean;
}

export interface PayrollRecord {
  id: string;
  tenantId: string;
  staffId: string;
  staffName: string;
  month: string;
  baseSalary: number;
  allowances: number;
  deductions: number;
  netSalary: number;
  status: 'draft' | 'processed' | 'paid';
  paidAt?: string;
  isDemoData?: boolean;
}

export interface InventoryItem {
  id: string;
  tenantId: string;
  assetCode: string;
  name: string;
  category: string;
  quantity: number;
  unit: string;
  location: string;
  condition: 'good' | 'maintenance' | 'retired';
  lastUpdated: string;
  isDemoData?: boolean;
}

export interface HostelRoom {
  id: string;
  tenantId: string;
  building: string;
  roomNo: string;
  capacity: number;
  occupied: number;
  residents: string[];
  monthlyFee: number;
  status: 'available' | 'full' | 'maintenance';
  isDemoData?: boolean;
}

export interface DocumentRecord {
  id: string;
  tenantId: string;
  docCode: string;
  title: string;
  docType: 'transfer_certificate' | 'bonafide' | 'transcript' | 'hr_letter' | 'policy' | 'other';
  entityName: string;
  issuedBy: string;
  issuedAt: string;
  verified: boolean;
  isDemoData?: boolean;
}

export interface SupportMessage {
  id: string;
  authorName: string;
  authorRole: string;
  body: string;
  internal: boolean;
  createdAt: string;
}

export interface SupportTicket {
  id: string;
  ticketNo: string;
  tenantId: string | null;
  institutionName: string;
  submittedBy: string;
  submittedEmail: string;
  category: 'technical' | 'billing' | 'onboarding' | 'security' | 'module' | 'general';
  priority: 'low' | 'normal' | 'high' | 'urgent';
  subject: string;
  description: string;
  status: 'open' | 'in_progress' | 'escalated' | 'resolved' | 'closed';
  assignedTo?: string;
  messages: SupportMessage[];
  createdAt: string;
  updatedAt: string;
  isDemoData?: boolean;
}

export type SecurityLoopStatus =
  | 'normal'
  | 'monitoring'
  | 'suspicious'
  | 'threat_detected'
  | 'isolated'
  | 'critical'
  | 'recovery';

export interface SecurityLoopInfo {
  loopNumber: 1 | 2 | 3 | 4 | 5 | 6 | 7;
  name: string;
  shortName: string;
  position: string;
  description: string;
  capabilities: string[];
  status: SecurityLoopStatus;
  activeIncidents: number;
  blockedCount: number;
  inspectedCount: number;
  lastEventAt: string;
}

export interface DefenseControl {
  id: string;
  innerOrder: number;
  outerOrder: number;
  loopNumber: 1 | 2 | 3 | 4 | 5 | 6 | 7;
  category: string;
  name: string;
  purpose: string;
  protectedAsset: string;
  method: string;
  status: 'active' | 'monitoring' | 'configured' | 'alert' | 'bypassed';
  testingProcedure: string;
  failureResponse: string;
}

export interface SecurityIncident {
  id: string;
  incidentNo: string;
  detectedAt: string;
  classification: string;
  category: 'auth_anomaly' | 'payload_probe' | 'rate_limit' | 'malware_suspect' | 'cross_tenant' | 'integrity' | 'escalation_75' | 'other';
  affectedLoop: 1 | 2 | 3 | 4 | 5 | 6 | 7;
  affectedComponent: string;
  severity: 'low' | 'medium' | 'high' | 'critical';
  confidence: number;
  bypassedControls: number;
  evidence: string;
  containmentActions: string[];
  ownerNotified: boolean;
  status: 'active' | 'contained' | 'quarantined' | 'recovery' | 'resolved';
  resolutionNotes?: string;
  resolvedAt?: string;
}

export interface QuarantineItem {
  id: string;
  component: string;
  reason: string;
  loopNumber: 1 | 2 | 3 | 4 | 5 | 6 | 7;
  quarantinedAt: string;
  status: 'quarantined' | 'released' | 'destroyed';
  evidenceHash: string;
}

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  actor: string;
  role: string;
  tenantId: string | null;
  action: string;
  target: string;
  details: string;
  severity: 'info' | 'warning' | 'critical';
}

export interface BackupSnapshot {
  id: string;
  filename: string;
  createdAt: string;
  sizeBytes: number;
  sha256: string;
  verified: boolean;
  recordCount: number;
  createdBy: string;
}

export interface AIChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  createdAt: string;
  toolExecutions?: Array<{ name: string; summary: string }>;
  blockedReason?: string;
  confirmationRequired?: {
    actionType: string;
    label: string;
    targetId: string;
  };
}

export interface AIConversation {
  id: string;
  assistant: 'nova' | 'manasist';
  ownerId: string;
  tenantId: string | null;
  title: string;
  messages: AIChatMessage[];
  updatedAt: string;
}

export interface EmailLogEntry {
  id: string;
  eventType:
    | 'welcome'
    | 'email_verification'
    | 'password_reset'
    | 'password_changed'
    | 'institution_approved'
    | 'institution_rejected'
    | 'subscription_updated'
    | 'security_alert'
    | 'test_email';
  to: string;
  subject: string;
  status: 'sent' | 'failed' | 'skipped_unconfigured';
  provider: 'resend' | 'none';
  providerMessageId?: string;
  error?: string;
  createdAt: string;
}

export interface SystemHealthServiceCheck {
  id: string;
  name: string;
  category: 'core' | 'database' | 'auth' | 'email' | 'ai' | 'backups';
  status: 'operational' | 'degraded' | 'needs_setup' | 'unavailable';
  summary: string;
  checkedAt: string;
}

export interface SystemHealthReport {
  overall: 'operational' | 'degraded' | 'attention_needed';
  uptimeSeconds: number;
  memoryRssMb: number;
  heapUsedMb: number;
  nodeVersion: string;
  checkedAt: string;
  services: SystemHealthServiceCheck[];
}

export interface PlatformConfig {
  allowPublicRegistration: boolean;
  requireEmailVerification: boolean;
  maxRequestsPerMinute: number;
  escalationControlThreshold: number;
  autoQuarantineEnabled: boolean;
  defaultAcademicYear: string;
  platformName: string;
  platformTagline: string;
  supportEmail: string;
  maintenanceMode: boolean;
  maintenanceMessage: string;
  defaultCurrency: string;
  gracePeriodDays: number;
  backupRetentionCount: number;
  notifyOwnerOnRegistration: boolean;
  notifyOwnerOnSecurityIncident: boolean;
  sendWelcomeEmails: boolean;
}

export interface VaultState {
  meta: {
    schemaVersion: number;
    createdAt: string;
    lastIntegrityCheck: string;
    integrityHash: string;
    safeIsolationMode: boolean;
    demoDataCleared?: boolean;
    ownerClaimHash?: string;
    ownerClaimName?: string;
    ownerClaimedAt?: string;
    platformConfig: PlatformConfig;
  };
  organizations: Organization[];
  institutions: Institution[];
  users: UserAccount[];
  sessions: SessionRecord[];
  passkeys: PasskeyCredential[];
  webauthnChallenges: WebAuthnChallengeRecord[];
  passwordResets: PasswordResetRequest[];
  admissions: AdmissionRecord[];
  students: StudentRecord[];
  staff: StaffRecord[];
  leaves: LeaveRequestRecord[];
  discipline: DisciplineRecord[];
  correctionRequests: CorrectionRequestRecord[];
  attendance: AttendanceRecord[];
  academics: AcademicUnit[];
  exams: ExamRecord[];
  fees: FeeChallan[];
  timetables: TimetableEntry[];
  assignments: AssignmentRecord[];
  notices: NoticeRecord[];
  messageThreads: MessageThread[];
  directMessages: DirectMessage[];
  library: LibraryBook[];
  transport: TransportRoute[];
  payroll: PayrollRecord[];
  inventory: InventoryItem[];
  hostel: HostelRoom[];
  documents: DocumentRecord[];
  supportTickets: SupportTicket[];
  securityIncidents: SecurityIncident[];
  quarantineItems: QuarantineItem[];
  securityMetrics: {
    loopInspections: Record<number, number>;
    loopBlocked: Record<number, number>;
    lastEventByLoop: Record<number, string>;
    totalRequests: number;
    totalBlocked: number;
  };
  auditLogs: AuditLogEntry[];
  backups: BackupSnapshot[];
  aiConversations: AIConversation[];
  emailLogs: EmailLogEntry[];
  subscriptionPlans: SubscriptionPlan[];
}

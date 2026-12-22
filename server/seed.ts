import crypto from 'node:crypto';
import type { VaultState } from '../src/shared/types';

function computeSeedHash(): string {
  return crypto.createHash('sha256').update('synvora-clean-v3').digest('hex');
}

export const ALL_MODULE_KEYS = [
  'admissions', 'students', 'staff', 'attendance', 'academics',
  'examinations', 'fees', 'timetables', 'assignments', 'communication',
  'library', 'transport', 'payroll', 'inventory', 'hostel',
  'documents', 'reports',
] as const;

export function createDemoSeedAdditions(now: string) {
  return {
    orgId: '',
    organizations: [],
    extraInstitutions: [],
    extraUsers: [],
    extraStudents: [],
    extraStaff: [],
    extraFees: [],
    extraAttendance: [],
    leaves: [],
    discipline: [],
    correctionRequests: [],
    messageThreads: [],
    directMessages: [],
    now,
  };
}

export function createInitialVaultState(): VaultState {
  const now = new Date().toISOString();

  return {
    meta: {
      schemaVersion: 4,
      createdAt: now,
      lastIntegrityCheck: now,
      integrityHash: computeSeedHash(),
      safeIsolationMode: false,
      demoDataCleared: true,
      platformConfig: {
        allowPublicRegistration: true,
        requireEmailVerification: true,
        maxRequestsPerMinute: 240,
        escalationControlThreshold: 75,
        autoQuarantineEnabled: true,
        defaultAcademicYear: '2026-2027',
        platformName: 'SYNVORA',
        platformTagline: 'One Platform. Complete Control.',
        supportEmail: 'support@synvora.io',
        maintenanceMode: false,
        maintenanceMessage: 'Scheduled maintenance is underway. Normal service will resume shortly.',
        defaultCurrency: 'USD',
        gracePeriodDays: 7,
        backupRetentionCount: 30,
        notifyOwnerOnRegistration: true,
        notifyOwnerOnSecurityIncident: true,
        sendWelcomeEmails: true,
      },
    },
    organizations: [],
    institutions: [],
    users: [],
    sessions: [],
    passkeys: [],
    webauthnChallenges: [],
    passwordResets: [],
    admissions: [],
    students: [],
    staff: [],
    leaves: [],
    discipline: [],
    correctionRequests: [],
    attendance: [],
    academics: [],
    exams: [],
    fees: [],
    timetables: [],
    assignments: [],
    notices: [],
    messageThreads: [],
    directMessages: [],
    library: [],
    transport: [],
    payroll: [],
    inventory: [],
    hostel: [],
    documents: [],
    supportTickets: [],
    securityIncidents: [],
    quarantineItems: [],
    securityMetrics: {
      loopInspections: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0, 7: 0 },
      loopBlocked: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0, 7: 0 },
      lastEventByLoop: {
        1: now,
        2: now,
        3: now,
        4: now,
        5: now,
        6: now,
        7: now,
      },
      totalRequests: 0,
      totalBlocked: 0,
    },
    auditLogs: [],
    backups: [],
    aiConversations: [],
    emailLogs: [],
    subscriptionPlans: [
      {
        id: 'starter',
        name: 'Starter Campus',
        description: 'Essential campus operations for growing schools and academies.',
        monthlyPrice: 49,
        billingPeriod: 'monthly',
        maxStudents: 350,
        maxStaff: 40,
        features: ['Students & Admissions', 'Daily Attendance', 'Fee Tracking', 'Notices & Support'],
      },
      {
        id: 'growth',
        name: 'Growth Institution',
        description: 'Full academics, exams, payroll, HR, and parent messaging workflows.',
        monthlyPrice: 129,
        billingPeriod: 'monthly',
        maxStudents: 1500,
        maxStaff: 150,
        features: ['All Starter Features', 'Exams & Report Cards', 'Staff HR & Payroll', 'Library, Transport & Reports'],
      },
      {
        id: 'enterprise',
        name: 'Enterprise Network',
        description: 'Multi-branch Head Office oversight, custom branding, and priority support.',
        monthlyPrice: 299,
        billingPeriod: 'monthly',
        maxStudents: 10000,
        maxStaff: 1000,
        features: ['All Growth Features', 'Multi-Branch Head Office', 'Advanced Exports & Audit', 'Dedicated Priority SLA'],
      },
    ],
  };
}

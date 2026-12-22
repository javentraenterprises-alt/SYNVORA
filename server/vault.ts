import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { AuditLogEntry, BackupSnapshot, PlatformConfig, SubscriptionPlan, VaultState } from '../src/shared/types';
import { createInitialVaultState } from './seed';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const VAULT_FILE = path.join(DATA_DIR, 'synvora-vault.json');
const BACKUP_DIR = path.join(DATA_DIR, 'backups');

let memoryState: VaultState | null = null;
let encryptionActive = false;

export const DEFAULT_SUBSCRIPTION_PLANS: SubscriptionPlan[] = [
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
];

export const DEFAULT_PLATFORM_CONFIG_FIELDS: PlatformConfig = {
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
};

function getEncryptionKey(): Buffer | null {
  const raw = (process.env.VAULT_ENCRYPTION_KEY ?? '').trim();
  if (!raw) return null;
  return crypto.createHash('sha256').update(raw).digest();
}

/**
 * Computes the SHA-256 integrity hash over canonical persisted vault records.
 * Volatile runtime-only counters (securityMetrics & session lastActiveAt heartbeats)
 * are excluded so ordinary API traffic never triggers false tampering alerts, while
 * any unauthorized modification to core records or vault files flips verification to false.
 */
export function computeIntegrityHash(state: VaultState): string {
  const canonical = {
    ...state,
    meta: {
      ...state.meta,
      integrityHash: '',
      lastIntegrityCheck: '',
    },
    sessions: state.sessions.map((s) => ({
      id: s.id,
      tokenHash: s.tokenHash,
      userId: s.userId,
      tenantId: s.tenantId,
      role: s.role,
      expiresAt: s.expiresAt,
      revoked: s.revoked,
    })),
    securityMetrics: undefined,
  };
  return crypto.createHash('sha256').update(JSON.stringify(canonical)).digest('hex');
}

function serializePayload(state: VaultState): string {
  const json = JSON.stringify(state);
  const key = getEncryptionKey();
  if (!key) {
    encryptionActive = false;
    return json;
  }
  encryptionActive = true;
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(json, 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return JSON.stringify({
    __encrypted: 'aes-256-gcm',
    iv: iv.toString('base64'),
    tag: authTag.toString('base64'),
    data: encrypted.toString('base64'),
  });
}

function deserializePayload(raw: string): VaultState {
  const parsed = JSON.parse(raw);
  if (parsed && parsed.__encrypted === 'aes-256-gcm') {
    const key = getEncryptionKey();
    if (!key) {
      throw new Error('Core Data Vault is encrypted; VAULT_ENCRYPTION_KEY must be set to unlock it.');
    }
    const iv = Buffer.from(parsed.iv, 'base64');
    const tag = Buffer.from(parsed.tag, 'base64');
    const data = Buffer.from(parsed.data, 'base64');
    const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
    decipher.setAuthTag(tag);
    const decrypted = Buffer.concat([decipher.update(data), decipher.final()]).toString('utf8');
    encryptionActive = true;
    return JSON.parse(decrypted) as VaultState;
  }
  encryptionActive = Boolean(getEncryptionKey());
  return parsed as VaultState;
}

const SEEDED_ORG_IDS = new Set(['org-horizon-01']);

const SEEDED_INSTITUTION_IDS = new Set([
  'tenant-school-01',
  'tenant-college-01',
  'tenant-pending-01',
  'tenant-branch-multan',
  'tenant-branch-isb',
]);

const SEEDED_USER_IDS = new Set([
  'usr-headoffice-admin',
  'usr-bca-vp',
  'usr-bca-teacher-2',
  'usr-bca-admin',
  'usr-bca-principal',
  'usr-bca-teacher',
  'usr-bca-accountant',
  'usr-bca-student',
  'usr-bca-parent',
  'usr-msc-admin',
  'usr-support-agent',
]);

const SEEDED_EMAIL_DOMAINS = [
  '@beaconcrest.edu',
  '@meridianscience.edu',
  '@horizonedu.example',
  '@crescentheritage.edu',
];

const SEEDED_RECORD_IDS = {
  admissions: new Set(['adm-bca-01', 'adm-bca-02', 'adm-msc-01']),
  students: new Set([
    'stu-bca-01', 'stu-bca-02', 'stu-bca-03', 'stu-bca-04',
    'stu-mlt-01', 'stu-mlt-02', 'stu-isb-01', 'stu-isb-02',
    'stu-msc-01', 'stu-msc-02',
  ]),
  staff: new Set([
    'stf-bca-01', 'stf-bca-02', 'stf-bca-03',
    'stf-mlt-01', 'stf-isb-01', 'stf-msc-01',
  ]),
  leaves: new Set(['lv-1', 'lv-2']),
  discipline: new Set(['dsc-1', 'dsc-2']),
  correctionRequests: new Set(['cor-1']),
  attendance: new Set([
    'att-1', 'att-2', 'att-3', 'att-4', 'att-5', 'att-6',
    'att-mlt-1', 'att-mlt-2', 'att-isb-1', 'att-isb-2', 'att-msc-1',
  ]),
  academics: new Set(['aca-1', 'aca-2', 'aca-3', 'aca-4', 'aca-5', 'aca-6', 'aca-7']),
  exams: new Set(['exm-1', 'exm-2', 'exm-3', 'exm-4', 'exm-5']),
  fees: new Set(['fee-1', 'fee-2', 'fee-3', 'fee-4', 'fee-5', 'fee-mlt-1', 'fee-isb-1']),
  timetables: new Set(['tt-1', 'tt-2', 'tt-3', 'tt-4', 'tt-5']),
  assignments: new Set(['asg-1', 'asg-2', 'asg-3']),
  notices: new Set(['not-1', 'not-2', 'not-3', 'not-hq-1']),
  messageThreads: new Set(['thr-1', 'thr-2']),
  directMessages: new Set(['dm-1', 'dm-2', 'dm-3']),
  library: new Set(['lib-1', 'lib-2', 'lib-3']),
  transport: new Set(['trn-1', 'trn-2']),
  payroll: new Set(['pay-1', 'pay-2', 'pay-3', 'pay-4']),
  inventory: new Set(['inv-1', 'inv-2', 'inv-3']),
  hostel: new Set(['hos-1', 'hos-2']),
  documents: new Set(['doc-1', 'doc-2', 'doc-3']),
  supportTickets: new Set(['tkt-1', 'tkt-2']),
  securityIncidents: new Set(['inc-seed-1']),
  auditLogs: new Set(['aud-1', 'aud-2', 'aud-3']),
};

const SEEDED_TEST_INCIDENT_NOS = new Set([
  'SEC-2026-001',
  'SEC-2026-002',
  'SEC-2026-003',
  'SEC-2026-004',
]);

function isSeededEmail(email?: string | null): boolean {
  if (!email) return false;
  const lower = email.trim().toLowerCase();
  if (lower === 'support@synvora.io') return true;
  return SEEDED_EMAIL_DOMAINS.some((domain) => lower.endsWith(domain));
}

function referencesSeededText(text?: string | null): boolean {
  if (!text) return false;
  const lower = text.toLowerCase();
  return (
    SEEDED_EMAIL_DOMAINS.some((d) => lower.includes(d)) ||
    lower.includes('support@synvora.io') ||
    lower.includes('beaconcrest') ||
    lower.includes('meridian science') ||
    lower.includes('horizon education') ||
    lower.includes('crescent heritage') ||
    lower.includes('sec-2026-001') ||
    lower.includes('sec-2026-002') ||
    lower.includes('sec-2026-003') ||
    lower.includes('sec-2026-004') ||
    lower.includes('syn-tkt-1041') ||
    lower.includes('syn-tkt-1042')
  );
}

function purgeDemoDataFromState(state: VaultState): {
  removedInstitutions: number;
  removedUsers: number;
  removedAny: boolean;
} {
  const now = new Date().toISOString();
  const prevInst = state.institutions.length;
  const prevUsers = state.users.length;
  const prevInc = state.securityIncidents.length;
  const prevLogs = state.auditLogs.length;
  const prevTickets = state.supportTickets.length;
  const prevBackups = state.backups.length;
  const prevSessions = state.sessions.length;

  const removedOrgIds = new Set(
    state.organizations
      .filter((o) => o.isDemoData || SEEDED_ORG_IDS.has(o.id) || isSeededEmail(o.email))
      .map((o) => o.id)
  );
  const removedTenantIds = new Set(
    state.institutions
      .filter(
        (i) =>
          i.isDemoData ||
          SEEDED_INSTITUTION_IDS.has(i.id) ||
          (i.organizationId ? removedOrgIds.has(i.organizationId) : false) ||
          isSeededEmail(i.email) ||
          isSeededEmail(i.adminEmail)
      )
      .map((i) => i.id)
  );
  const removedUserIds = new Set(
    state.users
      .filter(
        (u) =>
          u.isDemoData ||
          SEEDED_USER_IDS.has(u.id) ||
          isSeededEmail(u.email) ||
          (u.tenantId ? removedTenantIds.has(u.tenantId) : false) ||
          (u.organizationId ? removedOrgIds.has(u.organizationId) : false)
      )
      .map((u) => u.id)
  );

  const keepTenantRecord = <T extends { id: string; tenantId?: string | null; organizationId?: string | null; isDemoData?: boolean }>(
    list: T[],
    seededIds: Set<string>
  ) =>
    list.filter(
      (item) =>
        !item.isDemoData &&
        !seededIds.has(item.id) &&
        !(item.tenantId && removedTenantIds.has(item.tenantId)) &&
        !(item.organizationId && removedOrgIds.has(item.organizationId))
    );

  state.organizations = state.organizations.filter((o) => !removedOrgIds.has(o.id));
  state.institutions = state.institutions.filter((i) => !removedTenantIds.has(i.id));
  state.users = state.users.filter((u) => !removedUserIds.has(u.id));
  state.admissions = keepTenantRecord(state.admissions, SEEDED_RECORD_IDS.admissions);
  state.students = keepTenantRecord(state.students, SEEDED_RECORD_IDS.students);
  state.staff = keepTenantRecord(state.staff, SEEDED_RECORD_IDS.staff);
  state.leaves = keepTenantRecord(state.leaves, SEEDED_RECORD_IDS.leaves);
  state.discipline = keepTenantRecord(state.discipline, SEEDED_RECORD_IDS.discipline);
  state.correctionRequests = keepTenantRecord(state.correctionRequests, SEEDED_RECORD_IDS.correctionRequests);
  state.attendance = keepTenantRecord(state.attendance, SEEDED_RECORD_IDS.attendance);
  state.academics = keepTenantRecord(state.academics, SEEDED_RECORD_IDS.academics);
  state.exams = keepTenantRecord(state.exams, SEEDED_RECORD_IDS.exams);
  state.fees = keepTenantRecord(state.fees, SEEDED_RECORD_IDS.fees);
  state.timetables = keepTenantRecord(state.timetables, SEEDED_RECORD_IDS.timetables);
  state.assignments = keepTenantRecord(state.assignments, SEEDED_RECORD_IDS.assignments);
  state.notices = keepTenantRecord(state.notices, SEEDED_RECORD_IDS.notices);
  state.messageThreads = keepTenantRecord(state.messageThreads, SEEDED_RECORD_IDS.messageThreads);
  state.directMessages = keepTenantRecord(state.directMessages, SEEDED_RECORD_IDS.directMessages);
  state.library = keepTenantRecord(state.library, SEEDED_RECORD_IDS.library);
  state.transport = keepTenantRecord(state.transport, SEEDED_RECORD_IDS.transport);
  state.payroll = keepTenantRecord(state.payroll, SEEDED_RECORD_IDS.payroll);
  state.inventory = keepTenantRecord(state.inventory, SEEDED_RECORD_IDS.inventory);
  state.hostel = keepTenantRecord(state.hostel, SEEDED_RECORD_IDS.hostel);
  state.documents = keepTenantRecord(state.documents, SEEDED_RECORD_IDS.documents);
  state.supportTickets = state.supportTickets.filter(
    (t) =>
      !t.isDemoData &&
      !SEEDED_RECORD_IDS.supportTickets.has(t.id) &&
      !isSeededEmail(t.submittedEmail) &&
      !(t.tenantId && removedTenantIds.has(t.tenantId))
  );

  // Clean linked sessions, passkeys, password resets, and AI conversations for removed demo users/tenants
  state.sessions = state.sessions.filter(
    (s) =>
      !removedUserIds.has(s.userId) &&
      !(s.tenantId && removedTenantIds.has(s.tenantId))
  );
  state.passkeys = state.passkeys.filter((p) => !removedUserIds.has(p.userId));
  state.passwordResets = state.passwordResets.filter(
    (r) =>
      !removedUserIds.has(r.userId) &&
      !(r.tenantId && removedTenantIds.has(r.tenantId)) &&
      !isSeededEmail(r.email)
  );
  state.aiConversations = state.aiConversations.filter(
    (c) =>
      !removedUserIds.has(c.ownerId) &&
      !(c.tenantId && removedTenantIds.has(c.tenantId))
  );

  // Remove seeded dummy incident and synthetic test security probes
  state.securityIncidents = state.securityIncidents.filter(
    (inc) =>
      !SEEDED_RECORD_IDS.securityIncidents.has(inc.id) &&
      !SEEDED_TEST_INCIDENT_NOS.has(inc.incidentNo)
  );

  // Remove bootstrap logs, demo user/tenant logs, and test probe incident logs
  state.auditLogs = state.auditLogs.filter(
    (log) =>
      !SEEDED_RECORD_IDS.auditLogs.has(log.id) &&
      !(log.tenantId && removedTenantIds.has(log.tenantId)) &&
      !referencesSeededText(log.actor) &&
      !referencesSeededText(log.target) &&
      !referencesSeededText(log.details)
  );

  // Drop stale backup metadata entries whose files do not exist on disk
  state.backups = state.backups.filter((b) => {
    const targetPath = path.resolve(BACKUP_DIR, path.basename(b.filename));
    return targetPath.startsWith(BACKUP_DIR + path.sep) && fs.existsSync(targetPath);
  });

  // Reset test/demo analytics counters when demo data was purged and no real tenants remain
  const removedInstitutions = prevInst - state.institutions.length;
  const removedUsers = prevUsers - state.users.length;
  const removedAny =
    removedInstitutions > 0 ||
    removedUsers > 0 ||
    prevInc !== state.securityIncidents.length ||
    prevLogs !== state.auditLogs.length ||
    prevTickets !== state.supportTickets.length ||
    prevBackups !== state.backups.length ||
    prevSessions !== state.sessions.length;

  if (removedAny && state.institutions.length === 0 && state.users.length === 0) {
    state.securityMetrics = {
      loopInspections: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0, 7: 0 },
      loopBlocked: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0, 7: 0 },
      lastEventByLoop: { 1: now, 2: now, 3: now, 4: now, 5: now, 6: now, 7: now },
      totalRequests: 0,
      totalBlocked: 0,
    };
  }

  state.meta.demoDataCleared = true;
  return { removedInstitutions, removedUsers, removedAny };
}

/**
 * Non-destructive schema migration preserving all genuine records,
 * owner claims, sessions, and existing backup files while removing
 * legacy seeded demonstration/test data once.
 */
function migrateVaultState(state: VaultState): boolean {
  let changed = false;

  if (!Array.isArray(state.organizations)) {
    state.organizations = [];
    changed = true;
  }
  if (!Array.isArray(state.passkeys)) {
    state.passkeys = [];
    changed = true;
  }
  if (!Array.isArray(state.webauthnChallenges)) {
    state.webauthnChallenges = [];
    changed = true;
  }
  if (!Array.isArray(state.passwordResets)) {
    state.passwordResets = [];
    changed = true;
  }
  if (!Array.isArray(state.leaves)) {
    state.leaves = [];
    changed = true;
  }
  if (!Array.isArray(state.discipline)) {
    state.discipline = [];
    changed = true;
  }
  if (!Array.isArray(state.correctionRequests)) {
    state.correctionRequests = [];
    changed = true;
  }
  if (!Array.isArray(state.messageThreads)) {
    state.messageThreads = [];
    changed = true;
  }
  if (!Array.isArray(state.directMessages)) {
    state.directMessages = [];
    changed = true;
  }
  if (!Array.isArray(state.aiConversations)) {
    state.aiConversations = [];
    changed = true;
  }

  if (!Array.isArray(state.emailLogs)) {
    state.emailLogs = [];
    changed = true;
  }
  if (!Array.isArray(state.subscriptionPlans) || state.subscriptionPlans.length === 0) {
    state.subscriptionPlans = DEFAULT_SUBSCRIPTION_PLANS;
    changed = true;
  }

  // Ensure new platform config options exist without overwriting existing owner choices
  const cfg = state.meta.platformConfig as Partial<PlatformConfig>;
  for (const [key, fallback] of Object.entries(DEFAULT_PLATFORM_CONFIG_FIELDS)) {
    if ((cfg as Record<string, unknown>)[key] === undefined) {
      (cfg as Record<string, unknown>)[key] = fallback;
      changed = true;
    }
  }

  if ((state.meta.schemaVersion ?? 1) < 3) {
    purgeDemoDataFromState(state);
    state.meta.schemaVersion = 3;
    changed = true;
  }

  if ((state.meta.schemaVersion ?? 1) < 4) {
    // Grandfather any pre-existing genuine accounts created before email verification existed
    for (const u of state.users) {
      if (u.emailVerified === undefined) {
        u.emailVerified = true;
        u.authProvider = u.authProvider ?? 'password';
      }
      if (u.emailNotifications === undefined) {
        u.emailNotifications = true;
      }
    }
    state.meta.schemaVersion = 4;
    changed = true;
  }

  return changed;
}

function ensureDirs(): void {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(BACKUP_DIR)) fs.mkdirSync(BACKUP_DIR, { recursive: true });
}

export function loadVault(): VaultState {
  if (memoryState) return memoryState;
  ensureDirs();
  if (fs.existsSync(VAULT_FILE)) {
    try {
      const raw = fs.readFileSync(VAULT_FILE, 'utf8');
      memoryState = deserializePayload(raw);
      if (migrateVaultState(memoryState)) {
        saveVault();
      }
      return memoryState;
    } catch (err) {
      console.error('Failed to read existing vault file, initializing fresh vault:', err);
    }
  }
  memoryState = createInitialVaultState();
  saveVault();
  createBackupSnapshot('System Initial Snapshot');
  return memoryState;
}

export function saveVault(): void {
  if (!memoryState) return;
  ensureDirs();
  memoryState.meta.lastIntegrityCheck = new Date().toISOString();
  memoryState.meta.integrityHash = computeIntegrityHash(memoryState);
  const payload = serializePayload(memoryState);
  const tmpFile = `${VAULT_FILE}.tmp`;
  fs.writeFileSync(tmpFile, payload, { encoding: 'utf8', mode: 0o600 });
  fs.renameSync(tmpFile, VAULT_FILE);
}

export function getVault(): VaultState {
  return loadVault();
}

export function getVaultStatus() {
  const state = loadVault();
  const recomputed = computeIntegrityHash(state);
  const sizeBytes = fs.existsSync(VAULT_FILE) ? fs.statSync(VAULT_FILE).size : 0;
  return {
    encryptionAtRest: encryptionActive
      ? 'AES-256-GCM active'
      : 'Integrity-hashed storage (set VAULT_ENCRYPTION_KEY for AES-256-GCM)',
    integrityVerified: recomputed === state.meta.integrityHash,
    integrityHash: state.meta.integrityHash,
    lastIntegrityCheck: state.meta.lastIntegrityCheck,
    safeIsolationMode: state.meta.safeIsolationMode,
    demoDataPresent:
      state.institutions.some((i) => i.isDemoData) ||
      state.organizations.some((o) => o.isDemoData),
    sizeBytes,
    schemaVersion: state.meta.schemaVersion,
    backupCount: state.backups.length,
    counts: {
      organizations: state.organizations.length,
      institutions: state.institutions.length,
      users: state.users.length,
      passkeys: state.passkeys.filter((p) => !p.revoked).length,
      students: state.students.length,
      staff: state.staff.length,
      admissions: state.admissions.length,
      fees: state.fees.length,
      exams: state.exams.length,
      attendance: state.attendance.length,
      messageThreads: state.messageThreads.length,
      supportTickets: state.supportTickets.length,
      securityIncidents: state.securityIncidents.length,
      auditLogs: state.auditLogs.length,
      sessions: state.sessions.filter((s) => !s.revoked).length,
    },
  };
}

export function clearDemoDataRecords(actor: string): { removedInstitutions: number; removedUsers: number } {
  const state = loadVault();
  const { removedInstitutions, removedUsers } = purgeDemoDataFromState(state);
  appendAuditLog({
    actor,
    role: 'PLATFORM_OWNER',
    tenantId: null,
    action: 'DEMO_DATA_CLEARED',
    target: 'Platform Core Data Vault',
    details: `Removed ${removedInstitutions} demonstration institutions and ${removedUsers} demonstration accounts.`,
    severity: 'warning',
  });
  saveVault();
  return { removedInstitutions, removedUsers };
}

export function appendAuditLog(entry: Omit<AuditLogEntry, 'id' | 'timestamp'>): AuditLogEntry {
  const state = loadVault();
  const record: AuditLogEntry = {
    id: `aud-${crypto.randomUUID().slice(0, 8)}`,
    timestamp: new Date().toISOString(),
    ...entry,
  };
  state.auditLogs.unshift(record);
  if (state.auditLogs.length > 500) {
    state.auditLogs = state.auditLogs.slice(0, 500);
  }
  saveVault();
  return record;
}

export function createBackupSnapshot(createdBy: string): BackupSnapshot {
  const state = loadVault();
  ensureDirs();
  const id = `bkp-${crypto.randomUUID().slice(0, 8)}`;
  const safeTs = new Date().toISOString().replace(/[:.]/g, '-');
  const filename = `synvora-backup-${safeTs}-${id}.json`;
  const targetPath = path.resolve(BACKUP_DIR, filename);
  if (!targetPath.startsWith(BACKUP_DIR + path.sep)) {
    throw new Error('Invalid backup target path');
  }
  const content = serializePayload(state);
  fs.writeFileSync(targetPath, content, { encoding: 'utf8', mode: 0o600 });
  const sha256 = crypto.createHash('sha256').update(content).digest('hex');
  const recordCount =
    state.institutions.length +
    state.students.length +
    state.staff.length +
    state.fees.length +
    state.exams.length +
    state.supportTickets.length +
    state.messageThreads.length;

  const snap: BackupSnapshot = {
    id,
    filename,
    createdAt: new Date().toISOString(),
    sizeBytes: Buffer.byteLength(content, 'utf8'),
    sha256,
    verified: true,
    recordCount,
    createdBy,
  };
  state.backups.unshift(snap);
  const keepMax = Math.max(5, Math.min(100, state.meta.platformConfig.backupRetentionCount ?? 30));
  if (state.backups.length > keepMax) {
    const removed = state.backups.slice(keepMax);
    state.backups = state.backups.slice(0, keepMax);
    for (const old of removed) {
      const oldPath = path.resolve(BACKUP_DIR, path.basename(old.filename));
      if (oldPath.startsWith(BACKUP_DIR + path.sep) && fs.existsSync(oldPath)) {
        try {
          fs.unlinkSync(oldPath);
        } catch {
          // ignore cleanup errors on old backup snapshots
        }
      }
    }
  }
  saveVault();
  return snap;
}

export function verifyBackupSnapshot(backupId: string): { ok: boolean; reason: string; snapshot?: BackupSnapshot } {
  const state = loadVault();
  const snap = state.backups.find((b) => b.id === backupId);
  if (!snap) return { ok: false, reason: 'Backup snapshot not found.' };
  const targetPath = path.resolve(BACKUP_DIR, path.basename(snap.filename));
  if (!targetPath.startsWith(BACKUP_DIR + path.sep) || !fs.existsSync(targetPath)) {
    return { ok: false, reason: 'Backup file missing from backup directory.' };
  }
  const content = fs.readFileSync(targetPath, 'utf8');
  const sha256 = crypto.createHash('sha256').update(content).digest('hex');
  if (sha256 !== snap.sha256) {
    snap.verified = false;
    saveVault();
    return { ok: false, reason: 'Checksum mismatch — backup integrity failed.', snapshot: snap };
  }
  snap.verified = true;
  saveVault();
  return { ok: true, reason: 'SHA-256 checksum verified intact.', snapshot: snap };
}

export function restoreBackupSnapshot(backupId: string, actor: string): { ok: boolean; reason: string } {
  const check = verifyBackupSnapshot(backupId);
  if (!check.ok || !check.snapshot) return { ok: false, reason: check.reason };
  const targetPath = path.resolve(BACKUP_DIR, path.basename(check.snapshot.filename));
  const content = fs.readFileSync(targetPath, 'utf8');
  const restored = deserializePayload(content);
  migrateVaultState(restored);
  const currentSessions = memoryState?.sessions ?? [];
  const currentBackups = memoryState?.backups ?? [];
  memoryState = {
    ...restored,
    sessions: currentSessions,
    backups: currentBackups,
  };
  memoryState.meta.safeIsolationMode = false;
  appendAuditLog({
    actor,
    role: 'PLATFORM_OWNER',
    tenantId: null,
    action: 'BACKUP_RESTORED',
    target: check.snapshot.filename,
    details: `Validated SHA-256 (${check.snapshot.sha256.slice(0, 12)}…) and restored vault state.`,
    severity: 'critical',
  });
  return { ok: true, reason: `Restored backup ${check.snapshot.filename} after SHA-256 verification.` };
}

import 'dotenv/config';
import crypto from 'node:crypto';
import express, { type NextFunction, type Request, type Response } from 'express';
import path from 'node:path';
import { createServer as createViteServer } from 'vite';
import { z } from 'zod';
import {
  calculateAttendanceRate,
  calculateFeeBalance,
  calculateGradeAndGpa,
  calculatePayrollNet,
  canParentMessageTeacher,
  detectTimetableConflicts,
  escapeCsvCell,
  filterInstitutionsByOrganization,
  hasPermission,
} from './src/shared/rules';
import { ALL_MODULES, type Institution, type ModuleKey, type Permission, type PublicUser, type SupportTicket, type UserRole } from './src/shared/types';
import { runAssistantChat } from './server/ai';
import {
  getExpectedOrigin,
  getRpId,
  issueChallenge,
  verifyAndStoreRegistration,
  verifyAssertion,
} from './server/webauthn';
import {
  clearSessionCookie,
  createSessionToken,
  getOwnerEnvConfig,
  getRequestToken,
  hashPassword,
  hashToken,
  safeCompareStrings,
  setSessionCookie,
  verifyCsrfProtection,
  verifyPassword,
} from './server/auth';
import {
  createSecurityIncident,
  getSevenCircleOverview,
  recordAuthFailure,
  recordLoopInspection,
  sevenCircleMiddleware,
} from './server/security';
import {
  appendAuditLog,
  clearDemoDataRecords,
  createBackupSnapshot,
  getVault,
  getVaultStatus,
  loadVault,
  restoreBackupSnapshot,
  saveVault,
  verifyBackupSnapshot,
} from './server/vault';
import {
  getEmailProviderConfig,
  sendBrandedEmail,
  sendInstitutionStatusEmail,
  sendPasswordResetEmail,
  sendVerificationEmail,
  sendWelcomeEmail,
} from './server/email';
import { getGoogleAuthConfig, verifyGoogleIdToken } from './server/googleAuth';

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);
app.use(express.json({ limit: '1mb' }));
app.use(sevenCircleMiddleware);

// Initialize Core Data Vault on boot
loadVault();

interface AuthRequest extends Request {
  authUser?: PublicUser;
  authSessionId?: string;
}

function buildPublicUser(params: {
  id: string;
  tenantId: string | null;
  organizationId?: string | null;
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
  isDemoData?: boolean;
}): PublicUser {
  const vault = getVault();
  const inst = params.tenantId ? vault.institutions.find((i) => i.id === params.tenantId) : undefined;
  const orgId = params.organizationId ?? inst?.organizationId ?? null;
  const org = orgId ? vault.organizations.find((o) => o.id === orgId) : undefined;
  return {
    ...params,
    organizationId: orgId,
    organizationName: org?.name,
    institutionName: inst?.name,
    institutionType: inst?.type,
    institutionColor: inst?.primaryColor,
    institutionLogoText: inst?.logoText,
    branchName: inst?.branchName,
    region: inst?.region,
    enabledModules: inst?.enabledModules,
  };
}

function attachSession(req: AuthRequest, _res: Response, next: NextFunction): void {
  const token = getRequestToken(req);
  if (!token) return next();
  const tokenHash = hashToken(token);
  const vault = getVault();
  const sess = vault.sessions.find((s) => s.tokenHash === tokenHash && !s.revoked);
  if (!sess) return next();
  if (new Date(sess.expiresAt).getTime() < Date.now()) {
    sess.revoked = true;
    saveVault();
    return next();
  }
  sess.lastActiveAt = new Date().toISOString();
  req.authSessionId = sess.id;

  if (sess.role === 'PLATFORM_OWNER') {
    const ownerEnv = getOwnerEnvConfig();
    req.authUser = buildPublicUser({
      id: 'platform-owner',
      tenantId: null,
      email: 'owner@synvora.private',
      name: ownerEnv.configured ? ownerEnv.name : vault.meta.ownerClaimName || sess.name,
      role: 'PLATFORM_OWNER',
    });
    return next();
  }

  const account = vault.users.find((u) => u.id === sess.userId && u.active);
  if (!account) return next();
  req.authUser = buildPublicUser({
    id: account.id,
    tenantId: account.tenantId,
    organizationId: account.organizationId,
    email: account.email,
    name: account.name,
    role: account.role,
    authProvider: account.authProvider ?? 'password',
    emailVerified: account.emailVerified ?? true,
    emailNotifications: account.emailNotifications ?? true,
    department: account.department,
    assignedClasses: account.assignedClasses,
    assignedSubjects: account.assignedSubjects,
    studentId: account.studentId,
    linkedStudentIds: account.linkedStudentIds,
    isDemoData: account.isDemoData,
  });
  next();
}

app.use(attachSession);

// CSRF guard on authenticated state-changing requests
app.use('/api', (req: AuthRequest, res: Response, next: NextFunction) => {
  if (req.authUser && !verifyCsrfProtection(req)) {
    recordLoopInspection(3, true);
    res.status(403).json({ error: 'Cross-site request blocked by CSRF protection.' });
    return;
  }
  // Safe-isolation lockdown blocks non-owner mutations
  const vault = getVault();
  if (
    vault.meta.safeIsolationMode &&
    req.method !== 'GET' &&
    !req.path.startsWith('/auth/owner') &&
    !req.path.startsWith('/auth/logout') &&
    req.authUser?.role !== 'PLATFORM_OWNER'
  ) {
    res.status(503).json({ error: 'Platform is temporarily in safe-isolation recovery mode pending owner authorization.' });
    return;
  }
  next();
});

function requireAuth(req: AuthRequest, res: Response, next: NextFunction): void {
  if (!req.authUser) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }
  next();
}

function requirePermission(perm: Permission) {
  return (req: AuthRequest, res: Response, next: NextFunction): void => {
    if (!req.authUser) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    if (!hasPermission(req.authUser.role, perm)) {
      recordLoopInspection(2, true);
      res.status(403).json({ error: 'Insufficient permissions for this operation.' });
      return;
    }
    next();
  };
}

function requireOwner(req: AuthRequest, res: Response, next: NextFunction): void {
  if (!req.authUser || req.authUser.role !== 'PLATFORM_OWNER') {
    recordLoopInspection(2, true);
    res.status(403).json({ error: 'Platform Owner authorization required.' });
    return;
  }
  next();
}

function createServerSession(req: Request, res: Response, params: {
  userId: string;
  tenantId: string | null;
  role: UserRole;
  name: string;
  days: number;
}): { sessionId: string; expiresAt: string } {
  const token = createSessionToken();
  const vault = getVault();
  const now = new Date();
  const expiresAt = new Date(now.getTime() + params.days * 86_400_000).toISOString();
  const session = {
    id: `sess-${crypto.randomUUID().slice(0, 8)}`,
    tokenHash: hashToken(token),
    userId: params.userId,
    tenantId: params.tenantId,
    role: params.role,
    name: params.name,
    userAgent: String(req.headers['user-agent'] ?? 'Unknown device').slice(0, 140),
    ip: req.ip || 'unknown',
    createdAt: now.toISOString(),
    lastActiveAt: now.toISOString(),
    expiresAt,
    revoked: false,
  };
  vault.sessions.unshift(session);
  saveVault();
  setSessionCookie(req, res, token, params.days);
  return { sessionId: session.id, expiresAt };
}

function maskTicketForCustomer(ticket: SupportTicket): SupportTicket {
  return {
    ...ticket,
    messages: ticket.messages.filter((m) => !m.internal),
  };
}

/* =========================== HEALTH & PUBLIC ROUTES =========================== */

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', service: 'SYNVORA', timestamp: new Date().toISOString() });
});

app.get('/api/public/overview', (_req, res) => {
  const vault = getVault();
  res.json({
    activeInstitutions: vault.institutions.filter((i) => i.status === 'active').length,
    activeOrganizations: vault.organizations.length,
    totalModules: ALL_MODULES.length,
    dashboardExperiences: 8,
    allowPublicRegistration: vault.meta.platformConfig.allowPublicRegistration,
  });
});

app.post('/api/public/register-institution', async (req, res) => {
  const vault = getVault();
  if (!vault.meta.platformConfig.allowPublicRegistration) {
    res.status(403).json({ error: 'Public institution registration is currently closed.' });
    return;
  }
  const schema = z.object({
    name: z.string().min(3).max(120),
    type: z.enum(['school', 'college', 'university']),
    city: z.string().min(2).max(80),
    country: z.string().min(2).max(80),
    email: z.string().email(),
    phone: z.string().min(5).max(40),
    address: z.string().min(4).max(200),
    adminName: z.string().min(2).max(100),
    adminEmail: z.string().email(),
    adminPassword: z.string().min(8).max(100),
    primaryColor: z.string().regex(/^#[0-9A-Fa-f]{6}$/).optional(),
    enabledModules: z.array(z.string()).min(1).optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please complete all required fields accurately.', details: parsed.error.flatten() });
    return;
  }
  const data = parsed.data;
  const normalizedAdminEmail = data.adminEmail.trim().toLowerCase();
  if (vault.users.some((u) => u.email.toLowerCase() === normalizedAdminEmail)) {
    res.status(409).json({ error: 'An account with this administrator email already exists. Please sign in instead.' });
    return;
  }

  const codeBase = data.name.replace(/[^A-Za-z]/g, '').slice(0, 3).toUpperCase() || 'INS';
  const id = `tenant-${crypto.randomUUID().slice(0, 8)}`;
  const validModuleSet = new Set(ALL_MODULES.map((m) => m.key));
  const selectedModules = (data.enabledModules ?? ['admissions', 'students', 'staff', 'attendance', 'academics', 'examinations', 'fees', 'communication', 'reports'])
    .filter((m): m is ModuleKey => validModuleSet.has(m as ModuleKey));

  const now = new Date();
  const trialExpires = new Date(now.getTime() + 14 * 86_400_000).toISOString();
  const rawVerifyToken = createSessionToken();
  const verifyTokenHash = hashToken(rawVerifyToken);
  const verifyExpiresAt = new Date(now.getTime() + 24 * 60 * 60 * 1000).toISOString();

  const institution: Institution = {
    id,
    name: data.name.trim(),
    code: `${codeBase}-${now.getFullYear()}`,
    type: data.type,
    status: 'pending',
    city: data.city.trim(),
    country: data.country.trim(),
    email: data.email.trim().toLowerCase(),
    phone: data.phone.trim(),
    address: data.address.trim(),
    primaryColor: data.primaryColor || '#1E40AF',
    logoText: data.name.trim().split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase() ?? '').join('') || 'SY',
    academicYear: vault.meta.platformConfig.defaultAcademicYear,
    enabledModules: selectedModules.length > 0 ? selectedModules : ['students', 'attendance', 'communication'],
    adminName: data.adminName.trim(),
    adminEmail: normalizedAdminEmail,
    subscriptionPlan: 'starter',
    subscriptionStatus: 'trial',
    subscriptionBillingPeriod: 'monthly',
    subscriptionStartDate: now.toISOString(),
    subscriptionExpiresAt: trialExpires,
    monthlySubscriptionFee: 49,
    subscriptionHistory: [
      {
        id: `sub-${crypto.randomUUID().slice(0, 8)}`,
        planId: 'starter',
        status: 'trial',
        monthlyPrice: 49,
        changedBy: 'System Registration',
        note: 'Initial 14-day evaluation plan assigned on submission.',
        changedAt: now.toISOString(),
      },
    ],
    createdAt: now.toISOString(),
  };

  const userId = `usr-${crypto.randomUUID().slice(0, 8)}`;
  vault.institutions.unshift(institution);
  vault.users.push({
    id: userId,
    tenantId: id,
    email: normalizedAdminEmail,
    name: data.adminName.trim(),
    role: 'INSTITUTION_ADMIN',
    passwordHash: hashPassword(data.adminPassword),
    authProvider: 'password',
    emailVerified: false,
    verificationTokenHash: verifyTokenHash,
    verificationExpiresAt: verifyExpiresAt,
    emailNotifications: true,
    department: 'Administration',
    active: true,
    createdAt: now.toISOString(),
  });

  appendAuditLog({
    actor: data.adminName.trim(),
    role: 'PUBLIC',
    tenantId: id,
    action: 'REGISTRATION_SUBMITTED',
    target: institution.name,
    details: `${institution.type} registration submitted from ${institution.city}, ${institution.country}.`,
    severity: 'info',
  });
  saveVault();

  // Attempt real email verification dispatch (honestly reports skipped_unconfigured when no provider is configured)
  const origin = `${req.protocol}://${req.get('host')}`;
  const baseUrl = (process.env.APP_URL ?? '').trim().replace(/\/$/, '') || origin;
  const verifyUrl = `${baseUrl}/login?verifyToken=${encodeURIComponent(rawVerifyToken)}&email=${encodeURIComponent(normalizedAdminEmail)}`;
  const verificationEmail = await sendVerificationEmail({
    userName: data.adminName.trim(),
    to: normalizedAdminEmail,
    verifyUrl,
    expiresInHours: 24,
  });

  res.status(201).json({
    ok: true,
    institution: {
      id: institution.id,
      name: institution.name,
      code: institution.code,
      status: institution.status,
    },
    verificationEmailStatus: verificationEmail.status,
    verificationEmailMessage: verificationEmail.delivered
      ? 'A verification link has been sent to your email address.'
      : verificationEmail.reason || 'Email delivery is not yet configured on this server.',
    message: 'Registration submitted for Platform Owner review. Your workspace will activate upon approval and email verification.',
  });
});

app.post('/api/public/contact', (req, res) => {
  const schema = z.object({
    name: z.string().min(2).max(100),
    email: z.string().email(),
    organization: z.string().max(120).optional(),
    message: z.string().min(10).max(2000),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please provide your name, valid email, and a message.' });
    return;
  }
  appendAuditLog({
    actor: parsed.data.name,
    role: 'PUBLIC',
    tenantId: null,
    action: 'CONTACT_INQUIRY',
    target: parsed.data.organization || parsed.data.email,
    details: parsed.data.message.slice(0, 240),
    severity: 'info',
  });
  res.status(201).json({ ok: true, message: 'Thank you for contacting JAVENTRA Enterprises. Our team will respond shortly.' });
});

/* =========================== AUTHENTICATION ROUTES =========================== */

app.get('/api/auth/me', (req: AuthRequest, res) => {
  if (!req.authUser) {
    res.json({ authenticated: false, user: null });
    return;
  }
  res.json({ authenticated: true, user: req.authUser, sessionId: req.authSessionId });
});

app.post('/api/auth/login', (req, res) => {
  const schema = z.object({
    email: z.string().email(),
    password: z.string().min(1).max(200),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please enter a valid email and password.' });
    return;
  }
  const vault = getVault();
  const account = vault.users.find((u) => u.email.toLowerCase() === parsed.data.email.toLowerCase());
  if (!account || !account.active || !verifyPassword(parsed.data.password, account.passwordHash)) {
    recordAuthFailure(req.ip || 'unknown', 'Institutional Login');
    res.status(401).json({ error: 'Invalid email or password.' });
    return;
  }

  if (vault.meta.platformConfig.requireEmailVerification && account.emailVerified === false) {
    res.status(403).json({
      error: 'Please verify your email address before signing in. You can request a new verification link below.',
      code: 'EMAIL_NOT_VERIFIED',
      email: account.email,
    });
    return;
  }

  if (account.tenantId) {
    const inst = vault.institutions.find((i) => i.id === account.tenantId);
    if (!inst || inst.status === 'rejected' || inst.status === 'suspended') {
      res.status(403).json({ error: 'Your institution account is not currently active.' });
      return;
    }
    if (inst.status === 'pending') {
      res.status(403).json({ error: 'Your institution registration is pending Platform Owner approval.' });
      return;
    }
  }

  account.lastLoginAt = new Date().toISOString();
  const sess = createServerSession(req, res, {
    userId: account.id,
    tenantId: account.tenantId,
    role: account.role,
    name: account.name,
    days: 30,
  });

  appendAuditLog({
    actor: account.name,
    role: account.role,
    tenantId: account.tenantId,
    action: 'USER_LOGIN',
    target: account.email,
    details: 'Authenticated via Loop 2 Identity & Access Protection.',
    severity: 'info',
  });

  res.json({
    ok: true,
    sessionId: sess.sessionId,
    user: buildPublicUser({
      id: account.id,
      tenantId: account.tenantId,
      organizationId: account.organizationId,
      email: account.email,
      name: account.name,
      role: account.role,
      department: account.department,
      assignedClasses: account.assignedClasses,
      assignedSubjects: account.assignedSubjects,
      studentId: account.studentId,
      linkedStudentIds: account.linkedStudentIds,
      isDemoData: account.isDemoData,
    }),
  });
});

app.get('/api/auth/owner/status', (_req, res) => {
  const envCfg = getOwnerEnvConfig();
  const vault = getVault();
  const claimed = Boolean(vault.meta.ownerClaimHash);
  res.json({
    envConfigured: envCfg.configured,
    setupRequired: !envCfg.configured && !claimed,
    sessionDaysConfigured: envCfg.sessionDays,
  });
});

app.post('/api/auth/owner/claim', (req, res) => {
  const envCfg = getOwnerEnvConfig();
  const vault = getVault();
  if (envCfg.configured || vault.meta.ownerClaimHash) {
    res.status(403).json({ error: 'Platform Owner access is already configured and locked.' });
    return;
  }
  const schema = z.object({
    ownerName: z.string().min(2).max(100),
    accessCode: z.string().min(8).max(120),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Owner name and an access code of at least 8 characters are required.' });
    return;
  }
  vault.meta.ownerClaimName = parsed.data.ownerName.trim();
  vault.meta.ownerClaimHash = hashPassword(parsed.data.accessCode);
  vault.meta.ownerClaimedAt = new Date().toISOString();
  saveVault();

  const sess = createServerSession(req, res, {
    userId: 'platform-owner',
    tenantId: null,
    role: 'PLATFORM_OWNER',
    name: vault.meta.ownerClaimName,
    days: envCfg.sessionDays,
  });

  appendAuditLog({
    actor: vault.meta.ownerClaimName,
    role: 'PLATFORM_OWNER',
    tenantId: null,
    action: 'OWNER_ACCESS_CLAIMED',
    target: 'Platform Owner Console',
    details: 'One-time owner access claim completed and permanently locked.',
    severity: 'critical',
  });

  res.status(201).json({
    ok: true,
    sessionId: sess.sessionId,
    expiresAt: sess.expiresAt,
    user: buildPublicUser({
      id: 'platform-owner',
      tenantId: null,
      email: 'owner@synvora.private',
      name: vault.meta.ownerClaimName,
      role: 'PLATFORM_OWNER',
    }),
  });
});

app.post('/api/auth/owner/login', (req, res) => {
  const schema = z.object({
    ownerName: z.string().min(2).max(100),
    accessCode: z.string().min(1).max(200),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Owner name and access code are required.' });
    return;
  }
  const envCfg = getOwnerEnvConfig();
  const vault = getVault();
  const suppliedName = parsed.data.ownerName.trim();
  const suppliedCode = parsed.data.accessCode.trim();

  let authenticated = false;
  let resolvedName = envCfg.name;

  if (envCfg.configured) {
    const nameMatch = safeCompareStrings(suppliedName.toLowerCase(), envCfg.name.toLowerCase());
    const codeMatch = safeCompareStrings(suppliedCode, envCfg.accessCode);
    authenticated = nameMatch && codeMatch;
    resolvedName = envCfg.name;
  } else if (vault.meta.ownerClaimHash) {
    const expectedName = vault.meta.ownerClaimName || 'Husnain Javed';
    const nameMatch = safeCompareStrings(suppliedName.toLowerCase(), expectedName.toLowerCase());
    const codeMatch = verifyPassword(suppliedCode, vault.meta.ownerClaimHash);
    authenticated = nameMatch && codeMatch;
    resolvedName = expectedName;
  }

  if (!authenticated) {
    recordAuthFailure(req.ip || 'unknown', 'Platform Owner Auth');
    res.status(401).json({ error: 'Invalid Platform Owner credentials.' });
    return;
  }

  const sess = createServerSession(req, res, {
    userId: 'platform-owner',
    tenantId: null,
    role: 'PLATFORM_OWNER',
    name: resolvedName,
    days: envCfg.sessionDays,
  });

  appendAuditLog({
    actor: resolvedName,
    role: 'PLATFORM_OWNER',
    tenantId: null,
    action: 'OWNER_LOGIN',
    target: 'Platform Owner Command Center',
    details: `Persistent owner session issued (${envCfg.sessionDays} day server validity policy).`,
    severity: 'info',
  });

  res.json({
    ok: true,
    sessionId: sess.sessionId,
    expiresAt: sess.expiresAt,
    user: buildPublicUser({
      id: 'platform-owner',
      tenantId: null,
      email: 'owner@synvora.private',
      name: resolvedName,
      role: 'PLATFORM_OWNER',
    }),
  });
});

app.post('/api/auth/logout', (req: AuthRequest, res) => {
  const vault = getVault();
  if (req.authSessionId) {
    const sess = vault.sessions.find((s) => s.id === req.authSessionId);
    if (sess) {
      sess.revoked = true;
      saveVault();
    }
  }
  clearSessionCookie(req, res);
  res.json({ ok: true });
});

app.post('/api/auth/logout-all', requireAuth, (req: AuthRequest, res) => {
  const vault = getVault();
  let revokedCount = 0;
  for (const sess of vault.sessions) {
    if (sess.userId === req.authUser!.id && !sess.revoked) {
      sess.revoked = true;
      revokedCount += 1;
    }
  }
  appendAuditLog({
    actor: req.authUser!.name,
    role: req.authUser!.role,
    tenantId: req.authUser!.tenantId,
    action: 'LOGOUT_ALL_DEVICES',
    target: req.authUser!.email,
    details: `Revoked ${revokedCount} active session(s) across devices.`,
    severity: 'warning',
  });
  saveVault();
  clearSessionCookie(req, res);
  res.json({ ok: true, revokedCount });
});

app.get('/api/auth/google/config', (_req, res) => {
  const cfg = getGoogleAuthConfig();
  res.json({ configured: cfg.configured, clientId: cfg.configured ? cfg.clientId : null });
});

app.post('/api/auth/google', async (req, res) => {
  const schema = z.object({
    credential: z.string().min(40),
    intent: z.enum(['login', 'register']).default('login'),
    institutionName: z.string().min(3).max(120).optional(),
    institutionType: z.enum(['school', 'college', 'university']).optional(),
    city: z.string().min(2).max(80).optional(),
    country: z.string().min(2).max(80).optional(),
    phone: z.string().min(5).max(40).optional(),
    address: z.string().min(4).max(200).optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid Google sign-in request.' });
    return;
  }

  const verified = await verifyGoogleIdToken(parsed.data.credential);
  if (!verified.ok) {
    recordAuthFailure(req.ip || 'unknown', 'Google Identity Verification');
    res.status(401).json({ error: verified.error });
    return;
  }

  const id = verified.identity;
  const vault = getVault();
  // Match by Google stable subject identifier first; never grant PLATFORM_OWNER via Google login
  let account = vault.users.find((u) => u.googleSub === id.sub);
  if (!account) {
    account = vault.users.find((u) => u.email.toLowerCase() === id.email);
  }

  if (account) {
    if (!account.active) {
      res.status(403).json({ error: 'This account has been suspended. Please contact your administrator.' });
      return;
    }
    if (account.role === 'PLATFORM_OWNER') {
      res.status(403).json({ error: 'Use the private Platform Owner access gate for owner sign-in.' });
      return;
    }
    if (account.googleSub && account.googleSub !== id.sub) {
      res.status(403).json({ error: 'This email is already linked to a different Google account.' });
      return;
    }
    account.googleSub = id.sub;
    account.emailVerified = true;
    account.emailVerifiedAt = account.emailVerifiedAt ?? new Date().toISOString();
    account.authProvider = account.authProvider === 'password' ? 'both' : account.authProvider ?? 'google';

    if (account.tenantId) {
      const inst = vault.institutions.find((i) => i.id === account.tenantId);
      if (!inst || inst.status === 'rejected' || inst.status === 'suspended') {
        res.status(403).json({ error: 'Your institution account is not currently active.' });
        return;
      }
      if (inst.status === 'pending') {
        res.status(403).json({ error: 'Your institution registration is pending Platform Owner approval.' });
        return;
      }
    }

    account.lastLoginAt = new Date().toISOString();
    const sess = createServerSession(req, res, {
      userId: account.id,
      tenantId: account.tenantId,
      role: account.role,
      name: account.name,
      days: 30,
    });
    appendAuditLog({
      actor: account.name,
      role: account.role,
      tenantId: account.tenantId,
      action: 'USER_LOGIN_GOOGLE',
      target: account.email,
      details: 'Verified Google Identity Services token (sub match).',
      severity: 'info',
    });

    if (!account.welcomeEmailSentAt && vault.meta.platformConfig.sendWelcomeEmails) {
      const inst = account.tenantId ? vault.institutions.find((i) => i.id === account.tenantId) : undefined;
      const emailRes = await sendWelcomeEmail({
        userName: account.name,
        verifiedEmail: account.email,
        accountType: account.role,
        institutionName: inst?.name,
      });
      if (emailRes.delivered) {
        account.welcomeEmailSentAt = new Date().toISOString();
        saveVault();
      }
    }

    res.json({
      ok: true,
      sessionId: sess.sessionId,
      user: buildPublicUser({
        id: account.id,
        tenantId: account.tenantId,
        organizationId: account.organizationId,
        email: account.email,
        name: account.name,
        role: account.role,
        authProvider: account.authProvider,
        emailVerified: true,
        emailNotifications: account.emailNotifications ?? true,
        department: account.department,
        assignedClasses: account.assignedClasses,
        assignedSubjects: account.assignedSubjects,
        studentId: account.studentId,
        linkedStudentIds: account.linkedStudentIds,
      }),
    });
    return;
  }

  // New verified Google user registering an institution
  if (parsed.data.intent === 'register' && parsed.data.institutionName) {
    if (!vault.meta.platformConfig.allowPublicRegistration) {
      res.status(403).json({ error: 'Public institution registration is currently closed.' });
      return;
    }
    const now = new Date();
    const tenantId = `tenant-${crypto.randomUUID().slice(0, 8)}`;
    const codeBase = parsed.data.institutionName.replace(/[^A-Za-z]/g, '').slice(0, 3).toUpperCase() || 'INS';
    const institution: Institution = {
      id: tenantId,
      name: parsed.data.institutionName.trim(),
      code: `${codeBase}-${now.getFullYear()}`,
      type: parsed.data.institutionType ?? 'school',
      status: 'pending',
      city: (parsed.data.city ?? 'Unspecified').trim(),
      country: (parsed.data.country ?? 'Unspecified').trim(),
      email: id.email,
      phone: (parsed.data.phone ?? 'N/A').trim(),
      address: (parsed.data.address ?? 'Submitted via Google Sign-In').trim(),
      primaryColor: '#1E40AF',
      logoText: parsed.data.institutionName.trim().split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase() ?? '').join('') || 'SY',
      academicYear: vault.meta.platformConfig.defaultAcademicYear,
      enabledModules: ['admissions', 'students', 'staff', 'attendance', 'academics', 'examinations', 'fees', 'communication', 'reports'],
      adminName: id.name,
      adminEmail: id.email,
      subscriptionPlan: 'starter',
      subscriptionStatus: 'trial',
      subscriptionBillingPeriod: 'monthly',
      subscriptionStartDate: now.toISOString(),
      subscriptionExpiresAt: new Date(now.getTime() + 14 * 86_400_000).toISOString(),
      monthlySubscriptionFee: 49,
      subscriptionHistory: [
        {
          id: `sub-${crypto.randomUUID().slice(0, 8)}`,
          planId: 'starter',
          status: 'trial',
          monthlyPrice: 49,
          changedBy: 'Google Registration',
          note: 'Initial 14-day evaluation plan assigned.',
          changedAt: now.toISOString(),
        },
      ],
      createdAt: now.toISOString(),
    };
    const newUserId = `usr-${crypto.randomUUID().slice(0, 8)}`;
    vault.institutions.unshift(institution);
    vault.users.push({
      id: newUserId,
      tenantId,
      email: id.email,
      name: id.name,
      role: 'INSTITUTION_ADMIN',
      passwordHash: hashPassword(crypto.randomBytes(24).toString('base64url')),
      authProvider: 'google',
      googleSub: id.sub,
      emailVerified: true,
      emailVerifiedAt: now.toISOString(),
      emailNotifications: true,
      department: 'Administration',
      active: true,
      createdAt: now.toISOString(),
    });
    appendAuditLog({
      actor: id.name,
      role: 'INSTITUTION_ADMIN',
      tenantId,
      action: 'GOOGLE_REGISTRATION_SUBMITTED',
      target: institution.name,
      details: `Verified Google identity (${id.email}) submitted institution registration.`,
      severity: 'info',
    });
    saveVault();

    let welcomeStatus: string = 'skipped_unconfigured';
    if (vault.meta.platformConfig.sendWelcomeEmails) {
      const emailRes = await sendWelcomeEmail({
        userName: id.name,
        verifiedEmail: id.email,
        accountType: 'Institution Administrator',
        institutionName: institution.name,
      });
      welcomeStatus = emailRes.status;
      if (emailRes.delivered) {
        const created = vault.users.find((u) => u.id === newUserId);
        if (created) {
          created.welcomeEmailSentAt = new Date().toISOString();
          saveVault();
        }
      }
    }

    res.status(201).json({
      ok: true,
      registered: true,
      welcomeEmailStatus: welcomeStatus,
      message: 'Your Google account was verified and your institution registration has been submitted for Platform Owner review.',
    });
    return;
  }

  res.status(404).json({
    code: 'ACCOUNT_NOT_FOUND',
    email: id.email,
    name: id.name,
    error: 'No SYNVORA account matches this Google email yet. Register your institution to get started.',
  });
});

app.post('/api/auth/verify-email', async (req, res) => {
  const schema = z.object({
    email: z.string().email(),
    token: z.string().min(16).max(200),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid verification link parameters.' });
    return;
  }
  const vault = getVault();
  const user = vault.users.find((u) => u.email.toLowerCase() === parsed.data.email.trim().toLowerCase());
  if (!user || !user.verificationTokenHash || !user.verificationExpiresAt) {
    res.status(400).json({ error: 'Verification link is invalid or has already been used.' });
    return;
  }
  if (new Date(user.verificationExpiresAt).getTime() < Date.now()) {
    res.status(400).json({ error: 'This verification link has expired. Please request a new one.' });
    return;
  }
  const incomingHash = hashToken(parsed.data.token.trim());
  if (!safeCompareStrings(incomingHash, user.verificationTokenHash)) {
    res.status(400).json({ error: 'Verification link is invalid.' });
    return;
  }

  user.emailVerified = true;
  user.emailVerifiedAt = new Date().toISOString();
  user.verificationTokenHash = undefined;
  user.verificationExpiresAt = undefined;
  appendAuditLog({
    actor: user.name,
    role: user.role,
    tenantId: user.tenantId,
    action: 'EMAIL_VERIFIED',
    target: user.email,
    details: 'Confirmed email ownership via single-use verification token.',
    severity: 'info',
  });
  saveVault();

  let welcomeEmailStatus = 'skipped';
  if (!user.welcomeEmailSentAt && vault.meta.platformConfig.sendWelcomeEmails) {
    const inst = user.tenantId ? vault.institutions.find((i) => i.id === user.tenantId) : undefined;
    const emailRes = await sendWelcomeEmail({
      userName: user.name,
      verifiedEmail: user.email,
      accountType: user.role,
      institutionName: inst?.name,
    });
    welcomeEmailStatus = emailRes.status;
    if (emailRes.delivered) {
      user.welcomeEmailSentAt = new Date().toISOString();
      saveVault();
    }
  }

  res.json({
    ok: true,
    welcomeEmailStatus,
    message: 'Your email address has been verified successfully.',
  });
});

app.post('/api/auth/resend-verification', async (req, res) => {
  const schema = z.object({ email: z.string().email() });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please provide a valid email address.' });
    return;
  }
  const vault = getVault();
  const user = vault.users.find((u) => u.email.toLowerCase() === parsed.data.email.trim().toLowerCase());
  let deliveryStatus: string | undefined;
  if (user && user.emailVerified === false) {
    const rawToken = createSessionToken();
    user.verificationTokenHash = hashToken(rawToken);
    user.verificationExpiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
    saveVault();
    const origin = `${req.protocol}://${req.get('host')}`;
    const baseUrl = (process.env.APP_URL ?? '').trim().replace(/\/$/, '') || origin;
    const verifyUrl = `${baseUrl}/login?verifyToken=${encodeURIComponent(rawToken)}&email=${encodeURIComponent(user.email)}`;
    const sent = await sendVerificationEmail({
      userName: user.name,
      to: user.email,
      verifyUrl,
      expiresInHours: 24,
    });
    deliveryStatus = sent.status;
  }
  const emailCfg = getEmailProviderConfig();
  res.json({
    ok: true,
    deliveryStatus: emailCfg.configured ? deliveryStatus ?? 'queued' : 'skipped_unconfigured',
    message: emailCfg.configured
      ? 'If an unverified account matches that email, a new verification link has been sent.'
      : 'Email delivery is not configured on this server yet. Contact your administrator or configure RESEND_API_KEY and EMAIL_FROM.',
  });
});

app.post('/api/auth/password-reset-request', async (req, res) => {
  const schema = z.object({ email: z.string().email() });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please provide a valid email address.' });
    return;
  }
  const vault = getVault();
  const user = vault.users.find((u) => u.email.toLowerCase() === parsed.data.email.trim().toLowerCase());
  if (user) {
    const rawToken = createSessionToken();
    user.resetTokenHash = hashToken(rawToken);
    user.resetExpiresAt = new Date(Date.now() + 60 * 60 * 1000).toISOString();
    vault.passwordResets.unshift({
      id: `rst-${crypto.randomUUID().slice(0, 8)}`,
      userId: user.id,
      email: user.email,
      name: user.name,
      tenantId: user.tenantId,
      status: 'pending',
      requestedAt: new Date().toISOString(),
    });
    appendAuditLog({
      actor: user.name,
      role: user.role,
      tenantId: user.tenantId,
      action: 'PASSWORD_RESET_REQUESTED',
      target: user.email,
      details: 'Recovery request logged and expiring token generated.',
      severity: 'info',
    });
    saveVault();

    const origin = `${req.protocol}://${req.get('host')}`;
    const baseUrl = (process.env.APP_URL ?? '').trim().replace(/\/$/, '') || origin;
    const resetUrl = `${baseUrl}/login?resetToken=${encodeURIComponent(rawToken)}&email=${encodeURIComponent(user.email)}`;
    await sendPasswordResetEmail({
      userName: user.name,
      to: user.email,
      resetUrl,
      expiresInMinutes: 60,
    });
  }
  const emailCfg = getEmailProviderConfig();
  res.json({
    ok: true,
    deliveryConfigured: emailCfg.configured,
    message: emailCfg.configured
      ? 'If an account matches that email, a single-use password reset link has been sent.'
      : 'If an account matches that email, a recovery request has been queued for your administrator. (Email delivery is not configured on this server yet.)',
  });
});

app.post('/api/auth/reset-password/confirm', async (req, res) => {
  const schema = z.object({
    email: z.string().email(),
    token: z.string().min(16).max(200),
    newPassword: z.string().min(8).max(100),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Provide a valid email, reset token, and a new password of at least 8 characters.' });
    return;
  }
  const vault = getVault();
  const user = vault.users.find((u) => u.email.toLowerCase() === parsed.data.email.trim().toLowerCase());
  if (!user || !user.resetTokenHash || !user.resetExpiresAt) {
    res.status(400).json({ error: 'Password reset link is invalid or has already been used.' });
    return;
  }
  if (new Date(user.resetExpiresAt).getTime() < Date.now()) {
    res.status(400).json({ error: 'This password reset link has expired.' });
    return;
  }
  if (!safeCompareStrings(hashToken(parsed.data.token.trim()), user.resetTokenHash)) {
    res.status(400).json({ error: 'Password reset link is invalid.' });
    return;
  }

  user.passwordHash = hashPassword(parsed.data.newPassword);
  user.resetTokenHash = undefined;
  user.resetExpiresAt = undefined;
  // Revoke existing sessions after password change
  for (const s of vault.sessions) {
    if (s.userId === user.id) s.revoked = true;
  }
  appendAuditLog({
    actor: user.name,
    role: user.role,
    tenantId: user.tenantId,
    action: 'PASSWORD_CHANGED',
    target: user.email,
    details: 'Password reset completed; active sessions revoked.',
    severity: 'warning',
  });
  saveVault();

  const safeName = user.name.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  await sendBrandedEmail({
    eventType: 'password_changed',
    to: user.email,
    subject: 'Password Changed — SYNVORA',
    heading: 'Your Password Was Updated',
    bodyHtml: `<p style="margin:0 0 12px 0;">Hello ${safeName},</p><p style="margin:0;">Your SYNVORA account password was successfully changed and prior active sessions were signed out. If you did not make this change, contact support immediately.</p>`,
    text: `Hello ${user.name},\n\nYour SYNVORA password was changed and prior sessions were signed out.`,
  });

  res.json({ ok: true, message: 'Password updated. Please sign in with your new password.' });
});

/* =========================== UNIVERSAL WEBAUTHN PASSKEY ROUTES =========================== */

app.get('/api/auth/passkey/devices', requireAuth, (req: AuthRequest, res) => {
  const vault = getVault();
  const devices = vault.passkeys
    .filter((p) => p.userId === req.authUser!.id && !p.revoked)
    .map((p) => ({
      id: p.id,
      deviceName: p.deviceName,
      transports: p.transports,
      createdAt: p.createdAt,
      lastUsedAt: p.lastUsedAt,
    }));
  res.json({ devices });
});

app.delete('/api/auth/passkey/devices/:id', requireAuth, (req: AuthRequest, res) => {
  const vault = getVault();
  const device = vault.passkeys.find(
    (p) => p.id === req.params.id && (p.userId === req.authUser!.id || req.authUser!.role === 'PLATFORM_OWNER')
  );
  if (!device) {
    res.status(404).json({ error: 'Passkey device not found.' });
    return;
  }
  device.revoked = true;
  appendAuditLog({
    actor: req.authUser!.name,
    role: req.authUser!.role,
    tenantId: req.authUser!.tenantId,
    action: 'PASSKEY_REVOKED',
    target: device.deviceName,
    details: 'Authorized biometric/passkey device removed.',
    severity: 'warning',
  });
  saveVault();
  res.json({ ok: true, id: device.id });
});

app.post('/api/auth/passkey/register/options', requireAuth, (req: AuthRequest, res) => {
  const chg = issueChallenge({ purpose: 'register', userId: req.authUser!.id, email: req.authUser!.email });
  const rpId = getRpId(req);
  const vault = getVault();
  const excludeCredentials = vault.passkeys
    .filter((p) => p.userId === req.authUser!.id && !p.revoked)
    .map((p) => ({ id: p.credentialId, type: 'public-key' as const }));

  res.json({
    challengeId: chg.id,
    options: {
      challenge: chg.challenge,
      rp: { name: 'SYNVORA Platform', id: rpId },
      user: {
        id: Buffer.from(req.authUser!.id, 'utf8').toString('base64url'),
        name: req.authUser!.email,
        displayName: req.authUser!.name,
      },
      pubKeyCredParams: [
        { alg: -7, type: 'public-key' },   // ES256
        { alg: -257, type: 'public-key' }, // RS256
      ],
      authenticatorSelection: {
        residentKey: 'preferred',
        userVerification: 'preferred',
      },
      timeout: 60000,
      attestation: 'none',
      excludeCredentials,
    },
    expectedOrigin: getExpectedOrigin(req),
  });
});

app.post('/api/auth/passkey/register/verify', requireAuth, (req: AuthRequest, res) => {
  const schema = z.object({
    challengeId: z.string().min(4),
    credentialId: z.string().min(8),
    deviceName: z.string().min(2).max(80),
    publicKeySpki: z.string().min(16).max(4096),
    clientDataJSON: z.string().min(16),
    transports: z.array(z.string()).optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid passkey registration payload.' });
    return;
  }
  const result = verifyAndStoreRegistration({
    req,
    challengeId: parsed.data.challengeId,
    userId: req.authUser!.id,
    userEmail: req.authUser!.email,
    role: req.authUser!.role,
    tenantId: req.authUser!.tenantId,
    credentialId: parsed.data.credentialId,
    deviceName: parsed.data.deviceName,
    publicKeySpki: parsed.data.publicKeySpki,
    clientDataJSON: parsed.data.clientDataJSON,
    transports: parsed.data.transports,
  });
  if (!result.ok || !result.credential) {
    res.status(400).json({ error: result.error || 'Passkey registration failed.' });
    return;
  }
  appendAuditLog({
    actor: req.authUser!.name,
    role: req.authUser!.role,
    tenantId: req.authUser!.tenantId,
    action: 'PASSKEY_REGISTERED',
    target: result.credential.deviceName,
    details: 'Stored public-key credential metadata only (no biometric scan stored).',
    severity: 'info',
  });
  res.status(201).json({
    ok: true,
    device: {
      id: result.credential.id,
      deviceName: result.credential.deviceName,
      createdAt: result.credential.createdAt,
      transports: result.credential.transports,
    },
  });
});

app.post('/api/auth/passkey/login/options', (req, res) => {
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  const chg = issueChallenge({ purpose: 'login', email: email || undefined });
  const vault = getVault();
  const allowCredentials = email
    ? vault.passkeys
        .filter((p) => p.userEmail.toLowerCase() === email && !p.revoked)
        .map((p) => ({ id: p.credentialId, type: 'public-key' as const, transports: p.transports }))
    : [];
  res.json({
    challengeId: chg.id,
    options: {
      challenge: chg.challenge,
      rpId: getRpId(req),
      userVerification: 'preferred',
      timeout: 60000,
      allowCredentials,
    },
  });
});

app.post('/api/auth/passkey/login/verify', (req, res) => {
  const schema = z.object({
    challengeId: z.string().min(4),
    credentialId: z.string().min(8),
    authenticatorData: z.string().min(16),
    clientDataJSON: z.string().min(16),
    signature: z.string().min(16),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid passkey sign-in payload.' });
    return;
  }
  const result = verifyAssertion({ req, ...parsed.data });
  if (!result.ok || !result.credential) {
    recordAuthFailure(req.ip || 'unknown', 'WebAuthn Passkey Login');
    res.status(401).json({ error: result.error || 'Passkey verification failed.' });
    return;
  }
  const cred = result.credential;
  const vault = getVault();
  if (cred.role === 'PLATFORM_OWNER') {
    const ownerEnv = getOwnerEnvConfig();
    const resolvedName = ownerEnv.configured ? ownerEnv.name : vault.meta.ownerClaimName || 'Husnain Javed';
    const sess = createServerSession(req, res, {
      userId: 'platform-owner',
      tenantId: null,
      role: 'PLATFORM_OWNER',
      name: resolvedName,
      days: ownerEnv.sessionDays,
    });
    res.json({
      ok: true,
      sessionId: sess.sessionId,
      user: buildPublicUser({ id: 'platform-owner', tenantId: null, email: 'owner@synvora.private', name: resolvedName, role: 'PLATFORM_OWNER' }),
    });
    return;
  }
  const account = vault.users.find((u) => u.id === cred.userId && u.active);
  if (!account) {
    res.status(401).json({ error: 'Associated account is no longer active.' });
    return;
  }
  account.lastLoginAt = new Date().toISOString();
  const sess = createServerSession(req, res, {
    userId: account.id,
    tenantId: account.tenantId,
    role: account.role,
    name: account.name,
    days: 30,
  });
  appendAuditLog({
    actor: account.name,
    role: account.role,
    tenantId: account.tenantId,
    action: 'USER_LOGIN_PASSKEY',
    target: cred.deviceName,
    details: 'Authenticated via WebAuthn public-key passkey.',
    severity: 'info',
  });
  res.json({
    ok: true,
    sessionId: sess.sessionId,
    user: buildPublicUser({
      id: account.id,
      tenantId: account.tenantId,
      organizationId: account.organizationId,
      email: account.email,
      name: account.name,
      role: account.role,
      department: account.department,
      assignedClasses: account.assignedClasses,
      assignedSubjects: account.assignedSubjects,
      studentId: account.studentId,
      linkedStudentIds: account.linkedStudentIds,
      isDemoData: account.isDemoData,
    }),
  });
});

/* =========================== HEAD OFFICE MULTI-BRANCH ROUTES =========================== */

function getScopedOrgId(req: AuthRequest, res: Response): string | null {
  if (req.authUser?.role === 'PLATFORM_OWNER' && typeof req.query.organizationId === 'string') {
    return req.query.organizationId;
  }
  if (!req.authUser?.organizationId) {
    res.status(403).json({ error: 'No Head Office organization associated with this account.' });
    return null;
  }
  const requested = typeof req.query.organizationId === 'string' ? req.query.organizationId : undefined;
  if (requested && requested !== req.authUser.organizationId) {
    res.status(403).json({ error: 'Cross-organization access denied.' });
    return null;
  }
  return req.authUser.organizationId;
}

app.get('/api/head-office/overview', requirePermission('head_office:manage'), (req: AuthRequest, res) => {
  const orgId = getScopedOrgId(req, res);
  if (!orgId) return;
  const vault = getVault();
  const org = vault.organizations.find((o) => o.id === orgId);
  if (!org) {
    res.status(404).json({ error: 'Organization not found.' });
    return;
  }
  const branches = filterInstitutionsByOrganization(vault.institutions, orgId);
  const branchSummaries = branches.map((b) => {
    const st = vault.students.filter((s) => s.tenantId === b.id);
    const sf = vault.staff.filter((s) => s.tenantId === b.id);
    const att = vault.attendance.filter((a) => a.tenantId === b.id && a.entityType === 'student');
    const fees = vault.fees.filter((f) => f.tenantId === b.id);
    const exms = vault.exams.filter((e) => e.tenantId === b.id && e.published);
    const adms = vault.admissions.filter((a) => a.tenantId === b.id && a.status === 'pending');
    const lvs = vault.leaves.filter((l) => l.tenantId === b.id && l.status === 'pending');
    return {
      ...b,
      metrics: {
        students: st.length,
        staff: sf.length,
        attendanceRate: calculateAttendanceRate(att.map((a) => a.status)),
        feeCollected: fees.reduce((s, f) => s + f.paidAmount, 0),
        feeOutstanding: fees.reduce((s, f) => s + calculateFeeBalance(f), 0),
        avgExamScore:
          exms.length > 0
            ? Math.round((exms.reduce((s, e) => s + (e.maxScore > 0 ? (e.score / e.maxScore) * 100 : 0), 0) / exms.length) * 10) / 10
            : 0,
        pendingAdmissions: adms.length,
        pendingLeaves: lvs.length,
      },
    };
  });
  const branchIds = new Set(branches.map((b) => b.id));
  const pendingApprovals = {
    admissions: vault.admissions.filter((a) => branchIds.has(a.tenantId) && (a.status === 'pending' || a.status === 'under_review')),
    leaves: vault.leaves.filter((l) => branchIds.has(l.tenantId) && l.status === 'pending'),
    corrections: vault.correctionRequests.filter((c) => branchIds.has(c.tenantId) && c.status === 'pending'),
  };
  const notices = vault.notices.filter((n) => n.organizationId === orgId || branchIds.has(n.tenantId));
  const regionalAdmins = vault.users
    .filter((u) => u.organizationId === orgId && ['HEAD_OFFICE_ADMIN', 'INSTITUTION_ADMIN', 'PRINCIPAL'].includes(u.role))
    .map((u) => ({
      id: u.id,
      name: u.name,
      email: u.email,
      role: u.role,
      tenantId: u.tenantId,
      department: u.department,
      active: u.active,
    }));

  res.json({
    organization: org,
    branches: branchSummaries,
    totals: {
      branches: branches.length,
      students: branchSummaries.reduce((s, b) => s + b.metrics.students, 0),
      staff: branchSummaries.reduce((s, b) => s + b.metrics.staff, 0),
      feeCollected: branchSummaries.reduce((s, b) => s + b.metrics.feeCollected, 0),
      feeOutstanding: branchSummaries.reduce((s, b) => s + b.metrics.feeOutstanding, 0),
      pendingAdmissions: branchSummaries.reduce((s, b) => s + b.metrics.pendingAdmissions, 0),
      pendingLeaves: branchSummaries.reduce((s, b) => s + b.metrics.pendingLeaves, 0),
    },
    pendingApprovals,
    notices: notices.slice(0, 20),
    regionalAdmins,
  });
});

app.post('/api/head-office/branches', requirePermission('head_office:manage'), (req: AuthRequest, res) => {
  const orgId = getScopedOrgId(req, res);
  if (!orgId) return;
  const schema = z.object({
    branchName: z.string().min(2).max(100),
    region: z.string().min(2).max(80),
    type: z.enum(['school', 'college', 'university']),
    city: z.string().min(2).max(80),
    address: z.string().min(4).max(200),
    adminName: z.string().min(2).max(100),
    adminEmail: z.string().email(),
    phone: z.string().min(5).max(40),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please complete all branch fields accurately.' });
    return;
  }
  const vault = getVault();
  const org = vault.organizations.find((o) => o.id === orgId);
  if (!org) {
    res.status(404).json({ error: 'Organization not found.' });
    return;
  }
  if (!org.regions.includes(parsed.data.region)) {
    org.regions.push(parsed.data.region);
  }
  const id = `tenant-br-${crypto.randomUUID().slice(0, 8)}`;
  const code = `${org.code.slice(0, 3)}-${parsed.data.city.slice(0, 3).toUpperCase()}-${Math.floor(10 + Math.random() * 89)}`;
  const branch: Institution = {
    id,
    organizationId: orgId,
    region: parsed.data.region,
    branchName: parsed.data.branchName,
    isHeadOffice: false,
    name: `${org.name.split(' ')[0]} — ${parsed.data.branchName}`,
    code,
    type: parsed.data.type,
    status: 'active',
    city: parsed.data.city,
    country: org.country,
    email: parsed.data.adminEmail.toLowerCase(),
    phone: parsed.data.phone,
    address: parsed.data.address,
    primaryColor: org.primaryColor,
    logoText: parsed.data.branchName.split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase() ?? '').join('') || 'BR',
    academicYear: vault.meta.platformConfig.defaultAcademicYear,
    enabledModules: ALL_MODULES.map((m) => m.key),
    adminName: parsed.data.adminName,
    adminEmail: parsed.data.adminEmail.toLowerCase(),
    monthlySubscriptionFee: 450,
    createdAt: new Date().toISOString(),
    approvedAt: new Date().toISOString(),
  };
  vault.institutions.push(branch);
  appendAuditLog({
    actor: req.authUser!.name,
    role: req.authUser!.role,
    tenantId: id,
    action: 'BRANCH_CREATED',
    target: branch.name,
    details: `Added under ${org.name} (${parsed.data.region}).`,
    severity: 'info',
  });
  saveVault();
  res.status(201).json(branch);
});

app.post('/api/head-office/notices', requirePermission('head_office:manage'), (req: AuthRequest, res) => {
  const orgId = getScopedOrgId(req, res);
  if (!orgId) return;
  const schema = z.object({
    title: z.string().min(3).max(140),
    category: z.enum(['announcement', 'reminder', 'academic', 'finance', 'urgent']),
    body: z.string().min(5).max(2000),
    targetTenantIds: z.array(z.string()).optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please provide a valid notice title and message.' });
    return;
  }
  const vault = getVault();
  const orgBranches = filterInstitutionsByOrganization(vault.institutions, orgId).map((b) => b.id);
  const targets =
    parsed.data.targetTenantIds && parsed.data.targetTenantIds.length > 0
      ? parsed.data.targetTenantIds.filter((id) => orgBranches.includes(id))
      : orgBranches;
  const notice = {
    id: `not-hq-${crypto.randomUUID().slice(0, 8)}`,
    tenantId: targets[0] || req.authUser!.tenantId || orgBranches[0] || '',
    organizationId: orgId,
    targetTenantIds: targets,
    title: parsed.data.title,
    category: parsed.data.category,
    audience: 'branches' as const,
    body: parsed.data.body,
    postedBy: req.authUser!.name,
    postedAt: new Date().toISOString(),
  };
  vault.notices.unshift(notice);
  saveVault();
  res.status(201).json(notice);
});

app.get('/api/head-office/reports/export', requirePermission('head_office:manage'), (req: AuthRequest, res) => {
  const orgId = getScopedOrgId(req, res);
  if (!orgId) return;
  const format = String(req.query.format ?? 'csv').toLowerCase();
  const vault = getVault();
  const branches = filterInstitutionsByOrganization(vault.institutions, orgId);
  const headers = ['Branch Code', 'Branch Name', 'Region', 'City', 'Type', 'Status', 'Students', 'Staff', 'Attendance %', 'Fees Collected', 'Fees Outstanding'];
  const rows = branches.map((b) => {
    const st = vault.students.filter((s) => s.tenantId === b.id);
    const sf = vault.staff.filter((s) => s.tenantId === b.id);
    const att = vault.attendance.filter((a) => a.tenantId === b.id && a.entityType === 'student');
    const fees = vault.fees.filter((f) => f.tenantId === b.id);
    return [
      b.code,
      b.branchName || b.name,
      b.region || '',
      b.city,
      b.type,
      b.status,
      st.length,
      sf.length,
      calculateAttendanceRate(att.map((a) => a.status)),
      fees.reduce((s, f) => s + f.paidAmount, 0),
      fees.reduce((s, f) => s + calculateFeeBalance(f), 0),
    ];
  });

  if (format === 'excel') {
    const csv = [headers, ...rows].map((r) => r.map(escapeCsvCell).join(',')).join('\r\n');
    res.setHeader('Content-Type', 'application/vnd.ms-excel; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="synvora-branch-report.xls"');
    res.send(`\uFEFF${csv}`);
    return;
  }

  const csv = [headers, ...rows].map((r) => r.map(escapeCsvCell).join(',')).join('\r\n');
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="synvora-branch-report.csv"');
  res.send(csv);
});

/* =========================== PARENT-TEACHER MESSAGING ROUTES =========================== */

app.get('/api/messages/contacts', requirePermission('messages:use'), (req: AuthRequest, res) => {
  const vault = getVault();
  const user = req.authUser!;
  const tid = user.tenantId;
  if (!tid) {
    res.json({ children: [], teachers: [] });
    return;
  }
  const teachers = vault.users
    .filter((u) => u.tenantId === tid && u.role === 'TEACHER' && u.active)
    .map((t) => ({
      id: t.id,
      name: t.name,
      department: t.department || 'Faculty',
      assignedClasses: t.assignedClasses || [],
      assignedSubjects: t.assignedSubjects || [],
    }));

  if (user.role === 'PARENT') {
    const linked = new Set(user.linkedStudentIds ?? []);
    const children = vault.students
      .filter((s) => s.tenantId === tid && linked.has(s.id))
      .map((s) => ({ id: s.id, name: s.name, classOrProgram: s.classOrProgram, sectionOrSemester: s.sectionOrSemester }));
    res.json({ children, teachers });
    return;
  }
  res.json({ children: [], teachers });
});

app.get('/api/messages/threads', requireAuth, (req: AuthRequest, res) => {
  const vault = getVault();
  const user = req.authUser!;
  const tid = user.tenantId;
  if (!tid && user.role !== 'PLATFORM_OWNER') {
    res.json({ threads: [] });
    return;
  }
  let threads = vault.messageThreads.filter((t) => t.tenantId === tid);
  if (user.role === 'PARENT') {
    threads = threads.filter((t) => t.parentUserId === user.id);
  } else if (user.role === 'TEACHER') {
    threads = threads.filter((t) => t.teacherUserId === user.id);
  } else if (!hasPermission(user.role, 'messages:moderate')) {
    res.status(403).json({ error: 'Not authorized to access messaging threads.' });
    return;
  }

  const enriched = threads
    .sort((a, b) => new Date(b.lastMessageAt).getTime() - new Date(a.lastMessageAt).getTime())
    .map((t) => {
      const msgs = vault.directMessages.filter((m) => m.threadId === t.id);
      const unreadCount = msgs.filter((m) => m.senderUserId !== user.id && !m.readAt).length;
      return { ...t, messageCount: msgs.length, unreadCount, lastMessage: msgs[msgs.length - 1] ?? null };
    });
  res.json({ threads: enriched });
});

app.get('/api/messages/threads/:id', requireAuth, (req: AuthRequest, res) => {
  const vault = getVault();
  const user = req.authUser!;
  const thread = vault.messageThreads.find((t) => t.id === req.params.id && t.tenantId === user.tenantId);
  if (!thread) {
    res.status(404).json({ error: 'Conversation not found.' });
    return;
  }
  const allowed =
    thread.parentUserId === user.id ||
    thread.teacherUserId === user.id ||
    hasPermission(user.role, 'messages:moderate');
  if (!allowed) {
    res.status(403).json({ error: 'Not authorized to view this conversation.' });
    return;
  }
  const now = new Date().toISOString();
  const messages = vault.directMessages
    .filter((m) => m.threadId === thread.id)
    .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
  let marked = false;
  for (const m of messages) {
    if (m.senderUserId !== user.id && !m.readAt && (thread.parentUserId === user.id || thread.teacherUserId === user.id)) {
      m.readAt = now;
      marked = true;
    }
  }
  if (marked) saveVault();
  res.json({ thread, messages });
});

app.post('/api/messages/threads', requirePermission('messages:use'), (req: AuthRequest, res) => {
  const schema = z.object({
    studentId: z.string().min(1),
    teacherUserId: z.string().min(1),
    subjectContext: z.string().min(3).max(120),
    body: z.string().min(2).max(2000),
    attachmentName: z.string().max(120).optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please select a child, teacher, subject, and write a message.' });
    return;
  }
  const vault = getVault();
  const parent = vault.users.find((u) => u.id === req.authUser!.id);
  const teacher = vault.users.find((u) => u.id === parsed.data.teacherUserId);
  if (!parent || !teacher) {
    res.status(404).json({ error: 'Participant account not found.' });
    return;
  }
  const authCheck = canParentMessageTeacher({ parent, teacher, studentId: parsed.data.studentId });
  if (!authCheck.allowed) {
    res.status(403).json({ error: authCheck.reason || 'Messaging not authorized.' });
    return;
  }
  const student = vault.students.find((s) => s.id === parsed.data.studentId && s.tenantId === parent.tenantId);
  if (!student) {
    res.status(404).json({ error: 'Student record not found.' });
    return;
  }
  const now = new Date().toISOString();
  const thread = {
    id: `thr-${crypto.randomUUID().slice(0, 8)}`,
    tenantId: parent.tenantId!,
    studentId: student.id,
    studentName: student.name,
    parentUserId: parent.id,
    parentName: parent.name,
    teacherUserId: teacher.id,
    teacherName: teacher.name,
    subjectContext: parsed.data.subjectContext,
    status: 'active' as const,
    lastMessageAt: now,
    createdAt: now,
  };
  const msg = {
    id: `dm-${crypto.randomUUID().slice(0, 8)}`,
    threadId: thread.id,
    tenantId: thread.tenantId,
    senderUserId: parent.id,
    senderName: parent.name,
    senderRole: parent.role,
    body: parsed.data.body,
    attachmentName: parsed.data.attachmentName || undefined,
    createdAt: now,
  };
  vault.messageThreads.unshift(thread);
  vault.directMessages.push(msg);
  saveVault();
  res.status(201).json({ thread, message: msg });
});

app.post('/api/messages/threads/:id/messages', requirePermission('messages:use'), (req: AuthRequest, res) => {
  const schema = z.object({
    body: z.string().min(1).max(2000),
    attachmentName: z.string().max(120).optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Message content cannot be empty.' });
    return;
  }
  const vault = getVault();
  const user = req.authUser!;
  const thread = vault.messageThreads.find((t) => t.id === req.params.id && t.tenantId === user.tenantId);
  if (!thread) {
    res.status(404).json({ error: 'Conversation not found.' });
    return;
  }
  if (thread.parentUserId !== user.id && thread.teacherUserId !== user.id) {
    res.status(403).json({ error: 'Only conversation participants can reply.' });
    return;
  }
  if (thread.status === 'blocked') {
    res.status(403).json({ error: 'This conversation has been restricted by administration.' });
    return;
  }
  const now = new Date().toISOString();
  const msg = {
    id: `dm-${crypto.randomUUID().slice(0, 8)}`,
    threadId: thread.id,
    tenantId: thread.tenantId,
    senderUserId: user.id,
    senderName: user.name,
    senderRole: user.role,
    body: parsed.data.body,
    attachmentName: parsed.data.attachmentName || undefined,
    createdAt: now,
  };
  vault.directMessages.push(msg);
  thread.lastMessageAt = now;
  saveVault();
  res.status(201).json({ message: msg });
});

app.post('/api/messages/threads/:id/report', requireAuth, (req: AuthRequest, res) => {
  const reason = String(req.body?.reason ?? 'Inappropriate content reported').slice(0, 240);
  const vault = getVault();
  const thread = vault.messageThreads.find((t) => t.id === req.params.id && t.tenantId === req.authUser!.tenantId);
  if (!thread) {
    res.status(404).json({ error: 'Conversation not found.' });
    return;
  }
  if (thread.parentUserId !== req.authUser!.id && thread.teacherUserId !== req.authUser!.id) {
    res.status(403).json({ error: 'Not authorized to report this thread.' });
    return;
  }
  thread.status = 'flagged';
  appendAuditLog({
    actor: req.authUser!.name,
    role: req.authUser!.role,
    tenantId: thread.tenantId,
    action: 'MESSAGE_THREAD_FLAGGED',
    target: `${thread.parentName} ↔ ${thread.teacherName}`,
    details: reason,
    severity: 'warning',
  });
  saveVault();
  res.json({ ok: true, thread });
});

app.patch('/api/messages/threads/:id/moderate', requirePermission('messages:moderate'), (req: AuthRequest, res) => {
  const schema = z.object({
    status: z.enum(['active', 'blocked']),
    reason: z.string().max(240).optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid moderation status.' });
    return;
  }
  const vault = getVault();
  const thread = vault.messageThreads.find((t) => t.id === req.params.id && t.tenantId === req.authUser!.tenantId);
  if (!thread) {
    res.status(404).json({ error: 'Conversation not found.' });
    return;
  }
  thread.status = parsed.data.status;
  thread.blockedReason = parsed.data.reason;
  appendAuditLog({
    actor: req.authUser!.name,
    role: req.authUser!.role,
    tenantId: thread.tenantId,
    action: `MESSAGE_THREAD_${parsed.data.status.toUpperCase()}`,
    target: thread.id,
    details: parsed.data.reason || 'Administrative moderation update.',
    severity: 'warning',
  });
  saveVault();
  res.json({ ok: true, thread });
});

/* =========================== TENANT INSTITUTIONAL ROUTES =========================== */

function getScopedTenantId(req: AuthRequest, res: Response): string | null {
  const requested = typeof req.query.tenantId === 'string' ? req.query.tenantId : undefined;
  if (req.authUser?.role === 'PLATFORM_OWNER' && requested) {
    return requested;
  }
  if (!req.authUser?.tenantId) {
    res.status(403).json({ error: 'No institution tenant associated with this account.' });
    return null;
  }
  // Cross-tenant probe detection!
  if (requested && requested !== req.authUser.tenantId) {
    createSecurityIncident({
      classification: 'Cross-tenant data access attempt blocked',
      category: 'cross_tenant',
      affectedLoop: 2,
      affectedComponent: req.path,
      severity: 'high',
      confidence: 92,
      bypassedControls: 0,
      evidence: `User ${req.authUser.email} (tenant ${req.authUser.tenantId}) attempted to access tenant ${requested}.`,
      containmentActions: ['Denied request with HTTP 403', 'Logged event on Loop 2 Identity Guard'],
    });
    res.status(403).json({ error: 'Cross-tenant access denied.' });
    return null;
  }
  return req.authUser.tenantId;
}

app.get('/api/tenant/dashboard', requireAuth, (req: AuthRequest, res) => {
  const tid = getScopedTenantId(req, res);
  if (!tid) return;
  const vault = getVault();
  const institution = vault.institutions.find((i) => i.id === tid);
  const students = vault.students.filter((s) => s.tenantId === tid);
  const staff = vault.staff.filter((s) => s.tenantId === tid);
  const admissions = vault.admissions.filter((a) => a.tenantId === tid);
  const attendance = vault.attendance.filter((a) => a.tenantId === tid);
  const fees = vault.fees.filter((f) => f.tenantId === tid);
  const exams = vault.exams.filter((e) => e.tenantId === tid);
  const timetables = vault.timetables.filter((t) => t.tenantId === tid);
  const assignments = vault.assignments.filter((a) => a.tenantId === tid);
  const notices = vault.notices.filter((n) => n.tenantId === tid);
  const library = vault.library.filter((l) => l.tenantId === tid);
  const transport = vault.transport.filter((t) => t.tenantId === tid);
  const payroll = vault.payroll.filter((p) => p.tenantId === tid);
  const inventory = vault.inventory.filter((i) => i.tenantId === tid);
  const hostel = vault.hostel.filter((h) => h.tenantId === tid);
  const documents = vault.documents.filter((d) => d.tenantId === tid);
  const academics = vault.academics.filter((a) => a.tenantId === tid);

  const leaves = vault.leaves.filter((l) => l.tenantId === tid);
  const discipline = vault.discipline.filter((d) => d.tenantId === tid);
  const correctionRequests = vault.correctionRequests.filter((c) => c.tenantId === tid);
  const teachers = vault.users
    .filter((u) => u.tenantId === tid && u.role === 'TEACHER' && u.active)
    .map((t) => ({ id: t.id, name: t.name, department: t.department, assignedClasses: t.assignedClasses || [], assignedSubjects: t.assignedSubjects || [] }));

  const isStudent = req.authUser!.role === 'STUDENT';
  const isParent = req.authUser!.role === 'PARENT';
  const scopedIds = new Set(
    isStudent && req.authUser!.studentId
      ? [req.authUser!.studentId]
      : isParent
      ? req.authUser!.linkedStudentIds ?? []
      : []
  );

  recordLoopInspection(1);

  if (isStudent || isParent) {
    res.json({
      institution,
      students: students.filter((s) => scopedIds.has(s.id)),
      attendance: attendance.filter((a) => a.entityType === 'student' && scopedIds.has(a.entityId)),
      exams: exams.filter((e) => scopedIds.has(e.studentId) && e.published),
      fees: fees.filter((f) => scopedIds.has(f.studentId)),
      timetables,
      assignments,
      notices,
      library,
      documents: documents.filter((d) =>
        students.some((s) => scopedIds.has(s.id) && s.name === d.entityName)
      ),
      correctionRequests: correctionRequests.filter((c) => scopedIds.has(c.studentId)),
      teachers,
      admissions: [],
      staff: [],
      leaves: [],
      discipline: [],
      academics,
      transport: [],
      payroll: [],
      inventory: [],
      hostel: [],
      conflicts: [],
    });
    return;
  }

  res.json({
    institution,
    students,
    staff,
    leaves,
    discipline,
    correctionRequests,
    teachers,
    admissions,
    attendance,
    academics,
    exams,
    fees,
    timetables,
    assignments,
    notices,
    library,
    transport,
    payroll,
    inventory,
    hostel,
    documents,
    conflicts: detectTimetableConflicts(timetables),
  });
});

app.post('/api/tenant/leaves', requirePermission('leaves:write'), (req: AuthRequest, res) => {
  const tid = getScopedTenantId(req, res);
  if (!tid) return;
  const schema = z.object({
    leaveType: z.enum(['sick', 'casual', 'annual', 'emergency']),
    fromDate: z.string().min(8).max(12),
    toDate: z.string().min(8).max(12),
    reason: z.string().min(4).max(400),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please complete all leave request fields.' });
    return;
  }
  const vault = getVault();
  const leave = {
    id: `lv-${crypto.randomUUID().slice(0, 8)}`,
    tenantId: tid,
    staffUserId: req.authUser!.id,
    staffName: req.authUser!.name,
    department: req.authUser!.department || 'General',
    ...parsed.data,
    status: 'pending' as const,
    createdAt: new Date().toISOString(),
  };
  vault.leaves.unshift(leave);
  saveVault();
  res.status(201).json(leave);
});

app.patch('/api/tenant/leaves/:id', requirePermission('leaves:approve'), (req: AuthRequest, res) => {
  const tid = getScopedTenantId(req, res);
  if (!tid) return;
  const schema = z.object({ status: z.enum(['approved', 'rejected']) });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid status.' });
    return;
  }
  const vault = getVault();
  const leave = vault.leaves.find((l) => l.id === req.params.id && (l.tenantId === tid || req.authUser!.role === 'HEAD_OFFICE_ADMIN'));
  if (!leave) {
    res.status(404).json({ error: 'Leave request not found.' });
    return;
  }
  leave.status = parsed.data.status;
  leave.reviewedBy = req.authUser!.name;
  saveVault();
  res.json(leave);
});

app.post('/api/tenant/discipline', requirePermission('discipline:write'), (req: AuthRequest, res) => {
  const tid = getScopedTenantId(req, res);
  if (!tid) return;
  const schema = z.object({
    studentId: z.string().min(1),
    studentName: z.string().min(1),
    classOrProgram: z.string().min(1),
    category: z.enum(['conduct', 'attendance', 'uniform', 'academic_integrity', 'commendation']),
    severity: z.enum(['positive', 'low', 'medium', 'high']),
    summary: z.string().min(4).max(400),
    actionTaken: z.string().min(2).max(300),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid incident/commendation fields.' });
    return;
  }
  const vault = getVault();
  const student = vault.students.find((s) => s.id === parsed.data.studentId && s.tenantId === tid);
  if (!student) {
    res.status(404).json({ error: 'Student does not belong to your institution.' });
    return;
  }
  const entry = {
    id: `dsc-${crypto.randomUUID().slice(0, 8)}`,
    tenantId: tid,
    ...parsed.data,
    studentName: student.name,
    classOrProgram: student.classOrProgram,
    reportedBy: req.authUser!.name,
    date: new Date().toISOString().slice(0, 10),
  };
  vault.discipline.unshift(entry);
  saveVault();
  res.status(201).json(entry);
});

app.post('/api/tenant/corrections', requirePermission('corrections:write'), (req: AuthRequest, res) => {
  const tid = getScopedTenantId(req, res);
  if (!tid) return;
  const schema = z.object({
    studentId: z.string().min(1),
    recordArea: z.enum(['profile', 'attendance', 'exam_result', 'fee_challan', 'document']),
    description: z.string().min(8).max(600),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please describe the requested correction clearly.' });
    return;
  }
  const user = req.authUser!;
  const allowedIds = new Set(user.role === 'STUDENT' && user.studentId ? [user.studentId] : user.linkedStudentIds ?? []);
  if (!allowedIds.has(parsed.data.studentId)) {
    res.status(403).json({ error: 'You may only submit correction requests for your own authorized record.' });
    return;
  }
  const vault = getVault();
  const student = vault.students.find((s) => s.id === parsed.data.studentId && s.tenantId === tid);
  if (!student) {
    res.status(404).json({ error: 'Student not found.' });
    return;
  }
  const record = {
    id: `cor-${crypto.randomUUID().slice(0, 8)}`,
    tenantId: tid,
    studentId: student.id,
    studentName: student.name,
    requestedByUserId: user.id,
    requestedByName: user.name,
    recordArea: parsed.data.recordArea,
    description: parsed.data.description,
    status: 'pending' as const,
    createdAt: new Date().toISOString(),
  };
  vault.correctionRequests.unshift(record);
  saveVault();
  res.status(201).json(record);
});

app.patch('/api/tenant/corrections/:id', requirePermission('corrections:resolve'), (req: AuthRequest, res) => {
  const tid = getScopedTenantId(req, res);
  if (!tid) return;
  const schema = z.object({
    status: z.enum(['under_review', 'resolved', 'rejected']),
    adminNote: z.string().max(300).optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid status update.' });
    return;
  }
  const vault = getVault();
  const item = vault.correctionRequests.find((c) => c.id === req.params.id && c.tenantId === tid);
  if (!item) {
    res.status(404).json({ error: 'Correction request not found.' });
    return;
  }
  item.status = parsed.data.status;
  if (parsed.data.adminNote) item.adminNote = parsed.data.adminNote;
  saveVault();
  res.json(item);
});

app.post('/api/tenant/students', requirePermission('students:write'), (req: AuthRequest, res) => {
  const tid = getScopedTenantId(req, res);
  if (!tid) return;
  const schema = z.object({
    name: z.string().min(2).max(100),
    gender: z.string().min(1).max(20),
    dob: z.string().min(4).max(20),
    classOrProgram: z.string().min(2).max(80),
    sectionOrSemester: z.string().min(1).max(50),
    guardianName: z.string().min(2).max(100),
    guardianPhone: z.string().min(5).max(40),
    email: z.string().email(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid student record fields.' });
    return;
  }
  const vault = getVault();
  const inst = vault.institutions.find((i) => i.id === tid);
  const seq = String(vault.students.filter((s) => s.tenantId === tid).length + 1).padStart(3, '0');
  const student = {
    id: `stu-${crypto.randomUUID().slice(0, 8)}`,
    tenantId: tid,
    admissionNo: `${inst?.code.slice(0, 3) || 'SYN'}-26-${seq}`,
    ...parsed.data,
    status: 'active' as const,
    enrollmentDate: new Date().toISOString().slice(0, 10),
  };
  vault.students.unshift(student);
  appendAuditLog({
    actor: req.authUser!.name,
    role: req.authUser!.role,
    tenantId: tid,
    action: 'STUDENT_CREATED',
    target: `${student.name} (${student.admissionNo})`,
    details: `Enrolled into ${student.classOrProgram}.`,
    severity: 'info',
  });
  saveVault();
  res.status(201).json(student);
});

app.post('/api/tenant/admissions', requirePermission('admissions:write'), (req: AuthRequest, res) => {
  const tid = getScopedTenantId(req, res);
  if (!tid) return;
  const schema = z.object({
    applicantName: z.string().min(2).max(100),
    guardianName: z.string().min(2).max(100),
    targetProgram: z.string().min(2).max(100),
    email: z.string().email(),
    phone: z.string().min(5).max(40),
    previousSchool: z.string().min(2).max(120),
    notes: z.string().max(400).optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid admission fields.' });
    return;
  }
  const vault = getVault();
  const record = {
    id: `adm-${crypto.randomUUID().slice(0, 8)}`,
    tenantId: tid,
    applicationNo: `ADM-${new Date().getFullYear()}-${Math.floor(200 + Math.random() * 799)}`,
    ...parsed.data,
    documents: ['Submitted Form'],
    status: 'pending' as const,
    notes: parsed.data.notes ?? '',
    submittedAt: new Date().toISOString(),
  };
  vault.admissions.unshift(record);
  saveVault();
  res.status(201).json(record);
});

app.patch('/api/tenant/admissions/:id', requirePermission('admissions:approve'), (req: AuthRequest, res) => {
  const tid = getScopedTenantId(req, res);
  if (!tid) return;
  const schema = z.object({ status: z.enum(['pending', 'under_review', 'approved', 'rejected']) });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid status.' });
    return;
  }
  const vault = getVault();
  const item = vault.admissions.find((a) => a.id === req.params.id && a.tenantId === tid);
  if (!item) {
    res.status(404).json({ error: 'Admission record not found.' });
    return;
  }
  item.status = parsed.data.status;
  saveVault();
  res.json(item);
});

app.post('/api/tenant/staff', requirePermission('staff:write'), (req: AuthRequest, res) => {
  const tid = getScopedTenantId(req, res);
  if (!tid) return;
  const schema = z.object({
    name: z.string().min(2).max(100),
    roleTitle: z.string().min(2).max(80),
    department: z.string().min(2).max(80),
    email: z.string().email(),
    phone: z.string().min(5).max(40),
    baseSalary: z.number().min(0).max(5_000_000),
    allowances: z.number().min(0).max(1_000_000),
    deductions: z.number().min(0).max(1_000_000),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid staff fields.' });
    return;
  }
  const vault = getVault();
  const record = {
    id: `stf-${crypto.randomUUID().slice(0, 8)}`,
    tenantId: tid,
    employeeNo: `EMP-${Math.floor(200 + Math.random() * 799)}`,
    ...parsed.data,
    joinDate: new Date().toISOString().slice(0, 10),
    leaveBalance: 14,
    status: 'active' as const,
  };
  vault.staff.unshift(record);
  saveVault();
  res.status(201).json(record);
});

app.post('/api/tenant/attendance', requirePermission('attendance:write'), (req: AuthRequest, res) => {
  const tid = getScopedTenantId(req, res);
  if (!tid) return;
  const schema = z.object({
    date: z.string().min(8).max(12),
    entityType: z.enum(['student', 'staff']),
    entityId: z.string().min(1),
    entityName: z.string().min(1),
    classOrDept: z.string().min(1),
    status: z.enum(['present', 'absent', 'late', 'excused']),
    remarks: z.string().max(200).optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid attendance fields.' });
    return;
  }
  const vault = getVault();
  const entityExists =
    parsed.data.entityType === 'student'
      ? vault.students.some((s) => s.id === parsed.data.entityId && s.tenantId === tid)
      : vault.staff.some((s) => s.id === parsed.data.entityId && s.tenantId === tid);
  if (!entityExists) {
    res.status(404).json({ error: 'Referenced student or staff member was not found in your institution.' });
    return;
  }
  const entry = {
    id: `att-${crypto.randomUUID().slice(0, 8)}`,
    tenantId: tid,
    ...parsed.data,
    markedBy: req.authUser!.name,
  };
  vault.attendance.unshift(entry);
  saveVault();
  res.status(201).json(entry);
});

app.post('/api/tenant/exams', requirePermission('exams:write'), (req: AuthRequest, res) => {
  const tid = getScopedTenantId(req, res);
  if (!tid) return;
  const schema = z.object({
    examTitle: z.string().min(2).max(100),
    term: z.string().min(1).max(40),
    subject: z.string().min(1).max(80),
    studentId: z.string().min(1),
    studentName: z.string().min(1),
    classOrProgram: z.string().min(1),
    score: z.number().min(0),
    maxScore: z.number().min(1),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid exam mark fields.' });
    return;
  }
  if (parsed.data.score > parsed.data.maxScore) {
    res.status(400).json({ error: 'Score cannot exceed maximum marks.' });
    return;
  }
  const vault = getVault();
  const student = vault.students.find((s) => s.id === parsed.data.studentId && s.tenantId === tid);
  if (!student) {
    res.status(404).json({ error: 'Student not found in your institution.' });
    return;
  }
  const { grade, gpaPoint } = calculateGradeAndGpa(parsed.data.score, parsed.data.maxScore);
  const rec = {
    id: `exm-${crypto.randomUUID().slice(0, 8)}`,
    tenantId: tid,
    ...parsed.data,
    studentName: student.name,
    classOrProgram: student.classOrProgram,
    grade,
    gpaPoint,
    published: false,
    date: new Date().toISOString().slice(0, 10),
  };
  vault.exams.unshift(rec);
  saveVault();
  res.status(201).json(rec);
});

app.patch('/api/tenant/exams/:id/publish', requirePermission('exams:publish'), (req: AuthRequest, res) => {
  const tid = getScopedTenantId(req, res);
  if (!tid) return;
  const vault = getVault();
  const rec = vault.exams.find((e) => e.id === req.params.id && e.tenantId === tid);
  if (!rec) {
    res.status(404).json({ error: 'Exam record not found.' });
    return;
  }
  rec.published = true;
  saveVault();
  res.json(rec);
});

app.post('/api/tenant/fees', requirePermission('fees:write'), (req: AuthRequest, res) => {
  const tid = getScopedTenantId(req, res);
  if (!tid) return;
  const schema = z.object({
    studentId: z.string().min(1),
    studentName: z.string().min(1),
    category: z.string().min(2).max(80),
    term: z.string().min(2).max(40),
    amount: z.number().min(1).max(10_000_000),
    discount: z.number().min(0).max(10_000_000).default(0),
    dueDate: z.string().min(8).max(12),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid fee challan fields.' });
    return;
  }
  const vault = getVault();
  const student = vault.students.find((s) => s.id === parsed.data.studentId && s.tenantId === tid);
  if (!student) {
    res.status(404).json({ error: 'Student not found in your institution.' });
    return;
  }
  const challan = {
    id: `fee-${crypto.randomUUID().slice(0, 8)}`,
    tenantId: tid,
    challanNo: `CH-26-${Math.floor(1100 + Math.random() * 8800)}`,
    ...parsed.data,
    studentName: student.name,
    paidAmount: 0,
    status: 'unpaid' as const,
    paymentHistory: [],
  };
  vault.fees.unshift(challan);
  appendAuditLog({
    actor: req.authUser!.name,
    role: req.authUser!.role,
    tenantId: tid,
    action: 'FEE_CHALLAN_CREATED',
    target: `${challan.challanNo} (${student.name})`,
    details: `Amount ${challan.amount}, discount ${challan.discount}, due ${challan.dueDate}.`,
    severity: 'info',
  });
  saveVault();
  res.status(201).json(challan);
});

app.post('/api/tenant/fees/:id/pay', requirePermission('fees:write'), (req: AuthRequest, res) => {
  const tid = getScopedTenantId(req, res);
  if (!tid) return;
  const schema = z.object({
    amount: z.number().min(1),
    method: z.string().min(2).max(40).optional(),
    note: z.string().max(200).optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Enter a valid payment amount.' });
    return;
  }
  const vault = getVault();
  const challan = vault.fees.find((f) => f.id === req.params.id && f.tenantId === tid);
  if (!challan) {
    res.status(404).json({ error: 'Challan not found.' });
    return;
  }
  const net = Math.max(0, challan.amount - challan.discount + (challan.lateFee ?? 0));
  const remaining = Math.max(0, net - challan.paidAmount);
  const applied = Math.min(remaining, parsed.data.amount);
  if (applied <= 0) {
    res.status(400).json({ error: 'This challan is already paid in full.' });
    return;
  }
  const receiptNo = `RCP-${Math.floor(10000 + Math.random() * 89999)}`;
  const paidAt = new Date().toISOString();
  challan.paidAmount += applied;
  const balance = calculateFeeBalance({ amount: challan.amount + (challan.lateFee ?? 0), discount: challan.discount, paidAmount: challan.paidAmount });
  challan.status = balance === 0 ? 'paid' : 'partial';
  challan.receiptNo = receiptNo;
  challan.paidAt = paidAt.slice(0, 10);
  if (!Array.isArray(challan.paymentHistory)) challan.paymentHistory = [];
  challan.paymentHistory.unshift({
    id: `pmt-${crypto.randomUUID().slice(0, 8)}`,
    amount: applied,
    method: parsed.data.method || 'Recorded Payment',
    receiptNo,
    recordedBy: req.authUser!.name,
    paidAt,
    note: parsed.data.note,
  });
  appendAuditLog({
    actor: req.authUser!.name,
    role: req.authUser!.role,
    tenantId: tid,
    action: 'FEE_PAYMENT_RECORDED',
    target: `${challan.challanNo} (${receiptNo})`,
    details: `Recorded ${applied} payment for ${challan.studentName}. Remaining balance: ${balance}.`,
    severity: 'info',
  });
  saveVault();
  res.json(challan);
});

app.post('/api/tenant/notices', requirePermission('communication:write'), (req: AuthRequest, res) => {
  const tid = getScopedTenantId(req, res);
  if (!tid) return;
  const schema = z.object({
    title: z.string().min(3).max(120),
    category: z.enum(['announcement', 'reminder', 'academic', 'finance', 'urgent']),
    audience: z.enum(['all', 'students', 'parents', 'staff']),
    body: z.string().min(5).max(1500),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid notice content.' });
    return;
  }
  const vault = getVault();
  const notice = {
    id: `not-${crypto.randomUUID().slice(0, 8)}`,
    tenantId: tid,
    ...parsed.data,
    postedBy: req.authUser!.name,
    postedAt: new Date().toISOString(),
  };
  vault.notices.unshift(notice);
  saveVault();
  res.status(201).json(notice);
});

app.post('/api/tenant/payroll/generate', requirePermission('payroll:write'), (req: AuthRequest, res) => {
  const tid = getScopedTenantId(req, res);
  if (!tid) return;
  const month = String(req.body?.month || new Date().toLocaleDateString('en-US', { month: 'long', year: 'numeric' })).trim().slice(0, 30);
  const vault = getVault();
  const staff = vault.staff.filter((s) => s.tenantId === tid && s.status === 'active');
  const existingKeys = new Set(
    vault.payroll.filter((p) => p.tenantId === tid && p.month.toLowerCase() === month.toLowerCase()).map((p) => p.staffId)
  );
  const created = staff
    .filter((s) => !existingKeys.has(s.id))
    .map((s) => {
      const rec = {
        id: `pay-${crypto.randomUUID().slice(0, 8)}`,
        tenantId: tid,
        staffId: s.id,
        staffName: s.name,
        month,
        baseSalary: s.baseSalary,
        allowances: s.allowances,
        deductions: s.deductions,
        netSalary: calculatePayrollNet(s.baseSalary, s.allowances, s.deductions),
        status: 'processed' as const,
      };
      vault.payroll.unshift(rec);
      return rec;
    });
  if (created.length > 0) {
    appendAuditLog({
      actor: req.authUser!.name,
      role: req.authUser!.role,
      tenantId: tid,
      action: 'PAYROLL_GENERATED',
      target: month,
      details: `Generated payroll for ${created.length} active staff member(s).`,
      severity: 'info',
    });
    saveVault();
  }
  res.status(201).json({ count: created.length, skippedDuplicates: existingKeys.size, records: created });
});

app.post('/api/tenant/library', requirePermission('library:write'), (req: AuthRequest, res) => {
  const tid = getScopedTenantId(req, res);
  if (!tid) return;
  const schema = z.object({
    isbn: z.string().min(4).max(40),
    title: z.string().min(2).max(120),
    author: z.string().min(2).max(100),
    category: z.string().min(2).max(60),
    copiesTotal: z.number().int().min(1).max(500),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid book details.' });
    return;
  }
  const vault = getVault();
  const book = {
    id: `lib-${crypto.randomUUID().slice(0, 8)}`,
    tenantId: tid,
    ...parsed.data,
    copiesAvailable: parsed.data.copiesTotal,
    status: 'available' as const,
  };
  vault.library.unshift(book);
  saveVault();
  res.status(201).json(book);
});

app.post('/api/tenant/assignments', requirePermission('assignments:write'), (req: AuthRequest, res) => {
  const tid = getScopedTenantId(req, res);
  if (!tid) return;
  const schema = z.object({
    title: z.string().min(3).max(120),
    subject: z.string().min(2).max(80),
    classOrProgram: z.string().min(2).max(80),
    dueDate: z.string().min(8).max(12),
    instructions: z.string().min(5).max(1000),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid assignment fields.' });
    return;
  }
  const vault = getVault();
  const item = {
    id: `asg-${crypto.randomUUID().slice(0, 8)}`,
    tenantId: tid,
    ...parsed.data,
    teacher: req.authUser!.name,
    submissionsCount: 0,
    totalStudents: 25,
    status: 'open' as const,
  };
  vault.assignments.unshift(item);
  saveVault();
  res.status(201).json(item);
});

app.post('/api/tenant/timetables', requirePermission('timetables:write'), (req: AuthRequest, res) => {
  const tid = getScopedTenantId(req, res);
  if (!tid) return;
  const schema = z.object({
    day: z.enum(['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']),
    period: z.string().min(3).max(30),
    classOrProgram: z.string().min(2).max(80),
    subject: z.string().min(2).max(80),
    teacher: z.string().min(2).max(80),
    room: z.string().min(1).max(40),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid timetable entry.' });
    return;
  }
  const vault = getVault();
  const entry = { id: `tt-${crypto.randomUUID().slice(0, 8)}`, tenantId: tid, ...parsed.data };
  vault.timetables.push(entry);
  const conflicts = detectTimetableConflicts(vault.timetables.filter((t) => t.tenantId === tid));
  saveVault();
  res.status(201).json({ entry, conflicts });
});

app.patch('/api/tenant/settings', requirePermission('settings:manage'), (req: AuthRequest, res) => {
  const tid = getScopedTenantId(req, res);
  if (!tid) return;
  const schema = z.object({
    name: z.string().min(3).max(120).optional(),
    primaryColor: z.string().regex(/^#[0-9A-Fa-f]{6}$/).optional(),
    academicYear: z.string().min(4).max(30).optional(),
    enabledModules: z.array(z.string()).min(1).optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid settings update.' });
    return;
  }
  const vault = getVault();
  const inst = vault.institutions.find((i) => i.id === tid);
  if (!inst) {
    res.status(404).json({ error: 'Institution not found.' });
    return;
  }
  if (parsed.data.name) inst.name = parsed.data.name;
  if (parsed.data.primaryColor) inst.primaryColor = parsed.data.primaryColor;
  if (parsed.data.academicYear) inst.academicYear = parsed.data.academicYear;
  if (parsed.data.enabledModules) {
    const valid = new Set(ALL_MODULES.map((m) => m.key));
    inst.enabledModules = parsed.data.enabledModules.filter((m): m is ModuleKey => valid.has(m as ModuleKey));
  }
  saveVault();
  res.json(inst);
});

app.patch('/api/tenant/students/:id', requirePermission('students:write'), (req: AuthRequest, res) => {
  const tid = getScopedTenantId(req, res);
  if (!tid) return;
  const schema = z.object({
    name: z.string().min(2).max(100).optional(),
    classOrProgram: z.string().min(1).max(80).optional(),
    sectionOrSemester: z.string().min(1).max(50).optional(),
    guardianName: z.string().min(2).max(100).optional(),
    guardianPhone: z.string().min(5).max(40).optional(),
    email: z.string().email().optional(),
    status: z.enum(['active', 'transferred', 'graduated', 'suspended']).optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid student update fields.' });
    return;
  }
  const vault = getVault();
  const stu = vault.students.find((s) => s.id === req.params.id && s.tenantId === tid);
  if (!stu) {
    res.status(404).json({ error: 'Student not found.' });
    return;
  }
  Object.assign(stu, parsed.data);
  appendAuditLog({
    actor: req.authUser!.name,
    role: req.authUser!.role,
    tenantId: tid,
    action: 'STUDENT_UPDATED',
    target: `${stu.name} (${stu.admissionNo})`,
    details: `Updated fields: ${Object.keys(parsed.data).join(', ')}.`,
    severity: 'info',
  });
  saveVault();
  res.json(stu);
});

app.delete('/api/tenant/students/:id', requirePermission('students:delete'), (req: AuthRequest, res) => {
  const tid = getScopedTenantId(req, res);
  if (!tid) return;
  const vault = getVault();
  const idx = vault.students.findIndex((s) => s.id === req.params.id && s.tenantId === tid);
  if (idx === -1) {
    res.status(404).json({ error: 'Student not found.' });
    return;
  }
  const [removed] = vault.students.splice(idx, 1);
  appendAuditLog({
    actor: req.authUser!.name,
    role: req.authUser!.role,
    tenantId: tid,
    action: 'STUDENT_DELETED',
    target: `${removed.name} (${removed.admissionNo})`,
    details: 'Authorized removal from institution directory.',
    severity: 'warning',
  });
  saveVault();
  res.json({ ok: true, id: removed.id });
});

app.patch('/api/tenant/staff/:id', requirePermission('staff:write'), (req: AuthRequest, res) => {
  const tid = getScopedTenantId(req, res);
  if (!tid) return;
  const schema = z.object({
    name: z.string().min(2).max(100).optional(),
    roleTitle: z.string().min(2).max(80).optional(),
    department: z.string().min(2).max(80).optional(),
    phone: z.string().min(5).max(40).optional(),
    baseSalary: z.number().min(0).max(5_000_000).optional(),
    allowances: z.number().min(0).max(1_000_000).optional(),
    deductions: z.number().min(0).max(1_000_000).optional(),
    status: z.enum(['active', 'on_leave', 'resigned']).optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid staff update fields.' });
    return;
  }
  const vault = getVault();
  const member = vault.staff.find((s) => s.id === req.params.id && s.tenantId === tid);
  if (!member) {
    res.status(404).json({ error: 'Staff record not found.' });
    return;
  }
  Object.assign(member, parsed.data);
  appendAuditLog({
    actor: req.authUser!.name,
    role: req.authUser!.role,
    tenantId: tid,
    action: 'STAFF_UPDATED',
    target: `${member.name} (${member.employeeNo})`,
    details: `Updated fields: ${Object.keys(parsed.data).join(', ')}.`,
    severity: 'info',
  });
  saveVault();
  res.json(member);
});

app.delete('/api/tenant/staff/:id', requirePermission('staff:write'), (req: AuthRequest, res) => {
  const tid = getScopedTenantId(req, res);
  if (!tid) return;
  const vault = getVault();
  const idx = vault.staff.findIndex((s) => s.id === req.params.id && s.tenantId === tid);
  if (idx === -1) {
    res.status(404).json({ error: 'Staff record not found.' });
    return;
  }
  const [removed] = vault.staff.splice(idx, 1);
  appendAuditLog({
    actor: req.authUser!.name,
    role: req.authUser!.role,
    tenantId: tid,
    action: 'STAFF_DELETED',
    target: `${removed.name} (${removed.employeeNo})`,
    details: 'Authorized removal from staff directory.',
    severity: 'warning',
  });
  saveVault();
  res.json({ ok: true, id: removed.id });
});

app.delete('/api/tenant/exams/:id', requirePermission('exams:write'), (req: AuthRequest, res) => {
  const tid = getScopedTenantId(req, res);
  if (!tid) return;
  const vault = getVault();
  const idx = vault.exams.findIndex((e) => e.id === req.params.id && e.tenantId === tid);
  if (idx === -1) {
    res.status(404).json({ error: 'Exam record not found.' });
    return;
  }
  vault.exams.splice(idx, 1);
  saveVault();
  res.json({ ok: true, id: req.params.id });
});

app.delete('/api/tenant/notices/:id', requirePermission('communication:write'), (req: AuthRequest, res) => {
  const tid = getScopedTenantId(req, res);
  if (!tid) return;
  const vault = getVault();
  const idx = vault.notices.findIndex((n) => n.id === req.params.id && n.tenantId === tid);
  if (idx === -1) {
    res.status(404).json({ error: 'Notice not found.' });
    return;
  }
  vault.notices.splice(idx, 1);
  saveVault();
  res.json({ ok: true, id: req.params.id });
});

app.delete('/api/tenant/timetables/:id', requirePermission('timetables:write'), (req: AuthRequest, res) => {
  const tid = getScopedTenantId(req, res);
  if (!tid) return;
  const vault = getVault();
  const idx = vault.timetables.findIndex((t) => t.id === req.params.id && t.tenantId === tid);
  if (idx === -1) {
    res.status(404).json({ error: 'Timetable entry not found.' });
    return;
  }
  vault.timetables.splice(idx, 1);
  saveVault();
  res.json({ ok: true, id: req.params.id });
});

app.delete('/api/tenant/library/:id', requirePermission('library:write'), (req: AuthRequest, res) => {
  const tid = getScopedTenantId(req, res);
  if (!tid) return;
  const vault = getVault();
  const idx = vault.library.findIndex((b) => b.id === req.params.id && b.tenantId === tid);
  if (idx === -1) {
    res.status(404).json({ error: 'Library book not found.' });
    return;
  }
  vault.library.splice(idx, 1);
  saveVault();
  res.json({ ok: true, id: req.params.id });
});

app.get('/api/tenant/export/:entity', requirePermission('reports:export'), (req: AuthRequest, res) => {
  const tid = getScopedTenantId(req, res);
  if (!tid) return;
  const vault = getVault();
  const entity = String(req.params.entity || '').toLowerCase();
  let rows: string[][] = [];

  if (entity === 'students') {
    rows = [
      ['Admission No', 'Name', 'Class/Program', 'Section/Semester', 'Guardian', 'Phone', 'Email', 'Status', 'Enrollment Date'],
      ...vault.students
        .filter((s) => s.tenantId === tid)
        .map((s) => [s.admissionNo, s.name, s.classOrProgram, s.sectionOrSemester, s.guardianName, s.guardianPhone, s.email, s.status, s.enrollmentDate]),
    ];
  } else if (entity === 'staff') {
    rows = [
      ['Employee No', 'Name', 'Role', 'Department', 'Email', 'Phone', 'Join Date', 'Base Salary', 'Status'],
      ...vault.staff
        .filter((s) => s.tenantId === tid)
        .map((s) => [s.employeeNo, s.name, s.roleTitle, s.department, s.email, s.phone, s.joinDate, String(s.baseSalary), s.status]),
    ];
  } else if (entity === 'attendance') {
    rows = [
      ['Date', 'Type', 'Name', 'Class/Dept', 'Status', 'Marked By', 'Remarks'],
      ...vault.attendance
        .filter((a) => a.tenantId === tid)
        .map((a) => [a.date, a.entityType, a.entityName, a.classOrDept, a.status, a.markedBy, a.remarks ?? '']),
    ];
  } else if (entity === 'fees') {
    rows = [
      ['Challan No', 'Student', 'Category', 'Term', 'Amount', 'Discount', 'Paid', 'Balance', 'Due Date', 'Status', 'Receipt No'],
      ...vault.fees
        .filter((f) => f.tenantId === tid)
        .map((f) => [
          f.challanNo,
          f.studentName,
          f.category,
          f.term,
          String(f.amount),
          String(f.discount),
          String(f.paidAmount),
          String(calculateFeeBalance(f)),
          f.dueDate,
          f.status,
          f.receiptNo ?? '',
        ]),
    ];
  } else if (entity === 'exams') {
    rows = [
      ['Exam Title', 'Term', 'Subject', 'Student', 'Class/Program', 'Score', 'Max Score', 'Grade', 'GPA', 'Published', 'Date'],
      ...vault.exams
        .filter((e) => e.tenantId === tid)
        .map((e) => [e.examTitle, e.term, e.subject, e.studentName, e.classOrProgram, String(e.score), String(e.maxScore), e.grade, String(e.gpaPoint), String(e.published), e.date]),
    ];
  } else {
    res.status(400).json({ error: 'Unsupported export entity.' });
    return;
  }

  const csv = rows.map((row) => row.map(escapeCsvCell).join(',')).join('\r\n');
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="synvora-${entity}-export.csv"`);
  res.send(csv);
});

/* =========================== SUPPORT CENTER & OFFICE =========================== */

app.get('/api/support/tickets', (req: AuthRequest, res) => {
  const vault = getVault();
  // Private Support Office returns internal notes
  if (req.authUser && hasPermission(req.authUser.role, 'support:office') && req.query.scope === 'office') {
    res.json({ tickets: vault.supportTickets });
    return;
  }
  // Customer view: strictly scoped to caller tenant or ticket number lookup, NEVER internal notes!
  const ticketNo = typeof req.query.ticketNo === 'string' ? req.query.ticketNo.trim().toUpperCase() : '';
  if (ticketNo) {
    const found = vault.supportTickets.find((t) => t.ticketNo.toUpperCase() === ticketNo);
    res.json({ tickets: found ? [maskTicketForCustomer(found)] : [] });
    return;
  }
  if (req.authUser?.tenantId) {
    res.json({
      tickets: vault.supportTickets
        .filter((t) => t.tenantId === req.authUser!.tenantId)
        .map(maskTicketForCustomer),
    });
    return;
  }
  res.json({ tickets: [] });
});

app.post('/api/support/tickets', (req: AuthRequest, res) => {
  const schema = z.object({
    submittedBy: z.string().min(2).max(100),
    submittedEmail: z.string().email(),
    institutionName: z.string().min(2).max(120).optional(),
    category: z.enum(['technical', 'billing', 'onboarding', 'security', 'module', 'general']),
    priority: z.enum(['low', 'normal', 'high', 'urgent']).default('normal'),
    subject: z.string().min(4).max(140),
    description: z.string().min(10).max(2000),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please complete all ticket fields.' });
    return;
  }
  const vault = getVault();
  const ticketNo = `SYN-TKT-${1040 + vault.supportTickets.length + 1}`;
  const now = new Date().toISOString();
  const ticket: SupportTicket = {
    id: `tkt-${crypto.randomUUID().slice(0, 8)}`,
    ticketNo,
    tenantId: req.authUser?.tenantId ?? null,
    institutionName: parsed.data.institutionName || req.authUser?.institutionName || 'Public Inquiry',
    submittedBy: parsed.data.submittedBy,
    submittedEmail: parsed.data.submittedEmail,
    category: parsed.data.category,
    priority: parsed.data.priority,
    subject: parsed.data.subject,
    description: parsed.data.description,
    status: 'open',
    messages: [
      {
        id: `m-${crypto.randomUUID().slice(0, 8)}`,
        authorName: parsed.data.submittedBy,
        authorRole: req.authUser?.role ?? 'CUSTOMER',
        body: parsed.data.description,
        internal: false,
        createdAt: now,
      },
    ],
    createdAt: now,
    updatedAt: now,
  };
  vault.supportTickets.unshift(ticket);
  saveVault();
  res.status(201).json({ ticket: maskTicketForCustomer(ticket) });
});

app.post('/api/support/tickets/:id/reply', requirePermission('support:office'), (req: AuthRequest, res) => {
  const schema = z.object({
    body: z.string().min(2).max(2000),
    internal: z.boolean().default(false),
    status: z.enum(['open', 'in_progress', 'escalated', 'resolved', 'closed']).optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Reply content is required.' });
    return;
  }
  const vault = getVault();
  const ticket = vault.supportTickets.find((t) => t.id === req.params.id);
  if (!ticket) {
    res.status(404).json({ error: 'Ticket not found.' });
    return;
  }
  const now = new Date().toISOString();
  ticket.messages.push({
    id: `m-${crypto.randomUUID().slice(0, 8)}`,
    authorName: req.authUser!.name,
    authorRole: req.authUser!.role,
    body: parsed.data.body,
    internal: parsed.data.internal,
    createdAt: now,
  });
  if (parsed.data.status) ticket.status = parsed.data.status;
  ticket.assignedTo = req.authUser!.name;
  ticket.updatedAt = now;
  saveVault();
  res.json({ ticket });
});

app.post('/api/support/tickets/:id/close', (req: AuthRequest, res) => {
  const vault = getVault();
  const ticket = vault.supportTickets.find((t) => t.id === req.params.id);
  if (!ticket) {
    res.status(404).json({ error: 'Ticket not found.' });
    return;
  }
  const allowed =
    (req.authUser && hasPermission(req.authUser.role, 'support:office')) ||
    (req.authUser?.tenantId && ticket.tenantId === req.authUser.tenantId);
  if (!allowed) {
    res.status(403).json({ error: 'Not authorized to close this ticket.' });
    return;
  }
  ticket.status = 'closed';
  ticket.updatedAt = new Date().toISOString();
  saveVault();
  res.json({ ticket: maskTicketForCustomer(ticket) });
});

/* =========================== PRIVATE PLATFORM OWNER ROUTES =========================== */

app.get('/api/owner/overview', requireOwner, (_req, res) => {
  const vault = getVault();
  const vStatus = getVaultStatus();
  const security = getSevenCircleOverview();
  const activeInsts = vault.institutions.filter((i) => i.status === 'active');
  const suspendedInsts = vault.institutions.filter((i) => i.status === 'suspended');
  const pendingInsts = vault.institutions.filter((i) => i.status === 'pending');
  const estimatedMRR = activeInsts.reduce((s, i) => s + (i.monthlySubscriptionFee ?? 0), 0);
  const nowMs = Date.now();
  const expiringSoon = vault.institutions.filter((i) => {
    if (!i.subscriptionExpiresAt) return false;
    const diffDays = (new Date(i.subscriptionExpiresAt).getTime() - nowMs) / 86_400_000;
    return diffDays >= 0 && diffDays <= 14;
  }).length;
  const emailCfg = getEmailProviderConfig();
  const googleCfg = getGoogleAuthConfig();

  res.json({
    vault: vStatus,
    organizations: vault.organizations,
    institutions: vault.institutions,
    subscriptionPlans: vault.subscriptionPlans ?? [],
    stats: {
      totalOrganizations: vault.organizations.length,
      totalInstitutions: vault.institutions.length,
      activeInstitutions: activeInsts.length,
      suspendedInstitutions: suspendedInsts.length,
      pendingRegistrations: pendingInsts.length,
      expiringSubscriptions: expiringSoon,
      estimatedMRR,
      totalUsers: vault.users.length,
      activeUsers: vault.users.filter((u) => u.active).length,
      verifiedUsers: vault.users.filter((u) => u.emailVerified !== false).length,
      totalStudents: vault.students.length,
      totalStaff: vault.staff.length,
      activePasskeys: vault.passkeys.filter((p) => !p.revoked).length,
      activeSessions: vault.sessions.filter((s) => !s.revoked).length,
      unresolvedTickets: vault.supportTickets.filter((t) => !['resolved', 'closed'].includes(t.status)).length,
      pendingResets: vault.passwordResets.filter((r) => r.status === 'pending').length,
      totalRequests: security.totalRequests,
      totalBlocked: security.totalBlocked,
      activeIncidents: security.activeIncidentCount,
      criticalIncidents: security.criticalIncidentCount,
      demoDataPresent: vStatus.demoDataPresent,
    },
    aiConfigured: Boolean(process.env.GEMINI_API_KEY),
    googleAuthConfigured: googleCfg.configured,
    emailProviderConfigured: emailCfg.configured,
    platformConfig: vault.meta.platformConfig,
    auditLogs: vault.auditLogs.slice(0, 120),
    emailLogs: (vault.emailLogs ?? []).slice(0, 80),
    backups: vault.backups,
    passwordResets: vault.passwordResets.slice(0, 20),
    sessions: vault.sessions.map((s) => ({
      id: s.id,
      userId: s.userId,
      name: s.name,
      role: s.role,
      userAgent: s.userAgent,
      ip: s.ip,
      createdAt: s.createdAt,
      lastActiveAt: s.lastActiveAt,
      expiresAt: s.expiresAt,
      revoked: s.revoked,
    })),
    supportTickets: vault.supportTickets,
    security,
  });
});

app.get('/api/owner/users', requireOwner, (_req, res) => {
  const vault = getVault();
  const instMap = new Map(vault.institutions.map((i) => [i.id, i.name]));
  const safeUsers = vault.users.map((u) => ({
    id: u.id,
    name: u.name,
    email: u.email,
    role: u.role,
    tenantId: u.tenantId,
    institutionName: u.tenantId ? instMap.get(u.tenantId) ?? 'Removed Institution' : 'Platform',
    authProvider: u.authProvider ?? 'password',
    emailVerified: u.emailVerified ?? true,
    active: u.active,
    createdAt: u.createdAt,
    lastLoginAt: u.lastLoginAt,
    department: u.department,
  }));
  res.json({ users: safeUsers });
});

app.patch('/api/owner/users/:id/status', requireOwner, (req: AuthRequest, res) => {
  const schema = z.object({
    active: z.boolean(),
    reason: z.string().max(300).optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid account status update.' });
    return;
  }
  const vault = getVault();
  const user = vault.users.find((u) => u.id === req.params.id);
  if (!user) {
    res.status(404).json({ error: 'User account not found.' });
    return;
  }
  if (user.role === 'PLATFORM_OWNER') {
    res.status(403).json({ error: 'Platform Owner account status cannot be modified here.' });
    return;
  }
  user.active = parsed.data.active;
  if (!parsed.data.active) {
    for (const s of vault.sessions) {
      if (s.userId === user.id) s.revoked = true;
    }
  }
  appendAuditLog({
    actor: req.authUser!.name,
    role: 'PLATFORM_OWNER',
    tenantId: user.tenantId,
    action: parsed.data.active ? 'USER_REACTIVATED' : 'USER_SUSPENDED',
    target: `${user.name} (${user.email})`,
    details: parsed.data.reason || (parsed.data.active ? 'Account reactivated by owner.' : 'Account suspended and active sessions revoked.'),
    severity: parsed.data.active ? 'info' : 'warning',
  });
  saveVault();
  res.json({ ok: true, id: user.id, active: user.active });
});

app.get('/api/owner/subscriptions', requireOwner, (_req, res) => {
  const vault = getVault();
  const records = vault.institutions.map((inst) => ({
    id: inst.id,
    name: inst.name,
    code: inst.code,
    status: inst.status,
    planId: inst.subscriptionPlan ?? 'starter',
    subscriptionStatus: inst.subscriptionStatus ?? 'trial',
    billingPeriod: inst.subscriptionBillingPeriod ?? 'monthly',
    monthlyPrice: inst.monthlySubscriptionFee ?? 0,
    startDate: inst.subscriptionStartDate ?? inst.createdAt,
    expiresAt: inst.subscriptionExpiresAt,
    graceEndsAt: inst.graceEndsAt,
    history: inst.subscriptionHistory ?? [],
  }));
  const activeMRR = records
    .filter((r) => r.status === 'active' && (r.subscriptionStatus === 'active' || r.subscriptionStatus === 'grace'))
    .reduce((sum, r) => sum + r.monthlyPrice, 0);
  res.json({
    plans: vault.subscriptionPlans ?? [],
    subscriptions: records,
    summary: {
      totalMRR: activeMRR,
      activeCount: records.filter((r) => r.subscriptionStatus === 'active').length,
      trialCount: records.filter((r) => r.subscriptionStatus === 'trial').length,
      pastDueCount: records.filter((r) => r.subscriptionStatus === 'past_due' || r.subscriptionStatus === 'grace').length,
      cancelledCount: records.filter((r) => r.subscriptionStatus === 'cancelled' || r.subscriptionStatus === 'expired').length,
    },
  });
});

app.patch('/api/owner/institutions/:id/subscription', requireOwner, (req: AuthRequest, res) => {
  const schema = z.object({
    planId: z.enum(['starter', 'growth', 'enterprise', 'custom']),
    subscriptionStatus: z.enum(['trial', 'active', 'grace', 'past_due', 'cancelled', 'expired']),
    billingPeriod: z.enum(['monthly', 'annual']).optional(),
    monthlyPrice: z.number().min(0).max(1_000_000),
    expiresAt: z.string().optional(),
    note: z.string().max(300).optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid subscription update.' });
    return;
  }
  const vault = getVault();
  const inst = vault.institutions.find((i) => i.id === req.params.id);
  if (!inst) {
    res.status(404).json({ error: 'Institution not found.' });
    return;
  }
  const now = new Date().toISOString();
  inst.subscriptionPlan = parsed.data.planId;
  inst.subscriptionStatus = parsed.data.subscriptionStatus;
  inst.subscriptionBillingPeriod = parsed.data.billingPeriod ?? inst.subscriptionBillingPeriod ?? 'monthly';
  inst.monthlySubscriptionFee = parsed.data.monthlyPrice;
  if (!inst.subscriptionStartDate) inst.subscriptionStartDate = now;
  if (parsed.data.expiresAt) inst.subscriptionExpiresAt = parsed.data.expiresAt;
  if (!Array.isArray(inst.subscriptionHistory)) inst.subscriptionHistory = [];
  inst.subscriptionHistory.unshift({
    id: `sub-${crypto.randomUUID().slice(0, 8)}`,
    planId: parsed.data.planId,
    status: parsed.data.subscriptionStatus,
    monthlyPrice: parsed.data.monthlyPrice,
    changedBy: req.authUser!.name,
    note: parsed.data.note || `Updated plan to ${parsed.data.planId} (${parsed.data.subscriptionStatus}).`,
    changedAt: now,
  });
  appendAuditLog({
    actor: req.authUser!.name,
    role: 'PLATFORM_OWNER',
    tenantId: inst.id,
    action: 'SUBSCRIPTION_UPDATED',
    target: inst.name,
    details: `Plan=${parsed.data.planId}, Status=${parsed.data.subscriptionStatus}, Price=${parsed.data.monthlyPrice}.`,
    severity: 'info',
  });
  saveVault();
  res.json({ ok: true, institution: inst });
});

app.get('/api/owner/system-health', requireOwner, (_req, res) => {
  const checkedAt = new Date().toISOString();
  const vStatus = getVaultStatus();
  const mem = process.memoryUsage();
  const googleCfg = getGoogleAuthConfig();
  const emailCfg = getEmailProviderConfig();
  const aiConfigured = Boolean((process.env.GEMINI_API_KEY ?? '').trim());
  const encrypted = vStatus.encryptionAtRest.includes('AES-256-GCM active');

  const services = [
    {
      id: 'api-server',
      name: 'Backend API Server',
      category: 'core' as const,
      status: 'operational' as const,
      summary: `Responding normally (uptime ${Math.floor(process.uptime())}s).`,
      checkedAt,
    },
    {
      id: 'core-vault',
      name: 'Core Data Vault Storage',
      category: 'database' as const,
      status: vStatus.integrityVerified ? ('operational' as const) : ('degraded' as const),
      summary: vStatus.integrityVerified
        ? `SHA-256 integrity verified (${Math.round(vStatus.sizeBytes / 1024)} KB). ${encrypted ? 'AES-256-GCM encrypted.' : 'Set VAULT_ENCRYPTION_KEY for encryption at rest.'}`
        : 'Integrity verification mismatch detected — review recent file or record edits.',
      checkedAt,
    },
    {
      id: 'google-auth',
      name: 'Google Sign-In Identity Service',
      category: 'auth' as const,
      status: googleCfg.configured ? ('operational' as const) : ('needs_setup' as const),
      summary: googleCfg.configured
        ? 'GOOGLE_CLIENT_ID configured for server-side ID token verification.'
        : 'Needs setup: set GOOGLE_CLIENT_ID in environment secrets to enable live Google Sign-In.',
      checkedAt,
    },
    {
      id: 'email-provider',
      name: 'Automated Email Delivery (Resend)',
      category: 'email' as const,
      status: emailCfg.configured ? ('operational' as const) : ('needs_setup' as const),
      summary: emailCfg.configured
        ? `Configured sender ${emailCfg.from}.`
        : 'Needs setup: set RESEND_API_KEY and EMAIL_FROM to send real welcome and verification emails.',
      checkedAt,
    },
    {
      id: 'ai-engine',
      name: 'Nova & Manasist AI Engine',
      category: 'ai' as const,
      status: aiConfigured ? ('operational' as const) : ('needs_setup' as const),
      summary: aiConfigured
        ? 'GEMINI_API_KEY detected for server-side AI operations.'
        : 'Needs setup: set GEMINI_API_KEY to enable AI responses.',
      checkedAt,
    },
    {
      id: 'backups',
      name: 'Vault Backups & Recovery',
      category: 'backups' as const,
      status: vStatus.backupCount > 0 ? ('operational' as const) : ('needs_setup' as const),
      summary:
        vStatus.backupCount > 0
          ? `${vStatus.backupCount} verified snapshot(s) retained on disk.`
          : 'No backup snapshots created yet. Create a verified snapshot in Vault & Backups.',
      checkedAt,
    },
  ];

  const hasDegraded = services.some((s) => {
    const st: string = s.status;
    return st === 'degraded' || st === 'unavailable';
  });
  const hasSetup = services.some((s) => s.status === 'needs_setup');
  res.json({
    overall: hasDegraded ? 'degraded' : hasSetup ? 'attention_needed' : 'operational',
    uptimeSeconds: Math.floor(process.uptime()),
    memoryRssMb: Math.round(mem.rss / 1024 / 1024),
    heapUsedMb: Math.round(mem.heapUsed / 1024 / 1024),
    nodeVersion: process.version,
    checkedAt,
    services,
  });
});

app.get('/api/owner/email-logs', requireOwner, (_req, res) => {
  const vault = getVault();
  res.json({ logs: (vault.emailLogs ?? []).slice(0, 150), configured: getEmailProviderConfig().configured });
});

app.post('/api/owner/email/test', requireOwner, async (req: AuthRequest, res) => {
  const schema = z.object({ to: z.string().email() });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Enter a valid recipient email address.' });
    return;
  }
  const result = await sendBrandedEmail({
    eventType: 'test_email',
    to: parsed.data.to,
    subject: 'SYNVORA Email Delivery Test',
    heading: 'Email Delivery Check',
    bodyHtml: '<p style="margin:0;">This confirms that your SYNVORA automated email provider is properly configured and accepting messages.</p>',
    text: 'This confirms that your SYNVORA automated email provider is properly configured and accepting messages.',
  });
  res.status(result.delivered ? 200 : 400).json(result);
});

app.get('/api/owner/audit/export', requireOwner, (_req, res) => {
  const vault = getVault();
  const rows = [
    ['Timestamp', 'Actor', 'Role', 'Action', 'Target', 'Details', 'Severity'],
    ...vault.auditLogs.map((a) => [a.timestamp, a.actor, a.role, a.action, a.target, a.details, a.severity]),
  ];
  const csv = rows.map((row) => row.map(escapeCsvCell).join(',')).join('\r\n');
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="synvora-audit-logs.csv"');
  res.send(csv);
});

app.post('/api/owner/demo-data/clear', requireOwner, (req: AuthRequest, res) => {
  if (req.body?.confirm !== true) {
    res.status(400).json({ error: 'Explicit confirmation required to remove demonstration data.' });
    return;
  }
  const result = clearDemoDataRecords(req.authUser!.name);
  res.json({ ok: true, ...result });
});

app.patch('/api/owner/institutions/:id/status', requireOwner, async (req: AuthRequest, res) => {
  const schema = z.object({
    status: z.enum(['active', 'suspended', 'rejected', 'pending']),
    reason: z.string().max(300).optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid status update.' });
    return;
  }
  const vault = getVault();
  const inst = vault.institutions.find((i) => i.id === req.params.id);
  if (!inst) {
    res.status(404).json({ error: 'Institution not found.' });
    return;
  }
  inst.status = parsed.data.status;
  if (parsed.data.status === 'active') inst.approvedAt = new Date().toISOString();
  if (parsed.data.status === 'rejected' && parsed.data.reason) inst.rejectionReason = parsed.data.reason;
  appendAuditLog({
    actor: req.authUser!.name,
    role: 'PLATFORM_OWNER',
    tenantId: inst.id,
    action: `INSTITUTION_${parsed.data.status.toUpperCase()}`,
    target: inst.name,
    details: parsed.data.reason || `Status changed to ${parsed.data.status}.`,
    severity: parsed.data.status === 'suspended' ? 'warning' : 'info',
  });
  saveVault();

  let emailStatus: string | undefined;
  if (parsed.data.status === 'active' || parsed.data.status === 'rejected' || parsed.data.status === 'suspended') {
    const emailRes = await sendInstitutionStatusEmail({
      adminName: inst.adminName,
      to: inst.adminEmail,
      institutionName: inst.name,
      status: parsed.data.status,
      reason: parsed.data.reason,
    });
    emailStatus = emailRes.status;
  }

  res.json({ ...inst, emailNotificationStatus: emailStatus });
});

app.post('/api/owner/sessions/:id/revoke', requireOwner, (req: AuthRequest, res) => {
  const vault = getVault();
  const sess = vault.sessions.find((s) => s.id === req.params.id);
  if (!sess) {
    res.status(404).json({ error: 'Session not found.' });
    return;
  }
  sess.revoked = true;
  appendAuditLog({
    actor: req.authUser!.name,
    role: 'PLATFORM_OWNER',
    tenantId: sess.tenantId,
    action: 'SESSION_REVOKED',
    target: `${sess.name} (${sess.id})`,
    details: 'Manually revoked by Platform Owner.',
    severity: 'warning',
  });
  saveVault();
  res.json({ ok: true, id: sess.id });
});

app.post('/api/owner/backups', requireOwner, (req: AuthRequest, res) => {
  const snap = createBackupSnapshot(req.authUser!.name);
  appendAuditLog({
    actor: req.authUser!.name,
    role: 'PLATFORM_OWNER',
    tenantId: null,
    action: 'BACKUP_CREATED',
    target: snap.filename,
    details: `Manual Core Data Vault snapshot (${snap.sizeBytes} bytes).`,
    severity: 'info',
  });
  res.status(201).json(snap);
});

app.post('/api/owner/backups/:id/verify', requireOwner, (req, res) => {
  const result = verifyBackupSnapshot(req.params.id);
  res.status(result.ok ? 200 : 400).json(result);
});

app.post('/api/owner/backups/:id/restore', requireOwner, (req: AuthRequest, res) => {
  const result = restoreBackupSnapshot(req.params.id, req.authUser!.name);
  res.status(result.ok ? 200 : 400).json(result);
});

app.post('/api/owner/security/incident', requireOwner, (req, res) => {
  const schema = z.object({
    classification: z.string().min(4).max(160),
    category: z.enum(['auth_anomaly', 'payload_probe', 'rate_limit', 'malware_suspect', 'cross_tenant', 'integrity', 'escalation_75', 'other']),
    affectedLoop: z.number().int().min(1).max(7),
    affectedComponent: z.string().min(2).max(100),
    severity: z.enum(['low', 'medium', 'high', 'critical']),
    confidence: z.number().min(0).max(100),
    bypassedControls: z.number().int().min(0).max(100),
    evidence: z.string().min(5).max(1000),
    quarantineComponent: z.string().max(120).optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid incident report fields.' });
    return;
  }
  const inc = createSecurityIncident({
    ...parsed.data,
    affectedLoop: parsed.data.affectedLoop as 1 | 2 | 3 | 4 | 5 | 6 | 7,
    containmentActions: ['Recorded in Security Operations Manager', 'Platform Owner alerted'],
  });
  res.status(201).json(inc);
});

app.patch('/api/owner/security/incidents/:id', requireOwner, (req: AuthRequest, res) => {
  const schema = z.object({
    status: z.enum(['active', 'contained', 'quarantined', 'recovery', 'resolved']),
    resolutionNotes: z.string().max(500).optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid incident update.' });
    return;
  }
  const vault = getVault();
  const inc = vault.securityIncidents.find((i) => i.id === req.params.id);
  if (!inc) {
    res.status(404).json({ error: 'Incident not found.' });
    return;
  }
  inc.status = parsed.data.status;
  if (parsed.data.resolutionNotes) inc.resolutionNotes = parsed.data.resolutionNotes;
  if (parsed.data.status === 'resolved') inc.resolvedAt = new Date().toISOString();
  appendAuditLog({
    actor: req.authUser!.name,
    role: 'PLATFORM_OWNER',
    tenantId: null,
    action: 'INCIDENT_UPDATED',
    target: inc.incidentNo,
    details: `Status set to ${inc.status}.`,
    severity: 'info',
  });
  saveVault();
  res.json(inc);
});

app.post('/api/owner/security/safe-isolation', requireOwner, (req: AuthRequest, res) => {
  const active = Boolean(req.body?.active);
  const vault = getVault();
  vault.meta.safeIsolationMode = active;
  appendAuditLog({
    actor: req.authUser!.name,
    role: 'PLATFORM_OWNER',
    tenantId: null,
    action: active ? 'SAFE_ISOLATION_ENABLED' : 'SAFE_ISOLATION_RELEASED',
    target: 'Platform Core Data Vault',
    details: active
      ? 'Platform placed in safe-isolation recovery state by owner.'
      : 'Owner verified health and restored normal operations.',
    severity: 'critical',
  });
  saveVault();
  res.json({ ok: true, safeIsolationMode: vault.meta.safeIsolationMode });
});

app.patch('/api/owner/config', requireOwner, (req: AuthRequest, res) => {
  const schema = z.object({
    allowPublicRegistration: z.boolean().optional(),
    requireEmailVerification: z.boolean().optional(),
    maxRequestsPerMinute: z.number().int().min(30).max(5000).optional(),
    autoQuarantineEnabled: z.boolean().optional(),
    defaultAcademicYear: z.string().min(4).max(30).optional(),
    platformName: z.string().min(2).max(60).optional(),
    platformTagline: z.string().min(2).max(120).optional(),
    supportEmail: z.string().email().optional(),
    maintenanceMode: z.boolean().optional(),
    maintenanceMessage: z.string().max(400).optional(),
    defaultCurrency: z.string().min(3).max(6).optional(),
    gracePeriodDays: z.number().int().min(0).max(60).optional(),
    backupRetentionCount: z.number().int().min(5).max(100).optional(),
    notifyOwnerOnRegistration: z.boolean().optional(),
    notifyOwnerOnSecurityIncident: z.boolean().optional(),
    sendWelcomeEmails: z.boolean().optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid configuration update.' });
    return;
  }
  const vault = getVault();
  Object.assign(vault.meta.platformConfig, parsed.data);
  appendAuditLog({
    actor: req.authUser!.name,
    role: 'PLATFORM_OWNER',
    tenantId: null,
    action: 'PLATFORM_CONFIG_UPDATED',
    target: 'Global Settings',
    details: JSON.stringify(parsed.data),
    severity: 'info',
  });
  saveVault();
  res.json(vault.meta.platformConfig);
});

/* =========================== AI ASSISTANT ROUTES (NOVA & MANASIST) =========================== */

app.get('/api/ai/:assistant/conversations', requireAuth, (req: AuthRequest, res) => {
  const assistant = req.params.assistant === 'manasist' ? 'manasist' : 'nova';
  if (assistant === 'manasist' && req.authUser!.role !== 'PLATFORM_OWNER') {
    res.status(403).json({ error: 'Unauthorized: Manasist AI is private to the Platform Owner.' });
    return;
  }
  const vault = getVault();
  const conversations = vault.aiConversations.filter(
    (c) =>
      c.assistant === assistant &&
      c.ownerId === req.authUser!.id &&
      (assistant === 'manasist' || c.tenantId === req.authUser!.tenantId)
  );
  res.json({ conversations });
});

app.delete('/api/ai/:assistant/conversations/:id', requireAuth, (req: AuthRequest, res) => {
  const assistant = req.params.assistant === 'manasist' ? 'manasist' : 'nova';
  if (assistant === 'manasist' && req.authUser!.role !== 'PLATFORM_OWNER') {
    res.status(403).json({ error: 'Unauthorized: Manasist AI is private to the Platform Owner.' });
    return;
  }
  const vault = getVault();
  const idx = vault.aiConversations.findIndex(
    (c) => c.id === req.params.id && c.assistant === assistant && c.ownerId === req.authUser!.id
  );
  if (idx === -1) {
    res.status(404).json({ error: 'Conversation not found.' });
    return;
  }
  vault.aiConversations.splice(idx, 1);
  saveVault();
  res.json({ ok: true });
});

app.post('/api/ai/:assistant/chat', requireAuth, async (req: AuthRequest, res) => {
  const assistant = req.params.assistant === 'manasist' ? 'manasist' : 'nova';
  if (assistant === 'manasist' && req.authUser!.role !== 'PLATFORM_OWNER') {
    recordLoopInspection(2, true);
    res.status(403).json({ error: 'Unauthorized: Manasist AI is private to the Platform Owner.' });
    return;
  }
  const schema = z.object({
    message: z.string().min(1).max(6000),
    conversationId: z.string().optional(),
    documentText: z.string().max(16000).optional(),
    documentName: z.string().max(120).optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please enter a valid prompt.' });
    return;
  }
  try {
    const result = await runAssistantChat({
      assistant,
      user: req.authUser!,
      conversationId: parsed.data.conversationId,
      message: parsed.data.message,
      documentText: parsed.data.documentText,
      documentName: parsed.data.documentName,
    });
    res.json(result);
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Unable to reach AI service.';
    console.error(`AI error (${assistant}):`, msg);
    const status = msg.includes('GEMINI_API_KEY') ? 503 : 502;
    res.status(status).json({ error: msg });
  }
});

// Safe API 404
app.use('/api/*', (_req, res) => {
  res.status(404).json({ error: 'API endpoint not found.' });
});

// Global sanitized error handler
app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
  console.error('Server error:', err.message);
  res.status(500).json({ error: 'Internal server error.' });
});

async function start() {
  const PORT = Number(process.env.PORT) || 3000;
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`SYNVORA server running on http://localhost:${PORT}`);
  });
}

start();

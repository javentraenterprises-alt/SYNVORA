import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateAttendanceRate,
  calculateFeeBalance,
  calculateGradeAndGpa,
  calculatePayrollNet,
  canParentMessageTeacher,
  checkHumanImageGenerationRequest,
  detectTimetableConflicts,
  escapeCsvCell,
  evaluateEscalationThreshold,
  filterInstitutionsByOrganization,
  filterRecordsByTenant,
  hasPermission,
  isValidPasskeyMetadata,
} from './rules';
import { DEFENSE_CONTROLS_100, ESCALATION_CONTROL_INNER, ESCALATION_CONTROL_OUTER } from './securityCatalog';
import type { Institution } from './types';

test('100-control security catalogue has exactly 100 unique controls with 75/25 mapping', () => {
  assert.equal(DEFENSE_CONTROLS_100.length, 100);
  const ids = new Set(DEFENSE_CONTROLS_100.map((c) => c.id));
  assert.equal(ids.size, 100);
  const ctrl75 = DEFENSE_CONTROLS_100.find((c) => c.innerOrder === ESCALATION_CONTROL_INNER);
  assert.ok(ctrl75);
  assert.equal(ctrl75.outerOrder, ESCALATION_CONTROL_OUTER + 1);
});

test('RBAC permission matrix enforces tenant, head office & owner boundaries', () => {
  assert.equal(hasPermission('PLATFORM_OWNER', 'owner:all'), true);
  assert.equal(hasPermission('HEAD_OFFICE_ADMIN', 'head_office:manage'), true);
  assert.equal(hasPermission('HEAD_OFFICE_ADMIN', 'owner:all'), false);
  assert.equal(hasPermission('INSTITUTION_ADMIN', 'students:write'), true);
  assert.equal(hasPermission('INSTITUTION_ADMIN', 'head_office:manage'), false);
  assert.equal(hasPermission('PRINCIPAL', 'leaves:approve'), true);
  assert.equal(hasPermission('VICE_PRINCIPAL', 'discipline:write'), true);
  assert.equal(hasPermission('STUDENT', 'students:write'), false);
  assert.equal(hasPermission('STUDENT', 'fees:read'), true);
  assert.equal(hasPermission('PARENT', 'messages:use'), true);
  assert.equal(hasPermission('PARENT', 'payroll:read'), false);
  assert.equal(hasPermission('SUPPORT_AGENT', 'support:office'), true);
  assert.equal(hasPermission('TEACHER', 'support:office'), false);
});

test('grade and GPA calculations return accurate tiers', () => {
  assert.deepEqual(calculateGradeAndGpa(94, 100), { percentage: 94, grade: 'A+', gpaPoint: 4.0 });
  assert.deepEqual(calculateGradeAndGpa(72, 100), { percentage: 72, grade: 'B', gpaPoint: 3.0 });
  assert.deepEqual(calculateGradeAndGpa(45, 100), { percentage: 45, grade: 'F', gpaPoint: 0.0 });
  assert.deepEqual(calculateGradeAndGpa(10, 0), { percentage: 0, grade: 'F', gpaPoint: 0 });
});

test('attendance, fee balance, and payroll calculations handle edge cases', () => {
  assert.equal(calculateAttendanceRate(['present', 'present', 'late', 'absent']), 75);
  assert.equal(calculateAttendanceRate([]), 0);
  assert.equal(calculateFeeBalance({ amount: 5000, discount: 500, paidAmount: 2000 }), 2500);
  assert.equal(calculateFeeBalance({ amount: 1000, discount: 1200, paidAmount: 0 }), 0);
  assert.equal(calculatePayrollNet(80000, 15000, 5000), 90000);
  assert.equal(calculatePayrollNet(5000, 0, 8000), 0);
});

test('timetable conflict detector catches teacher, room, and class overlaps', () => {
  const conflicts = detectTimetableConflicts([
    { id: 't1', tenantId: 'a', day: 'Mon', period: '09:00', classOrProgram: 'Grade 10-A', subject: 'Math', teacher: 'Mr. Tariq', room: 'Room 101' },
    { id: 't2', tenantId: 'a', day: 'Mon', period: '09:00', classOrProgram: 'Grade 10-B', subject: 'Physics', teacher: 'Mr. Tariq', room: 'Room 101' },
    { id: 't3', tenantId: 'a', day: 'Tue', period: '09:00', classOrProgram: 'Grade 10-B', subject: 'Chemistry', teacher: 'Mr. Tariq', room: 'Room 101' },
  ]);
  assert.equal(conflicts.length, 2);
});

test('tenant & head-office organization isolation never leak records', () => {
  const rows = [
    { id: '1', tenantId: 'school-a', name: 'Alpha' },
    { id: '2', tenantId: 'college-b', name: 'Beta' },
    { id: '3', tenantId: 'school-a', name: 'Gamma' },
  ];
  assert.equal(filterRecordsByTenant(rows, 'school-a').length, 2);
  assert.equal(filterRecordsByTenant(rows, 'unknown').length, 0);

  const branches = [
    { id: 'b1', organizationId: 'org-1' },
    { id: 'b2', organizationId: 'org-2' },
    { id: 'b3', organizationId: 'org-1' },
  ] as Institution[];
  assert.equal(filterInstitutionsByOrganization(branches, 'org-1').length, 2);
  assert.equal(filterInstitutionsByOrganization(branches, 'org-9').length, 0);
});

test('parent-teacher messaging enforces linked-child and same-tenant scope', () => {
  const parent = { role: 'PARENT' as const, tenantId: 't1', linkedStudentIds: ['s1'] };
  const teacherSame = { role: 'TEACHER' as const, tenantId: 't1', active: true };
  const teacherOther = { role: 'TEACHER' as const, tenantId: 't2', active: true };
  assert.equal(canParentMessageTeacher({ parent, teacher: teacherSame, studentId: 's1' }).allowed, true);
  assert.equal(canParentMessageTeacher({ parent, teacher: teacherSame, studentId: 's2' }).allowed, false);
  assert.equal(canParentMessageTeacher({ parent, teacher: teacherOther, studentId: 's1' }).allowed, false);
});

test('CSV export neutralizes formula injection and formats RFC-4180 quotes', () => {
  assert.equal(escapeCsvCell('=CMD("calc")'), `"'=CMD(""calc"")"`);
  assert.equal(escapeCsvCell('+SUM(A1:A2)'), "'+SUM(A1:A2)");
  assert.equal(escapeCsvCell('Lahore, PK'), '"Lahore, PK"');
  assert.equal(escapeCsvCell('Normal'), 'Normal');
});

test('passkey metadata accepts public keys only and blocks raw biometric blobs', () => {
  assert.equal(isValidPasskeyMetadata({ credentialId: 'cred_12345678', deviceName: 'Pixel 8', publicKeySpki: 'MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAE' }), true);
  assert.equal(isValidPasskeyMetadata({ credentialId: 'cred_12345678', deviceName: 'Phone', publicKeySpki: 'fingerprint_raw_base64_blob_12345678' }), false);
  assert.equal(isValidPasskeyMetadata({ credentialId: 'short', deviceName: 'A', publicKeySpki: 'tiny' }), false);
});

test('75th-control escalation threshold prevents false-positive shutdowns', () => {
  assert.equal(evaluateEscalationThreshold(75, 45, false).escalated, false);
  assert.equal(evaluateEscalationThreshold(74, 92, true).escalated, true);
  assert.equal(evaluateEscalationThreshold(74, 92, true).severity, 'critical');
  assert.equal(evaluateEscalationThreshold(45, 75, true).severity, 'high');
});

test('Manasist AI strictly prohibits generating images of human beings', () => {
  assert.equal(checkHumanImageGenerationRequest('Generate a portrait of a smiling woman').allowed, false);
  assert.equal(checkHumanImageGenerationRequest('Draw a cartoon boy playing soccer').allowed, false);
  assert.equal(checkHumanImageGenerationRequest('Create an anime character headshot').allowed, false);
  assert.equal(checkHumanImageGenerationRequest('Render a picture of a businessman').allowed, false);
  assert.equal(checkHumanImageGenerationRequest('Generate a bar chart diagram of fee collections').allowed, true);
  assert.equal(checkHumanImageGenerationRequest('Create an abstract geometric architecture blueprint').allowed, true);
});

test('vault integrity hash ignores volatile runtime heartbeats and detects record tampering', async () => {
  const { computeIntegrityHash } = await import('../../server/vault');
  const { createInitialVaultState } = await import('../../server/seed');
  const state = createInitialVaultState();
  const baseline = computeIntegrityHash(state);

  // Mutate volatile runtime-only fields (securityMetrics & session lastActiveAt)
  state.securityMetrics.totalRequests += 42;
  state.sessions.push({
    id: 'sess-test-1',
    tokenHash: 'hash-abc',
    userId: 'usr-1',
    tenantId: 't-1',
    role: 'STUDENT',
    name: 'Test Student',
    userAgent: 'TestAgent',
    ip: '127.0.0.1',
    createdAt: '2026-12-21T00:00:00.000Z',
    lastActiveAt: '2026-12-21T00:01:00.000Z',
    expiresAt: '2026-12-28T00:00:00.000Z',
    revoked: false,
  });
  const withSessionBaseline = computeIntegrityHash(state);
  state.sessions[0].lastActiveAt = '2026-12-21T12:34:56.000Z';
  assert.equal(computeIntegrityHash(state), withSessionBaseline);

  // Confirm baseline hash stays invariant to securityMetrics bumps
  state.sessions = [];
  assert.equal(computeIntegrityHash(state), baseline);

  // Confirm tampering with persisted records flips the hash
  state.meta.platformConfig.allowPublicRegistration = false;
  assert.notEqual(computeIntegrityHash(state), baseline);
});

import { GoogleGenAI } from '@google/genai';
import crypto from 'node:crypto';
import {
  calculateAttendanceRate,
  calculateFeeBalance,
  checkHumanImageGenerationRequest,
  detectTimetableConflicts,
  filterInstitutionsByOrganization,
} from '../src/shared/rules';
import type { AIChatMessage, AIConversation, PublicUser } from '../src/shared/types';
import { getSevenCircleOverview } from './security';
import {
  appendAuditLog,
  createBackupSnapshot,
  getVault,
  getVaultStatus,
  saveVault,
} from './vault';

const MODEL_NAME = 'gemini-helium';

function getAIClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured in Settings > Secrets.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function getNovaTools(user: PublicUser) {
  const tools = [
    {
      type: 'function' as const,
      name: 'get_institution_summary',
      description: 'Get summary statistics for the currently authenticated user institution only.',
      parameters: { type: 'object', properties: {} },
    },
    {
      type: 'function' as const,
      name: 'search_students',
      description: 'Search students authorized for the caller.',
      parameters: {
        type: 'object',
        properties: {
          query: { type: 'string', description: 'Student name, class, or admission number' },
        },
      },
    },
    {
      type: 'function' as const,
      name: 'get_fee_overview',
      description: 'Retrieve fee challan totals, collections, and outstanding balances authorized for the caller.',
      parameters: { type: 'object', properties: {} },
    },
    {
      type: 'function' as const,
      name: 'get_attendance_summary',
      description: 'Calculate attendance rate and breakdown authorized for the caller.',
      parameters: { type: 'object', properties: {} },
    },
    {
      type: 'function' as const,
      name: 'list_notices',
      description: 'List recent announcements and notices for the caller institution.',
      parameters: { type: 'object', properties: {} },
    },
    {
      type: 'function' as const,
      name: 'get_exam_results',
      description: 'List exam scores, grades, and GPA points authorized for the caller.',
      parameters: { type: 'object', properties: {} },
    },
    {
      type: 'function' as const,
      name: 'detect_timetable_conflicts',
      description: 'Inspect the class timetable for teacher, room, or overlapping class conflicts.',
      parameters: { type: 'object', properties: {} },
    },
  ];

  if (['INSTITUTION_ADMIN', 'PRINCIPAL', 'VICE_PRINCIPAL', 'TEACHER', 'HEAD_OFFICE_ADMIN'].includes(user.role)) {
    tools.push({
      type: 'function' as const,
      name: 'get_discipline_summary',
      description: 'Retrieve student conduct and commendation entries for authorized leadership and teachers.',
      parameters: { type: 'object', properties: {} },
    });
  }

  if (user.role === 'HEAD_OFFICE_ADMIN' && user.organizationId) {
    tools.push({
      type: 'function' as const,
      name: 'get_branch_overview',
      description: 'Compare enrollment, attendance, and fee collection across all branches inside the caller Head Office organization.',
      parameters: { type: 'object', properties: {} },
    });
  }

  return tools;
}

function executeNovaTool(
  name: string,
  args: Record<string, unknown>,
  user: PublicUser
): { result: unknown; summary: string } {
  const vault = getVault();
  const tid = user.tenantId;
  if (!tid && user.role !== 'HEAD_OFFICE_ADMIN') {
    return { result: { error: 'No institution attached to account.' }, summary: 'Institution missing' };
  }

  const isStudent = user.role === 'STUDENT';
  const isParent = user.role === 'PARENT';
  const allowedStudentIds = new Set(
    isStudent && user.studentId
      ? [user.studentId]
      : isParent
      ? user.linkedStudentIds ?? []
      : []
  );

  const inst = tid ? vault.institutions.find((i) => i.id === tid) : undefined;

  switch (name) {
    case 'get_institution_summary': {
      const students = vault.students.filter((s) => s.tenantId === tid);
      const staff = vault.staff.filter((s) => s.tenantId === tid);
      const fees = vault.fees.filter((f) => f.tenantId === tid);
      const outstanding = fees.reduce((acc, f) => acc + calculateFeeBalance(f), 0);
      return {
        result: {
          institution: inst?.name,
          type: inst?.type,
          academicYear: inst?.academicYear,
          studentCount: isStudent || isParent ? allowedStudentIds.size : students.length,
          staffCount: isStudent || isParent ? undefined : staff.length,
          outstandingFees: isStudent || isParent ? undefined : outstanding,
          enabledModules: inst?.enabledModules.length ?? 0,
        },
        summary: `Retrieved summary for ${inst?.name ?? 'institution'}`,
      };
    }
    case 'search_students': {
      const q = String(args.query ?? '').toLowerCase();
      let list = vault.students.filter((s) => s.tenantId === tid);
      if (isStudent || isParent) {
        list = list.filter((s) => allowedStudentIds.has(s.id));
      }
      if (q) {
        list = list.filter(
          (s) =>
            s.name.toLowerCase().includes(q) ||
            s.admissionNo.toLowerCase().includes(q) ||
            s.classOrProgram.toLowerCase().includes(q)
        );
      }
      return {
        result: list.map((s) => ({
          admissionNo: s.admissionNo,
          name: s.name,
          classOrProgram: s.classOrProgram,
          sectionOrSemester: s.sectionOrSemester,
          status: s.status,
          cgpa: s.cgpa,
        })),
        summary: `Searched student records (${list.length} matched)`,
      };
    }
    case 'get_fee_overview': {
      let fees = vault.fees.filter((f) => f.tenantId === tid);
      if (isStudent || isParent) {
        fees = fees.filter((f) => allowedStudentIds.has(f.studentId));
      }
      const totalBilled = fees.reduce((s, f) => s + Math.max(0, f.amount - f.discount), 0);
      const totalCollected = fees.reduce((s, f) => s + f.paidAmount, 0);
      const totalOutstanding = fees.reduce((s, f) => s + calculateFeeBalance(f), 0);
      return {
        result: {
          count: fees.length,
          totalBilled,
          totalCollected,
          totalOutstanding,
          items: fees.slice(0, 12).map((f) => ({
            challanNo: f.challanNo,
            studentName: f.studentName,
            term: f.term,
            netAmount: Math.max(0, f.amount - f.discount),
            paidAmount: f.paidAmount,
            balance: calculateFeeBalance(f),
            dueDate: f.dueDate,
            status: f.status,
          })),
        },
        summary: `Calculated fee totals across ${fees.length} challan(s)`,
      };
    }
    case 'get_attendance_summary': {
      let records = vault.attendance.filter((a) => a.tenantId === tid && a.entityType === 'student');
      if (isStudent || isParent) {
        records = records.filter((a) => allowedStudentIds.has(a.entityId));
      }
      const rate = calculateAttendanceRate(records.map((r) => r.status));
      return {
        result: {
          totalEntries: records.length,
          attendanceRatePercent: rate,
          breakdown: {
            present: records.filter((r) => r.status === 'present').length,
            late: records.filter((r) => r.status === 'late').length,
            absent: records.filter((r) => r.status === 'absent').length,
            excused: records.filter((r) => r.status === 'excused').length,
          },
          records: records.slice(0, 12),
        },
        summary: `Computed attendance rate (${rate}%)`,
      };
    }
    case 'list_notices': {
      const notices = vault.notices
        .filter((n) => n.tenantId === tid || (n.targetTenantIds && tid && n.targetTenantIds.includes(tid)))
        .slice(0, 10);
      return {
        result: notices,
        summary: `Loaded ${notices.length} notice(s)`,
      };
    }
    case 'get_exam_results': {
      let exams = vault.exams.filter((e) => e.tenantId === tid);
      if (isStudent || isParent) {
        exams = exams.filter((e) => allowedStudentIds.has(e.studentId) && e.published);
      }
      const avgScore =
        exams.length > 0
          ? Math.round((exams.reduce((sum, e) => sum + (e.maxScore > 0 ? (e.score / e.maxScore) * 100 : 0), 0) / exams.length) * 10) / 10
          : 0;
      return {
        result: { averagePercentage: avgScore, count: exams.length, items: exams.slice(0, 20) },
        summary: `Analyzed ${exams.length} exam record(s) (avg ${avgScore}%)`,
      };
    }
    case 'detect_timetable_conflicts': {
      const entries = vault.timetables.filter((t) => t.tenantId === tid);
      const conflicts = detectTimetableConflicts(entries);
      return {
        result: { totalSlots: entries.length, conflictCount: conflicts.length, conflicts, sampleSchedule: entries.slice(0, 10) },
        summary: `Checked ${entries.length} timetable slot(s) (${conflicts.length} conflict(s))`,
      };
    }
    case 'get_discipline_summary': {
      if (isStudent || isParent) {
        return { result: { error: 'Not authorized for discipline summary.' }, summary: 'Access denied' };
      }
      const list = vault.discipline.filter((d) => d.tenantId === tid);
      return {
        result: { total: list.length, entries: list.slice(0, 15) },
        summary: `Fetched ${list.length} conduct & commendation record(s)`,
      };
    }
    case 'get_branch_overview': {
      if (user.role !== 'HEAD_OFFICE_ADMIN' || !user.organizationId) {
        return { result: { error: 'Head Office authorization required.' }, summary: 'Access denied' };
      }
      const branches = filterInstitutionsByOrganization(vault.institutions, user.organizationId);
      const summary = branches.map((b) => {
        const st = vault.students.filter((s) => s.tenantId === b.id);
        const att = vault.attendance.filter((a) => a.tenantId === b.id && a.entityType === 'student');
        const fees = vault.fees.filter((f) => f.tenantId === b.id);
        return {
          branch: b.branchName || b.name,
          code: b.code,
          region: b.region || b.city,
          type: b.type,
          status: b.status,
          students: st.length,
          attendanceRate: calculateAttendanceRate(att.map((a) => a.status)),
          feeCollected: fees.reduce((s, f) => s + f.paidAmount, 0),
          feeOutstanding: fees.reduce((s, f) => s + calculateFeeBalance(f), 0),
        };
      });
      return {
        result: { organization: user.organizationName, branchCount: branches.length, branches: summary },
        summary: `Compared ${branches.length} branch(es) across organization`,
      };
    }
    default:
      return { result: { error: `Unknown tool: ${name}` }, summary: `Skipped unknown tool ${name}` };
  }
}

function getManasistTools() {
  return [
    {
      type: 'function' as const,
      name: 'get_platform_overview',
      description: 'Return real platform-wide health, organization & branch counts, revenue overview, student/staff totals, support tickets, vault status, and security metrics.',
      parameters: { type: 'object', properties: {} },
    },
    {
      type: 'function' as const,
      name: 'list_institutions',
      description: 'List all organizations, branches, and standalone institutions across SYNVORA.',
      parameters: {
        type: 'object',
        properties: {
          status: { type: 'string', description: 'Optional filter: pending, active, suspended, rejected' },
        },
      },
    },
    {
      type: 'function' as const,
      name: 'approve_institution_registration',
      description: 'Approve a pending institution registration and activate its isolated workspace (only call when Sir Husnain explicitly confirms approval).',
      parameters: {
        type: 'object',
        properties: {
          institutionId: { type: 'string', description: 'Exact institution ID or code' },
        },
        required: ['institutionId'],
      },
    },
    {
      type: 'function' as const,
      name: 'list_support_tickets_with_internal_notes',
      description: 'Read all customer support tickets across all institutions including private internal support notes.',
      parameters: { type: 'object', properties: {} },
    },
    {
      type: 'function' as const,
      name: 'get_security_status',
      description: 'Inspect the Seven-Circle Security Architecture status, active incidents, quarantine registry, and real traffic counters.',
      parameters: { type: 'object', properties: {} },
    },
    {
      type: 'function' as const,
      name: 'get_control_100_status',
      description: 'Inspect the 100-Control Core Data Defense catalog and the 75th-control escalation threshold status.',
      parameters: {
        type: 'object',
        properties: {
          filter: { type: 'string', description: 'Optional keyword or loop number' },
        },
      },
    },
    {
      type: 'function' as const,
      name: 'search_all_records',
      description: 'Search across students, staff, admissions, fees, organizations, and institutions platform-wide.',
      parameters: {
        type: 'object',
        properties: {
          query: { type: 'string', description: 'Keyword to search across all tenants' },
        },
        required: ['query'],
      },
    },
    {
      type: 'function' as const,
      name: 'create_vault_backup',
      description: 'Create and SHA-256 verify a new Core Data Vault backup snapshot immediately.',
      parameters: { type: 'object', properties: {} },
    },
    {
      type: 'function' as const,
      name: 'search_audit_logs',
      description: 'Inspect the latest platform audit logs across authentication, security, and tenant operations.',
      parameters: {
        type: 'object',
        properties: {
          limit: { type: 'number', description: 'Maximum entries (up to 30)' },
        },
      },
    },
  ];
}

function executeManasistTool(
  name: string,
  args: Record<string, unknown>,
  ownerName: string
): { result: unknown; summary: string } {
  const vault = getVault();
  switch (name) {
    case 'get_platform_overview': {
      const vStatus = getVaultStatus();
      const sec = getSevenCircleOverview();
      const activeInsts = vault.institutions.filter((i) => i.status === 'active');
      const mrr = activeInsts.reduce((s, i) => s + (i.monthlySubscriptionFee ?? 0), 0);
      return {
        result: {
          vault: vStatus,
          organizationsCount: vault.organizations.length,
          institutionsByStatus: {
            active: activeInsts.length,
            pending: vault.institutions.filter((i) => i.status === 'pending').length,
            suspended: vault.institutions.filter((i) => i.status === 'suspended').length,
            rejected: vault.institutions.filter((i) => i.status === 'rejected').length,
          },
          estimatedMonthlyRecurringUsd: mrr,
          totalStudents: vault.students.length,
          totalStaff: vault.staff.length,
          registeredPasskeys: vault.passkeys.filter((p) => !p.revoked).length,
          unresolvedTickets: vault.supportTickets.filter((t) => !['resolved', 'closed'].includes(t.status)).length,
          security: {
            safeIsolationMode: sec.safeIsolationMode,
            activeIncidents: sec.activeIncidentCount,
            criticalIncidents: sec.criticalIncidentCount,
            totalRequests: sec.totalRequests,
            totalBlocked: sec.totalBlocked,
          },
        },
        summary: 'Retrieved live platform-wide operational & growth overview',
      };
    }
    case 'list_institutions': {
      const status = String(args.status ?? '').toLowerCase();
      const items = status
        ? vault.institutions.filter((i) => i.status === status)
        : vault.institutions;
      return {
        result: items.map((i) => ({
          id: i.id,
          name: i.name,
          code: i.code,
          region: i.region || i.city,
          branchName: i.branchName,
          organizationId: i.organizationId,
          type: i.type,
          city: i.city,
          status: i.status,
          monthlySubscriptionFee: i.monthlySubscriptionFee ?? 0,
          adminName: i.adminName,
          enabledModules: i.enabledModules.length,
          students: vault.students.filter((s) => s.tenantId === i.id).length,
          isDemoData: Boolean(i.isDemoData),
        })),
        summary: `Listed ${items.length} institution/branch record(s)`,
      };
    }
    case 'approve_institution_registration': {
      const target = String(args.institutionId ?? '').trim();
      const inst = vault.institutions.find((i) => i.id === target || i.code === target);
      if (!inst) {
        return { result: { ok: false, error: `Institution "${target}" not found.` }, summary: 'Approval target not found' };
      }
      inst.status = 'active';
      inst.approvedAt = new Date().toISOString();
      appendAuditLog({
        actor: `${ownerName} (via Manasist AI)`,
        role: 'PLATFORM_OWNER',
        tenantId: inst.id,
        action: 'REGISTRATION_APPROVED',
        target: inst.name,
        details: 'Approved via Manasist AI authorized tool execution.',
        severity: 'info',
      });
      return {
        result: { ok: true, id: inst.id, name: inst.name, status: inst.status },
        summary: `Approved ${inst.name} (${inst.code})`,
      };
    }
    case 'list_support_tickets_with_internal_notes': {
      return {
        result: vault.supportTickets.map((t) => ({
          ticketNo: t.ticketNo,
          institutionName: t.institutionName,
          subject: t.subject,
          status: t.status,
          priority: t.priority,
          category: t.category,
          assignedTo: t.assignedTo,
          messages: t.messages,
        })),
        summary: `Loaded ${vault.supportTickets.length} support ticket(s) with internal notes`,
      };
    }
    case 'get_security_status': {
      const sec = getSevenCircleOverview();
      return {
        result: {
          safeIsolationMode: sec.safeIsolationMode,
          totalRequests: sec.totalRequests,
          totalBlocked: sec.totalBlocked,
          activeIncidentCount: sec.activeIncidentCount,
          criticalIncidentCount: sec.criticalIncidentCount,
          loops: sec.loops.map((l) => ({
            loop: l.loopNumber,
            name: l.name,
            status: l.status,
            activeIncidents: l.activeIncidents,
            inspected: l.inspectedCount,
            blocked: l.blockedCount,
          })),
          recentIncidents: sec.incidents.slice(0, 10),
          quarantineItems: sec.quarantine.slice(0, 10),
        },
        summary: `Inspected 7 security loops (${sec.activeIncidentCount} active incident(s))`,
      };
    }
    case 'get_control_100_status': {
      const sec = getSevenCircleOverview();
      const kw = String(args.filter ?? '').toLowerCase();
      const list = kw
        ? sec.controls.filter(
            (c) =>
              c.name.toLowerCase().includes(kw) ||
              c.category.toLowerCase().includes(kw) ||
              String(c.loopNumber) === kw ||
              c.id.toLowerCase().includes(kw)
          )
        : sec.controls;
      return {
        result: {
          totalControls: 100,
          escalationThresholdInner: 75,
          escalationThresholdOuter: 25,
          safeIsolationMode: sec.safeIsolationMode,
          matchedCount: list.length,
          controls: list.slice(0, 20),
        },
        summary: `Reviewed 100-Control Defense catalog (${list.length} matched)`,
      };
    }
    case 'search_all_records': {
      const q = String(args.query ?? '').toLowerCase();
      return {
        result: {
          organizations: vault.organizations.filter((o) => o.name.toLowerCase().includes(q)).slice(0, 5),
          institutions: vault.institutions.filter((i) => i.name.toLowerCase().includes(q) || i.city.toLowerCase().includes(q)).slice(0, 10),
          students: vault.students.filter((s) => s.name.toLowerCase().includes(q) || s.admissionNo.toLowerCase().includes(q)).slice(0, 10),
          staff: vault.staff.filter((s) => s.name.toLowerCase().includes(q) || s.department.toLowerCase().includes(q)).slice(0, 10),
          fees: vault.fees.filter((f) => f.studentName.toLowerCase().includes(q) || f.challanNo.toLowerCase().includes(q)).slice(0, 10),
        },
        summary: `Searched platform-wide vault for "${q}"`,
      };
    }
    case 'create_vault_backup': {
      const snap = createBackupSnapshot(`${ownerName} (via Manasist AI)`);
      appendAuditLog({
        actor: `${ownerName} (via Manasist AI)`,
        role: 'PLATFORM_OWNER',
        tenantId: null,
        action: 'BACKUP_CREATED',
        target: snap.filename,
        details: `Created snapshot with SHA-256 ${snap.sha256.slice(0, 12)}…`,
        severity: 'info',
      });
      return { result: snap, summary: `Created verified backup ${snap.id}` };
    }
    case 'search_audit_logs': {
      const limit = Math.min(30, Math.max(1, Number(args.limit ?? 15)));
      return {
        result: vault.auditLogs.slice(0, limit),
        summary: `Fetched latest ${Math.min(limit, vault.auditLogs.length)} audit log entries`,
      };
    }
    default:
      return { result: { error: `Unknown tool: ${name}` }, summary: `Skipped unknown tool ${name}` };
  }
}

export async function runAssistantChat(params: {
  assistant: 'nova' | 'manasist';
  user: PublicUser;
  conversationId?: string;
  message: string;
  documentText?: string;
  documentName?: string;
}): Promise<{ conversation: AIConversation; reply: AIChatMessage }> {
  const vault = getVault();
  const { assistant, user, message, documentText, documentName } = params;

  if (assistant === 'manasist' && user.role !== 'PLATFORM_OWNER') {
    throw new Error('Unauthorized: Manasist AI is exclusively accessible to the Platform Owner.');
  }

  let convo = params.conversationId
    ? vault.aiConversations.find(
        (c) =>
          c.id === params.conversationId &&
          c.assistant === assistant &&
          c.ownerId === user.id &&
          (assistant === 'manasist' || c.tenantId === user.tenantId)
      )
    : undefined;

  if (!convo) {
    convo = {
      id: `ai-${crypto.randomUUID().slice(0, 8)}`,
      assistant,
      ownerId: user.id,
      tenantId: assistant === 'manasist' ? null : user.tenantId,
      title: message.slice(0, 52) + (message.length > 52 ? '…' : ''),
      messages: [],
      updatedAt: new Date().toISOString(),
    };
    vault.aiConversations.unshift(convo);
  }

  const displayMessage = documentName ? `${message}\n\n[Attached document: ${documentName}]` : message;
  const userMsg: AIChatMessage = {
    id: `msg-${crypto.randomUUID().slice(0, 8)}`,
    role: 'user',
    text: displayMessage,
    createdAt: new Date().toISOString(),
  };
  convo.messages.push(userMsg);
  convo.updatedAt = userMsg.createdAt;

  // Enforce strict Human-Image Generation Prohibition for Manasist AI
  if (assistant === 'manasist') {
    const check = checkHumanImageGenerationRequest(message);
    if (!check.allowed) {
      const blockedMsg: AIChatMessage = {
        id: `msg-${crypto.randomUUID().slice(0, 8)}`,
        role: 'assistant',
        text: `Sir Husnain, I cannot fulfill that request.\n\n**Policy Notice:** ${check.reason}`,
        createdAt: new Date().toISOString(),
        blockedReason: 'HUMAN_IMAGE_PROHIBITION',
      };
      convo.messages.push(blockedMsg);
      appendAuditLog({
        actor: user.name,
        role: user.role,
        tenantId: null,
        action: 'MANASIST_POLICY_BLOCK',
        target: 'Human-image prohibition',
        details: 'Blocked request attempting to generate an image depicting a human being.',
        severity: 'info',
      });
      saveVault();
      return { conversation: convo, reply: blockedMsg };
    }
  }

  const ai = getAIClient();
  const tools = assistant === 'manasist' ? getManasistTools() : getNovaTools(user);

  const systemInstruction =
    assistant === 'manasist'
      ? [
          `You are Manasist AI, the exclusive private executive intelligence assistant for the SYNVORA Platform Owner.`,
          `Address the Platform Owner respectfully as "Sir Husnain".`,
          `Parent company: JAVENTRA Enterprises ("Building Beyond Boundaries."). Product: SYNVORA ("One Platform. Complete Control.").`,
          `You have authorized platform-wide access to organizations, branches, institutions, users, support tickets (including private internal notes), cybersecurity loops, the 100-Control Defense catalog, backups, audit logs, and growth metrics.`,
          `RESPONSE FORMATTING:`,
          `- Use clean Markdown headings (##, ###), concise executive paragraphs, Markdown tables for comparisons/records, numbered steps for plans, and bold labels for key findings.`,
          `- Cite exact record IDs/codes/dates returned by tools and clearly state when information is unavailable.`,
          `- Before running destructive or irreversible platform changes, clearly explain what will happen and ask Sir Husnain for confirmation.`,
          `CRITICAL SAFETY RULES:`,
          `1. Never generate, draw, create, or render pictures depicting any real or imaginary human being. Non-human charts, diagrams, dashboards, and abstract graphics are permitted.`,
          `2. Never invent metrics, threats, or pretend an action succeeded unless confirmed by a tool result.`,
          `3. Never expose passwords, access codes, API keys, or session tokens.`,
          `4. Support English, Urdu, and Roman Urdu fluently matching the owner's language.`,
        ].join('\n')
      : [
          `You are Nova, the institutional AI assistant inside SYNVORA (built by JAVENTRA Enterprises).`,
          `Current institution: ${user.institutionName ?? 'Authorized Institution'} | Role: ${user.role}.`,
          `Help authorized users with academic analysis, attendance, fees, timetables, exam results, notices, document summaries, and institutional planning.`,
          `Support English, Urdu, and Roman Urdu fluently matching the user's language.`,
          `RESPONSE QUALITY & FORMATTING STANDARDS:`,
          `- Structure every answer cleanly using Markdown headings (## / ###), concise paragraphs, and zero walls of text.`,
          `- Use Markdown tables whenever presenting comparisons, fee breakdowns, student lists, attendance stats, branch comparisons, or exam results.`,
          `- Use numbered steps for procedures, study plans, and action checklists.`,
          `- Highlight key findings, show calculation formulas/steps, cite exact challan/admission/record codes and dates, and honestly state when requested data is missing or unavailable.`,
          `STRICT CONFIDENTIALITY & PRIVACY RULES:`,
          `1. Only access records authorized for the caller via your tools.`,
          `2. Never disclose, speculate about, or describe internal cybersecurity architecture, defensive loop structures, firewall layers, control counts, Platform Owner private dashboards, Manasist AI, other institutions, or private internal support notes.`,
          `3. Never fabricate statistics, percentages, or record values.`,
        ].join('\n');

  const historySlice = convo.messages.slice(-10, -1);
  const inputTurns: Array<Record<string, unknown>> = [];
  for (const m of historySlice) {
    if (m.role === 'user') {
      inputTurns.push({ type: 'user_input', content: [{ type: 'text', text: m.text }] });
    } else {
      inputTurns.push({ type: 'model_output', content: [{ type: 'text', text: m.text }] });
    }
  }
  const finalUserPrompt = documentText
    ? `${message}\n\n---\nAttached Document Content (${documentName ?? 'document'}):\n${documentText.slice(0, 12000)}`
    : message;
  inputTurns.push({ type: 'user_input', content: [{ type: 'text', text: finalUserPrompt }] });

  const toolExecutions: Array<{ name: string; summary: string }> = [];

  let interaction = await ai.interactions.create({
    model: MODEL_NAME,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    input: inputTurns as any,
    system_instruction: systemInstruction,
    tools,
    store: false,
  });

  let accumulatedSteps: Array<Record<string, unknown>> = [...inputTurns];
  for (let round = 0; round < 2; round += 1) {
    const calls = (interaction.steps ?? []).filter(
      (step): step is Extract<typeof step, { type: 'function_call' }> => step.type === 'function_call'
    );
    if (calls.length === 0) break;

    const resultSteps = calls.map((call) => {
      const args = (call.arguments ?? {}) as Record<string, unknown>;
      const exec =
        assistant === 'manasist'
          ? executeManasistTool(call.name, args, user.name)
          : executeNovaTool(call.name, args, user);
      toolExecutions.push({ name: call.name, summary: exec.summary });
      return {
        type: 'function_result' as const,
        call_id: call.id,
        name: call.name,
        result: JSON.stringify(exec.result),
      };
    });

    accumulatedSteps = [
      ...accumulatedSteps,
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      ...((interaction.steps ?? []) as any[]),
      ...resultSteps,
    ];

    interaction = await ai.interactions.create({
      model: MODEL_NAME,
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      input: accumulatedSteps as any,
      system_instruction: systemInstruction,
      tools,
      store: false,
    });
  }

  const outputText = (interaction.output_text ?? '').trim() || 'No response text was returned by the model.';
  const reply: AIChatMessage = {
    id: `msg-${crypto.randomUUID().slice(0, 8)}`,
    role: 'assistant',
    text: outputText,
    createdAt: new Date().toISOString(),
    toolExecutions: toolExecutions.length > 0 ? toolExecutions : undefined,
  };
  convo.messages.push(reply);
  convo.updatedAt = reply.createdAt;
  saveVault();
  return { conversation: convo, reply };
}

import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import {
  DEFENSE_CONTROLS_100,
  SEVEN_SECURITY_LOOPS_BASE,
} from '../src/shared/securityCatalog';
import { evaluateEscalationThreshold } from '../src/shared/rules';
import type {
  QuarantineItem,
  SecurityIncident,
  SecurityLoopInfo,
  SecurityLoopStatus,
} from '../src/shared/types';
import { appendAuditLog, getVault, saveVault } from './vault';

const rateWindow = new Map<string, { count: number; resetAt: number }>();
const authFailMap = new Map<string, { count: number; lastAt: number }>();

const SUSPICIOUS_PATTERNS: Array<{ name: string; regex: RegExp; loop: 3 | 5 | 7 }> = [
  { name: 'SQL injection pattern', regex: /(\bunion\s+select\b|\bdrop\s+table\b|\bor\s+1\s*=\s*1\b|;\s*delete\s+from)/i, loop: 5 },
  { name: 'Script injection probe', regex: /(<script\b|javascript:|onerror\s*=|onload\s*=)/i, loop: 3 },
  { name: 'Path traversal sequence', regex: /(\.\.\/|\.\.\\|%2e%2e%2f|%2e%2e\\)/i, loop: 7 },
  { name: 'Null byte injection', regex: /(\x00|%00)/i, loop: 7 },
];

export function recordLoopInspection(loop: 1 | 2 | 3 | 4 | 5 | 6 | 7, blocked = false): void {
  const vault = getVault();
  vault.securityMetrics.loopInspections[loop] = (vault.securityMetrics.loopInspections[loop] ?? 0) + 1;
  vault.securityMetrics.lastEventByLoop[loop] = new Date().toISOString();
  if (blocked) {
    vault.securityMetrics.loopBlocked[loop] = (vault.securityMetrics.loopBlocked[loop] ?? 0) + 1;
    vault.securityMetrics.totalBlocked += 1;
  }
}

export function createSecurityIncident(params: {
  classification: string;
  category: SecurityIncident['category'];
  affectedLoop: 1 | 2 | 3 | 4 | 5 | 6 | 7;
  affectedComponent: string;
  severity: SecurityIncident['severity'];
  confidence: number;
  bypassedControls: number;
  evidence: string;
  containmentActions: string[];
  quarantineComponent?: string;
}): SecurityIncident {
  const vault = getVault();
  const id = `inc-${crypto.randomUUID().slice(0, 8)}`;
  const seq = String(vault.securityIncidents.length + 1).padStart(3, '0');
  const escalation = evaluateEscalationThreshold(
    params.bypassedControls,
    params.confidence,
    params.severity === 'critical' || params.confidence >= 85,
    vault.meta.platformConfig.escalationControlThreshold
  );

  const finalSeverity = escalation.escalated ? 'critical' : params.severity;
  const actions = [...params.containmentActions];
  if (escalation.escalated) {
    actions.push('75th-control escalation threshold activated — safe isolation engaged');
    vault.meta.safeIsolationMode = true;
    // Revoke non-owner sessions conservatively only on confirmed critical escalation
    for (const sess of vault.sessions) {
      if (sess.role !== 'PLATFORM_OWNER') {
        sess.revoked = true;
      }
    }
  }

  const incident: SecurityIncident = {
    id,
    incidentNo: `SEC-${new Date().getFullYear()}-${seq}`,
    detectedAt: new Date().toISOString(),
    classification: params.classification,
    category: escalation.escalated ? 'escalation_75' : params.category,
    affectedLoop: params.affectedLoop,
    affectedComponent: params.affectedComponent,
    severity: finalSeverity,
    confidence: params.confidence,
    bypassedControls: params.bypassedControls,
    evidence: params.evidence,
    containmentActions: actions,
    ownerNotified: true,
    status: escalation.escalated ? 'contained' : params.quarantineComponent ? 'quarantined' : 'active',
  };

  vault.securityIncidents.unshift(incident);
  if (vault.securityIncidents.length > 200) {
    vault.securityIncidents = vault.securityIncidents.slice(0, 200);
  }

  if (params.quarantineComponent && vault.meta.platformConfig.autoQuarantineEnabled) {
    const qItem: QuarantineItem = {
      id: `qrn-${crypto.randomUUID().slice(0, 8)}`,
      component: params.quarantineComponent,
      reason: params.classification,
      loopNumber: params.affectedLoop,
      quarantinedAt: new Date().toISOString(),
      status: 'quarantined',
      evidenceHash: crypto.createHash('sha256').update(params.evidence).digest('hex'),
    };
    vault.quarantineItems.unshift(qItem);
  }

  recordLoopInspection(params.affectedLoop, true);
  appendAuditLog({
    actor: 'Security Operations Engine',
    role: 'SYSTEM',
    tenantId: null,
    action: escalation.escalated ? 'CRITICAL_THRESHOLD_75' : 'SECURITY_INCIDENT_DETECTED',
    target: `${incident.incidentNo} (Loop ${params.affectedLoop})`,
    details: `${params.classification} — ${params.affectedComponent}`,
    severity: finalSeverity === 'critical' ? 'critical' : 'warning',
  });
  saveVault();
  return incident;
}

export function recordAuthFailure(ip: string, context: string): void {
  const now = Date.now();
  const prev = authFailMap.get(ip);
  if (!prev || now - prev.lastAt > 10 * 60 * 1000) {
    authFailMap.set(ip, { count: 1, lastAt: now });
  } else {
    prev.count += 1;
    prev.lastAt = now;
    if (prev.count === 5 || prev.count % 10 === 0) {
      createSecurityIncident({
        classification: `Repeated authentication failures (${prev.count} attempts)`,
        category: 'auth_anomaly',
        affectedLoop: 2,
        affectedComponent: context,
        severity: prev.count >= 10 ? 'high' : 'medium',
        confidence: 80,
        bypassedControls: 0,
        evidence: `Source ${ip} reached ${prev.count} failed logins within 10 minutes on ${context}.`,
        containmentActions: ['Logged anomaly on Loop 2', 'Applied auth failure correlation', 'Notified Platform Owner'],
      });
    }
  }
  recordLoopInspection(2, true);
}

export function sevenCircleMiddleware(req: Request, res: Response, next: NextFunction): void {
  // Security headers (Loop 4)
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('X-DNS-Prefetch-Control', 'off');

  const vault = getVault();
  vault.securityMetrics.totalRequests += 1;

  // Only inspect API traffic for loop metrics and payload probes
  if (!req.path.startsWith('/api/')) {
    return next();
  }

  recordLoopInspection(7);
  recordLoopInspection(4);

  // Dotfile blocking at outer edge (Loop 7)
  if (/\/\./.test(req.originalUrl)) {
    recordLoopInspection(7, true);
    res.status(403).json({ error: 'Access denied by perimeter screening.' });
    return;
  }

  // Per-IP sliding window rate limiter (Loop 4)
  const ip = req.ip || 'unknown';
  const now = Date.now();
  const limit = req.path.startsWith('/api/auth/')
    ? 40
    : Math.max(60, vault.meta.platformConfig.maxRequestsPerMinute);
  const entry = rateWindow.get(ip);
  if (!entry || now > entry.resetAt) {
    rateWindow.set(ip, { count: 1, resetAt: now + 60_000 });
  } else {
    entry.count += 1;
    if (entry.count > limit) {
      recordLoopInspection(4, true);
      res.setHeader('Retry-After', '30');
      res.status(429).json({ error: 'Rate limit exceeded. Please wait briefly before retrying.' });
      return;
    }
  }

  // Inspect decoded URL & query string for attack signatures (Loop 5 / Loop 7)
  const rawUrl = req.originalUrl || '';
  let decodedUrl = rawUrl;
  try {
    decodedUrl = decodeURIComponent(rawUrl.replace(/\+/g, ' '));
  } catch {
    recordLoopInspection(7, true);
    res.status(400).json({ error: 'Malformed URI rejected by perimeter screening.' });
    return;
  }
  const inspectTarget = `${rawUrl} ${decodedUrl}`;
  for (const pat of SUSPICIOUS_PATTERNS) {
    if (pat.regex.test(inspectTarget)) {
      createSecurityIncident({
        classification: `Detected ${pat.name} in request URL`,
        category: 'payload_probe',
        affectedLoop: pat.loop,
        affectedComponent: req.path,
        severity: 'medium',
        confidence: 78,
        bypassedControls: pat.loop === 7 ? 1 : 4,
        evidence: `Request from ${ip} matched ${pat.name} on path ${req.path}.`,
        containmentActions: [`Rejected at Loop ${pat.loop}`, 'Evidence recorded in Security Operations Manager'],
        quarantineComponent: `URL probe (${req.path})`,
      });
      res.status(400).json({ error: 'Request rejected by security inspection.' });
      return;
    }
  }

  recordLoopInspection(3);
  recordLoopInspection(5);
  next();
}

export function getSevenCircleOverview(): {
  loops: SecurityLoopInfo[];
  controls: typeof DEFENSE_CONTROLS_100;
  incidents: SecurityIncident[];
  quarantine: QuarantineItem[];
  safeIsolationMode: boolean;
  totalRequests: number;
  totalBlocked: number;
  activeIncidentCount: number;
  criticalIncidentCount: number;
} {
  const vault = getVault();
  const loops: SecurityLoopInfo[] = SEVEN_SECURITY_LOOPS_BASE.map((base) => {
    const loopIncidents = vault.securityIncidents.filter(
      (inc) => inc.affectedLoop === base.loopNumber && inc.status !== 'resolved'
    );
    const hasCritical = loopIncidents.some((i) => i.severity === 'critical');
    const hasHigh = loopIncidents.some((i) => i.severity === 'high');
    const hasQuarantined = loopIncidents.some((i) => i.status === 'quarantined');
    const hasAny = loopIncidents.length > 0;

    let status: SecurityLoopStatus = 'normal';
    if (vault.meta.safeIsolationMode && base.loopNumber <= 2) {
      status = 'isolated';
    } else if (hasCritical) {
      status = 'critical';
    } else if (hasQuarantined) {
      status = 'isolated';
    } else if (hasHigh) {
      status = 'threat_detected';
    } else if (hasAny) {
      status = 'suspicious';
    } else if ((vault.securityMetrics.loopInspections[base.loopNumber] ?? 0) > 0) {
      status = 'monitoring';
    }

    return {
      ...base,
      status,
      activeIncidents: loopIncidents.length,
      blockedCount: vault.securityMetrics.loopBlocked[base.loopNumber] ?? 0,
      inspectedCount: vault.securityMetrics.loopInspections[base.loopNumber] ?? 0,
      lastEventAt: vault.securityMetrics.lastEventByLoop[base.loopNumber] ?? vault.meta.createdAt,
    };
  });

  const activeIncidents = vault.securityIncidents.filter((i) => i.status !== 'resolved');
  const controls = DEFENSE_CONTROLS_100.map((ctrl) => {
    const isThresholdAlert =
      vault.meta.safeIsolationMode && ctrl.innerOrder >= vault.meta.platformConfig.escalationControlThreshold;
    return {
      ...ctrl,
      status: isThresholdAlert ? ('alert' as const) : ctrl.status,
    };
  });

  return {
    loops,
    controls,
    incidents: vault.securityIncidents,
    quarantine: vault.quarantineItems,
    safeIsolationMode: vault.meta.safeIsolationMode,
    totalRequests: vault.securityMetrics.totalRequests,
    totalBlocked: vault.securityMetrics.totalBlocked,
    activeIncidentCount: activeIncidents.length,
    criticalIncidentCount: activeIncidents.filter((i) => i.severity === 'critical').length,
  };
}

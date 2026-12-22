import type { DefenseControl, SecurityLoopInfo } from './types';

export const SEVEN_SECURITY_LOOPS_BASE: Array<Omit<SecurityLoopInfo, 'status' | 'activeIncidents' | 'blockedCount' | 'inspectedCount' | 'lastEventAt'>> = [
  {
    loopNumber: 1,
    name: 'Core Data Vault',
    shortName: 'Data Vault',
    position: 'Innermost Circle',
    description: 'Primary protected repository housing all institutional, academic, student, financial, and HR records. Never directly reachable from external callers.',
    capabilities: [
      'AES-256-GCM encryption at rest when key configured',
      'Tenant-scoped query enforcement on every read and write',
      'SHA-256 integrity verification and atomic writes',
      'Immutable backup snapshots with restore validation',
      'Access auditing for privileged mutations',
    ],
  },
  {
    loopNumber: 2,
    name: 'Identity & Access Protection',
    shortName: 'Identity & IAM',
    position: 'Circle 2',
    description: 'Verifies every caller via scrypt-hashed credentials, opaque HttpOnly server-managed sessions, persistent owner controls, and granular RBAC permissions.',
    capabilities: [
      'scrypt credential hashing & timing-safe comparison',
      'HttpOnly, SameSite=None, Partitioned session cookies',
      'Role-based & resource-ownership authorization',
      'Instant session revocation and device tracking',
      'Failed-login anomaly detection and audit trail',
    ],
  },
  {
    loopNumber: 3,
    name: 'Application Protection',
    shortName: 'App Shield',
    position: 'Circle 3',
    description: 'Validates all API requests using Zod schemas, CSRF origin checks, strict output encoding, and payload pattern inspection before reaching business logic.',
    capabilities: [
      'Schema validation for all mutable endpoints',
      'Origin & custom-header CSRF verification',
      'Safe React text binding against XSS',
      'SQLi, path-traversal, and script probe rejection',
      'Tenant boundary enforcement inside controllers',
    ],
  },
  {
    loopNumber: 4,
    name: 'Network Protection',
    shortName: 'Network Guard',
    position: 'Circle 4',
    description: 'Controls request velocity, origin trust boundaries, HTTP security headers, and segmented API routing between public, tenant, support, and owner surfaces.',
    capabilities: [
      'Per-IP sliding window rate limiting',
      'Strict security headers (nosniff, Referrer-Policy)',
      'Segmented Express router namespaces',
      'Proxy-aware IP and HTTPS protocol resolution',
      'Request size caps preventing payload flooding',
    ],
  },
  {
    loopNumber: 5,
    name: 'Threat Detection & Analysis',
    shortName: 'Threat Intel',
    position: 'Circle 5',
    description: 'Evaluates incoming requests, repeated authentication failures, cross-tenant probes, and anomalous payloads to classify potential threats in real time.',
    capabilities: [
      'Signature inspection for suspicious payloads',
      'Repeated authentication failure correlation',
      'Cross-tenant access attempt detection',
      'Confidence-scored incident classification',
      'Real-time event recording into Operations Manager',
    ],
  },
  {
    loopNumber: 6,
    name: 'Containment & Recovery',
    shortName: 'Containment',
    position: 'Circle 6',
    description: 'Isolates suspicious items, quarantines flagged inputs, revokes compromised sessions, manages safe-isolation mode, and verifies clean backup restoration.',
    capabilities: [
      'Quarantine registry with SHA-256 evidence hashes',
      'Immediate session revocation on threat events',
      'Safe-isolation platform state for critical events',
      'Backup verification prior to recovery',
      'Forensic evidence preservation without data loss',
    ],
  },
  {
    loopNumber: 7,
    name: 'External Shield',
    shortName: 'External Edge',
    position: 'Outermost Circle',
    description: 'First perimeter boundary screening every incoming HTTP request before internal routing, applying request filtering, rate budgets, and outer telemetry.',
    capabilities: [
      'Perimeter request screening and method allowlisting',
      'Blocked-agent and malformed path filtering',
      'Edge velocity budgeting before auth parsing',
      'Outer boundary security event forwarding',
      'Isolated response sanitization on errors',
    ],
  },
];

const CONTROL_TEMPLATES: Array<{
  loopNumber: 1 | 2 | 3 | 4 | 5 | 6 | 7;
  category: string;
  items: Array<[string, string, string, string]>;
}> = [
  {
    loopNumber: 1,
    category: 'Core Data Vault & Encryption',
    items: [
      ['Vault Encryption at Rest', 'Protect stored institutional records from disk exposure', 'Core Data Vault file', 'AES-256-GCM authenticated encryption'],
      ['Vault Integrity Hashing', 'Detect unauthorized tampering of persisted vault state', 'Core Data Vault file', 'SHA-256 checksum recomputation'],
      ['Atomic Disk Writes', 'Prevent partial or corrupted writes during crashes', 'Core Data Vault', 'Write-to-temp then atomic rename'],
      ['Tenant ID Mandatory Scoping', 'Prevent cross-tenant record leakage in repository layer', 'All tenant collections', 'Strict tenantId predicate filter'],
      ['No Direct External DB Access', 'Ensure external callers never query storage directly', 'Core Data Vault', 'Internal service-only module encapsulation'],
      ['Immutable Snapshot Backups', 'Retain point-in-time recovery archives', 'Backup archive directory', 'Timestamped snapshot copies'],
      ['Backup Checksum Validation', 'Verify backups are intact before any restore', 'Backup archives', 'SHA-256 hash comparison'],
      ['Separate Backup Directory', 'Isolate recovery copies from live data file', 'Backup storage', 'Dedicated backups namespace'],
      ['Least-Privilege Data API', 'Expose only typed CRUD helpers to routes', 'Vault collections', 'Scoped repository interface'],
      ['Sensitive Field Redaction', 'Strip password hashes and tokens from API outputs', 'User & session records', 'Explicit projection mappers'],
      ['Audit Log Append Discipline', 'Preserve chronological record of privileged mutations', 'Audit log collection', 'Append-only log helper'],
      ['Safe-Isolation Write Gate', 'Halt non-owner mutations during critical lockdown', 'Core Data Vault writes', 'Lockdown middleware check'],
      ['Schema Version Tagging', 'Track vault structure compatibility on boot', 'Vault metadata', 'Monotonic schema version check'],
      ['Owner Secret Separation', 'Prevent hardcoded owner secrets in vault code', 'Owner credentials', 'Environment variable lookup + scrypt hash'],
      ['Session Token Hashing', 'Protect session tokens even if vault file is read', 'Session table', 'SHA-256 digest storage'],
      ['Private Note Isolation', 'Keep internal support notes outside customer payloads', 'Support ticket messages', 'Role-gated projection filter'],
      ['AI Conversation Isolation', 'Separate Manasist private threads from Nova tenants', 'AI conversations', 'Assistant + ownerId + tenantId scoping'],
      ['Structured Recovery Check', 'Confirm vault parses cleanly after backup restoration', 'Core Data Vault', 'Pre-swap JSON & schema check'],
    ],
  },
  {
    loopNumber: 2,
    category: 'Identity & Access Management',
    items: [
      ['scrypt Password Hashing', 'Store passwords safely against brute-force cracking', 'User accounts', 'Node crypto scrypt with per-user salt'],
      ['Timing-Safe Verification', 'Prevent timing side-channel leaks on secret checks', 'Login & owner auth', 'crypto.timingSafeEqual comparison'],
      ['Opaque CSPRNG Tokens', 'Eliminate predictable session identifiers', 'Active sessions', '32-byte crypto.randomBytes base64url'],
      ['HttpOnly Session Cookies', 'Block client-side scripts from reading session tokens', 'Browser session', 'HttpOnly Set-Cookie attribute'],
      ['SameSite Partitioned Cookies', 'Isolate session cookies inside cross-origin iframes', 'Browser session', 'SameSite=None; Partitioned flags'],
      ['Persistent Owner Session Cap', 'Support configured owner duration with sliding renewal', 'Owner session', 'Server expiry + RFC cookie max-age'],
      ['Explicit Logout Invalidation', 'Terminate session immediately upon sign-out', 'Session record', 'Server-side revoked flag + cookie clear'],
      ['Owner Session Revocation', 'Allow revoking any active device session remotely', 'All sessions', 'Targeted DELETE/revoke endpoint'],
      ['One-Time Owner Claim Lock', 'Disable initial bootstrap claim once configured', 'Owner access setup', 'Vault claim lock + env override'],
      ['Env Credential Precedence', 'Let secret manager always override fallback hashes', 'Owner auth', 'Conditional process.env precedence'],
      ['No Public Owner Signup', 'Prevent external users from registering as owner', 'Owner role', 'Static registration role allowlist'],
      ['Strict RBAC Permission Matrix', 'Check granular action rights on every protected route', 'All ERP modules', 'hasPermission(role, permission)'],
      ['Student Record Self-Scope', 'Restrict students strictly to their own profile', 'Student portal API', 'studentId ownership assertion'],
      ['Parent Child-Link Scope', 'Restrict parents to linked children only', 'Parent portal API', 'linkedStudentIds inclusion check'],
      ['Support Office Role Gate', 'Hide internal support console from institutions', 'Support office API', 'SUPPORT_AGENT / OWNER check'],
    ],
  },
  {
    loopNumber: 3,
    category: 'Application & API Protection',
    items: [
      ['Zod Body Validation', 'Reject malformed or unexpected request payloads', 'All POST/PATCH routes', 'Typed Zod schema parsing'],
      ['CSRF Origin Validation', 'Block cross-site state-changing requests', 'Cookie-auth mutations', 'Origin vs Host or X-Requested-With check'],
      ['XSS-Safe React Bindings', 'Prevent script injection in rendered UI text', 'Frontend views', 'Auto-escaped JSX without innerHTML'],
      ['URL Scheme Validation', 'Reject javascript: and data: links', 'Dynamic links & uploads', 'Strict https:/http:/relative checks'],
      ['Path Traversal Guard', 'Confine file lookups strictly inside base folder', 'Backup & file routes', 'path.resolve + sep prefix verification'],
      ['JSON Payload Size Limit', 'Prevent memory exhaustion via oversized bodies', 'Express JSON parser', '1 MB strict body limit'],
      ['Content-Type Enforcement', 'Accept structured JSON only on API mutations', 'API endpoints', 'Express JSON middleware'],
      ['Cross-Tenant Write Block', 'Prevent tenant ID spoofing in request bodies', 'Tenant mutations', 'Server overwrites tenantId from session'],
      ['Explicit Error Responses', 'Avoid leaking stack traces to external callers', 'Global error handler', 'Sanitized JSON error envelope'],
      ['Parameter Type Normalization', 'Coerce query IDs safely to strings', 'Route parameters', 'Explicit string parsing'],
      ['Prompt Injection Guardrails', 'Enforce server-side role limits inside AI prompts', 'Nova & Manasist AI', 'System instructions + scoped tool handlers'],
      ['Human-Image Prohibition', 'Block any request asking Manasist for human imagery', 'Manasist AI route', 'Pre-flight rule + system prohibition'],
      ['Module Activation Gate', 'Respect each institution enabled modules list', 'Institutional workspace', 'Tenant enabledModules check'],
      ['Destructive Action Audit', 'Record approval, deletion, and restore operations', 'Owner & admin actions', 'Automatic audit log entry'],
      ['Numeric Range Clamping', 'Prevent invalid marks, negative fees, or quantities', 'Academic & finance APIs', 'Zod min/max constraints'],
    ],
  },
  {
    loopNumber: 4,
    category: 'Network & Boundary Security',
    items: [
      ['Per-IP Rate Limiting', 'Throttle excessive request bursts automatically', 'All API routes', 'Sliding-window memory counter'],
      ['Auth Endpoint Throttling', 'Slow down repeated credential guessing', 'Login endpoints', 'Tighter auth-route request budget'],
      ['nosniff Response Header', 'Prevent MIME-type confusion attacks', 'HTTP responses', 'X-Content-Type-Options: nosniff'],
      ['Referrer Policy Header', 'Limit sensitive URL leakage to external hosts', 'HTTP responses', 'strict-origin-when-cross-origin'],
      ['DNS Prefetch Control', 'Restrict speculative DNS lookups', 'HTTP responses', 'X-DNS-Prefetch-Control: off'],
      ['Powered-By Removal', 'Avoid advertising framework version fingerprints', 'HTTP responses', 'app.disable x-powered-by'],
      ['Trust Proxy Configuration', 'Honor reverse proxy protocol and client IP headers', 'Express server', 'app.set trust proxy 1'],
      ['Segmented Route Namespaces', 'Separate public, tenant, support, and owner routes', 'Express router', 'Mounted path prefixes + middleware'],
      ['Strict CORS Discipline', 'Disallow wildcard origins on credentialed routes', 'API endpoints', 'Same-origin & matched Origin policy'],
      ['HTTPS Cookie Detection', 'Set Secure cookie attribute on TLS traffic', 'Auth cookies', 'req.secure / x-forwarded-proto check'],
      ['Internal AI Proxy Route', 'Keep Gemini API key completely off the browser', 'Server AI client', 'Express /api/ai/* proxy'],
      ['Response Compression Safety', 'Avoid echoing untrusted headers in responses', 'HTTP pipeline', 'Controlled header emission'],
      ['Method Allowlist Checks', 'Reject unexpected HTTP verbs on sensitive paths', 'API endpoints', 'Explicit Express verb handlers'],
      ['Server Health Probe Route', 'Expose minimal liveness without secrets', 'Health endpoint', 'Sanitized status response'],
    ],
  },
  {
    loopNumber: 5,
    category: 'Threat Detection & Intelligence',
    items: [
      ['SQL Injection Pattern Scan', 'Detect classic SQLi probe syntax in request inputs', 'Incoming request body/query', 'Regex signature scanner'],
      ['XSS Probe Pattern Scan', 'Flag script tags and inline event handlers', 'Incoming request body/query', 'Signature inspection middleware'],
      ['Path Traversal Probe Scan', 'Detect directory traversal sequences in inputs', 'URL & query strings', 'Traversal sequence matcher'],
      ['Repeated Login Failure Alert', 'Correlate failed logins from the same source', 'Auth endpoints', 'Per-IP failure counter'],
      ['Cross-Tenant Probe Detection', 'Alert immediately on unauthorized tenant access attempts', 'Tenant APIs', 'Authorization mismatch hook'],
      ['Suspicious Tool Call Auditing', 'Log every AI tool invocation and outcome', 'Manasist & Nova AI', 'Tool execution recorder'],
      ['Incident Severity Scoring', 'Classify alerts from low to critical accurately', 'Security Operations', 'Rule-based severity classifier'],
      ['Confidence Assessment', 'Avoid treating unverified noise as confirmed breaches', 'Security Incidents', 'Explicit 0–100 confidence field'],
      ['Unknown Malware Labeling', 'Never invent fake malware names for unknown probes', 'Incident records', 'Honest classification policy'],
      ['Control Bypass Tracking', 'Record which layer detected or halted an event', 'Security Incidents', 'affectedLoop + bypassedControls'],
      ['75th-Control Threshold Logic', 'Escalate only verified high-confidence deep threats', 'Core Data Vault boundary', 'evaluateEscalationThreshold()'],
      ['Real-Time Event Feed Recording', 'Surface newly detected events immediately in Owner Deck', 'Owner Security Manager', 'Live incident collection updates'],
      ['Owner Notification Flagging', 'Mark critical incidents for immediate owner review', 'Incident workflow', 'ownerNotified tracking field'],
    ],
  },
  {
    loopNumber: 6,
    category: 'Containment, Quarantine & Recovery',
    items: [
      ['Suspicious Payload Quarantine', 'Isolate flagged items without destroying evidence', 'Quarantine store', 'Quarantine record + SHA-256 hash'],
      ['Evidence Preservation Policy', 'Keep forensic indicators intact during containment', 'Security incidents', 'Immutable evidence string field'],
      ['Session Freeze on Escalation', 'Revoke compromised sessions without wiping tenant data', 'Active sessions', 'Bulk/targeted revocation handler'],
      ['Safe-Isolation Lockdown Mode', 'Place platform in protected read/owner-only state', 'Write endpoints', 'safeIsolationMode global flag'],
      ['Owner Recovery Authorization', 'Require Platform Owner to lift safe isolation', 'System recovery', 'Owner-only restore endpoint'],
      ['Pre-Restore Integrity Gate', 'Validate backup hash prior to restoring state', 'Backup recovery', 'SHA-256 verification step'],
      ['Quarantine Release Workflow', 'Allow reviewed false positives to be cleared safely', 'Quarantine records', 'Owner-audited status transition'],
      ['Quarantine Destruction Log', 'Record irreversible removal of confirmed bad artifacts', 'Quarantine records', 'Status transition + audit entry'],
      ['Non-Destructive Defense Policy', 'Keep defensive loops active while isolating threats', 'Loops 1–7', 'Independent loop status design'],
      ['Graceful Upstream AI Fallback', 'Report AI API failures honestly without crashing app', 'AI endpoints', 'Typed HTTP error envelope'],
      ['Recovery Verification Audit', 'Log timestamp and actor for every recovery action', 'Audit logs', 'Critical severity audit record'],
      ['Incident Resolution Notes', 'Document root cause before marking incident resolved', 'Security incidents', 'Resolution metadata fields'],
      ['Post-Recovery Health Check', 'Re-verify vault integrity hash after restoration', 'Core Data Vault', 'Vault checksum endpoint'],
    ],
  },
  {
    loopNumber: 7,
    category: 'External Shield & Perimeter',
    items: [
      ['Edge Request Screening', 'Inspect incoming URLs and headers before routing', 'Perimeter middleware', 'First-in Express security layer'],
      ['Malformed URI Rejection', 'Reject broken percent-encoding probes cleanly', 'Express edge', 'URI decoding guard'],
      ['Null Byte Input Blocking', 'Reject null-byte injection attempts at outer edge', 'URL & query strings', 'Edge null-byte filter'],
      ['Global Request Counter', 'Track real incoming traffic without mock telemetry', 'Security metrics', 'In-vault incremented counter'],
      ['Blocked Traffic Accounting', 'Record exact count of rejected probes and bursts', 'Security metrics', 'Loop-attributed block counters'],
      ['Outer Boundary Event Forwarding', 'Report edge anomalies directly to Security Operations', 'Security incidents', 'Automatic Loop 7 event creation'],
      ['Header Length Hygiene', 'Guard against oversized header abuse', 'HTTP edge', 'Node/Express header limits'],
      ['Dotfile Access Blocking', 'Deny direct HTTP requests targeting hidden dotfiles', 'Static file routes', 'Explicit dotfile rejection rule'],
      ['Bot & Scanner Probe Flagging', 'Tag repeated 404/probe paths for operator review', 'Edge middleware', 'Suspicious path detector'],
      ['Clean Production Error Surface', 'Strip internal paths and secrets from outer responses', 'HTTP responses', 'Standardized JSON error messages'],
      ['External Threat Readiness Check', 'Document WAF/CDN integration boundaries honestly', 'Security catalogue', 'Explicit perimeter config status'],
      ['Rate-Limit Retry-After Signal', 'Communicate backoff clearly on throttled responses', 'HTTP 429 responses', 'Standard Retry-After header'],
    ],
  },
];

// Build exact 100-control catalog ordered from Loop 1 (innermost, 1) to Loop 7 (outermost, 100)
export const DEFENSE_CONTROLS_100: DefenseControl[] = (() => {
  const result: DefenseControl[] = [];
  let innerOrder = 1;
  for (const group of CONTROL_TEMPLATES) {
    for (const [name, purpose, protectedAsset, method] of group.items) {
      if (innerOrder > 100) break;
      result.push({
        id: `CTRL-${String(innerOrder).padStart(3, '0')}`,
        innerOrder,
        outerOrder: 101 - innerOrder,
        loopNumber: group.loopNumber,
        category: group.category,
        name,
        purpose,
        protectedAsset,
        method,
        status: innerOrder === 75 ? 'monitoring' : 'active',
        testingProcedure: `Verify ${name.toLowerCase()} enforcement against simulated invalid input or unauthorized request.`,
        failureResponse:
          innerOrder >= 75
            ? 'Critical 75th-control escalation threshold check: notify Platform Owner, preserve evidence, isolate affected service.'
            : `Record incident on Loop ${group.loopNumber}, notify Platform Owner, and engage next inner security circle.`,
      });
      innerOrder += 1;
    }
  }
  return result;
})();

export const ESCALATION_CONTROL_INNER = 75;
export const ESCALATION_CONTROL_OUTER = 25;

import crypto from 'node:crypto';
import type { Request, Response } from 'express';

export const SESSION_COOKIE_NAME = 'synvora_session';
// RFC 6265bis / Chromium clamps cookie Max-Age to 400 days; server DB stores full configured duration and slides renewal.
const BROWSER_MAX_COOKIE_SECONDS = 400 * 24 * 60 * 60;

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  if (!storedHash || !storedHash.includes(':')) return false;
  const [salt, keyHex] = storedHash.split(':');
  if (!salt || !keyHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const storedBuf = Buffer.from(keyHex, 'hex');
  if (derived.length !== storedBuf.length) return false;
  return crypto.timingSafeEqual(derived, storedBuf);
}

export function safeCompareStrings(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) {
    // Burn equivalent CPU time against timing probes
    crypto.timingSafeEqual(bufA, bufA);
    return false;
  }
  return crypto.timingSafeEqual(bufA, bufB);
}

export function createSessionToken(): string {
  return crypto.randomBytes(32).toString('base64url');
}

export function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export function parseCookies(req: Request): Record<string, string> {
  const header = req.headers.cookie;
  if (!header) return {};
  const result: Record<string, string> = {};
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) {
      result[key] = decodeURIComponent(val);
    }
  }
  return result;
}

export function getRequestToken(req: Request): string | null {
  const cookies = parseCookies(req);
  if (cookies[SESSION_COOKIE_NAME]) {
    return cookies[SESSION_COOKIE_NAME];
  }
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const bearer = authHeader.slice(7).trim();
    if (bearer.length >= 20) return bearer;
  }
  return null;
}

export function isHttpsOrLocalhost(req: Request): boolean {
  const proto = String(req.headers['x-forwarded-proto'] ?? '').toLowerCase();
  const host = String(req.headers['x-forwarded-host'] ?? req.headers.host ?? '').toLowerCase();
  if (req.secure || proto.includes('https')) return true;
  if (host.startsWith('localhost') || host.startsWith('127.0.0.1')) return true;
  return false;
}

export function setSessionCookie(req: Request, res: Response, token: string, days: number): void {
  const requestedSeconds = Math.max(60, Math.floor(days * 24 * 60 * 60));
  const maxAge = Math.min(requestedSeconds, BROWSER_MAX_COOKIE_SECONDS);
  const secure = isHttpsOrLocalhost(req);
  const attrs = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    `Max-Age=${maxAge}`,
    'HttpOnly',
  ];
  if (secure) {
    attrs.push('Secure', 'SameSite=None', 'Partitioned');
  } else {
    attrs.push('SameSite=Lax');
  }
  res.setHeader('Set-Cookie', attrs.join('; '));
}

export function clearSessionCookie(req: Request, res: Response): void {
  const secure = isHttpsOrLocalhost(req);
  const attrs = [
    `${SESSION_COOKIE_NAME}=`,
    'Path=/',
    'Max-Age=0',
    'HttpOnly',
  ];
  if (secure) {
    attrs.push('Secure', 'SameSite=None', 'Partitioned');
  } else {
    attrs.push('SameSite=Lax');
  }
  res.setHeader('Set-Cookie', attrs.join('; '));
}

export function verifyCsrfProtection(req: Request): boolean {
  if (req.method === 'GET' || req.method === 'HEAD' || req.method === 'OPTIONS') {
    return true;
  }
  // Custom header check (cannot be sent cross-origin by simple HTML forms without CORS preflight)
  const requestedWith = String(req.headers['x-requested-with'] ?? '');
  if (requestedWith === 'SYNVORA') {
    return true;
  }
  // Authorization Bearer header is immune to ambient cookie CSRF
  const authHeader = String(req.headers.authorization ?? '');
  if (authHeader.startsWith('Bearer ')) {
    return true;
  }
  // Origin / Host match check
  const origin = req.headers.origin;
  if (!origin) return true; // non-browser CLI/curl same-host calls without Origin
  try {
    const originHost = new URL(origin).host.toLowerCase();
    const expectedHost = String(req.headers['x-forwarded-host'] ?? req.headers.host ?? '').toLowerCase();
    if (expectedHost && originHost === expectedHost) {
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

export function getOwnerEnvConfig(): {
  configured: boolean;
  name: string;
  accessCode: string;
  role: 'PLATFORM_OWNER';
  sessionDays: number;
} {
  const name = (process.env.PLATFORM_OWNER_NAME ?? '').trim();
  const accessCode = (process.env.PLATFORM_OWNER_ACCESS_CODE ?? '').trim();
  const rawDays = Number(process.env.OWNER_SESSION_DAYS ?? '36500');
  const sessionDays = Number.isFinite(rawDays) && rawDays >= 1 ? Math.min(rawDays, 36500) : 36500;
  return {
    configured: Boolean(accessCode.length > 0),
    name: name || 'Husnain Javed',
    accessCode,
    role: 'PLATFORM_OWNER',
    sessionDays,
  };
}

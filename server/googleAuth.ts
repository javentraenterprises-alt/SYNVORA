export interface VerifiedGoogleIdentity {
  sub: string;
  email: string;
  emailVerified: boolean;
  name: string;
  picture?: string;
  issuer: string;
  audience: string;
  expiresAt: number;
}

const VALID_ISSUERS = new Set(['https://accounts.google.com', 'accounts.google.com']);

export function getGoogleAuthConfig() {
  const clientId = (process.env.GOOGLE_CLIENT_ID ?? '').trim();
  return {
    configured: clientId.length > 10 && clientId.includes('.apps.googleusercontent.com'),
    clientId,
  };
}

/**
 * Verifies a Google Identity Services ID token strictly server-side against
 * Google's official tokeninfo endpoint. Checks issuer, intended audience,
 * expiration, verified email claim, and extracts Google's stable `sub` identity.
 */
export async function verifyGoogleIdToken(idToken: string): Promise<
  { ok: true; identity: VerifiedGoogleIdentity } | { ok: false; error: string }
> {
  const cfg = getGoogleAuthConfig();
  if (!cfg.configured) {
    return {
      ok: false,
      error: 'Google Sign-In is not configured on this server yet (GOOGLE_CLIENT_ID required).',
    };
  }
  const trimmed = idToken.trim();
  if (trimmed.length < 40 || trimmed.split('.').length !== 3) {
    return { ok: false, error: 'Invalid Google authentication token format.' };
  }

  try {
    const url = `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(trimmed)}`;
    const response = await fetch(url, {
      method: 'GET',
      headers: { Accept: 'application/json' },
    });
    if (!response.ok) {
      return { ok: false, error: 'Google rejected this authentication token. Please try signing in again.' };
    }
    const payload = (await response.json()) as Record<string, string | undefined>;
    const iss = payload.iss ?? '';
    const aud = payload.aud ?? '';
    const sub = payload.sub ?? '';
    const email = (payload.email ?? '').trim().toLowerCase();
    const emailVerified = payload.email_verified === 'true';
    const exp = Number(payload.exp ?? '0');

    if (!VALID_ISSUERS.has(iss)) {
      return { ok: false, error: 'Invalid token issuer.' };
    }
    if (aud !== cfg.clientId) {
      return { ok: false, error: 'Token audience does not match this application.' };
    }
    if (!Number.isFinite(exp) || exp * 1000 <= Date.now()) {
      return { ok: false, error: 'Google authentication token has expired.' };
    }
    if (!sub || sub.length < 5) {
      return { ok: false, error: 'Missing Google account subject identifier.' };
    }
    if (!email || !emailVerified) {
      return { ok: false, error: 'Your Google account email must be verified to continue.' };
    }

    return {
      ok: true,
      identity: {
        sub,
        email,
        emailVerified,
        name: (payload.name ?? email.split('@')[0] ?? 'SYNVORA User').trim().slice(0, 100),
        picture: payload.picture,
        issuer: iss,
        audience: aud,
        expiresAt: exp * 1000,
      },
    };
  } catch {
    return { ok: false, error: 'Unable to verify Google authentication token right now.' };
  }
}

import crypto from 'node:crypto';
import type { Request } from 'express';
import { isValidPasskeyMetadata } from '../src/shared/rules';
import type { PasskeyCredential, UserRole } from '../src/shared/types';
import { getVault, saveVault } from './vault';

const CHALLENGE_TTL_MS = 5 * 60 * 1000;

export function getRpId(req: Request): string {
  const rawHost = String(req.headers['x-forwarded-host'] ?? req.headers.host ?? 'localhost');
  const host = rawHost.split(',')[0].trim().split(':')[0].toLowerCase();
  return host || 'localhost';
}

export function getExpectedOrigin(req: Request): string {
  const originHeader = req.headers.origin;
  if (originHeader && typeof originHeader === 'string') return originHeader;
  const proto = String(req.headers['x-forwarded-proto'] ?? (req.secure ? 'https' : 'http')).split(',')[0].trim();
  const host = String(req.headers['x-forwarded-host'] ?? req.headers.host ?? 'localhost:3000').split(',')[0].trim();
  return `${proto}://${host}`;
}

function purgeExpiredChallenges(): void {
  const vault = getVault();
  const now = Date.now();
  vault.webauthnChallenges = vault.webauthnChallenges.filter(
    (c) => !c.used && new Date(c.expiresAt).getTime() > now
  );
}

export function issueChallenge(params: {
  purpose: 'register' | 'login';
  userId?: string;
  email?: string;
}): { id: string; challenge: string; expiresAt: string } {
  purgeExpiredChallenges();
  const vault = getVault();
  const challenge = crypto.randomBytes(32).toString('base64url');
  const id = `chg-${crypto.randomUUID().slice(0, 8)}`;
  const expiresAt = new Date(Date.now() + CHALLENGE_TTL_MS).toISOString();
  vault.webauthnChallenges.push({
    id,
    challenge,
    purpose: params.purpose,
    userId: params.userId,
    email: params.email?.toLowerCase(),
    expiresAt,
    used: false,
  });
  saveVault();
  return { id, challenge, expiresAt };
}

function parseClientData(clientDataJSONBase64Url: string): {
  type: string;
  challenge: string;
  origin: string;
} {
  const decoded = Buffer.from(clientDataJSONBase64Url, 'base64url').toString('utf8');
  return JSON.parse(decoded) as { type: string; challenge: string; origin: string };
}

function verifyOriginMatches(clientOrigin: string, req: Request): boolean {
  try {
    const cUrl = new URL(clientOrigin);
    const rpId = getRpId(req);
    return (
      cUrl.hostname.toLowerCase() === rpId ||
      cUrl.hostname.toLowerCase().endsWith(`.${rpId}`) ||
      (rpId === 'localhost' && (cUrl.hostname === 'localhost' || cUrl.hostname === '127.0.0.1'))
    );
  } catch {
    return false;
  }
}

export function verifyAndStoreRegistration(params: {
  req: Request;
  challengeId: string;
  userId: string;
  userEmail: string;
  role: UserRole;
  tenantId: string | null;
  credentialId: string;
  deviceName: string;
  publicKeySpki: string;
  clientDataJSON: string;
  transports?: string[];
}): { ok: boolean; error?: string; credential?: PasskeyCredential } {
  purgeExpiredChallenges();
  const vault = getVault();
  const rec = vault.webauthnChallenges.find(
    (c) => c.id === params.challengeId && c.purpose === 'register' && c.userId === params.userId && !c.used
  );
  if (!rec) {
    return { ok: false, error: 'Registration challenge expired or invalid. Please try again.' };
  }

  let clientData: { type: string; challenge: string; origin: string };
  try {
    clientData = parseClientData(params.clientDataJSON);
  } catch {
    return { ok: false, error: 'Invalid WebAuthn clientDataJSON payload.' };
  }

  if (clientData.type !== 'webauthn.create') {
    return { ok: false, error: 'Unexpected WebAuthn ceremony type.' };
  }
  if (clientData.challenge !== rec.challenge) {
    return { ok: false, error: 'Challenge mismatch during passkey registration.' };
  }
  if (!verifyOriginMatches(clientData.origin, params.req)) {
    return { ok: false, error: 'Passkey origin does not match this domain.' };
  }

  const cleanDeviceName = params.deviceName.trim().slice(0, 80) || 'Authorized Passkey Device';
  const candidate: Partial<PasskeyCredential> = {
    credentialId: params.credentialId,
    deviceName: cleanDeviceName,
    publicKeySpki: params.publicKeySpki,
  };
  if (!isValidPasskeyMetadata(candidate)) {
    return { ok: false, error: 'Invalid passkey public key metadata.' };
  }

  // Validate SPKI public key actually parses via Node crypto (ensures genuine public key, never raw biometric data)
  try {
    const spkiBuf = Buffer.from(params.publicKeySpki, 'base64url');
    crypto.createPublicKey({ key: spkiBuf, format: 'der', type: 'spki' });
  } catch {
    return { ok: false, error: 'Authenticator did not supply a valid SPKI public key.' };
  }

  if (vault.passkeys.some((p) => p.credentialId === params.credentialId && !p.revoked)) {
    return { ok: false, error: 'This authenticator device is already registered.' };
  }

  rec.used = true;
  const saved: PasskeyCredential = {
    id: `pk-${crypto.randomUUID().slice(0, 8)}`,
    credentialId: params.credentialId,
    userId: params.userId,
    userEmail: params.userEmail,
    role: params.role,
    tenantId: params.tenantId,
    deviceName: cleanDeviceName,
    publicKeySpki: params.publicKeySpki,
    counter: 0,
    transports: Array.isArray(params.transports) ? params.transports.slice(0, 6) : [],
    createdAt: new Date().toISOString(),
    revoked: false,
  };
  vault.passkeys.unshift(saved);
  saveVault();
  return { ok: true, credential: saved };
}

export function verifyAssertion(params: {
  req: Request;
  challengeId: string;
  credentialId: string;
  authenticatorData: string;
  clientDataJSON: string;
  signature: string;
}): { ok: boolean; error?: string; credential?: PasskeyCredential } {
  purgeExpiredChallenges();
  const vault = getVault();
  const rec = vault.webauthnChallenges.find(
    (c) => c.id === params.challengeId && c.purpose === 'login' && !c.used
  );
  if (!rec) {
    return { ok: false, error: 'Passkey sign-in challenge expired. Please try again.' };
  }
  const cred = vault.passkeys.find((p) => p.credentialId === params.credentialId && !p.revoked);
  if (!cred) {
    return { ok: false, error: 'Passkey not recognized or has been revoked.' };
  }

  let clientData: { type: string; challenge: string; origin: string };
  try {
    clientData = parseClientData(params.clientDataJSON);
  } catch {
    return { ok: false, error: 'Invalid WebAuthn clientDataJSON.' };
  }
  if (clientData.type !== 'webauthn.get' || clientData.challenge !== rec.challenge) {
    return { ok: false, error: 'Passkey challenge verification failed.' };
  }
  if (!verifyOriginMatches(clientData.origin, params.req)) {
    return { ok: false, error: 'Passkey origin validation failed.' };
  }

  const authDataBuf = Buffer.from(params.authenticatorData, 'base64url');
  if (authDataBuf.length < 37) {
    return { ok: false, error: 'Invalid authenticatorData payload.' };
  }

  // Verify RP ID hash matches SHA-256(rpId)
  const expectedRpHash = crypto.createHash('sha256').update(getRpId(params.req)).digest();
  if (!crypto.timingSafeEqual(authDataBuf.subarray(0, 32), expectedRpHash)) {
    return { ok: false, error: 'Authenticator RP ID mismatch.' };
  }

  // Check User Present flag (bit 0)
  const flags = authDataBuf[32];
  if ((flags & 0x01) === 0) {
    return { ok: false, error: 'User presence check failed on authenticator.' };
  }

  const clientDataRaw = Buffer.from(params.clientDataJSON, 'base64url');
  const clientDataHash = crypto.createHash('sha256').update(clientDataRaw).digest();
  const signedPayload = Buffer.concat([authDataBuf, clientDataHash]);
  const signatureBuf = Buffer.from(params.signature, 'base64url');

  let verified = false;
  try {
    const spkiBuf = Buffer.from(cred.publicKeySpki, 'base64url');
    const pubKey = crypto.createPublicKey({ key: spkiBuf, format: 'der', type: 'spki' });
    const alg = pubKey.asymmetricKeyType === 'rsa' ? 'RSA-SHA256' : 'SHA256';
    verified = crypto.verify(alg, signedPayload, pubKey, signatureBuf);
  } catch {
    verified = false;
  }

  if (!verified) {
    return { ok: false, error: 'Passkey cryptographic signature verification failed.' };
  }

  // Update signature counter when authenticator increments it
  const signCount = authDataBuf.readUInt32BE(33);
  if (signCount > 0 && cred.counter > 0 && signCount <= cred.counter) {
    return { ok: false, error: 'Passkey clone anomaly detected (sign counter did not advance).' };
  }
  if (signCount > cred.counter) {
    cred.counter = signCount;
  }
  cred.lastUsedAt = new Date().toISOString();
  rec.used = true;
  saveVault();
  return { ok: true, credential: cred };
}

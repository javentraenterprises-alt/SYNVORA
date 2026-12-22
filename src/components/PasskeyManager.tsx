import { useEffect, useState } from 'react';
import { Fingerprint, KeyRound, ShieldCheck, Smartphone, Trash2 } from 'lucide-react';
import { apiDelete, apiGet, apiPost } from '../utils/api';
import { EmptyState, StatusIndicator } from './ui/DesignSystem';

interface PasskeyDevice {
  id: string;
  deviceName: string;
  transports: string[];
  createdAt: string;
  lastUsedAt?: string;
}

function bufferToBase64Url(buf: ArrayBuffer): string {
  const bytes = new Uint8Array(buf);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function base64UrlToBuffer(b64url: string): ArrayBuffer {
  const pad = '='.repeat((4 - (b64url.length % 4)) % 4);
  const b64 = (b64url + pad).replace(/-/g, '+').replace(/_/g, '/');
  const raw = atob(b64);
  const bytes = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i += 1) {
    bytes[i] = raw.charCodeAt(i);
  }
  return bytes.buffer;
}

export function isWebAuthnSupported(): boolean {
  return typeof window !== 'undefined' && typeof window.PublicKeyCredential !== 'undefined' && Boolean(navigator.credentials);
}

interface PasskeyManagerProps {
  dark?: boolean;
}

export function PasskeyManager({ dark = false }: PasskeyManagerProps) {
  const [devices, setDevices] = useState<PasskeyDevice[]>([]);
  const [deviceName, setDeviceName] = useState('');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const supported = isWebAuthnSupported();

  async function loadDevices() {
    try {
      const res = await apiGet<{ devices: PasskeyDevice[] }>('/api/auth/passkey/devices');
      setDevices(res.devices);
    } catch {
      // Ignore on mount
    }
  }

  useEffect(() => {
    loadDevices();
  }, []);

  async function handleRegister(e: React.FormEvent) {
    e.preventDefault();
    setMessage(null);
    if (!supported) {
      setMessage({ type: 'err', text: 'Your current browser or embedded window does not support biometric passkeys. Password login remains active.' });
      return;
    }
    setLoading(true);
    try {
      const optRes = await apiPost<{
        challengeId: string;
        options: {
          challenge: string;
          rp: { name: string; id: string };
          user: { id: string; name: string; displayName: string };
          pubKeyCredParams: PublicKeyCredentialParameters[];
          authenticatorSelection: AuthenticatorSelectionCriteria;
          timeout: number;
          attestation: AttestationConveyancePreference;
          excludeCredentials: Array<{ id: string; type: 'public-key' }>;
        };
      }>('/api/auth/passkey/register/options');

      const publicKey: PublicKeyCredentialCreationOptions = {
        ...optRes.options,
        challenge: base64UrlToBuffer(optRes.options.challenge),
        user: {
          ...optRes.options.user,
          id: base64UrlToBuffer(optRes.options.user.id),
        },
        excludeCredentials: optRes.options.excludeCredentials.map((c) => ({
          id: base64UrlToBuffer(c.id),
          type: 'public-key' as const,
        })),
      };

      const credential = (await navigator.credentials.create({ publicKey })) as PublicKeyCredential | null;
      if (!credential) {
        throw new Error('Passkey registration was cancelled.');
      }

      const attestationResponse = credential.response as AuthenticatorAttestationResponse;
      const spkiBuffer = typeof attestationResponse.getPublicKey === 'function' ? attestationResponse.getPublicKey() : null;
      if (!spkiBuffer) {
        throw new Error('This browser authenticator did not return an exportable public key. Please use Chrome, Safari, or Edge, or keep password sign-in enabled.');
      }

      const transports = typeof attestationResponse.getTransports === 'function' ? attestationResponse.getTransports() : [];

      await apiPost('/api/auth/passkey/register/verify', {
        challengeId: optRes.challengeId,
        credentialId: bufferToBase64Url(credential.rawId),
        deviceName: deviceName.trim() || 'Authorized Device',
        publicKeySpki: bufferToBase64Url(spkiBuffer),
        clientDataJSON: bufferToBase64Url(attestationResponse.clientDataJSON),
        transports,
      });

      setDeviceName('');
      setMessage({ type: 'ok', text: 'Passkey device registered. Only public-key metadata is stored on our servers.' });
      await loadDevices();
    } catch (err) {
      const raw = err instanceof Error ? err.message : 'Unable to register passkey.';
      const friendly =
        /SecurityError|NotAllowedError|publickey-credentials-create/i.test(raw)
          ? 'This browser window or preview iframe restricted biometric creation. Open the app directly in a secure browser tab to enroll a passkey — password login always works as a fallback.'
          : raw;
      setMessage({ type: 'err', text: friendly });
    } finally {
      setLoading(false);
    }
  }

  async function handleRevoke(id: string) {
    setMessage(null);
    try {
      await apiDelete(`/api/auth/passkey/devices/${id}`);
      setDevices((prev) => prev.filter((d) => d.id !== id));
      setMessage({ type: 'ok', text: 'Authorized passkey device revoked.' });
    } catch (err) {
      setMessage({ type: 'err', text: err instanceof Error ? err.message : 'Could not revoke device.' });
    }
  }

  const cardCls = dark
    ? 'hud-panel hud-frame-quad text-[#F1F6FF]'
    : 'syn-panel-light text-[#0B1220]';
  const inputCls = dark
    ? 'bg-[#070E1C] border-[#1B3656] text-[#F1F6FF] placeholder:text-[#91A4BD]/55 outline-none focus:border-[#00D9FF]'
    : 'bg-white border-[#D6E0EE] text-[#0B1220] placeholder:text-slate-400 outline-none focus:border-[#287BFF]';

  return (
    <div className={`rounded-[20px] p-6 ${cardCls}`}>
      <div className="flex flex-wrap items-start justify-between gap-4 mb-5">
        <div className="flex items-center gap-3">
          <div className={`w-10 h-10 rounded-[12px] flex items-center justify-center border ${dark ? 'bg-[#00D9FF]/14 text-[#00D9FF] border-[#00D9FF]/45 shadow-[0_0_16px_-4px_rgba(0,217,255,0.5)]' : 'bg-blue-50 text-blue-700 border-blue-200'}`}>
            <Fingerprint className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-display text-base font-bold">Biometric &amp; Passkey Sign-In</h3>
            <p className={`text-xs mt-0.5 ${dark ? 'text-[#91A4BD]' : 'text-[#4B5C75]'}`}>
              Optional WebAuthn sign-in with Touch ID, Face ID, Windows Hello, or hardware security keys. Password login always remains available.
            </p>
          </div>
        </div>
        <StatusIndicator
          label={supported ? 'Browser Supported' : 'Password Fallback Active'}
          tone={supported ? 'green' : 'amber'}
          dark={dark}
          pulse={supported}
        />
      </div>

      <div className={`mb-5 p-3.5 rounded-[12px] text-xs leading-relaxed border flex items-start gap-2.5 ${dark ? 'bg-[#070E1C]/88 border-[#1B3656] text-[#91A4BD]' : 'bg-slate-50 border-[#D6E0EE] text-slate-600'}`}>
        <ShieldCheck className={`w-4 h-4 shrink-0 mt-0.5 ${dark ? 'text-[#00D9FF]' : 'text-blue-600'}`} />
        <span>
          <strong className={dark ? 'text-[#00D9FF]' : 'text-[#0B1220]'}>Privacy Guarantee:</strong> SYNVORA stores only cryptographic public-key credentials and device labels — never raw fingerprints, face scans, or biometric images.
        </span>
      </div>

      <form onSubmit={handleRegister} className="flex flex-col sm:flex-row gap-3 mb-6">
        <input
          value={deviceName}
          onChange={(e) => setDeviceName(e.target.value)}
          placeholder="Label this device (e.g., Work Laptop, Pixel 9)"
          className={`flex-1 px-3.5 py-2.5 rounded-[11px] border text-sm ${inputCls}`}
        />
        <button
          type="submit"
          disabled={loading}
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-[11px] text-sm font-semibold whitespace-nowrap shrink-0 syn-btn-primary disabled:opacity-50"
        >
          <KeyRound className="w-4 h-4" />
          <span>{loading ? 'Waiting for device…' : 'Register Passkey'}</span>
        </button>
      </form>

      {message && (
        <div
          className={`mb-5 px-3.5 py-2.5 rounded-xl text-xs border ${
            message.type === 'ok'
              ? dark
                ? 'bg-emerald-950/40 border-emerald-500/40 text-emerald-200'
                : 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : dark
              ? 'bg-amber-950/40 border-amber-500/40 text-amber-200'
              : 'bg-amber-50 border-amber-200 text-amber-800'
          }`}
        >
          {message.text}
        </div>
      )}

      <div>
        <div className={`text-xs font-semibold uppercase tracking-wider mb-3 ${dark ? 'text-slate-400' : 'text-slate-500'}`}>
          Registered Devices ({devices.length})
        </div>
        {devices.length === 0 ? (
          <EmptyState
            dark={dark}
            title="No Passkey Devices Enrolled"
            description="Enroll a biometric passkey or hardware key above anytime without affecting your password sign-in."
          />
        ) : (
          <div className="space-y-2.5">
            {devices.map((d) => (
              <div
                key={d.id}
                className={`flex items-center justify-between gap-3 px-4 py-3 rounded-xl border ${dark ? 'bg-slate-950/50 border-slate-800' : 'bg-slate-50 border-slate-200'}`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <Smartphone className={`w-4 h-4 shrink-0 ${dark ? 'text-cyan-400' : 'text-blue-600'}`} />
                  <div className="min-w-0">
                    <div className="text-sm font-semibold truncate">{d.deviceName}</div>
                    <div className={`text-[11px] tabular-nums ${dark ? 'text-slate-400' : 'text-slate-500'}`}>
                      Added {new Date(d.createdAt).toLocaleDateString()}
                      {d.lastUsedAt ? ` · Last used ${new Date(d.lastUsedAt).toLocaleDateString()}` : ' · Not used yet'}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleRevoke(d.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                    dark
                      ? 'text-red-300 hover:bg-red-950/50 border border-red-500/30'
                      : 'text-red-600 hover:bg-red-50 border border-red-200'
                  }`}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Revoke</span>
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export async function performPasskeySignIn(email: string): Promise<{
  challengeId: string;
  credentialId: string;
  authenticatorData: string;
  clientDataJSON: string;
  signature: string;
}> {
  if (!isWebAuthnSupported()) {
    throw new Error('Passkeys are not supported in this browser window. Please sign in with your email and password.');
  }
  const optRes = await apiPost<{
    challengeId: string;
    options: {
      challenge: string;
      rpId: string;
      userVerification: UserVerificationRequirement;
      timeout: number;
      allowCredentials: Array<{ id: string; type: 'public-key'; transports?: AuthenticatorTransport[] }>;
    };
  }>('/api/auth/passkey/login/options', { email });

  const publicKey: PublicKeyCredentialRequestOptions = {
    challenge: base64UrlToBuffer(optRes.options.challenge),
    rpId: optRes.options.rpId,
    userVerification: optRes.options.userVerification,
    timeout: optRes.options.timeout,
    allowCredentials: optRes.options.allowCredentials.map((c) => ({
      id: base64UrlToBuffer(c.id),
      type: 'public-key',
      transports: c.transports,
    })),
  };

  const assertion = (await navigator.credentials.get({ publicKey })) as PublicKeyCredential | null;
  if (!assertion) {
    throw new Error('Passkey sign-in was cancelled.');
  }
  const resp = assertion.response as AuthenticatorAssertionResponse;
  return {
    challengeId: optRes.challengeId,
    credentialId: bufferToBase64Url(assertion.rawId),
    authenticatorData: bufferToBase64Url(resp.authenticatorData),
    clientDataJSON: bufferToBase64Url(resp.clientDataJSON),
    signature: bufferToBase64Url(resp.signature),
  };
}

import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, CheckCircle2, Fingerprint, Info, Lock, MailCheck, ShieldAlert } from 'lucide-react';
import networkMeshImg from '../assets/images/synvora_network_mesh_1797862189968.jpg';
import { ALL_MODULES, type ModuleKey, type PublicUser } from '../shared/types';
import { apiGet, apiPost } from '../utils/api';
import { CopyrightFooter } from './CopyrightFooter';
import { performPasskeySignIn } from './PasskeyManager';
import { CommandAmbientBackdrop, StatusIndicator, SynvoraMark } from './ui/DesignSystem';

declare global {
  interface Window {
    google?: {
      accounts?: {
        id?: {
          initialize: (cfg: {
            client_id: string;
            callback: (res: { credential?: string }) => void;
            auto_select?: boolean;
          }) => void;
          renderButton: (el: HTMLElement, options: Record<string, unknown>) => void;
        };
      };
    };
  }
}

interface GoogleSignInButtonProps {
  label?: 'signin_with' | 'signup_with' | 'continue_with';
  onCredential: (credential: string) => void;
}

function GoogleSignInButton({ label = 'continue_with', onCredential }: GoogleSignInButtonProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [config, setConfig] = useState<{ configured: boolean; clientId: string | null } | null>(null);
  const [scriptFailed, setScriptFailed] = useState(false);

  useEffect(() => {
    let active = true;
    apiGet<{ configured: boolean; clientId: string | null }>('/api/auth/google/config')
      .then((res) => {
        if (active) setConfig(res);
      })
      .catch(() => {
        if (active) setConfig({ configured: false, clientId: null });
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!config?.configured || !config.clientId || !containerRef.current) return;
    const renderBtn = () => {
      if (!window.google?.accounts?.id || !containerRef.current) return;
      containerRef.current.innerHTML = '';
      window.google.accounts.id.initialize({
        client_id: config.clientId!,
        callback: (res) => {
          if (res.credential) onCredential(res.credential);
        },
      });
      window.google.accounts.id.renderButton(containerRef.current, {
        theme: 'filled_black',
        size: 'large',
        shape: 'pill',
        text: label,
        width: Math.min(360, containerRef.current.clientWidth || 320),
      });
    };

    if (window.google?.accounts?.id) {
      renderBtn();
      return;
    }
    const existing = document.querySelector('script[data-google-gsi="true"]') as HTMLScriptElement | null;
    if (existing) {
      existing.addEventListener('load', renderBtn);
      return () => existing.removeEventListener('load', renderBtn);
    }
    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.dataset.googleGsi = 'true';
    script.onload = renderBtn;
    script.onerror = () => setScriptFailed(true);
    document.head.appendChild(script);
  }, [config, label, onCredential]);

  if (!config) return null;

  if (!config.configured) {
    return (
      <div className="flex items-start gap-2 px-3.5 py-2.5 rounded-[11px] bg-[#0B1629] border border-[#1B3656] text-[11px] text-[#91A4BD] leading-relaxed">
        <Info className="w-3.5 h-3.5 shrink-0 mt-0.5 text-[#00D9FF]" />
        <span>
          Official Google Sign-In activates automatically once <span className="font-mono text-[#F1F6FF]">GOOGLE_CLIENT_ID</span> is configured in server environment settings.
        </span>
      </div>
    );
  }

  if (scriptFailed) {
    return (
      <div className="text-[11px] text-[#F5B942] bg-[#F5B942]/10 border border-[#F5B942]/30 px-3.5 py-2 rounded-[10px]">
        Unable to load Google Sign-In right now. Check your network connection or sign in with email and password.
      </div>
    );
  }

  return <div ref={containerRef} className="w-full flex justify-center min-h-[42px]" aria-label="Continue with Google" />;
}

interface LoginPageProps {
  onNavigate: (path: string) => void;
  onAuthenticated: (user: PublicUser) => void;
}

export function LoginPage({ onNavigate, onAuthenticated }: LoginPageProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [loading, setLoading] = useState(false);
  const [passkeyLoading, setPasskeyLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [unverifiedEmail, setUnverifiedEmail] = useState<string | null>(null);
  const [verifyMessage, setVerifyMessage] = useState<string | null>(null);
  const [mode, setMode] = useState<'login' | 'recover' | 'reset_confirm'>('login');
  const [recoverMsg, setRecoverMsg] = useState<string | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const vToken = params.get('verifyToken');
    const vEmail = params.get('email');
    const rToken = params.get('resetToken');
    if (vEmail) setEmail(vEmail);

    if (vToken && vEmail) {
      setLoading(true);
      apiPost<{ message: string }>('/api/auth/verify-email', { email: vEmail, token: vToken })
        .then((res) => {
          setVerifyMessage(res.message);
          window.history.replaceState({}, '', '/login');
        })
        .catch((err) => {
          setError(err instanceof Error ? err.message : 'Email verification failed.');
        })
        .finally(() => setLoading(false));
    } else if (rToken && vEmail) {
      setResetToken(rToken);
      setMode('reset_confirm');
    }
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setUnverifiedEmail(null);
    setVerifyMessage(null);
    setLoading(true);
    try {
      const res = await apiPost<{ user: PublicUser }>('/api/auth/login', { email, password });
      onAuthenticated(res.user);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Sign-in failed.';
      setError(msg);
      if (/verify your email/i.test(msg)) {
        setUnverifiedEmail(email.trim());
      }
    } finally {
      setLoading(false);
    }
  }

  async function handleGoogleCredential(credential: string) {
    setError(null);
    setVerifyMessage(null);
    setLoading(true);
    try {
      const res = await apiPost<{ user: PublicUser }>('/api/auth/google', { credential, intent: 'login' });
      onAuthenticated(res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Google sign-in failed.');
    } finally {
      setLoading(false);
    }
  }

  async function handleResendVerification() {
    const target = unverifiedEmail || email.trim();
    if (!target) return;
    setLoading(true);
    setError(null);
    try {
      const res = await apiPost<{ message: string }>('/api/auth/resend-verification', { email: target });
      setVerifyMessage(res.message);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not resend verification email.');
    } finally {
      setLoading(false);
    }
  }

  async function handlePasskeyLogin() {
    setError(null);
    setPasskeyLoading(true);
    try {
      const payload = await performPasskeySignIn(email);
      const res = await apiPost<{ user: PublicUser }>('/api/auth/passkey/login/verify', payload);
      onAuthenticated(res.user);
    } catch (err) {
      const raw = err instanceof Error ? err.message : 'Passkey sign-in failed.';
      const friendly =
        /SecurityError|NotAllowedError|publickey-credentials-get/i.test(raw)
          ? 'This browser window restricted biometric passkeys. Sign in with your email and password below, or open the app in a direct browser tab.'
          : raw;
      setError(friendly);
    } finally {
      setPasskeyLoading(false);
    }
  }

  async function handleRecover(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setRecoverMsg(null);
    setLoading(true);
    try {
      const res = await apiPost<{ message: string }>('/api/auth/password-reset-request', { email });
      setRecoverMsg(res.message);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not submit recovery request.');
    } finally {
      setLoading(false);
    }
  }

  async function handleResetConfirm(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setRecoverMsg(null);
    setLoading(true);
    try {
      const res = await apiPost<{ message: string }>('/api/auth/reset-password/confirm', {
        email,
        token: resetToken,
        newPassword,
      });
      setVerifyMessage(res.message);
      setNewPassword('');
      setMode('login');
      window.history.replaceState({}, '', '/login');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update password.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#070B14] text-[#F1F6FF] flex flex-col justify-center px-5 py-10 relative overflow-hidden">
      <CommandAmbientBackdrop dark />
      <img
        src={networkMeshImg}
        alt=""
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 w-full h-full object-cover opacity-20 mix-blend-screen"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 bg-gradient-to-b from-[#070B14]/76 via-[#0B1220]/70 to-[#070B14]/95"
      />

      <div className="relative z-10 max-w-lg w-full mx-auto animate-fade-up">
        <button
          type="button"
          onClick={() => onNavigate('/')}
          className="inline-flex items-center gap-2 text-xs text-[#91A4BD] hover:text-[#00D9FF] mb-6 transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to SYNVORA</span>
        </button>

        <div className="synvora-radial-hero hud-frame-quad rounded-[20px] p-6 sm:p-9 flex flex-col justify-between shadow-2xl shadow-black/75">
          <div>
            <div className="flex flex-col-reverse sm:flex-row sm:items-start sm:justify-between gap-3 mb-6">
              <div className="flex items-start gap-3 min-w-0">
                <SynvoraMark size={40} dark />
                <div className="min-w-0">
                  <h1 className="font-display text-xl font-bold tracking-tight text-[#F1F6FF]">SYNVORA Portal Sign In</h1>
                  <p className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#00D9FF]/80 mt-0.5">Verified Access</p>
                </div>
              </div>
              <div className="self-start shrink-0">
                <StatusIndicator label="Secured" tone="cyan" dark pulse />
              </div>
            </div>

            {verifyMessage && (
              <div className="mb-4 flex items-start gap-2 text-xs text-[#7EE8BF] bg-[#1EF0A8]/10 border border-[#1EF0A8]/35 px-3.5 py-2.5 rounded-[11px]">
                <MailCheck className="w-4 h-4 shrink-0 mt-0.5 text-[#1EF0A8]" />
                <span>{verifyMessage}</span>
              </div>
            )}

            {mode === 'login' ? (
              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label htmlFor="login-email" className="block text-xs font-medium text-[#9FB0C9] mb-1.5">Email Address</label>
                  <input
                    id="login-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@institution.edu"
                    className="w-full px-3.5 py-2.5 rounded-[11px] bg-[#070D1B] border border-[#223552] text-sm text-[#F3F6FC] placeholder:text-[#9FB0C9]/45 focus:border-[#00D9FF]/60 outline-none"
                  />
                </div>
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label htmlFor="login-password" className="text-xs font-medium text-[#9FB0C9]">Password</label>
                    <button
                      type="button"
                      onClick={() => {
                        setMode('recover');
                        setError(null);
                        setRecoverMsg(null);
                      }}
                      className="text-[11px] text-[#00D9FF] hover:underline"
                    >
                      Forgot password?
                    </button>
                  </div>
                  <input
                    id="login-password"
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="w-full px-3.5 py-2.5 rounded-[11px] bg-[#070D1B] border border-[#223552] text-sm text-[#F3F6FC] placeholder:text-[#9FB0C9]/45 focus:border-[#00D9FF]/60 outline-none"
                  />
                </div>

                {error && (
                  <div className="space-y-2 text-xs text-[#F8A5AE] bg-[#FF566E]/10 border border-[#FF566E]/35 px-3.5 py-2.5 rounded-[11px]">
                    <div className="flex items-start gap-2">
                      <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-[#FF566E]" />
                      <span>{error}</span>
                    </div>
                    {unverifiedEmail && (
                      <button
                        type="button"
                        disabled={loading}
                        onClick={handleResendVerification}
                        className="text-[11px] font-semibold text-[#00D9FF] hover:underline"
                      >
                        Resend verification email to {unverifiedEmail}
                      </button>
                    )}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-3 rounded-[11px] syn-btn-primary text-sm font-semibold disabled:opacity-50"
                >
                  {loading ? 'Signing in…' : 'Sign In to Workspace'}
                </button>

                <div className="relative my-3 text-center">
                  <div className="absolute inset-0 flex items-center"><div className="w-full border-t border-[#223552]" /></div>
                  <span className="relative px-3 bg-[#091224] text-[10px] font-mono text-[#9FB0C9] uppercase tracking-widest">or</span>
                </div>

                <GoogleSignInButton label="continue_with" onCredential={handleGoogleCredential} />

                <button
                  type="button"
                  disabled={passkeyLoading}
                  onClick={handlePasskeyLogin}
                  className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-[11px] border border-[#00D9FF]/35 bg-[#00D9FF]/10 text-[#7FE8FA] text-xs font-semibold hover:bg-[#00D9FF]/18 transition-colors disabled:opacity-50"
                >
                  <Fingerprint className="w-4 h-4" />
                  <span>{passkeyLoading ? 'Prompting authenticator…' : 'Sign In with Passkey / Biometric'}</span>
                </button>
              </form>
            ) : mode === 'reset_confirm' ? (
              <form onSubmit={handleResetConfirm} className="space-y-4">
                <div className="p-3.5 rounded-[11px] bg-[#070D1B]/80 border border-[#223552] text-xs text-[#9FB0C9] leading-relaxed">
                  Set a new password for <span className="font-mono text-[#F1F6FF]">{email}</span>. Existing active sessions will be signed out for your security.
                </div>
                <div>
                  <label htmlFor="reset-new-password" className="block text-xs font-medium text-[#9FB0C9] mb-1.5">New Password (minimum 8 characters)</label>
                  <input
                    id="reset-new-password"
                    type="password"
                    required
                    minLength={8}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Choose a strong password"
                    className="w-full px-3.5 py-2.5 rounded-[11px] bg-[#070D1B] border border-[#223552] text-sm text-[#F3F6FC]"
                  />
                </div>
                {error && <p className="text-xs text-[#F8A5AE]">{error}</p>}
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-3 rounded-[11px] syn-btn-primary text-sm font-semibold disabled:opacity-50"
                >
                  {loading ? 'Updating…' : 'Update Password'}
                </button>
                <button
                  type="button"
                  onClick={() => setMode('login')}
                  className="w-full py-2 text-xs text-[#9FB0C9] hover:text-[#00D9FF]"
                >
                  Return to Sign In
                </button>
              </form>
            ) : (
              <form onSubmit={handleRecover} className="space-y-4">
                <div className="p-3.5 rounded-[11px] bg-[#070D1B]/80 border border-[#223552] text-xs text-[#9FB0C9] leading-relaxed">
                  Enter your registered institutional email. A secure single-use reset link will be sent if email delivery is configured, and logged for administrator verification.
                </div>
                <div>
                  <label htmlFor="recover-email" className="block text-xs font-medium text-[#9FB0C9] mb-1.5">Account Email</label>
                  <input
                    id="recover-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@institution.edu"
                    className="w-full px-3.5 py-2.5 rounded-[11px] bg-[#070D1B] border border-[#223552] text-sm text-[#F3F6FC]"
                  />
                </div>
                {recoverMsg && (
                  <div className="flex items-start gap-2 text-xs text-[#7EE8BF] bg-[#1EF0A8]/10 border border-[#1EF0A8]/35 px-3.5 py-2.5 rounded-[11px]">
                    <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-[#1EF0A8]" />
                    <span>{recoverMsg}</span>
                  </div>
                )}
                {error && <p className="text-xs text-[#F8A5AE]">{error}</p>}
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-3 rounded-[11px] syn-btn-primary text-sm font-semibold disabled:opacity-50"
                >
                  {loading ? 'Submitting…' : 'Send Reset Request'}
                </button>
                <button
                  type="button"
                  onClick={() => setMode('login')}
                  className="w-full py-2 text-xs text-[#9FB0C9] hover:text-[#00D9FF]"
                >
                  Return to Sign In
                </button>
              </form>
            )}
          </div>

          <div className="mt-7 pt-5 border-t border-[#223552] flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#9FB0C9]">
            <span>New institution? <button type="button" onClick={() => onNavigate('/register')} className="text-[#00D9FF] hover:underline font-medium">Register here</button></span>
            <button
              type="button"
              onClick={() => onNavigate('/owner-console')}
              className="inline-flex items-center gap-1 text-[#9FB0C9]/70 hover:text-[#00D9FF] transition-colors"
            >
              <Lock className="w-3 h-3" />
              <span>Private Console</span>
            </button>
          </div>
        </div>
        <CopyrightFooter dark bordered={false} compact className="mt-6" onAboutClick={() => onNavigate('/about')} />
      </div>
    </div>
  );
}

interface RegisterInstitutionPageProps {
  onNavigate: (path: string) => void;
}

export function RegisterInstitutionPage({ onNavigate }: RegisterInstitutionPageProps) {
  const [form, setForm] = useState({
    name: '',
    type: 'school' as 'school' | 'college' | 'university',
    city: '',
    country: 'Pakistan',
    email: '',
    phone: '',
    address: '',
    adminName: '',
    adminEmail: '',
    adminPassword: '',
    primaryColor: '#2563EB',
  });
  const [selectedModules, setSelectedModules] = useState<ModuleKey[]>([
    'admissions', 'students', 'staff', 'attendance', 'academics', 'examinations', 'fees', 'timetables', 'communication', 'reports',
  ]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<{
    name: string;
    code: string;
    message: string;
    emailNotice?: string;
    emailSent?: boolean;
  } | null>(null);

  function toggleModule(key: ModuleKey) {
    setSelectedModules((prev) => (prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (form.adminPassword.length < 8) {
      setError('Administrator password must be at least 8 characters long.');
      return;
    }
    setLoading(true);
    try {
      const res = await apiPost<{
        institution: { name: string; code: string };
        message: string;
        verificationEmailStatus?: string;
        verificationEmailMessage?: string;
      }>('/api/public/register-institution', { ...form, enabledModules: selectedModules });
      setDone({
        name: res.institution.name,
        code: res.institution.code,
        message: res.message,
        emailNotice: res.verificationEmailMessage,
        emailSent: res.verificationEmailStatus === 'sent',
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registration failed.');
    } finally {
      setLoading(false);
    }
  }

  async function handleGoogleRegister(credential: string) {
    if (!form.name.trim() || !form.city.trim()) {
      setError('Enter your Institution Name and City above first, then click Continue with Google to verify your identity.');
      return;
    }
    setError(null);
    setLoading(true);
    try {
      const res = await apiPost<{ message: string; welcomeEmailStatus?: string }>('/api/auth/google', {
        credential,
        intent: 'register',
        institutionName: form.name,
        institutionType: form.type,
        city: form.city,
        country: form.country,
        phone: form.phone || undefined,
        address: form.address || undefined,
      });
      setDone({
        name: form.name,
        code: 'GOOGLE-VERIFIED',
        message: res.message,
        emailSent: res.welcomeEmailStatus === 'sent',
        emailNotice:
          res.welcomeEmailStatus === 'sent'
            ? 'A welcome email was sent to your verified Google address.'
            : 'Email delivery is not configured on this server yet; your account was still created with a verified Google identity.',
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Google registration failed.');
    } finally {
      setLoading(false);
    }
  }

  const inputCls =
    'w-full px-3.5 py-2.5 rounded-[11px] bg-[#070E1C] border border-[#1B3656] text-sm text-[#F1F6FF] placeholder:text-[#91A4BD]/45 focus:border-[#00D9FF]/60 outline-none';

  return (
    <div className="min-h-screen bg-[#070B14] text-[#F1F6FF] px-5 py-10 relative overflow-hidden">
      <CommandAmbientBackdrop dark />
      <img
        src={networkMeshImg}
        alt=""
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 w-full h-full object-cover opacity-18 mix-blend-screen"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 bg-gradient-to-b from-[#070B14]/78 via-[#0B1220]/78 to-[#070B14]/96"
      />

      <div className="relative z-10 max-w-3xl mx-auto animate-fade-up">
        <button
          type="button"
          onClick={() => onNavigate('/')}
          className="inline-flex items-center gap-2 text-xs text-[#91A4BD] hover:text-[#00D9FF] mb-6 transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to SYNVORA</span>
        </button>

        <div className="synvora-radial-hero hud-frame-quad rounded-[20px] p-6 sm:p-10 shadow-2xl shadow-black/75">
          <div className="flex flex-col-reverse sm:flex-row sm:items-start sm:justify-between gap-3 mb-7">
            <div className="flex items-start gap-3 min-w-0">
              <SynvoraMark size={38} dark />
              <div className="min-w-0">
                <h1 className="font-display text-xl sm:text-2xl font-bold text-[#F1F6FF] tracking-tight">Register Your Institution</h1>
                <p className="text-xs sm:text-sm text-[#91A4BD] mt-0.5">
                  Configure your independent campus workspace, branding color, and active modules.
                </p>
              </div>
            </div>
            <div className="self-start shrink-0">
              <StatusIndicator label="Onboarding" tone="cyan" dark pulse />
            </div>
          </div>

          {done ? (
            <div className="p-6 rounded-[16px] bg-[#1EF0A8]/10 border border-[#1EF0A8]/35 text-[#E5FAF1] space-y-3">
              <div className="flex items-center gap-2 font-display font-bold text-base">
                <CheckCircle2 className="w-5 h-5 text-[#1EF0A8]" />
                <span>Registration Submitted</span>
              </div>
              <p className="text-sm">{done.message}</p>
              {done.emailNotice && (
                <p className={`text-xs px-3 py-2 rounded-[10px] border ${done.emailSent ? 'bg-[#1EF0A8]/10 border-[#1EF0A8]/30 text-[#7EE8BF]' : 'bg-[#F5B942]/10 border-[#F5B942]/30 text-[#F9D58F]'}`}>
                  {done.emailNotice}
                </p>
              )}
              <div className="text-xs font-mono text-[#7EE8BF]">
                Institution: {done.name} · Reference Code: {done.code}
              </div>
              <button
                type="button"
                onClick={() => onNavigate('/login')}
                className="mt-2 px-5 py-2.5 rounded-[10px] syn-btn-primary text-xs font-semibold"
              >
                Go to Sign In
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-5">
              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#9FB0C9] mb-1">Institution Name <span className="text-[#FF566E]">*</span></label>
                  <input required placeholder="e.g. Crescent Grammar School" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className={inputCls} />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#9FB0C9] mb-1">Institution Type <span className="text-[#FF566E]">*</span></label>
                  <select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value as 'school' | 'college' | 'university' })} className={inputCls}>
                    <option value="school">School</option>
                    <option value="college">College</option>
                    <option value="university">University</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#9FB0C9] mb-1">City <span className="text-[#FF566E]">*</span></label>
                  <input required value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} className={inputCls} />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#9FB0C9] mb-1">Country <span className="text-[#FF566E]">*</span></label>
                  <input required value={form.country} onChange={(e) => setForm({ ...form, country: e.target.value })} className={inputCls} />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#9FB0C9] mb-1">Official Email <span className="text-[#FF566E]">*</span></label>
                  <input type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className={inputCls} />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#9FB0C9] mb-1">Phone <span className="text-[#FF566E]">*</span></label>
                  <input required value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className={inputCls} />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#9FB0C9] mb-1">Campus Address <span className="text-[#FF566E]">*</span></label>
                <input required value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} className={inputCls} />
              </div>

              <div className="pt-4 border-t border-[#223552] space-y-3">
                <div className="text-xs font-semibold text-[#F1F6FF]">Quick Verified Option — Register Admin with Google</div>
                <GoogleSignInButton label="signup_with" onCredential={handleGoogleRegister} />
              </div>

              <div className="pt-4 border-t border-[#223552] grid sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#9FB0C9] mb-1">Admin Full Name <span className="text-[#FF566E]">*</span></label>
                  <input required value={form.adminName} onChange={(e) => setForm({ ...form, adminName: e.target.value })} className={inputCls} />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#9FB0C9] mb-1">Admin Login Email <span className="text-[#FF566E]">*</span></label>
                  <input type="email" required value={form.adminEmail} onChange={(e) => setForm({ ...form, adminEmail: e.target.value })} className={inputCls} />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#9FB0C9] mb-1">Admin Password (8+ chars) <span className="text-[#FF566E]">*</span></label>
                  <input type="password" required minLength={8} value={form.adminPassword} onChange={(e) => setForm({ ...form, adminPassword: e.target.value })} className={inputCls} />
                </div>
              </div>

              <div>
                <div className="text-xs font-semibold text-[#F3F6FC] mb-2">Initial Modules ({selectedModules.length})</div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {ALL_MODULES.map((m) => (
                    <label
                      key={m.key}
                      className={`flex items-center gap-2 px-3 py-2 rounded-[10px] border text-xs cursor-pointer transition-colors ${
                        selectedModules.includes(m.key)
                          ? 'bg-[#00D9FF]/14 border-[#00D9FF]/40 text-[#7FE8FA]'
                          : 'bg-[#070D1B]/70 border-[#223552] text-[#9FB0C9] hover:border-[#287BFF]/40'
                      }`}
                    >
                      <input type="checkbox" checked={selectedModules.includes(m.key)} onChange={() => toggleModule(m.key)} className="accent-[#00D9FF]" />
                      <span className="truncate">{m.label}</span>
                    </label>
                  ))}
                </div>
              </div>

              {error && (
                <div className="text-xs text-[#F8A5AE] bg-[#FF566E]/10 border border-[#FF566E]/35 px-3.5 py-2.5 rounded-[11px]">
                  {error}
                </div>
              )}
              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 rounded-[11px] syn-btn-primary text-sm font-semibold disabled:opacity-50"
              >
                {loading ? 'Submitting Application…' : 'Submit Institution Registration'}
              </button>
            </form>
          )}
        </div>
        <CopyrightFooter dark bordered={false} compact className="mt-6" onAboutClick={() => onNavigate('/about')} />
      </div>
    </div>
  );
}

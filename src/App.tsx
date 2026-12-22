import { Suspense, lazy, useEffect, useState } from 'react';
import type { PublicUser } from './shared/types';
import { LandingPage } from './components/LandingPage';
import { apiGet, apiPost } from './utils/api';
import { SynvoraMark } from './components/ui/DesignSystem';

const AboutSynvoraPage = lazy(() =>
  import('./components/AboutSynvoraPage').then((m) => ({ default: m.AboutSynvoraPage }))
);
const LoginPage = lazy(() =>
  import('./components/AuthPages').then((m) => ({ default: m.LoginPage }))
);
const RegisterInstitutionPage = lazy(() =>
  import('./components/AuthPages').then((m) => ({ default: m.RegisterInstitutionPage }))
);
const InstitutionWorkspace = lazy(() =>
  import('./components/InstitutionWorkspace').then((m) => ({ default: m.InstitutionWorkspace }))
);
const OwnerCommandCenter = lazy(() =>
  import('./components/OwnerCommandCenter').then((m) => ({ default: m.OwnerCommandCenter }))
);
const SupportCenter = lazy(() =>
  import('./components/SupportCenter').then((m) => ({ default: m.SupportCenter }))
);
const HeadOfficeDashboard = lazy(() =>
  import('./components/dashboards/HeadOfficeDashboard').then((m) => ({ default: m.HeadOfficeDashboard }))
);
const PrincipalDashboard = lazy(() =>
  import('./components/dashboards/PrincipalDashboard').then((m) => ({ default: m.PrincipalDashboard }))
);
const VicePrincipalDashboard = lazy(() =>
  import('./components/dashboards/VicePrincipalDashboard').then((m) => ({ default: m.VicePrincipalDashboard }))
);
const TeacherDashboard = lazy(() =>
  import('./components/dashboards/TeacherDashboard').then((m) => ({ default: m.TeacherDashboard }))
);
const StudentDashboard = lazy(() =>
  import('./components/dashboards/StudentDashboard').then((m) => ({ default: m.StudentDashboard }))
);
const ParentDashboard = lazy(() =>
  import('./components/dashboards/ParentDashboard').then((m) => ({ default: m.ParentDashboard }))
);

function RouteLoadingFallback() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-[#070B14] text-[#F1F6FF] syn-circuit-bg relative overflow-hidden">
      <div className="relative flex flex-col items-center gap-4">
        <div className="relative w-16 h-16 flex items-center justify-center">
          <svg viewBox="0 0 80 80" className="absolute inset-0 w-full h-full animate-orbit-slow" aria-hidden="true">
            <circle cx="40" cy="40" r="36" fill="none" stroke="#00D9FF" strokeOpacity="0.22" strokeWidth="1.25" strokeDasharray="6 6" />
            <circle cx="40" cy="40" r="36" fill="none" stroke="#00D9FF" strokeWidth="2" strokeLinecap="round" strokeDasharray="48 180" />
          </svg>
          <SynvoraMark size={34} dark />
        </div>
        <div className="text-[11px] font-mono text-[#00D9FF]/85 tracking-wider">Loading workspace…</div>
      </div>
    </div>
  );
}

function resolveRoute(): string {
  const params = new URLSearchParams(window.location.search);
  if (params.get('owner') === '1' || window.location.hash === '#/owner-console') {
    return '/owner-console';
  }
  const clean = (window.location.pathname || '/').replace(/\/+$/, '');
  return clean || '/';
}

export default function App() {
  const [path, setPath] = useState<string>(() => resolveRoute());
  const [user, setUser] = useState<PublicUser | null>(null);
  const [booting, setBooting] = useState(true);
  const [darkMode, setDarkMode] = useState(true);

  useEffect(() => {
    const onPop = () => setPath(resolveRoute());
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'o') {
        e.preventDefault();
        navigate('/owner-console');
      }
    };
    window.addEventListener('popstate', onPop);
    window.addEventListener('hashchange', onPop);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('popstate', onPop);
      window.removeEventListener('hashchange', onPop);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  useEffect(() => {
    const applyDark =
      darkMode &&
      ['/app', '/owner-console', '/', '/about', '/login', '/register', '/support', '/support-office'].includes(path);
    document.documentElement.classList.toggle('dark', applyDark);
  }, [darkMode, path]);

  useEffect(() => {
    apiGet<{ authenticated: boolean; user: PublicUser | null }>('/api/auth/me')
      .then((res) => {
        setUser(res.authenticated ? res.user : null);
      })
      .catch(() => {
        setUser(null);
      })
      .finally(() => setBooting(false));
  }, []);

  function navigate(nextPath: string) {
    const currentFull = `${window.location.pathname}${window.location.search}${window.location.hash}`;
    if (currentFull !== nextPath) {
      window.history.pushState({}, '', nextPath);
    }
    setPath(nextPath);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }

  async function handleLogout() {
    try {
      await apiPost('/api/auth/logout');
    } catch {
      // Clear local session regardless
    }
    setUser(null);
    navigate('/');
  }

  if (booting) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#070B14] text-[#F1F6FF] syn-circuit-bg relative overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute w-[420px] h-[420px] rounded-full blur-3xl opacity-30"
          style={{ background: 'radial-gradient(circle, rgba(40,123,255,0.45) 0%, rgba(0,217,255,0.16) 50%, transparent 72%)' }}
        />
        <div className="relative flex flex-col items-center gap-5">
          <div className="relative w-20 h-20 flex items-center justify-center">
            <svg viewBox="0 0 80 80" className="absolute inset-0 w-full h-full animate-orbit-slow" aria-hidden="true">
              <circle cx="40" cy="40" r="36" fill="none" stroke="#00D9FF" strokeOpacity="0.22" strokeWidth="1.25" strokeDasharray="6 6" />
              <circle cx="40" cy="40" r="36" fill="none" stroke="#00D9FF" strokeWidth="2" strokeLinecap="round" strokeDasharray="48 180" />
            </svg>
            <SynvoraMark size={40} dark />
          </div>
          <div className="text-center space-y-1">
            <div className="font-display text-sm font-bold tracking-[0.2em] text-[#F1F6FF]">SYNVORA</div>
            <div className="text-[11px] font-mono text-[#00D9FF]/80 tracking-wider">Initializing Command OS…</div>
          </div>
        </div>
      </div>
    );
  }

  let routeNode: React.ReactNode = <LandingPage onNavigate={navigate} />;

  // Private Platform Owner Command Center (never linked in public nav)
  if (path === '/owner-console') {
    routeNode = (
      <OwnerCommandCenter
        user={user}
        onAuthenticated={(u) => setUser(u)}
        onLogout={handleLogout}
        onNavigate={navigate}
      />
    );
  } else if (path === '/support-office') {
    // Private Support Office
    if (!user || (user.role !== 'SUPPORT_AGENT' && user.role !== 'PLATFORM_OWNER')) {
      routeNode = (
        <LoginPage
          onNavigate={navigate}
          onAuthenticated={(u) => {
            setUser(u);
            navigate(u.role === 'SUPPORT_AGENT' || u.role === 'PLATFORM_OWNER' ? '/support-office' : '/app');
          }}
        />
      );
    } else {
      routeNode = <SupportCenter mode="office" user={user} onNavigate={navigate} />;
    }
  } else if (path === '/support') {
    // Public / Institutional Customer Support Center
    routeNode = <SupportCenter mode="public" user={user} onNavigate={navigate} />;
  } else if (path === '/about') {
    // About SYNVORA
    routeNode = <AboutSynvoraPage onNavigate={navigate} />;
  } else if (path === '/register') {
    // Institution Registration
    routeNode = <RegisterInstitutionPage onNavigate={navigate} />;
  } else if (path === '/login') {
    // Login
    routeNode = (
      <LoginPage
        onNavigate={navigate}
        onAuthenticated={(u) => {
          setUser(u);
          if (u.role === 'PLATFORM_OWNER') navigate('/owner-console');
          else if (u.role === 'SUPPORT_AGENT') navigate('/support-office');
          else navigate('/app');
        }}
      />
    );
  } else if (path === '/app') {
    // Role-Tailored Institutional Dashboards & Portals
    if (!user) {
      routeNode = (
        <LoginPage
          onNavigate={navigate}
          onAuthenticated={(u) => {
            setUser(u);
            navigate(
              u.role === 'SUPPORT_AGENT'
                ? '/support-office'
                : u.role === 'PLATFORM_OWNER'
                ? '/owner-console'
                : '/app'
            );
          }}
        />
      );
    } else {
      const commonProps = {
        user,
        darkMode,
        onToggleDark: () => setDarkMode((d) => !d),
        onLogout: handleLogout,
      };

      switch (user.role) {
        case 'PLATFORM_OWNER':
          routeNode = (
            <OwnerCommandCenter
              user={user}
              onAuthenticated={(u) => setUser(u)}
              onLogout={handleLogout}
              onNavigate={navigate}
            />
          );
          break;
        case 'SUPPORT_AGENT':
          routeNode = <SupportCenter mode="office" user={user} onNavigate={navigate} />;
          break;
        case 'HEAD_OFFICE_ADMIN':
          routeNode = <HeadOfficeDashboard {...commonProps} />;
          break;
        case 'PRINCIPAL':
          routeNode = <PrincipalDashboard {...commonProps} />;
          break;
        case 'VICE_PRINCIPAL':
          routeNode = <VicePrincipalDashboard {...commonProps} />;
          break;
        case 'TEACHER':
          routeNode = <TeacherDashboard {...commonProps} />;
          break;
        case 'STUDENT':
          routeNode = <StudentDashboard {...commonProps} />;
          break;
        case 'PARENT':
          routeNode = <ParentDashboard {...commonProps} />;
          break;
        default:
          routeNode = <InstitutionWorkspace {...commonProps} onNavigate={navigate} />;
          break;
      }
    }
  }

  return <Suspense fallback={<RouteLoadingFallback />}>{routeNode}</Suspense>;
}

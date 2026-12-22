import React from 'react';
import { AlertCircle, RefreshCw } from 'lucide-react';

/** Distinct geometric SYNVORA orbital HUD product emblem & optional wordmark. */
export function SynvoraMark({
  size = 34,
  showWordmark = false,
  subtitle,
  dark = true,
  compact = false,
}: {
  size?: number;
  showWordmark?: boolean;
  subtitle?: string;
  dark?: boolean;
  compact?: boolean;
}) {
  return (
    <span className="inline-flex items-center gap-2.5 shrink-0 select-none">
      <span className="relative inline-flex items-center justify-center shrink-0" style={{ width: size, height: size }}>
        {dark && (
          <span
            aria-hidden="true"
            className="absolute inset-[-3px] rounded-full border border-[#00D9FF]/35 border-dashed animate-orbit-slow pointer-events-none"
          />
        )}
        <svg
          width={size}
          height={size}
          viewBox="0 0 36 36"
          fill="none"
          aria-hidden="true"
          className="relative z-10 shrink-0"
        >
          <defs>
            <linearGradient id="synMarkGrad" x1="0" y1="0" x2="36" y2="36" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#0055CC" />
              <stop offset="50%" stopColor="#287BFF" />
              <stop offset="100%" stopColor="#00D9FF" />
            </linearGradient>
          </defs>
          <rect width="36" height="36" rx="10" fill="url(#synMarkGrad)" />
          <rect x="0.75" y="0.75" width="34.5" height="34.5" rx="9.25" stroke="#B8F4FF" strokeOpacity="0.45" strokeWidth="1" />
          <path
            d="M10.5 13L18 8.75L25.5 13L18 17.25L10.5 13Z"
            stroke="#FFFFFF"
            strokeWidth="2.05"
            strokeLinejoin="round"
          />
          <path
            d="M10.5 18.25L18 22.5L25.5 18.25"
            stroke="#FFFFFF"
            strokeWidth="2.05"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M10.5 23.25L18 27.5L25.5 23.25"
            stroke="#D7F9FF"
            strokeWidth="2.05"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </span>
      {showWordmark && !compact && (
        <span className="leading-none text-left min-w-0">
          <span
            className={`block font-display font-extrabold tracking-[0.14em] text-[15px] ${
              dark ? 'text-[#F1F6FF] hud-glow-text' : 'text-[#0B1220]'
            }`}
          >
            SYNVORA
          </span>
          {subtitle && (
            <span
              className={`block text-[9px] font-mono uppercase tracking-[0.18em] mt-1 truncate ${
                dark ? 'text-[#00D9FF]/90' : 'text-[#4B5C75]'
              }`}
            >
              {subtitle}
            </span>
          )}
        </span>
      )}
    </span>
  );
}

/** Atmospheric holographic particle, circuit grid & scanline backdrop. */
export function CommandAmbientBackdrop({ dark = true }: { dark?: boolean }) {
  if (!dark) {
    return (
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 overflow-hidden syn-grid-light opacity-70" />
    );
  }
  const nodes = [
    { top: '10%', left: '7%', size: 3, delay: '0s', dur: '7s', color: '#00D9FF' },
    { top: '24%', left: '84%', size: 2.5, delay: '1.1s', dur: '9s', color: '#00D9FF' },
    { top: '58%', left: '14%', size: 2.2, delay: '2.0s', dur: '8s', color: '#287BFF' },
    { top: '76%', left: '76%', size: 3, delay: '0.5s', dur: '10s', color: '#00D9FF' },
    { top: '40%', left: '49%', size: 2, delay: '1.6s', dur: '11s', color: '#875BFF' },
    { top: '88%', left: '34%', size: 2, delay: '2.4s', dur: '9.5s', color: '#00D9FF' },
  ];
  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-[#070B14]">
      <div className="absolute inset-0 syn-circuit-bg opacity-90" />
      <div className="absolute inset-0 hud-scanlines opacity-60" />
      <div
        className="absolute -top-44 left-1/2 -translate-x-1/2 w-[900px] h-[520px] rounded-full opacity-28 blur-3xl"
        style={{ background: 'radial-gradient(circle, rgba(0,217,255,0.28) 0%, rgba(40,123,255,0.12) 48%, transparent 74%)' }}
      />
      <div
        className="absolute bottom-[-180px] right-[-80px] w-[580px] h-[420px] rounded-full opacity-22 blur-3xl"
        style={{ background: 'radial-gradient(circle, rgba(135,91,255,0.36) 0%, rgba(40,123,255,0.08) 56%, transparent 76%)' }}
      />
      {nodes.map((n, i) => (
        <span
          key={i}
          className="absolute rounded-full"
          style={{
            top: n.top,
            left: n.left,
            width: `${n.size}px`,
            height: `${n.size}px`,
            backgroundColor: n.color,
            boxShadow: `0 0 8px ${n.color}`,
            opacity: 0.45,
            animation: `synvora-drift ${n.dur} ease-in-out ${n.delay} infinite`,
          }}
        />
      ))}
    </div>
  );
}

/** Precision SVG circular radial gauge driven strictly by real numeric percentages (0–100). */
export function TelemetryRing({
  percent,
  size = 54,
  strokeWidth = 4.5,
  color = '#00D9FF',
  dark = true,
  label,
}: {
  percent: number;
  size?: number;
  strokeWidth?: number;
  color?: string;
  dark?: boolean;
  label?: string;
}) {
  const clamped = Math.max(0, Math.min(100, Number.isFinite(percent) ? percent : 0));
  const r = (size - strokeWidth * 2) / 2;
  const circ = 2 * Math.PI * r;
  const dashOffset = circ - (clamped / 100) * circ;

  return (
    <div className="relative inline-flex items-center justify-center shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={dark ? 'rgba(145,164,189,0.16)' : 'rgba(15,23,42,0.1)'}
          strokeWidth={strokeWidth}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circ}
          strokeDashoffset={dashOffset}
          style={{
            transition: 'stroke-dashoffset 520ms cubic-bezier(0.16, 1, 0.3, 1)',
            filter: dark ? `drop-shadow(0 0 6px ${color}88)` : 'none',
          }}
        />
      </svg>
      <span
        className={`absolute text-[11px] font-mono font-semibold tabular-nums ${
          dark ? 'text-[#F1F6FF]' : 'text-[#0B1220]'
        }`}
      >
        {label ?? `${Math.round(clamped)}%`}
      </span>
    </div>
  );
}

/** Atmospheric banner card for dashboard headers & command pages. */
export function CommandBanner({
  kicker,
  title,
  subtitle,
  action,
  imageSrc,
  dark = true,
  className = '',
}: {
  kicker?: string;
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
  imageSrc?: string;
  dark?: boolean;
  className?: string;
}) {
  return (
    <div
      className={`relative overflow-hidden rounded-[16px] p-5 sm:p-6 ${
        dark ? 'synvora-radial-hero hud-frame-quad text-[#F1F6FF]' : 'bg-white border border-[#D6E0EE] text-[#0B1220] shadow-xs'
      } ${className}`}
    >
      {dark && imageSrc && (
        <>
          <img
            src={imageSrc}
            alt=""
            aria-hidden="true"
            referrerPolicy="no-referrer"
            className="pointer-events-none absolute inset-0 w-full h-full object-cover opacity-[0.22] mix-blend-screen"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#070B14]/94 via-[#0B1220]/78 to-[#070B14]/65"
          />
        </>
      )}
      <div className="relative z-10 flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0 max-w-2xl">
          {kicker && (
            <div className={`text-[10px] font-mono uppercase tracking-[0.22em] mb-1.5 ${dark ? 'text-[#00D9FF]' : 'text-[#287BFF]'}`}>
              {kicker}
            </div>
          )}
          <h2 className="font-display text-[22px] sm:text-[26px] font-bold tracking-tight text-balance">
            {title}
          </h2>
          {subtitle && (
            <p className={`text-xs sm:text-[13px] mt-1 leading-relaxed ${dark ? 'text-[#91A4BD]' : 'text-[#4B5C75]'}`}>
              {subtitle}
            </p>
          )}
        </div>
        {action && <div className="shrink-0 flex flex-wrap items-center gap-2">{action}</div>}
      </div>
    </div>
  );
}

export type SemanticTone = 'blue' | 'cyan' | 'violet' | 'green' | 'amber' | 'red' | 'neutral';

const TONE_MAP: Record<SemanticTone, { iconBg: string; iconText: string; dot: string; badgeDark: string; badgeLight: string; stroke: string }> = {
  blue: {
    iconBg: 'bg-[#287BFF]/15 border-[#287BFF]/40',
    iconText: 'text-[#60A5FA]',
    dot: 'bg-[#287BFF]',
    badgeDark: 'bg-[#287BFF]/14 text-[#9DC5FF] border-[#287BFF]/35',
    badgeLight: 'bg-blue-50 text-blue-700 border-blue-200',
    stroke: '#287BFF',
  },
  cyan: {
    iconBg: 'bg-[#00D9FF]/14 border-[#00D9FF]/45',
    iconText: 'text-[#00D9FF]',
    dot: 'bg-[#00D9FF]',
    badgeDark: 'bg-[#00D9FF]/12 text-[#80ECFF] border-[#00D9FF]/42',
    badgeLight: 'bg-cyan-50 text-cyan-800 border-cyan-200',
    stroke: '#00D9FF',
  },
  violet: {
    iconBg: 'bg-[#875BFF]/16 border-[#875BFF]/42',
    iconText: 'text-[#B297FF]',
    dot: 'bg-[#875BFF]',
    badgeDark: 'bg-[#875BFF]/14 text-[#CFC0FF] border-[#875BFF]/38',
    badgeLight: 'bg-violet-50 text-violet-700 border-violet-200',
    stroke: '#875BFF',
  },
  green: {
    iconBg: 'bg-[#1EF0A8]/14 border-[#1EF0A8]/38',
    iconText: 'text-[#1EF0A8]',
    dot: 'bg-[#1EF0A8]',
    badgeDark: 'bg-[#1EF0A8]/12 text-[#7EF7CC] border-[#1EF0A8]/38',
    badgeLight: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    stroke: '#1EF0A8',
  },
  amber: {
    iconBg: 'bg-[#F5B942]/15 border-[#F5B942]/38',
    iconText: 'text-[#F5B942]',
    dot: 'bg-[#F5B942]',
    badgeDark: 'bg-[#F5B942]/14 text-[#FAD98C] border-[#F5B942]/35',
    badgeLight: 'bg-amber-50 text-amber-800 border-amber-200',
    stroke: '#F5B942',
  },
  red: {
    iconBg: 'bg-[#FF566E]/15 border-[#FF566E]/40',
    iconText: 'text-[#FF566E]',
    dot: 'bg-[#FF566E]',
    badgeDark: 'bg-[#FF566E]/14 text-[#FF9FAE] border-[#FF566E]/38',
    badgeLight: 'bg-rose-50 text-rose-700 border-rose-200',
    stroke: '#FF566E',
  },
  neutral: {
    iconBg: 'bg-slate-500/15 border-slate-500/30',
    iconText: 'text-[#91A4BD]',
    dot: 'bg-[#91A4BD]',
    badgeDark: 'bg-[#101B2D] text-[#91A4BD] border-[#1B3656]',
    badgeLight: 'bg-slate-100 text-slate-700 border-slate-200',
    stroke: '#91A4BD',
  },
};

export function StatusIndicator({
  label,
  tone = 'green',
  dark = true,
  pulse = false,
}: {
  label: string;
  tone?: SemanticTone;
  dark?: boolean;
  pulse?: boolean;
}) {
  const meta = TONE_MAP[tone];
  return (
    <span
      className={`inline-flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-[0.08em] font-semibold whitespace-nowrap px-2.5 py-0.5 rounded-full border ${
        dark ? meta.badgeDark : meta.badgeLight
      }`}
    >
      {pulse && <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${meta.dot} animate-synvora-scan`} />}
      <span>{label}</span>
    </span>
  );
}

/** Optional minimal SVG sparkline rendered ONLY from real provided numeric series. */
function MiniSparkline({ values, color }: { values: number[]; color: string }) {
  if (!values || values.length < 2) return null;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const w = 92;
  const h = 28;
  const pts = values
    .map((v, i) => {
      const x = (i / (values.length - 1)) * w;
      const y = h - 3 - ((v - min) / span) * (h - 6);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');

  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden="true" className="shrink-0 overflow-visible">
      <polyline
        fill="none"
        stroke={color}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={pts}
        style={{ filter: `drop-shadow(0 0 5px ${color}88)` }}
      />
    </svg>
  );
}

export function MetricCard({
  label,
  value,
  sublabel,
  icon: Icon,
  tone = 'cyan',
  sparkline,
  ringPercent,
  dark = true,
  onClick,
}: {
  label: string;
  value: string | number;
  sublabel?: string;
  icon: React.ComponentType<{ className?: string }>;
  tone?: SemanticTone;
  sparkline?: number[];
  ringPercent?: number;
  dark?: boolean;
  onClick?: () => void;
}) {
  const meta = TONE_MAP[tone];
  const baseCls = dark
    ? 'hud-panel text-[#F1F6FF] hover:-translate-y-[1px]'
    : 'syn-panel-light text-[#0B1220] hover:border-blue-300 transition-all duration-200 hover:-translate-y-[1px]';
  const Comp = onClick ? 'button' : 'div';
  return (
    <Comp
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      className={`w-full text-left p-5 ${onClick ? 'cursor-pointer' : ''} ${baseCls}`}
    >
      <div className="flex items-start justify-between gap-3">
        <span className={`text-[11px] font-mono uppercase tracking-[0.08em] leading-snug ${dark ? 'text-[#91A4BD]' : 'text-[#4B5C75]'}`}>
          {label}
        </span>
        <span
          className={`w-8 h-8 rounded-[10px] border flex items-center justify-center shrink-0 ${meta.iconBg} ${meta.iconText}`}
          style={dark ? { boxShadow: `0 0 14px -4px ${meta.stroke}66` } : undefined}
        >
          <Icon className="w-4 h-4" />
        </span>
      </div>
      <div className="mt-3.5 flex items-end justify-between gap-2.5">
        <div className="min-w-0">
          <div className={`font-display text-2xl sm:text-[27px] font-bold tracking-tight tabular-nums leading-none truncate ${dark ? 'text-[#F1F6FF]' : 'text-[#0B1220]'}`}>
            {value}
          </div>
          {sublabel && (
            <div className={`mt-2 text-[11px] font-medium truncate ${dark ? 'text-[#91A4BD]' : 'text-[#4B5C75]'}`}>
              {sublabel}
            </div>
          )}
        </div>
        {ringPercent !== undefined ? (
          <TelemetryRing percent={ringPercent} size={48} strokeWidth={4} color={meta.stroke} dark={dark} />
        ) : sparkline && sparkline.length >= 2 ? (
          <MiniSparkline values={sparkline} color={meta.stroke} />
        ) : null}
      </div>
    </Comp>
  );
}

export function Panel({
  title,
  subtitle,
  action,
  children,
  dark = true,
  className = '',
  elevated = false,
  hudCorners = false,
}: {
  title?: string;
  subtitle?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
  dark?: boolean;
  className?: string;
  elevated?: boolean;
  hudCorners?: boolean;
}) {
  const surface = dark
    ? elevated
      ? 'hud-panel-glow'
      : 'hud-panel'
    : 'syn-panel-light';
  return (
    <section className={`${surface} ${hudCorners && dark ? 'syn-hud-corners' : ''} p-5 ${className}`}>
      {(title || action) && (
        <div className={`flex flex-wrap items-start justify-between gap-3 mb-4 pb-3 border-b ${dark ? 'border-[#00D9FF]/14' : 'border-[#E2E8F0]'}`}>
          <div className="min-w-0">
            {title && (
              <h3 className={`font-display text-[13px] sm:text-[14px] font-bold uppercase tracking-[0.1em] ${dark ? 'text-[#00D9FF]' : 'text-[#0B1220]'}`}>
                {title}
              </h3>
            )}
            {subtitle && (
              <p className={`text-[11px] mt-1 ${dark ? 'text-[#91A4BD]' : 'text-[#4B5C75]'}`}>
                {subtitle}
              </p>
            )}
          </div>
          {action && <div className="shrink-0">{action}</div>}
        </div>
      )}
      {children}
    </section>
  );
}

export function SkeletonGrid({ count = 4, dark = true }: { count?: number; dark?: boolean }) {
  const skel = dark ? 'synvora-skeleton border border-[#00D9FF]/20' : 'synvora-skeleton-light border border-[#D6E0EE]';
  return (
    <div className="space-y-5" aria-busy="true" aria-label="Loading workspace data">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className={`lg:col-span-3 h-72 rounded-[14px] ${skel}`} />
        <div className={`lg:col-span-6 h-72 rounded-[14px] ${skel}`} />
        <div className={`lg:col-span-3 h-72 rounded-[14px] ${skel}`} />
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {Array.from({ length: count }).map((_, i) => (
          <div key={i} className={`h-24 rounded-[14px] ${skel}`} />
        ))}
      </div>
    </div>
  );
}

/** Precision futuristic orbital SVG illustration for clean empty states. */
export function EmptyState({
  title,
  description,
  actionLabel,
  onAction,
  dark = true,
}: {
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
  dark?: boolean;
}) {
  return (
    <div
      className={`rounded-[14px] border border-dashed px-6 py-8 text-center ${
        dark
          ? 'border-[#00D9FF]/28 bg-[#070E1C]/75'
          : 'border-[#CBD7E8] bg-[#F8FAFD]'
      }`}
    >
      <div className="w-16 h-16 mx-auto mb-3 relative flex items-center justify-center">
        <svg viewBox="0 0 64 64" className="w-full h-full" aria-hidden="true">
          <circle
            cx="32"
            cy="32"
            r="28"
            fill="none"
            stroke={dark ? '#00D9FF' : '#287BFF'}
            strokeOpacity="0.32"
            strokeWidth="1.2"
            strokeDasharray="4 4"
            className="animate-orbit-slow"
          />
          <circle
            cx="32"
            cy="32"
            r="19"
            fill={dark ? 'rgba(0,217,255,0.08)' : 'rgba(40,123,255,0.06)'}
            stroke={dark ? '#00D9FF' : '#287BFF'}
            strokeOpacity="0.55"
            strokeWidth="1.3"
          />
          <path
            d="M24 32L32 27L40 32L32 37L24 32Z"
            stroke={dark ? '#00D9FF' : '#287BFF'}
            strokeWidth="1.6"
            strokeLinejoin="round"
            fill="none"
          />
        </svg>
      </div>
      <h4 className={`font-display text-sm font-semibold ${dark ? 'text-[#F1F6FF]' : 'text-[#0B1220]'}`}>{title}</h4>
      <p className={`text-xs mt-1.5 max-w-sm mx-auto leading-relaxed ${dark ? 'text-[#91A4BD]' : 'text-[#4B5C75]'}`}>
        {description}
      </p>
      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="mt-4 px-4 py-2 rounded-[10px] syn-btn-primary text-xs font-semibold"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
}

export function ErrorBanner({
  message,
  onRetry,
}: {
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div
      role="alert"
      className="rounded-[12px] border border-[#FF566E]/45 bg-[#FF566E]/12 px-4 py-3 flex items-center justify-between gap-3 text-xs text-[#FF9FAE]"
    >
      <div className="flex items-center gap-2.5 min-w-0">
        <AlertCircle className="w-4 h-4 shrink-0 text-[#FF566E]" />
        <span className="truncate">{message}</span>
      </div>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[8px] border border-[#FF566E]/45 text-white hover:bg-[#FF566E]/20 shrink-0 font-medium"
        >
          <RefreshCw className="w-3 h-3" />
          Retry
        </button>
      )}
    </div>
  );
}

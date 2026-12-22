import React, { useEffect, useRef, useState } from 'react';
import { ChevronRight, Sparkles } from 'lucide-react';

/**
 * Animated holographic 3D wireframe dot-sphere with tilted orbital rings,
 * luminous comets, base platform rings, and pointer parallax (HTML5 Canvas 2D — zero WebGL overhead).
 */
export function HolographicGlobeCore({
  title = 'SYNVORA',
  subtitle = 'COMMAND CORE',
  version = 'v3.0',
  size = 340,
  compact = false,
  className = '',
}: {
  title?: string;
  subtitle?: string;
  version?: string;
  size?: number;
  compact?: boolean;
  className?: string;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pointerRef = useRef({ x: 0, y: 0 });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Precompute deterministic Fibonacci sphere lattice points & nearest-neighbor links
    const pointCount = compact ? 110 : 185;
    const radius = size * 0.31;
    const points: Array<{ x: number; y: number; z: number }> = [];
    const goldenAngle = Math.PI * (3 - Math.sqrt(5));
    for (let i = 0; i < pointCount; i++) {
      const y = 1 - (i / (pointCount - 1)) * 2;
      const r = Math.sqrt(Math.max(0, 1 - y * y));
      const theta = goldenAngle * i;
      points.push({ x: Math.cos(theta) * r * radius, y: y * radius, z: Math.sin(theta) * r * radius });
    }

    // Build sparse geodesic edges between nearby points
    const edges: Array<[number, number]> = [];
    const maxDist = radius * (compact ? 0.44 : 0.36);
    const maxDistSq = maxDist * maxDist;
    for (let i = 0; i < points.length; i++) {
      for (let j = i + 1; j < points.length; j++) {
        const dx = points[i].x - points[j].x;
        const dy = points[i].y - points[j].y;
        const dz = points[i].z - points[j].z;
        if (dx * dx + dy * dy + dz * dz < maxDistSq) {
          edges.push([i, j]);
        }
      }
    }

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let rafId = 0;
    let angle = 0;

    const cx = size / 2;
    const cy = size * 0.47;

    function project(x: number, y: number, z: number, rx: number, ry: number) {
      // Rotate Y
      const cosY = Math.cos(ry);
      const sinY = Math.sin(ry);
      const x1 = x * cosY - z * sinY;
      const z1 = x * sinY + z * cosY;
      // Rotate X
      const cosX = Math.cos(rx);
      const sinX = Math.sin(rx);
      const y2 = y * cosX - z1 * sinX;
      const z2 = y * sinX + z1 * cosX;
      const persp = size * 1.4;
      const scale = persp / (persp - z2);
      return { sx: cx + x1 * scale, sy: cy + y2 * scale, z: z2, scale };
    }

    function drawFrame() {
      if (!ctx) return;
      ctx.clearRect(0, 0, size, size);

      // Ambient holographic core glow
      const glow = ctx.createRadialGradient(cx, cy, radius * 0.08, cx, cy, size * 0.49);
      glow.addColorStop(0, 'rgba(0, 217, 255, 0.24)');
      glow.addColorStop(0.42, 'rgba(40, 123, 255, 0.11)');
      glow.addColorStop(0.75, 'rgba(135, 91, 255, 0.04)');
      glow.addColorStop(1, 'rgba(7, 11, 20, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, size, size);

      // Holographic concentric base platform rings beneath the sphere
      const baseY = cy + radius * 1.12;
      for (let k = 1; k <= 4; k++) {
        ctx.beginPath();
        ctx.ellipse(cx, baseY, radius * (0.48 + k * 0.2), radius * (0.09 + k * 0.035), 0, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(0, 217, 255, ${0.28 - k * 0.055})`;
        ctx.lineWidth = k === 1 ? 1.4 : 0.9;
        ctx.setLineDash(k % 2 === 0 ? [3, 5] : []);
        ctx.stroke();
      }
      ctx.setLineDash([]);

      // Subtle dashed base ring arc sweep
      ctx.beginPath();
      ctx.ellipse(cx, baseY, radius * 0.92, radius * 0.17, 0, angle * 1.4, angle * 1.4 + Math.PI * 0.55);
      ctx.strokeStyle = 'rgba(0, 217, 255, 0.72)';
      ctx.lineWidth = 1.6;
      ctx.stroke();

      const ry = angle + pointerRef.current.x * 0.35;
      const rx = 0.22 + pointerRef.current.y * 0.22;

      const proj = points.map((p) => project(p.x, p.y, p.z, rx, ry));

      // Draw geodesic mesh lines
      ctx.lineWidth = 0.65;
      for (let i = 0; i < edges.length; i++) {
        const a = proj[edges[i][0]];
        const b = proj[edges[i][1]];
        const depth = ((a.z + b.z) / 2 + radius) / (2 * radius);
        if (depth < 0.18) continue;
        ctx.strokeStyle = `rgba(0, 217, 255, ${(0.04 + depth * 0.24).toFixed(3)})`;
        ctx.beginPath();
        ctx.moveTo(a.sx, a.sy);
        ctx.lineTo(b.sx, b.sy);
        ctx.stroke();
      }

      // Outer wireframe meridian halo
      ctx.beginPath();
      ctx.arc(cx, cy, radius * 1.04, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(0, 217, 255, 0.28)';
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 6]);
      ctx.stroke();
      ctx.setLineDash([]);

      // Draw sphere nodes
      for (let i = 0; i < proj.length; i++) {
        const p = proj[i];
        const depth = (p.z + radius) / (2 * radius);
        const dotR = (compact ? 0.9 : 1.1) + depth * 1.45;
        ctx.beginPath();
        ctx.arc(p.sx, p.sy, dotR, 0, Math.PI * 2);
        const isViolet = i % 11 === 0;
        const alpha = 0.18 + depth * 0.78;
        ctx.fillStyle = isViolet
          ? `rgba(135, 91, 255, ${alpha.toFixed(3)})`
          : `rgba(0, 217, 255, ${alpha.toFixed(3)})`;
        ctx.fill();
      }

      // Draw 2 tilted orbital electron rings + glowing comets
      const rings = [
        { rx: radius * 1.42, ry: radius * 0.34, tilt: -0.24, speed: 1.5, color: '#00D9FF' },
        { rx: radius * 1.32, ry: radius * 0.28, tilt: 0.28, speed: -1.15, color: '#287BFF' },
      ];
      rings.forEach((ring, idx) => {
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(ring.tilt);
        ctx.beginPath();
        ctx.ellipse(0, 0, ring.rx, ring.ry, 0, 0, Math.PI * 2);
        ctx.strokeStyle = idx === 0 ? 'rgba(0, 217, 255, 0.42)' : 'rgba(40, 123, 255, 0.36)';
        ctx.lineWidth = 1.15;
        ctx.stroke();

        // Moving luminous node on ring
        const t = angle * ring.speed + idx * 2.2;
        const nx = Math.cos(t) * ring.rx;
        const ny = Math.sin(t) * ring.ry;
        const nGlow = ctx.createRadialGradient(nx, ny, 0.5, nx, ny, 10);
        nGlow.addColorStop(0, '#FFFFFF');
        nGlow.addColorStop(0.35, ring.color);
        nGlow.addColorStop(1, 'rgba(0,217,255,0)');
        ctx.fillStyle = nGlow;
        ctx.beginPath();
        ctx.arc(nx, ny, 10, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();
      });

      if (!reducedMotion) {
        angle += 0.0065;
        rafId = requestAnimationFrame(drawFrame);
      }
    }

    drawFrame();

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [size, compact]);

  return (
    <div
      className={`relative flex items-center justify-center select-none ${className}`}
      style={{ width: size, height: size, maxWidth: '100%' }}
      onPointerMove={(e) => {
        const rect = e.currentTarget.getBoundingClientRect();
        pointerRef.current = {
          x: ((e.clientX - rect.left) / rect.width - 0.5) * 2,
          y: ((e.clientY - rect.top) / rect.height - 0.5) * 2,
        };
      }}
      onPointerLeave={() => {
        pointerRef.current = { x: 0, y: 0 };
      }}
    >
      <canvas
        ref={canvasRef}
        className="w-full h-full block"
        aria-hidden="true"
      />
      {/* Crisp Luminous Center Typography Overlay */}
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center pb-[6%]">
        <div
          className={`font-display font-extrabold text-[#F1F6FF] hud-glow-text ${
            compact ? 'text-[13px] sm:text-sm tracking-[0.18em]' : 'text-2xl sm:text-[32px] tracking-[0.28em]'
          }`}
        >
          {title}
        </div>
        <div
          className={`mt-1 font-mono font-medium text-[#00D9FF] uppercase ${
            compact ? 'text-[8px] tracking-[0.24em]' : 'text-[11px] tracking-[0.34em]'
          }`}
        >
          {subtitle}
        </div>
        {!compact && version && (
          <div className="mt-1.5 font-mono text-[10px] tracking-[0.2em] text-[#91A4BD]/85">
            {version}
          </div>
        )}
      </div>
    </div>
  );
}

/** Lightweight animated equalizer waveform bars (CSS transform-based, 60fps). */
export function WaveformBars({
  count = 18,
  color = '#00D9FF',
  height = 20,
  className = '',
}: {
  count?: number;
  color?: string;
  height?: number;
  className?: string;
}) {
  return (
    <div
      className={`inline-flex items-center gap-[2.5px] ${className}`}
      style={{ height }}
      aria-hidden="true"
    >
      {Array.from({ length: count }).map((_, i) => {
        const waveHeight = 0.4 + Math.abs(Math.sin(i * 0.72)) * 0.6;
        const delay = `${((i * 0.09) % 1.2).toFixed(2)}s`;
        const dur = `${(1.1 + (i % 5) * 0.14).toFixed(2)}s`;
        return (
          <span
            key={i}
            className="w-[2.5px] rounded-full hud-wave-bar"
            style={{
              height: `${Math.round(waveHeight * height)}px`,
              backgroundColor: color,
              boxShadow: `0 0 6px ${color}80`,
              animationDelay: delay,
              animationDuration: dur,
            }}
          />
        );
      })}
    </div>
  );
}

/** Thick glowing circular HUD arc gauge for real numeric percentages (0–100). */
export function HudArcGauge({
  percent,
  label,
  sublabel,
  size = 112,
  color = '#00D9FF',
  dark = true,
}: {
  percent: number;
  label: string;
  sublabel?: string;
  size?: number;
  color?: string;
  dark?: boolean;
}) {
  const clamped = Math.max(0, Math.min(100, Number.isFinite(percent) ? percent : 0));
  const strokeWidth = Math.max(7, Math.round(size * 0.08));
  const r = (size - strokeWidth * 2 - 12) / 2;
  const circ = 2 * Math.PI * r;
  const offset = circ - (clamped / 100) * circ;
  const mid = size / 2;

  return (
    <div className="flex flex-col items-center text-center min-w-0">
      <div className="relative inline-flex items-center justify-center" style={{ width: size, height: size }}>
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
          <circle
            cx={mid}
            cy={mid}
            r={r + 8}
            fill="none"
            stroke={dark ? 'rgba(0, 217, 255, 0.2)' : 'rgba(40, 123, 255, 0.2)'}
            strokeWidth="1"
            strokeDasharray="2 5"
          />
          <circle
            cx={mid}
            cy={mid}
            r={r}
            fill="none"
            stroke={dark ? 'rgba(145, 164, 189, 0.16)' : 'rgba(15, 23, 42, 0.08)'}
            strokeWidth={strokeWidth}
          />
          {dark && clamped > 0 && (
            <circle
              cx={mid}
              cy={mid}
              r={r}
              fill="none"
              stroke={color}
              strokeOpacity="0.22"
              strokeWidth={strokeWidth + 6}
              strokeLinecap="round"
              strokeDasharray={circ}
              strokeDashoffset={offset}
              style={{ transition: 'stroke-dashoffset 600ms cubic-bezier(0.16, 1, 0.3, 1)' }}
            />
          )}
          <circle
            cx={mid}
            cy={mid}
            r={r}
            fill="none"
            stroke={color}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeDasharray={circ}
            strokeDashoffset={offset}
            style={{
              transition: 'stroke-dashoffset 600ms cubic-bezier(0.16, 1, 0.3, 1)',
            }}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center leading-tight">
          <span className={`font-mono text-[10px] uppercase tracking-[0.14em] ${dark ? 'text-[#91A4BD]' : 'text-slate-500'}`}>
            {label}
          </span>
          <span className={`font-display text-lg font-bold tabular-nums mt-0.5 ${dark ? 'text-[#F1F6FF]' : 'text-[#0B1220]'}`}>
            {Math.round(clamped)}%
          </span>
        </div>
      </div>
      {sublabel && (
        <span className={`mt-1.5 text-[11px] truncate max-w-[130px] ${dark ? 'text-[#91A4BD]' : 'text-[#4B5C75]'}`}>
          {sublabel}
        </span>
      )}
    </div>
  );
}

/** Live ticking digital date & electric cyan HH:MM:SS clock for command headers. */
export function LiveClockHeader({ dark = true }: { dark?: boolean }) {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const dateStr = now.toLocaleDateString(undefined, {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
  const timeStr = now.toLocaleTimeString(undefined, {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });

  return (
    <div className="hidden md:flex flex-col items-center justify-center leading-none select-none">
      <span className={`text-[11px] font-medium tracking-wide ${dark ? 'text-[#91A4BD]' : 'text-[#4B5C75]'}`}>
        {dateStr}
      </span>
      <span
        className={`mt-1 font-mono text-[19px] font-bold tracking-[0.06em] tabular-nums ${
          dark ? 'text-[#00D9FF] hud-glow-text' : 'text-[#0086AD]'
        }`}
      >
        {timeStr}
      </span>
    </div>
  );
}

/** Illuminated bento module tile with glowing icon box, status dot, and waveform. */
export function HudModuleNode({
  label,
  statusLabel,
  icon: Icon,
  color = '#00D9FF',
  dark = true,
  onClick,
  complete = false,
}: {
  label: string;
  statusLabel: string;
  icon: React.ComponentType<{ className?: string }>;
  color?: string;
  dark?: boolean;
  onClick?: () => void;
  complete?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`group w-full text-left rounded-[12px] p-3.5 border transition-all duration-200 ${
        dark
          ? 'bg-[#0A1426]/85 border-[#1B3656] hover:border-[#00D9FF]/65 hover:bg-[#0E1E38]/90 hover:shadow-[0_0_22px_-8px_rgba(0,217,255,0.45)]'
          : 'bg-[#F8FAFD] border-[#D6E0EE] hover:border-[#287BFF]/60 hover:bg-white'
      }`}
    >
      <div className="flex items-center gap-3 min-w-0">
        <span
          className="w-9 h-9 rounded-[10px] border flex items-center justify-center shrink-0 transition-transform group-hover:scale-105"
          style={{
            backgroundColor: `${color}1A`,
            borderColor: `${color}55`,
            color,
            boxShadow: dark ? `0 0 14px -4px ${color}66` : 'none',
          }}
        >
          <Icon className="w-4 h-4" />
        </span>
        <div className="min-w-0 flex-1">
          <div className={`text-xs font-semibold truncate ${dark ? 'text-[#F1F6FF]' : 'text-[#0B1220]'}`}>
            {label}
          </div>
          <div className="flex items-center gap-1.5 mt-0.5">
            <span
              className="w-1.5 h-1.5 rounded-full shrink-0"
              style={{ backgroundColor: color, boxShadow: `0 0 6px ${color}` }}
            />
            <span className={`text-[10px] truncate ${dark ? 'text-[#91A4BD]' : 'text-[#4B5C75]'}`}>
              {statusLabel}
            </span>
          </div>
        </div>
        {complete && (
          <span className="text-[11px] font-mono text-[#1EF0A8] shrink-0">✓</span>
        )}
      </div>
      <div className="mt-2.5 flex items-center justify-end overflow-hidden">
        <WaveformBars count={14} color={color} height={14} />
      </div>
    </button>
  );
}

/** Beveled cyan-framed quick command button matching the reference layout. */
export function HudQuickCommand({
  label,
  icon: Icon,
  onClick,
  dark = true,
}: {
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  onClick: () => void;
  dark?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`w-full flex items-center justify-between gap-2.5 px-3.5 py-2.5 rounded-[10px] text-xs font-semibold transition-all ${
        dark
          ? 'hud-quick-btn'
          : 'bg-white border border-[#CBD7E8] text-[#0B1220] hover:border-[#287BFF] hover:bg-blue-50/40'
      }`}
    >
      <span className="flex items-center gap-2.5 min-w-0">
        <Icon className={`w-4 h-4 shrink-0 ${dark ? 'text-[#00D9FF]' : 'text-[#287BFF]'}`} />
        <span className="truncate">{label}</span>
      </span>
      <ChevronRight className={`w-3.5 h-3.5 shrink-0 opacity-60 ${dark ? 'text-[#00D9FF]' : 'text-[#287BFF]'}`} />
    </button>
  );
}

/** Luminous constellation empty-state graphic for analytics panels awaiting real records. */
export function ConstellationEmptyChart({
  title = 'Awaiting live records',
  description = 'Once records are added, real-time analytics and glowing trend vectors populate here automatically.',
  dark = true,
}: {
  title?: string;
  description?: string;
  dark?: boolean;
}) {
  return (
    <div className="flex flex-col items-center justify-center py-6 px-4 text-center">
      <svg viewBox="0 0 260 96" className="w-full max-w-[260px] h-24 mb-2" aria-hidden="true">
        <polyline
          points="16,74 52,58 84,66 124,30 162,48 202,22 244,36"
          fill="none"
          stroke={dark ? '#00D9FF' : '#287BFF'}
          strokeOpacity="0.45"
          strokeWidth="1.5"
          strokeDasharray="3 3"
        />
        {[
          [16, 74], [52, 58], [84, 66], [124, 30], [162, 48], [202, 22], [244, 36],
        ].map(([cx, cy], i) => (
          <g key={i}>
            <circle cx={cx} cy={cy} r="6" fill={dark ? '#00D9FF' : '#287BFF'} opacity="0.16" />
            <circle cx={cx} cy={cy} r="2.6" fill={dark ? '#00D9FF' : '#287BFF'} />
          </g>
        ))}
      </svg>
      <div className={`text-xs font-semibold ${dark ? 'text-[#F1F6FF]' : 'text-[#0B1220]'}`}>{title}</div>
      <p className={`text-[11px] max-w-xs mt-1 leading-relaxed ${dark ? 'text-[#91A4BD]' : 'text-[#4B5C75]'}`}>
        {description}
      </p>
    </div>
  );
}

/** Iconic bottom holographic command dock flanking the central Ask AI button. */
export function HudBottomDock({
  leftItems,
  centerLabel = 'ASK NOVA AI',
  centerSublabel = 'Interactive AI Command Workspace',
  onCenterClick,
  rightLabel = 'Executive Brief',
  onRightClick,
  dark = true,
}: {
  leftItems: Array<{ label: string; value: string }>;
  centerLabel?: string;
  centerSublabel?: string;
  onCenterClick: () => void;
  rightLabel?: string;
  onRightClick?: () => void;
  dark?: boolean;
}) {
  return (
    <div
      className={`hidden lg:flex items-center justify-between gap-4 px-5 py-2.5 border-t shrink-0 no-print ${
        dark
          ? 'bg-[#070B14]/96 border-[#00D9FF]/22 shadow-[0_-8px_28px_rgba(0,0,0,0.65)]'
          : 'bg-white/96 border-[#D6E0EE]'
      }`}
    >
      {/* Left Real Context Pills */}
      <div className="flex items-center gap-2 min-w-0">
        {leftItems.slice(0, 3).map((item) => (
          <div
            key={item.label}
            className={`px-3 py-1.5 rounded-[10px] border text-[10px] leading-tight whitespace-nowrap ${
              dark
                ? 'bg-[#0B1426]/90 border-[#1B3656] text-[#91A4BD]'
                : 'bg-[#F8FAFD] border-[#D6E0EE] text-[#4B5C75]'
            }`}
          >
            <div className="uppercase tracking-wider opacity-75">{item.label}</div>
            <div className={`font-semibold mt-0.5 ${dark ? 'text-[#F1F6FF]' : 'text-[#0B1220]'}`}>{item.value}</div>
          </div>
        ))}
      </div>

      {/* Center Luminous AI Dock Bar */}
      <div className="flex items-center gap-3 shrink-0">
        <WaveformBars count={10} color={dark ? '#00D9FF' : '#287BFF'} height={18} className="opacity-70" />
        <button
          type="button"
          onClick={onCenterClick}
          className={`group inline-flex items-center gap-3 px-6 py-2 rounded-full transition-all duration-200 ${
            dark
              ? 'hud-dock-pill text-[#F1F6FF]'
              : 'bg-gradient-to-r from-[#287BFF] to-[#00B8DC] text-white shadow-lg'
          }`}
        >
          <Sparkles className={`w-4 h-4 shrink-0 ${dark ? 'text-[#00D9FF]' : 'text-white'}`} />
          <div className="text-left leading-tight">
            <div className={`font-display text-xs font-extrabold tracking-[0.16em] ${dark ? 'text-[#00D9FF] hud-glow-text' : 'text-white'}`}>
              {centerLabel}
            </div>
            <div className={`text-[10px] ${dark ? 'text-[#91A4BD]' : 'text-white/85'}`}>
              {centerSublabel}
            </div>
          </div>
        </button>
        <WaveformBars count={10} color={dark ? '#00D9FF' : '#287BFF'} height={18} className="opacity-70" />
      </div>

      {/* Right Action */}
      <div className="shrink-0">
        {onRightClick && (
          <button
            type="button"
            onClick={onRightClick}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-[10px] text-xs font-semibold transition-all ${
              dark
                ? 'hud-quick-btn text-[#00D9FF]'
                : 'border border-[#D6E0EE] bg-white text-[#0B1220] hover:border-[#287BFF]'
            }`}
          >
            <ChevronRight className="w-3.5 h-3.5" />
            {rightLabel}
          </button>
        )}
      </div>
    </div>
  );
}

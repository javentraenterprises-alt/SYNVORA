import { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Lock,
  Search,
  Shield,
  ShieldAlert,
} from 'lucide-react';
import type { DefenseControl, SecurityLoopInfo, SecurityLoopStatus } from '../shared/types';
import { StatusIndicator, type SemanticTone } from './ui/DesignSystem';

interface SevenCircleVisualizerProps {
  loops: SecurityLoopInfo[];
  controls: DefenseControl[];
  safeIsolationMode: boolean;
}

const STATUS_META: Record<SecurityLoopStatus, { label: string; stroke: string; tone: SemanticTone }> = {
  normal: { label: 'Normal', stroke: '#00D9FF', tone: 'cyan' },
  monitoring: { label: 'Monitoring', stroke: '#287BFF', tone: 'blue' },
  suspicious: { label: 'Suspicious', stroke: '#F5B942', tone: 'amber' },
  threat_detected: { label: 'Threat Detected', stroke: '#F97316', tone: 'amber' },
  isolated: { label: 'Isolated', stroke: '#F5B942', tone: 'amber' },
  critical: { label: 'Critical', stroke: '#FF566E', tone: 'red' },
  recovery: { label: 'Recovery', stroke: '#1EF0A8', tone: 'green' },
};

const LOOP_RING_PALETTE = [
  '#00D9FF', // L1 Core Vault
  '#19B8FF', // L2 Access Control
  '#287BFF', // L3 Encryption & Secrets
  '#5A6CF6', // L4 Integrity Verification
  '#875BFF', // L5 API & App Shield
  '#4EA8DE', // L6 Tenant Isolation
  '#1EF0A8', // L7 Perimeter Edge
];

export function SevenCircleVisualizer({
  loops,
  controls,
  safeIsolationMode,
}: SevenCircleVisualizerProps) {
  const [selectedLoop, setSelectedLoop] = useState<number>(1);
  const [controlSearch, setControlSearch] = useState('');
  const [loopFilter, setLoopFilter] = useState<number | 'all'>('all');

  const activeLoopInfo = loops.find((l) => l.loopNumber === selectedLoop) ?? loops[0];
  const orderedOuterToInner = [...loops].sort((a, b) => b.loopNumber - a.loopNumber);

  const filteredControls = controls.filter((c) => {
    const matchLoop = loopFilter === 'all' || c.loopNumber === loopFilter;
    const q = controlSearch.toLowerCase();
    const matchQ =
      !q ||
      c.id.toLowerCase().includes(q) ||
      c.name.toLowerCase().includes(q) ||
      c.category.toLowerCase().includes(q) ||
      c.method.toLowerCase().includes(q);
    return matchLoop && matchQ;
  });

  const activeControlsCount = controls.filter((c) => c.status === 'active' || c.status === 'monitoring').length;
  const ctrl75 = controls.find((c) => c.innerOrder === 75);

  const cx = 280;
  const cy = 280;

  return (
    <div className="space-y-6">
      <div className="grid xl:grid-cols-12 gap-6 items-stretch">
        {/* Interactive Precision Concentric SVG Security Architecture */}
        <div className="xl:col-span-7 synvora-radial-hero hud-frame-quad rounded-[18px] p-5 sm:p-6 flex flex-col justify-between">
          <div className="flex flex-wrap items-start justify-between gap-3 mb-2">
            <div>
              <h3 className="font-display text-[18px] font-semibold text-[#F3F6FC]">
                Seven-Circle Interactive Security Architecture
              </h3>
              <p className="text-xs text-[#A4B1C5] mt-1">
                Click any concentric ring to inspect live telemetry, enforced capabilities, and incident posture
              </p>
            </div>
            <StatusIndicator
              label={safeIsolationMode ? 'Safe Isolation Active' : 'Core Vault Verified'}
              tone={safeIsolationMode ? 'red' : 'green'}
              dark
              pulse
            />
          </div>

          <div className="flex items-center justify-center my-2">
            <svg
              viewBox="0 0 560 560"
              className="w-full max-w-[490px] aspect-square select-none"
              role="img"
              aria-label="Interactive seven-circle concentric security ring visualization"
            >
              <defs>
                <radialGradient id="coreVaultHalo" cx="50%" cy="50%" r="50%">
                  <stop offset="0%" stopColor={safeIsolationMode ? '#F06472' : '#20C9E8'} stopOpacity="0.42" />
                  <stop offset="45%" stopColor="#3478F6" stopOpacity="0.14" />
                  <stop offset="100%" stopColor="#080D19" stopOpacity="0" />
                </radialGradient>
                <radialGradient id="coreVaultCenter" cx="50%" cy="50%" r="50%">
                  <stop offset="0%" stopColor={safeIsolationMode ? '#4a121b' : '#103457'} />
                  <stop offset="100%" stopColor="#081427" />
                </radialGradient>
                <filter id="ringGlow" x="-20%" y="-20%" width="140%" height="140%">
                  <feGaussianBlur stdDeviation="2.5" result="coloredBlur" />
                  <feMerge>
                    <feMergeNode in="coloredBlur" />
                    <feMergeNode in="SourceGraphic" />
                  </feMerge>
                </filter>
              </defs>

              {/* Soft ambient halo */}
              <circle cx={cx} cy={cy} r="258" fill="url(#coreVaultHalo)" />

              {/* Subtle axis crosshairs */}
              <line x1={cx} y1="22" x2={cx} y2="538" stroke="#26364D" strokeWidth="1" strokeDasharray="3 7" opacity="0.55" />
              <line x1="22" y1={cy} x2="538" y2={cy} stroke="#26364D" strokeWidth="1" strokeDasharray="3 7" opacity="0.55" />

              {/* Outer slow compass track */}
              <circle
                cx={cx}
                cy={cy}
                r="254"
                fill="none"
                stroke="#26364D"
                strokeWidth="1"
                strokeDasharray="2 10"
                className="animate-orbit-slow"
              />

              {/* Seven Concentric Rings (Outer L7 to Inner L1) */}
              {orderedOuterToInner.map((loop) => {
                const idx = loop.loopNumber - 1;
                const radius = 56 + idx * 30;
                const isSelected = loop.loopNumber === selectedLoop;
                const isAlert = loop.status === 'critical' || loop.status === 'threat_detected' || loop.status === 'suspicious';
                const baseColor = isAlert ? STATUS_META[loop.status].stroke : LOOP_RING_PALETTE[idx] ?? '#3478F6';

                // Place small status beacon dot at varied angles around the ring
                const angleDeg = -60 + idx * 46;
                const rad = (angleDeg * Math.PI) / 180;
                const dotX = cx + Math.cos(rad) * radius;
                const dotY = cy + Math.sin(rad) * radius;

                return (
                  <g
                    key={loop.loopNumber}
                    onClick={() => setSelectedLoop(loop.loopNumber)}
                    className="cursor-pointer group"
                    role="button"
                    tabIndex={0}
                    aria-label={`Inspect Loop ${loop.loopNumber}: ${loop.name}`}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setSelectedLoop(loop.loopNumber);
                      }
                    }}
                  >
                    {/* Wide invisible hit target ring for comfortable clicking */}
                    <circle
                      cx={cx}
                      cy={cy}
                      r={radius}
                      fill="none"
                      stroke="transparent"
                      strokeWidth="22"
                    />

                    {/* Actual visible ring */}
                    <circle
                      cx={cx}
                      cy={cy}
                      r={radius}
                      fill={
                        loop.loopNumber === 1
                          ? 'url(#coreVaultCenter)'
                          : isSelected
                          ? `${baseColor}18`
                          : 'transparent'
                      }
                      stroke={isSelected ? '#F3F6FC' : baseColor}
                      strokeWidth={isSelected ? 3 : loop.loopNumber === 1 ? 2.4 : 1.7}
                      strokeOpacity={isSelected ? 0.98 : 0.62}
                      strokeDasharray={loop.loopNumber === 4 || loop.loopNumber === 6 ? '8 5' : undefined}
                      filter={isSelected ? 'url(#ringGlow)' : undefined}
                      style={{ transition: 'stroke 220ms ease, stroke-width 220ms ease, stroke-opacity 220ms ease' }}
                    />

                    {/* Top label pill per ring */}
                    {loop.loopNumber > 1 && (
                      <g>
                        <rect
                          x={cx - 17}
                          y={cy - radius - 9}
                          width="34"
                          height="18"
                          rx="9"
                          fill={isSelected ? '#3478F6' : '#0D1424'}
                          stroke={isSelected ? '#F3F6FC' : baseColor}
                          strokeWidth="1"
                        />
                        <text
                          x={cx}
                          y={cy - radius + 3.5}
                          textAnchor="middle"
                          fill={isSelected ? '#FFFFFF' : '#F3F6FC'}
                          fontSize="10"
                          fontFamily="JetBrains Mono, monospace"
                          fontWeight="600"
                        >
                          L{loop.loopNumber}
                        </text>
                      </g>
                    )}

                    {/* Status beacon dot */}
                    {loop.loopNumber > 1 && (
                      <circle
                        cx={dotX}
                        cy={dotY}
                        r={isSelected ? 5.5 : 4}
                        fill={isAlert ? STATUS_META[loop.status].stroke : baseColor}
                        stroke="#080D19"
                        strokeWidth="1.5"
                      />
                    )}
                  </g>
                );
              })}

              {/* Center Core Data Vault label */}
              <g pointerEvents="none">
                <text
                  x={cx}
                  y={cy - 10}
                  textAnchor="middle"
                  fill={safeIsolationMode ? '#F8A5AE' : '#20C9E8'}
                  fontSize="10"
                  fontFamily="JetBrains Mono, monospace"
                  fontWeight="600"
                  letterSpacing="0.08em"
                >
                  LOOP 1
                </text>
                <text
                  x={cx}
                  y={cy + 8}
                  textAnchor="middle"
                  fill="#F3F6FC"
                  fontSize="12"
                  fontFamily="Manrope, sans-serif"
                  fontWeight="700"
                >
                  CORE VAULT
                </text>
                <text
                  x={cx}
                  y={cy + 24}
                  textAnchor="middle"
                  fill="#A4B1C5"
                  fontSize="9"
                  fontFamily="JetBrains Mono, monospace"
                >
                  {safeIsolationMode ? 'ISOLATED' : 'ENCRYPTED'}
                </text>
              </g>
            </svg>
          </div>

          {/* Interactive Loop Legend Strip */}
          <div className="pt-3 border-t border-[#26364D] flex flex-wrap justify-center gap-2">
            {loops.map((l) => {
              const selected = selectedLoop === l.loopNumber;
              const ringColor = LOOP_RING_PALETTE[l.loopNumber - 1] ?? '#3478F6';
              return (
                <button
                  key={l.loopNumber}
                  type="button"
                  onClick={() => setSelectedLoop(l.loopNumber)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[8px] border text-[11px] font-medium transition-colors ${
                    selected
                      ? 'bg-[#3478F6] border-[#3478F6] text-white'
                      : 'bg-[#0D1424] border-[#26364D] text-[#A4B1C5] hover:text-[#F3F6FC] hover:border-[#3478F6]/50'
                  }`}
                >
                  <span
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ backgroundColor: selected ? '#FFFFFF' : ringColor }}
                  />
                  <span className="font-mono">L{l.loopNumber}</span>
                  <span className="hidden sm:inline max-w-[96px] truncate">{l.name.split(' ')[0]}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Right Detailed Loop Inspector Panel */}
        <div className="xl:col-span-5 hud-panel p-6 flex flex-col justify-between">
          {activeLoopInfo ? (
            <>
              <div>
                <div className="flex items-start justify-between gap-3 pb-4 border-b border-[#26364D]">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 text-[11px] font-mono text-[#20C9E8]">
                      <Lock className="w-3.5 h-3.5 shrink-0" />
                      <span>Loop {activeLoopInfo.loopNumber} · {activeLoopInfo.position}</span>
                    </div>
                    <h4 className="font-display text-[22px] font-bold text-[#F3F6FC] mt-1.5 leading-snug">
                      {activeLoopInfo.name}
                    </h4>
                  </div>
                  <StatusIndicator
                    label={STATUS_META[activeLoopInfo.status]?.label ?? 'Monitoring'}
                    tone={STATUS_META[activeLoopInfo.status]?.tone ?? 'cyan'}
                    dark
                  />
                </div>

                <p className="mt-4 text-sm text-[#A4B1C5] leading-relaxed">
                  {activeLoopInfo.description}
                </p>

                <div className="mt-6 grid grid-cols-3 gap-3">
                  <div className="rounded-[12px] bg-[#0D1424] border border-[#26364D] p-3.5">
                    <div className="text-[11px] text-[#A4B1C5]">Inspected</div>
                    <div className="font-display text-xl font-bold tabular-nums text-[#F3F6FC] mt-1">
                      {activeLoopInfo.inspectedCount}
                    </div>
                  </div>
                  <div className="rounded-[12px] bg-[#0D1424] border border-[#26364D] p-3.5">
                    <div className="text-[11px] text-[#A4B1C5]">Blocked</div>
                    <div className="font-display text-xl font-bold tabular-nums text-[#F4B84B] mt-1">
                      {activeLoopInfo.blockedCount}
                    </div>
                  </div>
                  <div className="rounded-[12px] bg-[#0D1424] border border-[#26364D] p-3.5">
                    <div className="text-[11px] text-[#A4B1C5]">Incidents</div>
                    <div className={`font-display text-xl font-bold tabular-nums mt-1 ${activeLoopInfo.activeIncidents > 0 ? 'text-[#F06472]' : 'text-[#25C98A]'}`}>
                      {activeLoopInfo.activeIncidents}
                    </div>
                  </div>
                </div>

                <div className="mt-6">
                  <div className="text-xs font-semibold text-[#F3F6FC] mb-3">Authorized Capabilities</div>
                  <ul className="space-y-2.5 text-xs text-[#A4B1C5]">
                    {activeLoopInfo.capabilities.map((cap) => (
                      <li key={cap} className="flex items-start gap-2.5">
                        <CheckCircle2 className="w-4 h-4 text-[#25C98A] shrink-0 mt-0.5" />
                        <span>{cap}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="mt-6 pt-4 border-t border-[#26364D] flex items-center justify-between text-[11px] font-mono text-[#A4B1C5]">
                <span className="inline-flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-[#20C9E8]" />
                  Last verified update
                </span>
                <span>{activeLoopInfo.lastEventAt.slice(0, 19).replace('T', ' ')} UTC</span>
              </div>
            </>
          ) : (
            <div className="flex flex-col items-center justify-center py-16 text-center text-xs text-[#A4B1C5]">
              <ShieldAlert className="w-8 h-8 text-[#F4B84B] mb-2" />
              Monitoring telemetry is currently unavailable for the selected loop.
            </div>
          )}
        </div>
      </div>

      {/* 100-Control Core Data Defense Matrix */}
      <div className="hud-panel p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-[#26364D]">
          <div>
            <div className="flex items-center gap-2">
              <Shield className="w-4 h-4 text-[#20C9E8]" />
              <h3 className="font-display text-[17px] font-semibold text-[#F3F6FC]">
                100-Control Core Data Defense Catalogue
              </h3>
            </div>
            <p className="text-xs text-[#A4B1C5] mt-1">
              Mapped from innermost Loop 1 (CTRL-001) through perimeter Loop 7 (CTRL-100). Escalation gate sits at CTRL-075.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <StatusIndicator label={`${activeControlsCount}/100 Active`} tone="cyan" dark />
            <StatusIndicator
              label={ctrl75?.status === 'alert' ? 'CTRL-075 ALERT' : 'CTRL-075 Armed'}
              tone={ctrl75?.status === 'alert' ? 'red' : 'amber'}
              dark
            />
          </div>
        </div>

        {/* Visual Track */}
        <div className="rounded-[12px] p-4 bg-[#0D1424] border border-[#26364D]">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-[#A4B1C5] mb-2.5">
            <span>Inner Core (CTRL-001)</span>
            <span className="text-[#F4B84B] inline-flex items-center gap-1.5">
              <AlertTriangle className="w-3.5 h-3.5" />
              Escalation Gate · CTRL-075
            </span>
            <span>Outer Edge (CTRL-100)</span>
          </div>
          <div className="grid grid-cols-10 sm:grid-cols-25 gap-1">
            {controls.slice(0, 100).map((c) => {
              const isGate = c.innerOrder === 75;
              const bg =
                c.status === 'alert'
                  ? 'bg-[#F06472]'
                  : isGate
                  ? 'bg-[#F4B84B]'
                  : c.innerOrder <= 74
                  ? 'bg-[#20C9E8]/75'
                  : 'bg-[#3478F6]/60';
              return (
                <div
                  key={c.id}
                  title={`${c.id}: ${c.name} (Loop ${c.loopNumber})`}
                  className={`h-3 rounded-[3px] ${bg}`}
                />
              );
            })}
          </div>
        </div>

        {/* Search & Filter */}
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#A4B1C5] absolute left-3.5 top-2.5" />
            <input
              value={controlSearch}
              onChange={(e) => setControlSearch(e.target.value)}
              placeholder="Search controls by ID, name, category, or enforcement method…"
              className="w-full pl-10 pr-3.5 py-2 rounded-[10px] bg-[#080D19] border border-[#26364D] text-xs text-[#F3F6FC] placeholder:text-[#A4B1C5]/60"
            />
          </div>
          <select
            value={loopFilter}
            onChange={(e) => setLoopFilter(e.target.value === 'all' ? 'all' : Number(e.target.value))}
            className="px-3.5 py-2 rounded-[10px] bg-[#080D19] border border-[#26364D] text-xs text-[#F3F6FC]"
          >
            <option value="all">All 7 Loops (100)</option>
            {[1, 2, 3, 4, 5, 6, 7].map((n) => (
              <option key={n} value={n}>Loop {n}</option>
            ))}
          </select>
        </div>

        <div className="overflow-x-auto max-h-[380px] synvora-scroll border border-[#26364D] rounded-[12px]">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="sticky top-0 bg-[#0D1424] text-[#A4B1C5] border-b border-[#26364D]">
              <tr>
                <th className="py-2.5 px-3.5 font-medium">ID</th>
                <th className="py-2.5 px-3.5 font-medium">Loop</th>
                <th className="py-2.5 px-3.5 font-medium">Control Name</th>
                <th className="py-2.5 px-3.5 font-medium">Enforcement Method</th>
                <th className="py-2.5 px-3.5 font-medium">Protected Asset</th>
                <th className="py-2.5 px-3.5 font-medium text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#26364D]/60">
              {filteredControls.map((c) => (
                <tr key={c.id} className={c.innerOrder === 75 ? 'bg-[#F4B84B]/10' : 'hover:bg-[#18263B]/50'}>
                  <td className="py-2.5 px-3.5 font-mono text-[#20C9E8] whitespace-nowrap">{c.id}</td>
                  <td className="py-2.5 px-3.5 font-mono text-[#A4B1C5] whitespace-nowrap">L{c.loopNumber}</td>
                  <td className="py-2.5 px-3.5 text-[#F3F6FC] font-medium">
                    {c.name}
                    {c.innerOrder === 75 ? ' (Escalation Threshold)' : ''}
                  </td>
                  <td className="py-2.5 px-3.5 text-[#A4B1C5]">{c.method}</td>
                  <td className="py-2.5 px-3.5 text-[#A4B1C5]">{c.protectedAsset}</td>
                  <td className={`py-2.5 px-3.5 font-mono text-right whitespace-nowrap capitalize ${c.status === 'alert' ? 'text-[#F06472]' : c.status === 'monitoring' ? 'text-[#F4B84B]' : 'text-[#25C98A]'}`}>
                    {c.status}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

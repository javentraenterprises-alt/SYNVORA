import React from 'react';
import {
  ChevronLeft,
  ChevronRight,
  LogOut,
  Menu,
  Moon,
  MoreHorizontal,
  Search,
  Sparkles,
  Sun,
  X,
} from 'lucide-react';
import type { PublicUser } from '../../shared/types';
import { CopyrightFooter } from '../CopyrightFooter';
import { CommandAmbientBackdrop, SynvoraMark } from '../ui/DesignSystem';
import { HudBottomDock, LiveClockHeader, WaveformBars } from '../ui/HolographicHUD';

export interface NavItem {
  id: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: number;
  group?: string;
}

interface DashboardShellProps {
  user: PublicUser;
  roleLabel: string;
  brandTitle: string;
  brandSubtitle: string;
  brandAccentClass: string;
  brandInitials: string;
  navItems: NavItem[];
  activeTab: string;
  onSelectTab: (id: string) => void;
  darkMode: boolean;
  onToggleDark: () => void;
  onLogout: () => void;
  headerRight?: React.ReactNode;
  searchQuery?: string;
  onSearch?: (value: string) => void;
  searchPlaceholder?: string;
  onAskAI?: () => void;
  aiLabel?: string;
  aiSublabel?: string;
  dockLeftItems?: Array<{ label: string; value: string }>;
  dockRightLabel?: string;
  onDockRight?: () => void;
  hideDefaultDock?: boolean;
  children: React.ReactNode;
}

export function DashboardShell({
  user,
  roleLabel,
  brandTitle,
  brandSubtitle,
  brandAccentClass,
  brandInitials,
  navItems,
  activeTab,
  onSelectTab,
  darkMode,
  onToggleDark,
  onLogout,
  headerRight,
  searchQuery,
  onSearch,
  searchPlaceholder = 'Search modules…',
  onAskAI,
  aiLabel = 'ASK NOVA AI',
  aiSublabel = 'Interactive AI Command Workspace',
  dockLeftItems,
  dockRightLabel = 'Command Brief',
  onDockRight,
  hideDefaultDock = false,
  children,
}: DashboardShellProps) {
  const [mobileOpen, setMobileOpen] = React.useState(false);
  const [collapsed, setCollapsed] = React.useState(false);
  const [localSearch, setLocalSearch] = React.useState('');

  const mobilePrimary = navItems.slice(0, 4);
  const hasMore = navItems.length > 4;

  const grouped = React.useMemo(() => {
    const map = new Map<string, NavItem[]>();
    for (const item of navItems) {
      const g = item.group || 'Workspace';
      if (!map.has(g)) map.set(g, []);
      map.get(g)!.push(item);
    }
    return [...map.entries()];
  }, [navItems]);

  const activeLabel = navItems.find((n) => n.id === activeTab)?.label ?? brandTitle;
  const userInitials = user.name
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0])
    .join('')
    .toUpperCase();

  const hasNovaTab = navItems.some((n) => n.id === 'nova' || n.id === 'manasist');
  const aiTabId = navItems.find((n) => n.id === 'nova')?.id ?? navItems.find((n) => n.id === 'manasist')?.id;
  const triggerAI = React.useCallback(() => {
    if (onAskAI) {
      onAskAI();
      return;
    }
    if (aiTabId) {
      onSelectTab(aiTabId);
      return;
    }
    onSelectTab(navItems[0]?.id ?? activeTab);
  }, [onAskAI, aiTabId, onSelectTab, navItems, activeTab]);

  const effectiveSearch = searchQuery !== undefined ? searchQuery : localSearch;
  const handleSearchChange = (val: string) => {
    if (onSearch) {
      onSearch(val);
    } else {
      setLocalSearch(val);
      const q = val.trim().toLowerCase();
      if (q) {
        const hit = navItems.find((n) => n.label.toLowerCase().includes(q));
        if (hit && hit.id !== activeTab) {
          onSelectTab(hit.id);
        }
      }
    }
  };

  const defaultDockLeft = dockLeftItems ?? [
    { label: 'Workspace', value: brandTitle.length > 18 ? `${brandTitle.slice(0, 18)}…` : brandTitle },
    { label: 'Access', value: roleLabel },
    { label: 'Modules', value: `${navItems.length} Active` },
  ];

  const handleDockRight = onDockRight ?? (() => onSelectTab(navItems[0]?.id ?? activeTab));

  return (
    <div
      className={`relative min-h-screen flex transition-colors duration-200 ${
        darkMode
          ? 'dark bg-[#070B14] text-[#F1F6FF]'
          : 'bg-[#F4F7FC] text-[#0B1220]'
      }`}
    >
      <CommandAmbientBackdrop dark={darkMode} />

      {/* Desktop Collapsible Holographic HUD Sidebar */}
      <aside
        className={`relative z-20 hidden lg:flex shrink-0 flex-col border-r sticky top-0 h-screen backdrop-blur-2xl transition-[width] duration-200 ease-out no-print ${
          collapsed ? 'w-[76px]' : 'w-[258px]'
        } ${
          darkMode
            ? 'bg-[#08101E]/92 border-[#00D9FF]/22 shadow-[4px_0_28px_rgba(0,0,0,0.45)]'
            : 'bg-white/95 border-[#D6E0EE]'
        }`}
      >
        {/* Top Orbital Branding */}
        <div
          className={`h-[70px] px-4 border-b flex items-center justify-between gap-2 shrink-0 ${
            darkMode ? 'border-[#00D9FF]/18' : 'border-[#E6ECF5]'
          }`}
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="relative flex items-center justify-center shrink-0">
              {darkMode && (
                <span
                  aria-hidden="true"
                  className="absolute inset-[-4px] rounded-full border border-[#00D9FF]/40 border-dashed animate-orbit-slow pointer-events-none"
                />
              )}
              <div
                className={`relative z-10 w-9 h-9 rounded-full flex items-center justify-center text-white font-display font-extrabold text-xs shrink-0 ${brandAccentClass} ${
                  darkMode ? 'ring-1 ring-[#00D9FF]/50 shadow-[0_0_16px_rgba(0,217,255,0.4)]' : ''
                }`}
                title={brandTitle}
              >
                {brandInitials}
              </div>
            </div>
            {!collapsed && (
              <div className="min-w-0 leading-tight">
                <div
                  className={`font-display text-[13px] font-extrabold tracking-[0.14em] uppercase truncate ${
                    darkMode ? 'text-[#F1F6FF] hud-glow-text' : 'text-[#0B1220]'
                  }`}
                >
                  {brandTitle}
                </div>
                <div
                  className={`font-mono text-[9px] uppercase tracking-[0.2em] truncate mt-0.5 ${
                    darkMode ? 'text-[#00D9FF]/85' : 'text-[#4E5D74]'
                  }`}
                >
                  {brandSubtitle}
                </div>
              </div>
            )}
          </div>
          {!collapsed && (
            <button
              type="button"
              onClick={() => setCollapsed(true)}
              aria-label="Collapse sidebar"
              className={`p-1.5 rounded-[8px] border transition-colors shrink-0 ${
                darkMode
                  ? 'border-[#1B3656] text-[#91A4BD] hover:text-[#00D9FF] hover:border-[#00D9FF]/50 hover:bg-[#101B2D]'
                  : 'border-[#DCE3EE] text-[#4E5D74] hover:text-[#0F172A] hover:bg-slate-100'
              }`}
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {collapsed && (
          <div className="pt-2 flex justify-center">
            <button
              type="button"
              onClick={() => setCollapsed(false)}
              aria-label="Expand sidebar"
              className={`p-1.5 rounded-[8px] border transition-colors ${
                darkMode
                  ? 'border-[#1B3656] text-[#91A4BD] hover:text-[#00D9FF] hover:border-[#00D9FF]/50'
                  : 'border-[#DCE3EE] text-[#4E5D74] hover:bg-slate-100'
              }`}
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Navigation Groups */}
        <nav className="flex-1 p-3 space-y-3.5 overflow-y-auto synvora-scroll" aria-label="Workspace navigation">
          {grouped.map(([groupName, items]) => (
            <div key={groupName} className="space-y-1">
              {!collapsed && grouped.length > 1 && (
                <div
                  className={`px-3 pb-1 text-[9px] font-mono font-semibold uppercase tracking-[0.18em] ${
                    darkMode ? 'text-[#00D9FF]/60' : 'text-slate-400'
                  }`}
                >
                  {groupName}
                </div>
              )}
              {items.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onSelectTab(item.id)}
                    title={collapsed ? item.label : undefined}
                    className={`group relative w-full flex items-center ${
                      collapsed ? 'justify-center px-0 py-2.5' : 'justify-between px-3 py-2.5'
                    } rounded-[10px] text-[12.5px] font-medium transition-all duration-150 whitespace-nowrap ${
                      active
                        ? darkMode
                          ? 'bg-gradient-to-r from-[#00D9FF]/18 via-[#287BFF]/14 to-transparent text-[#F1F6FF] shadow-[inset_0_0_0_1px_rgba(0,217,255,0.42),0_0_18px_-8px_rgba(0,217,255,0.65)]'
                          : 'bg-[#287BFF]/10 text-[#1D4ED8] shadow-[inset_0_0_0_1px_rgba(40,123,255,0.28)]'
                        : darkMode
                        ? 'text-[#91A4BD] hover:text-[#F1F6FF] hover:bg-[#101B2D]/85'
                        : 'text-[#4B5C75] hover:text-[#0B1220] hover:bg-slate-100'
                    }`}
                  >
                    {active && (
                      <span
                        aria-hidden="true"
                        className="absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-r bg-[#00D9FF] shadow-[0_0_12px_#00D9FF]"
                      />
                    )}
                    <span className={`flex items-center gap-2.5 min-w-0 ${collapsed ? '' : 'flex-1'}`}>
                      <Icon
                        className={`w-[16px] h-[16px] shrink-0 transition-colors ${
                          active
                            ? darkMode
                              ? 'text-[#00D9FF] drop-shadow-[0_0_6px_rgba(0,217,255,0.7)]'
                              : 'text-[#287BFF]'
                            : 'group-hover:text-[#00D9FF]'
                        }`}
                      />
                      {!collapsed && <span className="truncate">{item.label}</span>}
                    </span>
                    {!collapsed && item.badge !== undefined && item.badge > 0 && (
                      <span className="px-1.5 py-0.5 rounded-full bg-[#287BFF]/25 border border-[#00D9FF]/45 text-[#80ECFF] text-[10px] font-mono font-semibold tabular-nums min-w-[20px] text-center">
                        {item.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          ))}
        </nav>

        {/* Bottom AI Core Waveform Panel (matches reference sidebar) */}
        {!collapsed && (hasNovaTab || onAskAI) && (
          <div
            className={`mx-3 mb-2.5 p-3 rounded-[14px] border shrink-0 ${
              darkMode
                ? 'bg-[#091528]/90 border-[#00D9FF]/28 shadow-[inset_0_0_24px_rgba(0,217,255,0.06)]'
                : 'bg-[#F8FAFD] border-[#D6E0EE]'
            }`}
          >
            <div className="flex items-center justify-between text-[9px] font-mono uppercase tracking-[0.2em] mb-2">
              <span className={darkMode ? 'text-[#00D9FF]' : 'text-[#287BFF]'}>AI Core Status</span>
              <span className={darkMode ? 'text-[#1EF0A8]' : 'text-emerald-600'}>● Ready</span>
            </div>
            <div className="flex justify-center py-1">
              <WaveformBars count={18} color={darkMode ? '#00D9FF' : '#287BFF'} height={22} />
            </div>
            <div className="mt-2.5 flex flex-col items-center">
              <button
                type="button"
                onClick={triggerAI}
                className={`relative w-12 h-12 rounded-full flex items-center justify-center transition-transform hover:scale-105 ${
                  darkMode
                    ? 'bg-gradient-to-br from-[#00D9FF] via-[#287BFF] to-[#875BFF] text-[#070B14] shadow-[0_0_24px_rgba(0,217,255,0.65)] ring-4 ring-[#00D9FF]/20'
                    : 'bg-gradient-to-br from-[#287BFF] to-[#00B8DC] text-white shadow-md'
                }`}
                aria-label={aiLabel}
              >
                <Sparkles className="w-5 h-5" />
              </button>
              <span className={`mt-1.5 text-[10px] font-medium ${darkMode ? 'text-[#91A4BD]' : 'text-[#4B5C75]'}`}>
                {aiLabel}
              </span>
            </div>
          </div>
        )}

        {/* Bottom Session Controls */}
        <div
          className={`p-3 border-t space-y-2 shrink-0 ${
            darkMode ? 'border-[#00D9FF]/16' : 'border-[#E6ECF5]'
          }`}
        >
          <div className={`flex ${collapsed ? 'flex-col' : ''} gap-1.5`}>
            <button
              type="button"
              onClick={onToggleDark}
              title={darkMode ? 'Light theme' : 'Dark theme'}
              className={`inline-flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-[10px] border text-[11px] font-medium transition-colors ${
                collapsed ? 'w-full' : 'flex-1'
              } ${
                darkMode
                  ? 'border-[#1B3656] bg-[#0B1426] text-[#00D9FF] hover:border-[#00D9FF]/50'
                  : 'border-[#DCE3EE] bg-white text-[#4E5D74] hover:bg-slate-100'
              }`}
            >
              {darkMode ? <Sun className="w-3.5 h-3.5 shrink-0" /> : <Moon className="w-3.5 h-3.5 shrink-0" />}
              {!collapsed && <span>{darkMode ? 'Light' : 'HUD'}</span>}
            </button>
            <button
              type="button"
              onClick={onLogout}
              title="Sign Out"
              className={`inline-flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-[10px] border text-[11px] font-medium transition-colors ${
                collapsed ? 'w-full' : 'flex-1'
              } ${
                darkMode
                  ? 'border-[#1B3656] text-[#91A4BD] hover:bg-[#FF566E]/12 hover:text-[#FF9FAE] hover:border-[#FF566E]/40'
                  : 'border-[#DCE3EE] text-[#4E5D74] hover:bg-rose-50 hover:text-rose-700 hover:border-rose-200'
              }`}
            >
              <LogOut className="w-3.5 h-3.5 shrink-0" />
              {!collapsed && <span>Exit</span>}
            </button>
          </div>

          {!collapsed && (
            <div className="pt-0.5 px-1 flex items-center justify-between opacity-75">
              <span className="inline-flex items-center gap-1.5 text-[9px] font-mono font-medium tracking-[0.18em] uppercase text-[#91A4BD]">
                <SynvoraMark size={13} dark={darkMode} />
                SYNVORA OS
              </span>
              <span className="text-[9px] font-mono text-[#00D9FF]/80">HUD v3</span>
            </div>
          )}
        </div>
      </aside>

      {/* Mobile Navigation Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex no-print">
          <div className="fixed inset-0 bg-black/70 backdrop-blur-[2px]" onClick={() => setMobileOpen(false)} />
          <div
            className={`relative w-[280px] max-w-[84vw] flex flex-col h-full border-r ${
              darkMode
                ? 'bg-[#08101E] border-[#00D9FF]/30 text-[#F1F6FF]'
                : 'bg-white border-[#DCE3EE] text-[#0F172A]'
            }`}
          >
            <div className={`h-[64px] px-4 border-b flex items-center justify-between gap-2 ${darkMode ? 'border-[#00D9FF]/20' : 'border-[#E6ECF5]'}`}>
              <div className="flex items-center gap-2.5 min-w-0">
                <div className={`w-8 h-8 rounded-full flex items-center justify-center text-white text-xs font-bold shrink-0 ${brandAccentClass}`}>
                  {brandInitials}
                </div>
                <div className="min-w-0 leading-tight">
                  <div className="font-display font-bold text-sm truncate">{brandTitle}</div>
                  <div className={`text-[10px] font-mono truncate ${darkMode ? 'text-[#00D9FF]' : 'text-[#4E5D74]'}`}>{brandSubtitle}</div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                aria-label="Close navigation"
                className="p-2 rounded-[8px] hover:bg-slate-500/15"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 p-3 space-y-1 overflow-y-auto synvora-scroll">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      onSelectTab(item.id);
                      setMobileOpen(false);
                    }}
                    className={`w-full min-h-[44px] flex items-center justify-between gap-2.5 px-3.5 py-2.5 rounded-[10px] text-[13px] font-medium ${
                      active
                        ? darkMode
                          ? 'bg-[#00D9FF]/15 text-[#F1F6FF] border border-[#00D9FF]/45'
                          : 'bg-blue-50 text-blue-800 border border-blue-200'
                        : darkMode
                        ? 'text-[#91A4BD] hover:bg-[#101B2D]'
                        : 'text-[#4E5D74] hover:bg-slate-100'
                    }`}
                  >
                    <span className="flex items-center gap-2.5">
                      <Icon className="w-4 h-4 shrink-0" />
                      <span>{item.label}</span>
                    </span>
                    {item.badge !== undefined && item.badge > 0 && (
                      <span className="px-1.5 py-0.5 rounded-full bg-[#287BFF]/30 border border-[#00D9FF]/40 text-[#80ECFF] text-[10px] font-mono font-semibold tabular-nums">
                        {item.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>
            <div className={`p-4 border-t space-y-3 ${darkMode ? 'border-[#00D9FF]/20' : 'border-[#E6ECF5]'}`}>
              <div className="leading-tight">
                <div className="text-xs font-semibold truncate">{user.name}</div>
                <div className={`text-[11px] truncate ${darkMode ? 'text-[#91A4BD]' : 'text-[#4E5D74]'}`}>{roleLabel}</div>
              </div>
              <button
                type="button"
                onClick={onLogout}
                className={`w-full min-h-[42px] rounded-[10px] border text-xs font-semibold flex items-center justify-center gap-2 ${
                  darkMode ? 'border-[#1B3656] text-[#FF9FAE]' : 'border-[#DCE3EE] text-rose-700'
                }`}
              >
                <LogOut className="w-3.5 h-3.5" />
                Sign Out
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="relative z-10 flex-1 flex flex-col min-w-0 overflow-x-hidden">
        {/* Top Futuristic Command Bar */}
        <header
          className={`sticky top-0 z-30 h-[62px] lg:h-[70px] px-3 sm:px-6 border-b flex items-center justify-between gap-3 backdrop-blur-2xl no-print ${
            darkMode
              ? 'bg-[#070B14]/88 border-[#00D9FF]/22 shadow-[0_6px_28px_rgba(0,0,0,0.45)]'
              : 'bg-white/94 border-[#D6E0EE]'
          }`}
        >
          {/* Left: Mobile trigger + Status Pill + Current View Title */}
          <div className="flex items-center gap-2.5 sm:gap-3.5 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation"
              className={`lg:hidden w-10 h-10 rounded-[10px] border flex items-center justify-center shrink-0 ${
                darkMode ? 'border-[#00D9FF]/30 bg-[#0B1426] text-[#00D9FF]' : 'border-[#DCE3EE] text-[#0F172A]'
              }`}
            >
              <Menu className="w-4 h-4" />
            </button>

            <div
              className={`hidden xl:inline-flex items-center gap-2 px-3 py-1.5 rounded-[10px] border font-mono text-[10px] tracking-[0.14em] uppercase shrink-0 ${
                darkMode
                  ? 'bg-[#091528]/90 border-[#00D9FF]/38 text-[#91A4BD]'
                  : 'bg-[#F0F7FF] border-blue-200 text-[#1D4ED8]'
              }`}
            >
              <span>System Status</span>
              <span className="w-1.5 h-1.5 rounded-full bg-[#1EF0A8] shadow-[0_0_8px_#1EF0A8]" />
              <span className={darkMode ? 'text-[#1EF0A8] font-bold' : 'text-emerald-700 font-bold'}>Optimal</span>
            </div>

            <div className="min-w-0">
              <h1 className="font-display text-[15px] sm:text-[17px] font-bold tracking-tight truncate">
                {activeLabel}
              </h1>
              <div
                className={`text-[10px] font-mono uppercase tracking-[0.12em] truncate hidden sm:block xl:hidden ${
                  darkMode ? 'text-[#00D9FF]/80' : 'text-[#4E5D74]'
                }`}
              >
                {brandTitle} · {roleLabel}
              </div>
            </div>
          </div>

          {/* Center: Live Date & Cyan HH:MM:SS Clock */}
          <LiveClockHeader dark={darkMode} />

          {/* Right: Search + Custom Controls + Theme + Profile HUD */}
          <div className="flex items-center gap-2 shrink-0">
            <div className="hidden 2xl:flex relative w-48">
              <Search className={`w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 ${darkMode ? 'text-[#00D9FF]/70' : 'text-slate-400'}`} />
              <input
                type="search"
                value={effectiveSearch}
                onChange={(e) => handleSearchChange(e.target.value)}
                placeholder={searchPlaceholder}
                aria-label={searchPlaceholder}
                className={`w-full pl-8 pr-3 py-1.5 rounded-[10px] border text-xs outline-none transition-colors ${
                  darkMode
                    ? 'bg-[#0B1426]/90 border-[#1B3656] text-[#F1F6FF] placeholder:text-[#91A4BD]/60 focus:border-[#00D9FF]/60'
                    : 'bg-[#F8FAFD] border-[#D6E0EE] text-[#0B1220] placeholder:text-slate-400 focus:border-[#287BFF]'
                }`}
              />
            </div>

            {headerRight}

            <button
              type="button"
              onClick={onToggleDark}
              aria-label={darkMode ? 'Switch to light theme' : 'Switch to dark theme'}
              className={`w-9 h-9 rounded-[10px] border flex items-center justify-center transition-colors shrink-0 ${
                darkMode
                  ? 'border-[#1B3656] bg-[#0B1426] text-[#00D9FF] hover:border-[#00D9FF]/60'
                  : 'border-[#DCE3EE] bg-white text-[#4E5D74] hover:bg-slate-100'
              }`}
            >
              {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            <div
              className={`hidden sm:flex items-center gap-2 pl-2.5 pr-1.5 py-1 rounded-full border shrink-0 ${
                darkMode
                  ? 'bg-[#0B1426]/90 border-[#00D9FF]/30'
                  : 'bg-[#F8FAFD] border-[#D6E0EE]'
              }`}
            >
              <div className="text-right leading-tight max-w-[110px]">
                <div className="text-[11px] font-semibold truncate">{user.name.split(' ')[0]}</div>
                <div className={`text-[9px] font-mono uppercase tracking-wider truncate ${darkMode ? 'text-[#00D9FF]/80' : 'text-[#4B5C75]'}`}>
                  {roleLabel.split(' ')[0]}
                </div>
              </div>
              <div
                className={`w-7 h-7 rounded-full flex items-center justify-center text-[10px] font-bold shrink-0 ${
                  darkMode
                    ? 'bg-[#00D9FF]/15 text-[#00D9FF] border border-[#00D9FF]/50'
                    : 'bg-blue-100 text-blue-700 border border-blue-200'
                }`}
              >
                {userInitials}
              </div>
            </div>
          </div>
        </header>

        <main className="flex-1 p-3.5 sm:p-5 lg:p-6 pb-24 lg:pb-6 max-w-[1480px] w-full mx-auto min-w-0 animate-fade-up flex flex-col">
          <div className="flex-1">{children}</div>
          <CopyrightFooter dark={darkMode} className="mt-8" />
        </main>

        {/* Bottom Holographic Command Dock (Desktop) */}
        {!hideDefaultDock && (
          <HudBottomDock
            leftItems={defaultDockLeft}
            centerLabel={aiLabel}
            centerSublabel={aiSublabel}
            onCenterClick={triggerAI}
            rightLabel={dockRightLabel}
            onRightClick={handleDockRight}
            dark={darkMode}
          />
        )}

        {/* Dedicated Mobile Bottom Navigation (quick thumb reach) */}
        <nav
          aria-label="Quick navigation"
          className={`lg:hidden fixed bottom-0 left-0 right-0 z-30 h-[62px] border-t flex items-center justify-around px-1 backdrop-blur-xl no-print ${
            darkMode
              ? 'bg-[#070B14]/95 border-[#00D9FF]/25'
              : 'bg-white/95 border-[#DCE3EE]'
          }`}
        >
          {mobilePrimary.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`relative flex-1 h-full flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium px-1 transition-colors ${
                  active
                    ? darkMode
                      ? 'text-[#00D9FF]'
                      : 'text-[#287BFF]'
                    : darkMode
                    ? 'text-[#91A4BD]'
                    : 'text-[#4E5D74]'
                }`}
              >
                {active && (
                  <span className="absolute top-0 left-1/4 right-1/4 h-[2px] rounded-b bg-[#00D9FF] shadow-[0_0_8px_#00D9FF]" />
                )}
                <Icon className="w-[18px] h-[18px]" />
                <span className="truncate max-w-[68px]">{item.label.split(' ')[0]}</span>
              </button>
            );
          })}
          {hasMore && (
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className={`flex-1 h-full flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium px-1 ${
                darkMode ? 'text-[#91A4BD]' : 'text-[#4E5D74]'
              }`}
            >
              <MoreHorizontal className="w-[18px] h-[18px]" />
              <span>More</span>
            </button>
          )}
        </nav>
      </div>
    </div>
  );
}

import { useState } from 'react';
import { ArrowLeft, Building2, Layers, Moon, Sun } from 'lucide-react';
import networkMeshImg from '../assets/images/synvora_network_mesh_1797862189968.jpg';
import { SYNVORA_BRANDING } from '../shared/branding';
import { CopyrightFooter } from './CopyrightFooter';
import { CommandAmbientBackdrop, StatusIndicator, SynvoraMark } from './ui/DesignSystem';

interface AboutSynvoraPageProps {
  onNavigate: (path: string) => void;
}

export function AboutSynvoraPage({ onNavigate }: AboutSynvoraPageProps) {
  const [dark, setDark] = useState(true);

  const panelCls = dark
    ? 'hud-panel text-[#F1F6FF]'
    : 'syn-panel-light text-[#0B1220]';
  const mutedCls = dark ? 'text-[#91A4BD]' : 'text-[#4B5C75]';

  const identityRows = [
    { label: 'Product Name', value: SYNVORA_BRANDING.productName },
    { label: 'Full Name', value: SYNVORA_BRANDING.fullName },
    { label: 'Developer / Brand', value: SYNVORA_BRANDING.developerBrand },
    { label: 'Product Tagline', value: SYNVORA_BRANDING.productTagline },
  ];

  return (
    <div className={`relative min-h-screen flex flex-col overflow-x-hidden ${dark ? 'dark bg-[#070B14] text-[#F1F6FF]' : 'bg-[#F4F7FC] text-[#0B1220]'}`}>
      <CommandAmbientBackdrop dark={dark} />

      {/* Header */}
      <header
        className={`sticky top-0 z-30 border-b backdrop-blur-2xl ${
          dark ? 'bg-[#070B14]/88 border-[#00D9FF]/22' : 'bg-white/90 border-[#D6E0EE]'
        }`}
      >
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-[64px] flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => onNavigate('/')}
            className="inline-flex items-center gap-2 text-xs font-medium hover:text-[#20C9E8] transition-colors shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Home</span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('/')}
            className="shrink-0"
            aria-label="SYNVORA Home"
          >
            <SynvoraMark size={28} showWordmark dark={dark} />
          </button>

          <button
            type="button"
            onClick={() => setDark((d) => !d)}
            aria-label={dark ? 'Switch to light theme' : 'Switch to dark theme'}
            className={`w-9 h-9 rounded-[10px] border flex items-center justify-center transition-colors shrink-0 ${
              dark
                ? 'border-[#223552] bg-[#0B1323] text-[#20C9E8] hover:border-[#20C9E8]/50'
                : 'border-[#D6E0EE] bg-white text-[#4B5C75] hover:bg-slate-100'
            }`}
          >
            {dark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
        </div>
      </header>

      {/* Content */}
      <main className="relative z-10 flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 py-10 sm:py-16 space-y-8 animate-fade-up">
        <div className={`relative overflow-hidden rounded-[20px] p-6 sm:p-10 ${dark ? 'synvora-radial-hero hud-frame-quad' : 'bg-white border border-[#D6E0EE] shadow-sm'}`}>
          {dark && (
            <>
              <img
                src={networkMeshImg}
                alt=""
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 w-full h-full object-cover opacity-28 mix-blend-screen"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#050914]/94 via-[#0A1326]/82 to-[#070E1F]/65"
              />
            </>
          )}
          <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-8">
            <div className="space-y-4 max-w-2xl">
              <StatusIndicator label={`About ${SYNVORA_BRANDING.productName}`} tone="cyan" dark={dark} pulse />
              <h1 className="font-display text-[30px] sm:text-[42px] font-bold tracking-tight leading-tight">
                {SYNVORA_BRANDING.productName}
              </h1>
              <p className={`text-sm sm:text-base leading-relaxed ${mutedCls}`}>
                {SYNVORA_BRANDING.fullName}. Developed by{' '}
                <strong className={dark ? 'text-[#F3F6FC]' : 'text-[#0B1220]'}>
                  {SYNVORA_BRANDING.developerBrand}
                </strong>{' '}
                to unify institutional operations, academic management, communication, and multi-branch oversight inside one adaptable platform.
              </p>
              <p className="text-sm font-semibold text-[#3478F6]">
                {SYNVORA_BRANDING.productTagline}
              </p>
            </div>

            <div className="shrink-0 flex justify-center">
              <div className="rounded-[16px] bg-[#040916] border border-[#223552] p-5 w-full max-w-[260px] flex items-center justify-center shadow-lg">
                <img
                  src={SYNVORA_BRANDING.parentLogoSrc}
                  alt={`${SYNVORA_BRANDING.developerBrand} logo`}
                  className="w-full h-auto object-contain"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Product Identity Specification Card */}
        <section className={`rounded-[18px] p-6 sm:p-8 ${panelCls}`}>
          <h2 className="font-display text-[18px] sm:text-[20px] font-bold mb-5">
            Product Identity
          </h2>
          <dl className={`divide-y ${dark ? 'divide-[#223552]' : 'divide-[#D6E0EE]'}`}>
            {identityRows.map((row) => (
              <div
                key={row.label}
                className="py-3.5 first:pt-0 last:pb-0 grid sm:grid-cols-12 gap-1 sm:gap-4 items-baseline"
              >
                <dt className={`sm:col-span-4 text-xs font-medium uppercase tracking-[0.08em] ${mutedCls}`}>
                  {row.label}
                </dt>
                <dd className="sm:col-span-8 text-sm font-semibold">
                  {row.value}
                </dd>
              </div>
            ))}
          </dl>
        </section>

        {/* Independent Institutional Branding */}
        <div className="grid md:grid-cols-2 gap-5">
          <div className={`rounded-[16px] p-6 transition-all duration-200 hover:-translate-y-[1px] ${panelCls}`}>
            <div className="w-9 h-9 rounded-[10px] border border-[#3478F6]/30 bg-[#3478F6]/15 text-[#60A5FA] flex items-center justify-center mb-3.5">
              <Building2 className="w-4 h-4" />
            </div>
            <h3 className="font-display text-[16px] font-semibold mb-2">
              Independent Institutional Identity
            </h3>
            <p className={`text-xs sm:text-sm leading-relaxed ${mutedCls}`}>
              Every school, college, university, or education network running on {SYNVORA_BRANDING.productName} retains its own name, logo, colors, and isolated workspace records. Platform branding remains subtle and separate from institutional identity.
            </p>
          </div>
          <div className={`rounded-[16px] p-6 transition-all duration-200 hover:-translate-y-[1px] ${panelCls}`}>
            <div className="w-9 h-9 rounded-[10px] border border-[#20C9E8]/32 bg-[#20C9E8]/15 text-[#20C9E8] flex items-center justify-center mb-3.5">
              <Layers className="w-4 h-4" />
            </div>
            <h3 className="font-display text-[16px] font-semibold mb-2">
              Brand &amp; Notice
            </h3>
            <p className={`text-xs sm:text-sm leading-relaxed ${mutedCls}`}>
              {SYNVORA_BRANDING.developerBrand} — {SYNVORA_BRANDING.companyTagline} All in-app platform design, software interfaces, and documentation carry the copyright notice displayed below.
            </p>
          </div>
        </div>
      </main>

      <div className="relative z-10 max-w-5xl w-full mx-auto">
        <CopyrightFooter dark={dark} />
      </div>
    </div>
  );
}

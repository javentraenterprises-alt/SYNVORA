import { SYNVORA_BRANDING } from '../shared/branding';

interface CopyrightFooterProps {
  dark?: boolean;
  bordered?: boolean;
  compact?: boolean;
  onAboutClick?: () => void;
  className?: string;
}

/**
 * Subtle, non-intrusive copyright footer shared across public, auth,
 * institutional, support, and owner views.
 */
export function CopyrightFooter({
  dark = true,
  bordered = true,
  compact = false,
  onAboutClick,
  className = '',
}: CopyrightFooterProps) {
  return (
    <footer
      className={`w-full ${
        bordered
          ? dark
            ? 'border-t border-[#26364D]/70'
            : 'border-t border-[#DCE3EE]'
          : ''
      } ${className}`}
    >
      <div
        className={`px-4 sm:px-6 py-3.5 flex ${
          compact ? 'flex-col items-center text-center gap-1.5' : 'flex-col sm:flex-row items-center justify-between gap-2 text-center sm:text-left'
        } text-[11px] leading-relaxed ${
          dark ? 'text-[#A4B1C5]/75' : 'text-[#4E5D74]'
        }`}
      >
        <span className="whitespace-nowrap">{SYNVORA_BRANDING.copyrightNotice}</span>
        <div className="flex items-center gap-3 shrink-0">
          <span className={dark ? 'text-[#A4B1C5]/55' : 'text-slate-400'}>
            {SYNVORA_BRANDING.productName} · {SYNVORA_BRANDING.productTagline}
          </span>
          {onAboutClick && (
            <button
              type="button"
              onClick={onAboutClick}
              className={`underline-offset-2 hover:underline transition-colors ${
                dark ? 'text-[#20C9E8]/85 hover:text-[#20C9E8]' : 'text-[#2563EB] hover:text-blue-700'
              }`}
            >
              About
            </button>
          )}
        </div>
      </div>
    </footer>
  );
}

import type { ReactNode } from 'react';
import type { StudioTemplateCategory } from '../../lib/layoutTypes';

export function BentoCategoryGlyph({ category }: { category: StudioTemplateCategory }) {
  const common = 'w-4 h-4';
  switch (category) {
    case 'bento':
      return (
        <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" className={common}>
          <rect x="2.5" y="2.5" width="6.5" height="6.5" rx="1.5" />
          <rect x="11" y="2.5" width="6.5" height="10" rx="1.5" />
          <rect x="2.5" y="11" width="6.5" height="6.5" rx="1.5" />
          <rect x="11" y="14.5" width="6.5" height="3" rx="1" />
        </svg>
      );
    case 'terminal-ide':
      return (
        <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" className={common}>
          <rect x="2.5" y="3.5" width="15" height="13" rx="2" />
          <path d="M5.5 8l3 2.5-3 2.5M10.5 13h4" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'cyber-hud':
      return (
        <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" className={common}>
          <polygon points="10,2 17,6 17,14 10,18 3,14 3,6" />
          <circle cx="10" cy="10" r="2.5" />
        </svg>
      );
    case 'creative-pixel':
      return (
        <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" className={common}>
          <path d="M6 12h8M7 9v4M13 10.5h.01M14.5 9.5h.01" strokeLinecap="round" />
          <rect x="2.5" y="5.5" width="15" height="9" rx="3" />
        </svg>
      );
    case 'editorial-brutalist':
      return (
        <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" className={common}>
          <path d="M4 4.5h12M4 9h8M4 13.5h12M4 16.5h6" strokeLinecap="round" />
        </svg>
      );
    case 'data-telemetry':
      return (
        <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" className={common}>
          <path d="M3 14.5l4-4 3.5 2.5L17 5.5" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M13.5 5.5H17V9" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'minimal-luxury':
      return (
        <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" className={common}>
          <path
            d="M10 2.5l2.4 5.1 5.1 2.4-5.1 2.4L10 17.5l-2.4-5.1L2.5 10l5.1-2.4L10 2.5z"
            strokeLinejoin="round"
          />
        </svg>
      );
    case 'role-flagship':
      return (
        <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" className={common}>
          <circle cx="10" cy="6.5" r="3" />
          <path d="M4 16.5c0-3 2.7-5 6-5s6 2 6 5" strokeLinecap="round" />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" className={common}>
          <rect x="3.5" y="2.5" width="13" height="15" rx="2" />
          <path d="M7 7h6M7 10.5h6M7 14h3.5" strokeLinecap="round" />
        </svg>
      );
  }
}

export function BentoIconBadge({
  accentHex,
  size = 'md',
  children,
}: {
  accentHex: string;
  size?: 'sm' | 'md';
  children: ReactNode;
}) {
  const dim = size === 'sm' ? 'w-7 h-7' : 'w-8 h-8';
  return (
    <span
      className={`${dim} rounded-lg border flex items-center justify-center shrink-0`}
      style={{
        borderColor: `${accentHex}38`,
        backgroundColor: `${accentHex}12`,
        color: accentHex,
      }}
    >
      {children}
    </span>
  );
}

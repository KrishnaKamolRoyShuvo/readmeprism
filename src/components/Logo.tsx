import { useId } from 'react';

interface LogoProps {
  variant?: 'both' | 'icon' | 'text';
  height?: number;
  animate?: boolean;
}

export default function Logo({ variant = 'both', height = 36, animate = true }: LogoProps) {
  const uid = useId().replace(/:/g, '');
  const leftId = `rp-left-${uid}`;
  const bottomId = `rp-bottom-${uid}`;
  const frontId = `rp-front-${uid}`;
  const pageId = `rp-page-${uid}`;
  const foldId = `rp-fold-${uid}`;
  const mintId = `rp-mint-${uid}`;
  const iconGlowId = `rp-iglow-${uid}`;
  const textGlowId = `rp-tglow-${uid}`;
  const clipId = `rp-clip-${uid}`;
  const orbitGradId = `rp-orbit-${uid}`;

  const viewBox =
    variant === 'icon' ? '0 0 120 120' : variant === 'text' ? '122 0 348 120' : '0 0 470 120';
  const width =
    variant === 'icon'
      ? height
      : variant === 'text'
        ? Math.round(height * 2.9)
        : Math.round(height * 3.92);

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox={viewBox}
      width={width}
      height={height}
      fill="none"
      aria-label="ReadmePrism Logo"
      className="select-none overflow-visible"
    >
      <defs>
        {/* Facet 1: Left Pyramid Face (Electric Royal Indigo) */}
        <linearGradient id={leftId} x1="12" y1="98" x2="52" y2="20" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#4338CA" />
          <stop offset="55%" stopColor="#6366F1" />
          <stop offset="100%" stopColor="#818CF8" />
        </linearGradient>

        {/* Facet 2: Bottom Pyramid Face (Deep Indigo-Violet) */}
        <linearGradient id={bottomId} x1="16" y1="102" x2="99" y2="80" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#3730A3" />
          <stop offset="55%" stopColor="#4F46E5" />
          <stop offset="100%" stopColor="#6366F1" />
        </linearGradient>

        {/* Facet 3: Front-Right Pyramid Face (Luminous Periwinkle-Lavender) */}
        <linearGradient id={frontId} x1="54" y1="22" x2="100" y2="96" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#C7D2FE" />
          <stop offset="52%" stopColor="#A5B4FC" />
          <stop offset="100%" stopColor="#818CF8" />
        </linearGradient>

        {/* Facet 4: Upper-Right Document Body */}
        <linearGradient id={pageId} x1="58" y1="16" x2="104" y2="58" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#818CF8" />
          <stop offset="100%" stopColor="#6366F1" />
        </linearGradient>

        {/* Facet 5: Curved Top-Right Dog-Ear Flap */}
        <linearGradient id={foldId} x1="81" y1="16" x2="106" y2="37" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#A5B4FC" />
          <stop offset="100%" stopColor="#6366F1" />
        </linearGradient>

        {/* Facet 6: Lower-Right Mint Prism Accent */}
        <linearGradient id={mintId} x1="106" y1="50" x2="88" y2="96" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#6EE7B7" />
          <stop offset="50%" stopColor="#34D399" />
          <stop offset="100%" stopColor="#10B981" />
        </linearGradient>

        {/* Night Mode Ambient Backlighting (Icon + Prism Wordmark) */}
        <radialGradient id={iconGlowId} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#818CF8" stopOpacity="0.45" />
          <stop offset="55%" stopColor="#34D399" stopOpacity="0.16" />
          <stop offset="100%" stopColor="#818CF8" stopOpacity="0" />
        </radialGradient>

        <radialGradient id={textGlowId} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#34D399" stopOpacity="0.32" />
          <stop offset="60%" stopColor="#818CF8" stopOpacity="0.12" />
          <stop offset="100%" stopColor="#34D399" stopOpacity="0" />
        </radialGradient>

        {/* Orbital Hover Trace Gradient */}
        <linearGradient id={orbitGradId} x1="8" y1="14" x2="112" y2="106" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#818CF8" stopOpacity="0.9" />
          <stop offset="100%" stopColor="#34D399" stopOpacity="0.9" />
        </linearGradient>

        {/* Clip path matching the combined prism + document silhouette for the glance sweep */}
        <clipPath id={clipId}>
          <path d="M 12 102 L 51 16 L 106 16 L 106 102 Z" />
        </clipPath>

        <style>{`
          .rp-word-base {
            fill: #1F2328;
            transition: fill 0.35s ease, filter 0.35s ease;
            filter: drop-shadow(0 2px 4px rgba(31, 35, 40, 0.08));
          }
          .rp-icon-group {
            filter: drop-shadow(0 5px 10px rgba(79, 70, 229, 0.18));
            transition: filter 0.35s ease, transform 0.35s ease;
          }
          .rp-night-glow {
            opacity: 0;
            transition: opacity 0.4s ease, transform 0.4s ease;
          }
          .rp-orbit-arc {
            opacity: 0;
            transition: opacity 0.35s ease;
          }

          /* Night (Dark) Mode styling matching your brand sheet */
          html.dark .rp-word-base {
            fill: #F0F6FC;
            filter: drop-shadow(0 0 12px rgba(52, 211, 153, 0.14));
          }
          html.dark .rp-icon-group {
            filter: drop-shadow(0 0 16px rgba(129, 140, 248, 0.38));
          }
          html.dark .rp-night-glow {
            opacity: 0.72;
          }

          /* Hover Glow Pulse + Orbital Traces + Fold Micro-Interaction */
          .group:hover .rp-night-glow {
            opacity: 1;
          }
          .group:hover .rp-orbit-arc {
            opacity: 0.85;
          }
          .group:hover .rp-fold-flap {
            transform: translate(1.8px, -1.8px) scale(1.03);
          }

          .rp-fold-flap {
            transform-origin: 84px 34px;
            transition: transform 0.35s cubic-bezier(0.22, 1, 0.36, 1);
          }

          @keyframes rp-ambient-breathe {
            0%, 100% { transform: scale(0.95); opacity: 0.62; }
            50% { transform: scale(1.06); opacity: 0.92; }
          }
          @keyframes rp-glance-sweep {
            0% { transform: translateX(-115px) skewX(-24deg); opacity: 0; }
            18% { opacity: 0.42; }
            48% { transform: translateX(135px) skewX(-24deg); opacity: 0; }
            100% { transform: translateX(135px) skewX(-24deg); opacity: 0; }
          }
          @keyframes rp-fold-idle {
            0%, 100% { transform: translate(0px, 0px); }
            50% { transform: translate(0.9px, -0.9px); }
          }
          @keyframes rp-orbit-spin {
            from { transform: rotate(0deg); }
            to { transform: rotate(360deg); }
          }

          ${
            animate
              ? `
            .rp-anim-glow {
              transform-origin: 60px 60px;
              animation: rp-ambient-breathe 5.2s ease-in-out infinite;
            }
            .rp-anim-glance {
              animation: rp-glance-sweep 5.6s cubic-bezier(0.25, 1, 0.5, 1) infinite;
            }
            .rp-anim-fold {
              animation: rp-fold-idle 4.4s ease-in-out infinite;
            }
            .rp-anim-orbit {
              transform-origin: 58px 60px;
              animation: rp-orbit-spin 11s linear infinite;
            }
          `
              : ''
          }

          @media (prefers-reduced-motion: reduce) {
            .rp-anim-glow, .rp-anim-glance, .rp-anim-fold, .rp-anim-orbit {
              animation: none !important;
            }
          }
        `}</style>
      </defs>

      {/* STANDALONE / INLINE DOCUMENT-PRISM MARK */}
      {variant !== 'text' && (
        <g>
          {/* Active Ambient Backlighting (Dark Mode) */}
          <g className="rp-night-glow">
            <circle cx="58" cy="60" r="54" fill={`url(#${iconGlowId})`} className="rp-anim-glow" />
          </g>

          {/* Subtle Orbital Traces (revealed on hover) */}
          <g className="rp-orbit-arc rp-anim-orbit">
            <circle
              cx="58"
              cy="60"
              r="53"
              stroke={`url(#${orbitGradId})`}
              strokeWidth="1.4"
              strokeLinecap="round"
              strokeDasharray="62 104 42 125"
            />
          </g>

          {/* Core 6-Facet Prism + Document Geometry with Clean Transparent Gutters */}
          <g className="rp-icon-group">
            {/* 1. Left Pyramid Facet (Electric Indigo) */}
            <path d="M 12 97.5 L 49.5 21 L 51.5 68 Z" fill={`url(#${leftId})`} />

            {/* 2. Bottom Pyramid Facet (Deep Indigo-Violet) */}
            <path d="M 16 102 L 54 73.5 L 99 102 Z" fill={`url(#${bottomId})`} />

            {/* 3. Front-Right Pyramid Facet (Bright Lavender-Periwinkle) */}
            <path d="M 54.5 21.5 L 56.5 68 L 101 96.5 Z" fill={`url(#${frontId})`} />

            {/* 4. Upper-Right Document Body (with curved dog-ear notch) */}
            <path
              d="M 57 16 L 76 16 L 76 31 Q 76 41 86 41 L 106 41 L 106 44 L 85.5 62.5 Z"
              fill={`url(#${pageId})`}
            />

            {/* 5. Curved Top-Right Folded Dog-Ear Flap */}
            <g className="rp-fold-flap rp-anim-fold">
              <path
                d="M 81 16 L 106 36.5 L 87 36.5 Q 81 36.5 81 30.5 Z"
                fill={`url(#${foldId})`}
              />
            </g>

            {/* 6. Lower-Right Mint Green Accent Facet */}
            <path d="M 106 50 L 106 97 L 88 67 Z" fill={`url(#${mintId})`} />

            {/* Glance Path Light Sweep Clipped Across Prism Facets */}
            <g clipPath={`url(#${clipId})`}>
              <rect
                x="10"
                y="8"
                width="24"
                height="104"
                fill="#FFFFFF"
                fillOpacity="0.52"
                className="rp-anim-glance"
              />
            </g>
          </g>
        </g>
      )}

      {/* WORDMARK: Regular "Readme" + Bold "Prism" with Night Mode Mint Backlight */}
      {variant !== 'icon' && (
        <g>
          {/* Active Ambient Backlighting behind "Prism" in Night Mode */}
          <g className="rp-night-glow">
            <ellipse cx="378" cy="64" rx="88" ry="34" fill={`url(#${textGlowId})`} />
          </g>

          <text
            x="128"
            y="77"
            fontFamily="'Sora', 'Segoe UI', -apple-system, BlinkMacSystemFont, sans-serif"
            fontSize="45"
            letterSpacing="-1.1"
            className="rp-word-base"
          >
            <tspan fontWeight="400">Readme</tspan>
            <tspan fontWeight="700">Prism</tspan>
          </text>
        </g>
      )}
    </svg>
  );
}
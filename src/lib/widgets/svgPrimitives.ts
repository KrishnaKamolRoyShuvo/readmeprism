import type { FontPresetId, ProfileData, SurfaceMode } from '../types';
import {
  SLOT_PIXEL_WIDTHS,
  type AnimationConfig,
  type AnimationSpeed,
  type LayoutDocument,
  type SlotSizeKey,
  type StudioPalette,
  type TypographyConfig,
  type WidgetNode,
} from '../layoutTypes';
import type { StoredMediaRecord } from '../mediaStore';

export interface WidgetRenderContext {
  profile: ProfileData;
  doc: LayoutDocument;
  widget: WidgetNode;
  slotSize: SlotSizeKey;
  /** Target pixel width for this slot: 850 | 510 | 415 | 330 */
  width: number;
  targetHeight?: number;
  surfaceMode: SurfaceMode;
  palette: StudioPalette;
  mediaMap: Record<string, StoredMediaRecord>;
  /** Deterministic short token for scoping SVG defs & CSS classes */
  uid: string;
}

export interface WidgetRenderOutput {
  /** 'svg' produces an animated self-hosted SVG asset; 'markdown' renders inline HTML/MD (e.g. clickable Shields.io badges) */
  kind: 'svg' | 'markdown';
  svg?: string;
  markdown?: string;
  footerMarkdown?: string;
  altText: string;
  /** Optional click-through URL wrapping the SVG image */
  href?: string;
  /** Optional media record referenced directly (bundled into assets/media-*) */
  usedMediaIds?: string[];
}

export interface FontStack {
  display: string;
  body: string;
  mono: string;
}

const FONT_STACKS: Partial<Record<FontPresetId, FontStack>> = {
  'modern-sans': {
    display: "'Inter', 'Segoe UI', -apple-system, BlinkMacSystemFont, sans-serif",
    body: "'Inter', 'Segoe UI', -apple-system, BlinkMacSystemFont, sans-serif",
    mono: "'JetBrains Mono', 'SFMono-Regular', Consolas, Menlo, monospace",
  },
  'humanist-ui': {
    display: "'Plus Jakarta Sans', 'Segoe UI', system-ui, sans-serif",
    body: "'Segoe UI', -apple-system, BlinkMacSystemFont, sans-serif",
    mono: "'SFMono-Regular', Consolas, Menlo, monospace",
  },
  'developer-mono': {
    display: "'JetBrains Mono', 'SFMono-Regular', Consolas, Menlo, monospace",
    body: "'JetBrains Mono', 'SFMono-Regular', Consolas, Menlo, monospace",
    mono: "'JetBrains Mono', 'SFMono-Regular', Consolas, Menlo, monospace",
  },
  'editorial-serif': {
    display: "Georgia, 'Playfair Display', 'Times New Roman', serif",
    body: "'Inter', 'Segoe UI', -apple-system, sans-serif",
    mono: "'SFMono-Regular', Consolas, Menlo, monospace",
  },
  'classic-book': {
    display: "'Palatino Linotype', 'Book Antiqua', Georgia, serif",
    body: "Georgia, 'Times New Roman', serif",
    mono: "'SFMono-Regular', Consolas, monospace",
  },
  'geometric-display': {
    display: "'Space Grotesk', 'Avenir Next', 'Segoe UI', sans-serif",
    body: "'Inter', 'Segoe UI', -apple-system, sans-serif",
    mono: "'JetBrains Mono', Consolas, monospace",
  },
  'technical-grotesk': {
    display: "'IBM Plex Sans', 'Helvetica Neue', Arial, sans-serif",
    body: "'IBM Plex Sans', 'Helvetica Neue', Arial, sans-serif",
    mono: "'IBM Plex Mono', 'SFMono-Regular', Consolas, monospace",
  },
};

export function getFontStack(fontId: FontPresetId): FontStack {
  return (
    FONT_STACKS[fontId] ?? {
      display: "'Segoe UI', -apple-system, BlinkMacSystemFont, sans-serif",
      body: "'Segoe UI', -apple-system, BlinkMacSystemFont, sans-serif",
      mono: "'SFMono-Regular', Consolas, Menlo, monospace",
    }
  );
}

export function getSlotWidth(slotSize: SlotSizeKey): number {
  return SLOT_PIXEL_WIDTHS[slotSize] ?? 850;
}

export function escapeXml(input: string): string {
  return String(input || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function truncateText(input: string, maxChars: number): string {
  const clean = String(input || '').replace(/\s+/g, ' ').trim();
  if (clean.length <= maxChars) return clean;
  return `${clean.slice(0, Math.max(0, maxChars - 1)).trimEnd()}…`;
}

export function stripHash(hex: string, fallback = '6366F1'): string {
  const clean = String(hex || '').trim().replace(/^#/, '');
  return /^[0-9a-fA-F]{6}$/.test(clean) ? clean.toUpperCase() : fallback;
}

export function makeSvgUid(prefix: string, id: string, surfaceMode: SurfaceMode): string {
  const clean = `${prefix}-${id}-${surfaceMode}`.replace(/[^a-zA-Z0-9_-]/g, '');
  return clean.slice(0, 32) || 'rp';
}

export function scaledFont(basePx: number, typography: TypographyConfig): number {
  const scale = Math.max(0.85, Math.min(1.25, typography.fontScale || 1));
  return Math.round(basePx * scale * 10) / 10;
}

export function lineAdvance(fontPx: number, typography: TypographyConfig): number {
  const lh = Math.max(1.2, Math.min(2.0, typography.lineHeight || 1.55));
  return Math.round(fontPx * lh * 10) / 10;
}

export function buildTextSpacingAttrs(typography: TypographyConfig): string {
  const parts: string[] = [];
  if (typography.letterSpacing && Math.abs(typography.letterSpacing) > 0.01) {
    parts.push(`letter-spacing="${typography.letterSpacing.toFixed(2)}px"`);
  }
  if (typography.wordSpacing && Math.abs(typography.wordSpacing) > 0.01) {
    parts.push(`word-spacing="${typography.wordSpacing.toFixed(2)}px"`);
  }
  return parts.length > 0 ? ` ${parts.join(' ')}` : '';
}

/**
 * Wraps prose cleanly to fit an exact pixel width while accounting for fontSize and letterSpacing.
 */
export function wrapTextLines(
  text: string,
  maxWidthPx: number,
  fontSizePx: number,
  typography: TypographyConfig,
  maxLines = 4
): string[] {
  const clean = String(text || '').replace(/\s+/g, ' ').trim();
  if (!clean) return [];

  const avgCharPx = fontSizePx * 0.56 + Math.max(0, typography.letterSpacing || 0);
  const charsPerLine = Math.max(14, Math.floor(maxWidthPx / Math.max(5, avgCharPx)));

  const words = clean.split(' ');
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (candidate.length <= charsPerLine) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word.length > charsPerLine ? truncateText(word, charsPerLine) : word;
      if (lines.length >= maxLines - 1) break;
    }
  }

  if (current && lines.length < maxLines) {
    lines.push(current);
  }

  if (lines.length === maxLines) {
    const consumedWords = lines.join(' ').split(' ').length;
    if (consumedWords < words.length) {
      lines[maxLines - 1] = truncateText(lines[maxLines - 1], Math.max(10, charsPerLine - 1));
    }
  }

  return lines;
}

/**
 * Derives a high-contrast counterpart palette when Dual-Theme (<picture>) export is enabled.
 */
export function resolveSurfacePalette(
  basePalette: StudioPalette,
  baseSurface: SurfaceMode,
  targetSurface: SurfaceMode
): StudioPalette {
  if (baseSurface === targetSurface) return basePalette;

  if (targetSurface === 'light') {
    return {
      canvasBg: '#FFFFFF',
      cardBg: '#F6F8FA',
      border: '#D0D7DE',
      text: '#1F2328',
      muted: '#57606A',
      primary: basePalette.primary,
      accent: basePalette.accent,
      badgeLabelBg: '#424A53',
    };
  }

  return {
    canvasBg: '#0D1117',
    cardBg: '#161B22',
    border: '#30363D',
    text: '#E6EDF3',
    muted: '#8B949E',
    primary: basePalette.primary,
    accent: basePalette.accent,
    badgeLabelBg: '#21262D',
  };
}

function getSpeedMultiplier(speed: AnimationSpeed): number {
  if (speed === 'calm') return 1.55;
  if (speed === 'vivid') return 0.65;
  return 1.0;
}

function sec(baseSeconds: number, speed: AnimationSpeed): string {
  return `${(baseSeconds * getSpeedMultiplier(speed)).toFixed(2)}s`;
}

/**
 * Generates GitHub-safe pure-SVG CSS animations, <defs>, background motion layers,
 * and animated border overlays scoped to `uid`.
 */
export function buildSvgEffectsBundle(options: {
  uid: string;
  width: number;
  height: number;
  radius: number;
  palette: StudioPalette;
  animation: AnimationConfig;
  surfaceMode: SurfaceMode;
}): {
  styleBlock: string;
  defsBlock: string;
  backgroundLayer: string;
  borderLayer: string;
  titleClass: string;
} {
  const { uid, width, height, radius, palette, animation, surfaceMode } = options;
  const enabled = animation.enabled;
  const speed = animation.speed;
  const perimeter = Math.round((width + height) * 2);

  const cssRules: string[] = [];
  const defs: string[] = [
    `<clipPath id="${uid}-clip"><rect x="1" y="1" width="${width - 2}" height="${height - 2}" rx="${radius}"/></clipPath>`,
    `<linearGradient id="${uid}-grad" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="${palette.primary}"/>
      <stop offset="50%" stop-color="${palette.accent}"/>
      <stop offset="100%" stop-color="${palette.primary}"/>
    </linearGradient>`,
  ];

  let backgroundLayer = '';
  let borderLayer = `<rect x="1" y="1" width="${width - 2}" height="${height - 2}" rx="${radius}" fill="none" stroke="${palette.border}" stroke-width="1.2"/>`;
  let titleClass = '';

  /* --- Background Motion Effects --- */
  if (animation.backgroundEffect === 'aurora-orbs') {
    defs.push(
      `<radialGradient id="${uid}-orb1" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stop-color="${palette.primary}" stop-opacity="${surfaceMode === 'dark' ? '0.26' : '0.16'}"/>
        <stop offset="100%" stop-color="${palette.primary}" stop-opacity="0"/>
      </radialGradient>`,
      `<radialGradient id="${uid}-orb2" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stop-color="${palette.accent}" stop-opacity="${surfaceMode === 'dark' ? '0.22' : '0.14'}"/>
        <stop offset="100%" stop-color="${palette.accent}" stop-opacity="0"/>
      </radialGradient>`
    );
    if (enabled) {
      cssRules.push(
        `@keyframes ${uid}-float1 { 0%,100% { transform: translate(0px, 0px); } 50% { transform: translate(22px, -12px); } }`,
        `@keyframes ${uid}-float2 { 0%,100% { transform: translate(0px, 0px); } 50% { transform: translate(-20px, 14px); } }`,
        `.${uid}-orb-a { animation: ${uid}-float1 ${sec(8, speed)} ease-in-out infinite; }`,
        `.${uid}-orb-b { animation: ${uid}-float2 ${sec(10, speed)} ease-in-out infinite; }`
      );
    }
    const r1 = Math.round(Math.min(width, height) * 0.65);
    const r2 = Math.round(Math.min(width, height) * 0.55);
    backgroundLayer = `
    <circle class="${uid}-orb-a" cx="${Math.round(width * 0.18)}" cy="${Math.round(height * 0.25)}" r="${r1}" fill="url(#${uid}-orb1)"/>
    <circle class="${uid}-orb-b" cx="${Math.round(width * 0.84)}" cy="${Math.round(height * 0.78)}" r="${r2}" fill="url(#${uid}-orb2)"/>`;
  } else if (animation.backgroundEffect === 'drifting-grid') {
    defs.push(
      `<pattern id="${uid}-grid" width="28" height="28" patternUnits="userSpaceOnUse">
        <path d="M 28 0 L 0 0 0 28" fill="none" stroke="${palette.primary}" stroke-opacity="${surfaceMode === 'dark' ? '0.12' : '0.09'}" stroke-width="1"/>
      </pattern>`
    );
    if (enabled) {
      cssRules.push(
        `@keyframes ${uid}-grid-drift { 0% { transform: translate(0px, 0px); } 100% { transform: translate(28px, 28px); } }`,
        `.${uid}-grid-layer { animation: ${uid}-grid-drift ${sec(12, speed)} linear infinite; }`
      );
    }
    backgroundLayer = `<rect class="${uid}-grid-layer" x="-28" y="-28" width="${width + 56}" height="${height + 56}" fill="url(#${uid}-grid)"/>`;
  } else if (animation.backgroundEffect === 'starfield' || animation.backgroundEffect === 'floating-particles') {
    if (enabled) {
      cssRules.push(
        `@keyframes ${uid}-twinkle { 0%,100% { opacity: 0.2; } 50% { opacity: 0.85; } }`,
        `.${uid}-p1 { animation: ${uid}-twinkle ${sec(3.4, speed)} ease-in-out infinite; }`,
        `.${uid}-p2 { animation: ${uid}-twinkle ${sec(4.8, speed)} ease-in-out infinite 1.1s; }`
      );
    }
    const pts = [
      [0.08, 0.22, 1.8], [0.22, 0.78, 1.4], [0.36, 0.18, 2.0], [0.51, 0.84, 1.5],
      [0.67, 0.26, 1.9], [0.79, 0.64, 1.5], [0.91, 0.3, 2.1], [0.15, 0.54, 1.3],
      [0.86, 0.82, 1.6], [0.44, 0.42, 1.2],
    ];
    backgroundLayer = pts
      .map(
        ([rx, ry, r], i) =>
          `<circle class="${i % 2 === 0 ? `${uid}-p1` : `${uid}-p2`}" cx="${Math.round(width * rx)}" cy="${Math.round(height * ry)}" r="${r}" fill="${i % 3 === 0 ? palette.accent : palette.primary}" opacity="0.5"/>`
      )
      .join('\n    ');
  } else if (animation.backgroundEffect === 'scanlines') {
    defs.push(
      `<pattern id="${uid}-scan" width="4" height="6" patternUnits="userSpaceOnUse">
        <line x1="0" y1="0" x2="4" y2="0" stroke="${palette.primary}" stroke-opacity="0.1" stroke-width="1"/>
      </pattern>`
    );
    if (enabled) {
      cssRules.push(
        `@keyframes ${uid}-scanbar { 0% { transform: translateY(-20px); } 100% { transform: translateY(${height + 20}px); } }`,
        `.${uid}-scan-beam { animation: ${uid}-scanbar ${sec(6, speed)} linear infinite; }`
      );
    }
    backgroundLayer = `
    <rect x="0" y="0" width="${width}" height="${height}" fill="url(#${uid}-scan)"/>
    <rect class="${uid}-scan-beam" x="0" y="0" width="${width}" height="16" fill="${palette.primary}" opacity="0.08"/>`;
  } else if (animation.backgroundEffect === 'matrix-rain') {
    if (enabled) {
      cssRules.push(
        `@keyframes ${uid}-rain { 0% { transform: translateY(-40px); opacity: 0; } 25% { opacity: 0.35; } 85% { opacity: 0.2; } 100% { transform: translateY(${height + 20}px); opacity: 0; } }`,
        `.${uid}-drop-a { animation: ${uid}-rain ${sec(5.2, speed)} linear infinite; }`,
        `.${uid}-drop-b { animation: ${uid}-rain ${sec(6.8, speed)} linear infinite 1.7s; }`
      );
    }
    const cols = Math.max(6, Math.floor(width / 72));
    const lines: string[] = [];
    for (let i = 0; i < cols; i += 1) {
      const x = Math.round(((i + 0.5) * width) / cols);
      lines.push(
        `<line class="${i % 2 === 0 ? `${uid}-drop-a` : `${uid}-drop-b`}" x1="${x}" y1="0" x2="${x}" y2="38" stroke="${palette.primary}" stroke-width="1.5" stroke-opacity="0.3" stroke-dasharray="3 4"/>`
      );
    }
    backgroundLayer = lines.join('\n    ');
  }

  /* --- Animated Border Effects --- */
  if (animation.borderEffect === 'neon-trace') {
    if (enabled) {
      cssRules.push(
        `@keyframes ${uid}-trace { 0% { stroke-dashoffset: ${perimeter}; } 100% { stroke-dashoffset: 0; } }`,
        `.${uid}-border-trace { stroke-dasharray: ${Math.round(perimeter * 0.24)} ${Math.round(perimeter * 0.76)}; animation: ${uid}-trace ${sec(5.5, speed)} linear infinite; }`
      );
    }
    borderLayer = `
  <rect x="1" y="1" width="${width - 2}" height="${height - 2}" rx="${radius}" fill="none" stroke="${palette.border}" stroke-width="1.2"/>
  <rect class="${uid}-border-trace" x="1" y="1" width="${width - 2}" height="${height - 2}" rx="${radius}" fill="none" stroke="url(#${uid}-grad)" stroke-width="2.2" stroke-linecap="round"/>`;
  } else if (animation.borderEffect === 'gradient-shimmer') {
    if (enabled) {
      cssRules.push(
        `@keyframes ${uid}-shim { 0%,100% { opacity: 0.55; } 50% { opacity: 1; } }`,
        `.${uid}-border-shim { animation: ${uid}-shim ${sec(3.8, speed)} ease-in-out infinite; }`
      );
    }
    borderLayer = `<rect class="${uid}-border-shim" x="1" y="1" width="${width - 2}" height="${height - 2}" rx="${radius}" fill="none" stroke="url(#${uid}-grad)" stroke-width="1.6"/>`;
  } else if (animation.borderEffect === 'marching-dashes') {
    if (enabled) {
      cssRules.push(
        `@keyframes ${uid}-march { 0% { stroke-dashoffset: 0; } 100% { stroke-dashoffset: -36; } }`,
        `.${uid}-border-march { animation: ${uid}-march ${sec(2.4, speed)} linear infinite; }`
      );
    }
    borderLayer = `<rect class="${uid}-border-march" x="1.5" y="1.5" width="${width - 3}" height="${height - 3}" rx="${radius}" fill="none" stroke="${palette.primary}" stroke-width="1.5" stroke-dasharray="10 8"/>`;
  } else if (animation.borderEffect === 'pulse-glow') {
    if (enabled) {
      cssRules.push(
        `@keyframes ${uid}-pulse { 0%,100% { stroke-opacity: 0.35; stroke-width: 1.4; } 50% { stroke-opacity: 0.95; stroke-width: 2.4; } }`,
        `.${uid}-border-pulse { animation: ${uid}-pulse ${sec(3.2, speed)} ease-in-out infinite; }`
      );
    }
    borderLayer = `<rect class="${uid}-border-pulse" x="1.5" y="1.5" width="${width - 3}" height="${height - 3}" rx="${radius}" fill="none" stroke="${palette.primary}" stroke-width="1.6"/>`;
  } else if (animation.borderEffect === 'hud-corners') {
    const c = 18;
    if (enabled) {
      cssRules.push(
        `@keyframes ${uid}-hud { 0%,100% { opacity: 0.65; } 50% { opacity: 1; } }`,
        `.${uid}-hud-c { animation: ${uid}-hud ${sec(2.6, speed)} ease-in-out infinite; }`
      );
    }
    borderLayer = `
  <rect x="1" y="1" width="${width - 2}" height="${height - 2}" rx="${Math.min(radius, 6)}" fill="none" stroke="${palette.border}" stroke-width="1"/>
  <g class="${uid}-hud-c" fill="none" stroke="${palette.primary}" stroke-width="2.4" stroke-linecap="square">
    <path d="M 2 ${c} L 2 2 L ${c} 2"/>
    <path d="M ${width - c} 2 L ${width - 2} 2 L ${width - 2} ${c}"/>
    <path d="M 2 ${height - c} L 2 ${height - 2} L ${c} ${height - 2}"/>
    <path d="M ${width - c} ${height - 2} L ${width - 2} ${height - 2} L ${width - 2} ${height - c}"/>
  </g>`;
  }

  /* --- Animated Text Effects --- */
  if (enabled && animation.textEffect !== 'none') {
    titleClass = `${uid}-title-fx`;
    if (animation.textEffect === 'shimmer') {
      cssRules.push(
        `@keyframes ${uid}-tshim { 0%,100% { opacity: 0.82; } 50% { opacity: 1; } }`,
        `.${titleClass} { animation: ${uid}-tshim ${sec(3, speed)} ease-in-out infinite; }`
      );
    } else if (animation.textEffect === 'glitch') {
      cssRules.push(
        `@keyframes ${uid}-tglitch { 0%,92%,100% { transform: translate(0,0); } 94% { transform: translate(-1.5px, 0.5px); } 96% { transform: translate(1.5px, -0.5px); } 98% { transform: translate(-1px, 0); } }`,
        `.${titleClass} { animation: ${uid}-tglitch ${sec(4.2, speed)} steps(2, end) infinite; }`
      );
    } else if (animation.textEffect === 'soft-reveal' || animation.textEffect === 'typewriter') {
      cssRules.push(
        `@keyframes ${uid}-treveal { 0% { opacity: 0.35; transform: translateY(3px); } 100% { opacity: 1; transform: translateY(0); } }`,
        `.${titleClass} { animation: ${uid}-treveal ${sec(1.2, speed)} ease-out forwards; }`
      );
    } else if (animation.textEffect === 'gradient-flow') {
      cssRules.push(
        `@keyframes ${uid}-tflow { 0%,100% { fill: ${palette.text}; } 50% { fill: ${palette.primary}; } }`,
        `.${titleClass} { animation: ${uid}-tflow ${sec(4.5, speed)} ease-in-out infinite; }`
      );
    }
  }

  const styleBlock =
    cssRules.length > 0 ? `<style>${cssRules.join(' ')}</style>` : '';

  return {
    styleBlock,
    defsBlock: defs.join('\n    '),
    backgroundLayer,
    borderLayer,
    titleClass,
  };
}

/**
 * Convenience wrapper that frames any widget's interior SVG markup inside a responsive,
 * animated card with scoped defs, background motion, and border animation.
 */
export function wrapAnimatedSvgCard(options: {
  uid: string;
  width: number;
  height: number;
  targetHeight?: number;
  /** Set true if the widget already laid out its interior to match targetHeight */
  contentFillsHeight?: boolean;
  ariaLabel: string;
  palette: StudioPalette;
  typography: TypographyConfig;
  animation: AnimationConfig;
  surfaceMode: SurfaceMode;
  extraDefs?: string;
  extraStyles?: string;
  body: string;
  /** Override background fill (defaults to palette.cardBg) */
  bgFill?: string;
}): string {
  const {
    uid,
    width,
    height,
    targetHeight,
    contentFillsHeight = false,
    ariaLabel,
    palette,
    typography,
    animation,
    surfaceMode,
    extraDefs = '',
    extraStyles = '',
    body,
    bgFill,
  } = options;

  const finalHeight =
    targetHeight && targetHeight > height ? Math.round(targetHeight) : Math.round(height);
  const padY =
    !contentFillsHeight && finalHeight > height
      ? Math.round((finalHeight - height) / 2)
      : 0;

  const radius = Math.max(0, Math.min(24, Math.round(typography.cardRadius ?? 12)));
  const fx = buildSvgEffectsBundle({
    uid,
    width,
    height: finalHeight,
    radius,
    palette,
    animation,
    surfaceMode,
  });

  const combinedStyles = [
    fx.styleBlock.replace(/^<style>|<\/style>$/g, ''),
    extraStyles,
  ]
    .filter(Boolean)
    .join(' ');

  const positionedBody =
    padY > 0 ? `<g transform="translate(0, ${padY})">${body}</g>` : body;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${finalHeight}" viewBox="0 0 ${width} ${finalHeight}" role="img" aria-label="${escapeXml(ariaLabel)}">
  ${combinedStyles ? `<style>${combinedStyles}</style>` : ''}
  <defs>
    ${fx.defsBlock}
    ${extraDefs}
  </defs>
  <g clip-path="url(#${uid}-clip)">
    <rect x="0" y="0" width="${width}" height="${finalHeight}" fill="${bgFill ?? palette.cardBg}"/>
    ${fx.backgroundLayer}
    ${positionedBody}
  </g>
  ${fx.borderLayer}
</svg>`;
}
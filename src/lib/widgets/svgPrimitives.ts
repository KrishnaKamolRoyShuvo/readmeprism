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
import { ensureContrastColor } from '../colorContrast';
import { sanitizeHexColor, sanitizePalette } from '../sanitize';

export interface WidgetRenderContext {
  profile: ProfileData;
  doc: LayoutDocument;
  widget: WidgetNode;
  slotSize: SlotSizeKey;
  /** Target pixel width for this slot: 850 | 510 | 425 | 340 */
  width: number;
  /** Equalized row height passed on second pass for side-by-side split rows */
  targetHeight?: number;
  surfaceMode: SurfaceMode;
  palette: StudioPalette;
  mediaMap: Record<string, StoredMediaRecord>;
  /** Deterministic short token for scoping SVG defs & CSS classes */
  uid: string;
}

export interface WidgetRenderOutput {
  /** 'svg' produces an animated self-hosted SVG asset; 'markdown' renders inline HTML/MD */
  kind: 'svg' | 'markdown';
  svg?: string;
  markdown?: string;
  /** Optional clickable Markdown/HTML bar rendered directly below an SVG widget */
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

const FONT_STACKS: Record<FontPresetId, FontStack> = {
  // Core (7)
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

  // 5 Modern Futuristic Fonts
  'cyber-orbit': {
    display: "'Orbitron', 'Eurostile', 'Trebuchet MS', sans-serif",
    body: "'Exo 2', 'Segoe UI', sans-serif",
    mono: "'Geist Mono', 'JetBrains Mono', Consolas, monospace",
  },
  'quantum-exo': {
    display: "'Exo 2', 'Avenir Next', 'Segoe UI', sans-serif",
    body: "'Exo 2', 'Segoe UI', system-ui, sans-serif",
    mono: "'JetBrains Mono', 'SFMono-Regular', Consolas, monospace",
  },
  'neo-chakra': {
    display: "'Chakra Petch', 'Bahnschrift', 'Segoe UI', sans-serif",
    body: "'Chakra Petch', 'Segoe UI', sans-serif",
    mono: "'Geist Mono', Consolas, monospace",
  },
  'hyper-syne': {
    display: "'Syne', 'Futura', 'Century Gothic', sans-serif",
    body: "'Space Grotesk', 'Segoe UI', sans-serif",
    mono: "'JetBrains Mono', Consolas, monospace",
  },
  'aero-rajdhani': {
    display: "'Rajdhani', 'DIN Alternate', 'Trebuchet MS', sans-serif",
    body: "'Rajdhani', 'Segoe UI', sans-serif",
    mono: "'SFMono-Regular', Consolas, monospace",
  },

  // 6 Fancy & Expressive Fonts
  'luxury-cinzel': {
    display: "'Cinzel', 'Trajan Pro', Georgia, serif",
    body: "'Palatino Linotype', Georgia, serif",
    mono: "'SFMono-Regular', Consolas, monospace",
  },
  'royal-bodoni': {
    display: "'Playfair Display', Didot, 'Bodoni MT', Georgia, serif",
    body: "'Inter', 'Segoe UI', sans-serif",
    mono: "'SFMono-Regular', Consolas, monospace",
  },
  'signature-script': {
    display: "'Pacifico', 'Brush Script MT', 'Segoe Script', cursive",
    body: "'Sora', 'Segoe UI', sans-serif",
    mono: "'SFMono-Regular', Consolas, monospace",
  },
  'retro-arcade': {
    display: "'Silkscreen', 'Courier New', monospace",
    body: "'Silkscreen', 'Courier New', monospace",
    mono: "'Silkscreen', 'Courier New', monospace",
  },
  'art-deco': {
    display: "'Poiret One', Futura, 'Century Gothic', sans-serif",
    body: "'Sora', 'Segoe UI', sans-serif",
    mono: "'SFMono-Regular', Consolas, monospace",
  },
  'neon-righteous': {
    display: "'Righteous', 'Trebuchet MS', 'Arial Rounded MT Bold', sans-serif",
    body: "'Space Grotesk', 'Segoe UI', sans-serif",
    mono: "'JetBrains Mono', Consolas, monospace",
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

function hash8(input: string): string {
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(36).padStart(7, '0').slice(0, 8);
}

export function makeSvgUid(prefix: string, id: string, surfaceMode: SurfaceMode): string {
  const safePrefix = prefix.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 10) || 'rp';
  return `rp-${safePrefix}-${hash8(`${prefix}:${id}:${surfaceMode}`)}`;
}

const FONT_CHAR_WIDTH_FACTORS: Record<FontPresetId, number> = {
  'cyber-orbit': 0.72,
  'retro-arcade': 0.76,
  'hyper-syne': 0.68,
  'luxury-cinzel': 0.68,
  'developer-mono': 0.62,
  'neon-righteous': 0.64,
  'neo-chakra': 0.61,
  'quantum-exo': 0.6,
  'geometric-display': 0.59,
  'royal-bodoni': 0.58,
  'editorial-serif': 0.57,
  'classic-book': 0.57,
  'modern-sans': 0.57,
  'humanist-ui': 0.57,
  'technical-grotesk': 0.57,
  'art-deco': 0.54,
  'signature-script': 0.54,
  'aero-rajdhani': 0.52,
};

export function getFontCharWidthFactor(fontId: FontPresetId): number {
  return FONT_CHAR_WIDTH_FACTORS[fontId] ?? 0.58;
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

export function wrapTextLines(
  text: string,
  maxWidthPx: number,
  fontSizePx: number,
  typography: TypographyConfig,
  maxLines = 4
): string[] {
  const clean = String(text || '').replace(/\s+/g, ' ').trim();
  if (!clean) return [];

  const widthFactor = getFontCharWidthFactor(typography.fontId);
  const avgCharPx = fontSizePx * widthFactor + Math.max(0, typography.letterSpacing || 0);
  const charsPerLine = Math.max(12, Math.floor(maxWidthPx / Math.max(5, avgCharPx)));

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

export function resolveSurfacePalette(
  basePalette: StudioPalette,
  baseSurface: SurfaceMode,
  targetSurface: SurfaceMode
): StudioPalette {
  const effectiveAccent =
    basePalette.accentMode === 'single' ? basePalette.primary : basePalette.accent;

  if (baseSurface === targetSurface) {
    return sanitizePalette(
      {
        ...basePalette,
        accent: effectiveAccent,
      },
      basePalette
    );
  }

  if (targetSurface === 'light') {
    const lightCardBg = '#F6F8FA';
    return sanitizePalette(
      {
        canvasBg: '#FFFFFF',
        cardBg: lightCardBg,
        border: '#D0D7DE',
        text: '#1F2328',
        muted: '#57606A',
        primary: ensureContrastColor(basePalette.primary, lightCardBg, 4.5),
        accent: ensureContrastColor(effectiveAccent, lightCardBg, 4.2),
        badgeLabelBg: '#424A53',
        accentMode: basePalette.accentMode,
        gradientAngle: basePalette.gradientAngle,
      },
      {
        canvasBg: '#FFFFFF',
        cardBg: lightCardBg,
        border: '#D0D7DE',
        text: '#1F2328',
        muted: '#57606A',
        primary: '#4F46E5',
        accent: '#0EA5E9',
        badgeLabelBg: '#424A53',
      }
    );
  }

  const darkCardBg = '#161B22';
  return sanitizePalette(
    {
      canvasBg: '#0D1117',
      cardBg: darkCardBg,
      border: '#30363D',
      text: '#E6EDF3',
      muted: '#8B949E',
      primary: ensureContrastColor(basePalette.primary, darkCardBg, 4.5),
      accent: ensureContrastColor(effectiveAccent, darkCardBg, 4.2),
      badgeLabelBg: '#21262D',
      accentMode: basePalette.accentMode,
      gradientAngle: basePalette.gradientAngle,
    },
    {
      canvasBg: '#0D1117',
      cardBg: darkCardBg,
      border: '#30363D',
      text: '#E6EDF3',
      muted: '#8B949E',
      primary: '#818CF8',
      accent: '#34D399',
      badgeLabelBg: '#21262D',
    }
  );
}

function getSpeedMultiplier(speed: AnimationSpeed): number {
  if (speed === 'calm') return 1.55;
  if (speed === 'vivid') return 0.65;
  return 1.0;
}

function sec(baseSeconds: number, speed: AnimationSpeed): string {
  return `${(baseSeconds * getSpeedMultiplier(speed)).toFixed(2)}s`;
}

function computeGradientCoords(angleDeg = 135): {
  x1: string;
  y1: string;
  x2: string;
  y2: string;
} {
  const rad = ((angleDeg % 360) * Math.PI) / 180;
  const dx = Math.cos(rad);
  const dy = Math.sin(rad);
  const x1 = Math.round((0.5 - dx * 0.5) * 100);
  const y1 = Math.round((0.5 - dy * 0.5) * 100);
  const x2 = Math.round((0.5 + dx * 0.5) * 100);
  const y2 = Math.round((0.5 + dy * 0.5) * 100);
  return { x1: `${x1}%`, y1: `${y1}%`, x2: `${x2}%`, y2: `${y2}%` };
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
  const effRadius = Math.max(0, Math.min(28, Math.round(animation.borderRadius ?? radius)));
  const strokeW = Math.max(1, Math.min(6, Number(animation.borderWidth ?? 1.8)));
  const inset = Math.max(1, Number((strokeW / 2 + 0.5).toFixed(1)));
  const rectW = Math.max(10, Number((width - inset * 2).toFixed(1)));
  const rectH = Math.max(10, Number((height - inset * 2).toFixed(1)));
  const perimeter = Math.round((rectW + rectH) * 2);

  const gradCoords = computeGradientCoords(palette.gradientAngle ?? 135);
  const stopB = palette.accentMode === 'single' ? palette.primary : palette.accent;

  const cssRules: string[] = [];
  const defs: string[] = [
    `<clipPath id="${uid}-clip"><rect x="${inset}" y="${inset}" width="${rectW}" height="${rectH}" rx="${effRadius}"/></clipPath>`,
    `<linearGradient id="${uid}-grad" x1="${gradCoords.x1}" y1="${gradCoords.y1}" x2="${gradCoords.x2}" y2="${gradCoords.y2}">
      <stop offset="0%" stop-color="${palette.primary}"/>
      <stop offset="50%" stop-color="${stopB}"/>
      <stop offset="100%" stop-color="${palette.primary}"/>
    </linearGradient>`,
    `<linearGradient id="${uid}-rainbow" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#38BDF8"/>
      <stop offset="33%" stop-color="#A855F7"/>
      <stop offset="66%" stop-color="#EC4899"/>
      <stop offset="100%" stop-color="#F59E0B"/>
    </linearGradient>`,
  ];

  let backgroundLayer = '';
  let borderLayer = `<rect x="${inset}" y="${inset}" width="${rectW}" height="${rectH}" rx="${effRadius}" fill="none" stroke="${palette.border}" stroke-width="${Math.max(1, Number((strokeW * 0.72).toFixed(1)))}"/>`;
  let titleClass = '';

  /* --- Background Motion Effects (10 options) --- */
  if (animation.backgroundEffect === 'aurora-orbs') {
    defs.push(
      `<radialGradient id="${uid}-orb1" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stop-color="${palette.primary}" stop-opacity="${surfaceMode === 'dark' ? '0.26' : '0.16'}"/>
        <stop offset="100%" stop-color="${palette.primary}" stop-opacity="0"/>
      </radialGradient>`,
      `<radialGradient id="${uid}-orb2" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stop-color="${stopB}" stop-opacity="${surfaceMode === 'dark' ? '0.22' : '0.14'}"/>
        <stop offset="100%" stop-color="${stopB}" stop-opacity="0"/>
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
        <path d="M 28 0 L 0 0 0 28" fill="none" stroke="${palette.primary}" stroke-opacity="${surfaceMode === 'dark' ? '0.13' : '0.09'}" stroke-width="1"/>
      </pattern>`
    );
    if (enabled) {
      cssRules.push(
        `@keyframes ${uid}-grid-drift { 0% { transform: translate(0px, 0px); } 100% { transform: translate(28px, 28px); } }`,
        `.${uid}-grid-layer { animation: ${uid}-grid-drift ${sec(12, speed)} linear infinite; }`
      );
    }
    backgroundLayer = `<rect class="${uid}-grid-layer" x="-28" y="-28" width="${width + 56}" height="${height + 56}" fill="url(#${uid}-grid)"/>`;
  } else if (
    animation.backgroundEffect === 'starfield' ||
    animation.backgroundEffect === 'floating-particles'
  ) {
    if (enabled) {
      cssRules.push(
        `@keyframes ${uid}-twinkle { 0%,100% { opacity: 0.2; } 50% { opacity: 0.88; } }`,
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
          `<circle class="${i % 2 === 0 ? `${uid}-p1` : `${uid}-p2`}" cx="${Math.round(width * rx)}" cy="${Math.round(height * ry)}" r="${r}" fill="${i % 3 === 0 ? stopB : palette.primary}" opacity="0.5"/>`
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
  } else if (animation.backgroundEffect === 'circuit-pulse') {
    if (enabled) {
      cssRules.push(
        `@keyframes ${uid}-circ { 0% { stroke-dashoffset: 180; } 100% { stroke-dashoffset: 0; } }`,
        `.${uid}-circuit-line { stroke-dasharray: 26 154; animation: ${uid}-circ ${sec(4.5, speed)} linear infinite; }`
      );
    }
    const midY = Math.round(height * 0.52);
    backgroundLayer = `
    <g fill="none" stroke="${palette.border}" stroke-opacity="0.45" stroke-width="1.2">
      <path d="M 0 ${midY} H ${Math.round(width * 0.28)} L ${Math.round(width * 0.34)} ${midY - 22} H ${width}"/>
      <path d="M 0 ${height - 28} H ${Math.round(width * 0.62)} L ${Math.round(width * 0.68)} ${height - 46} H ${width}"/>
    </g>
    <g class="${uid}-circuit-line" fill="none" stroke="${palette.primary}" stroke-opacity="0.55" stroke-width="1.8">
      <path d="M 0 ${midY} H ${Math.round(width * 0.28)} L ${Math.round(width * 0.34)} ${midY - 22} H ${width}"/>
      <path d="M 0 ${height - 28} H ${Math.round(width * 0.62)} L ${Math.round(width * 0.68)} ${height - 46} H ${width}"/>
    </g>`;
  } else if (animation.backgroundEffect === 'prism-beams') {
    if (enabled) {
      cssRules.push(
        `@keyframes ${uid}-beam { 0%,100% { opacity: 0.14; transform: translateX(-12px); } 50% { opacity: 0.28; transform: translateX(14px); } }`,
        `.${uid}-pbeam { animation: ${uid}-beam ${sec(7.5, speed)} ease-in-out infinite; }`
      );
    }
    backgroundLayer = `
    <g class="${uid}-pbeam" opacity="0.2">
      <polygon points="${Math.round(width * 0.08)},0 ${Math.round(width * 0.24)},0 ${Math.round(width * 0.42)},${height} ${Math.round(width * 0.26)},${height}" fill="url(#${uid}-grad)"/>
      <polygon points="${Math.round(width * 0.58)},0 ${Math.round(width * 0.7)},0 ${Math.round(width * 0.88)},${height} ${Math.round(width * 0.76)},${height}" fill="${stopB}"/>
    </g>`;
  } else if (animation.backgroundEffect === 'cyber-waves') {
    if (enabled) {
      cssRules.push(
        `@keyframes ${uid}-wshift { 0%,100% { transform: translateX(0px); } 50% { transform: translateX(-18px); } }`,
        `.${uid}-cwave { animation: ${uid}-wshift ${sec(6.5, speed)} ease-in-out infinite; }`
      );
    }
    const yBase = Math.max(48, height - 34);
    backgroundLayer = `
    <path class="${uid}-cwave" d="M -24 ${yBase} Q ${Math.round(width * 0.25)} ${yBase - 22} ${Math.round(width * 0.5)} ${yBase} T ${width + 24} ${yBase} L ${width + 24} ${height} L -24 ${height} Z" fill="url(#${uid}-grad)" opacity="${surfaceMode === 'dark' ? '0.14' : '0.1'}"/>`;
  }

  /* --- Animated Border Effects (10 options, respecting borderWidth & borderRadius) --- */
  if (animation.borderEffect === 'neon-trace') {
    if (enabled) {
      cssRules.push(
        `@keyframes ${uid}-trace { 0% { stroke-dashoffset: ${perimeter}; } 100% { stroke-dashoffset: 0; } }`,
        `.${uid}-border-trace { stroke-dasharray: ${Math.round(perimeter * 0.24)} ${Math.round(perimeter * 0.76)}; animation: ${uid}-trace ${sec(5.5, speed)} linear infinite; }`
      );
    }
    borderLayer = `
  <rect x="${inset}" y="${inset}" width="${rectW}" height="${rectH}" rx="${effRadius}" fill="none" stroke="${palette.border}" stroke-width="1"/>
  <rect class="${uid}-border-trace" x="${inset}" y="${inset}" width="${rectW}" height="${rectH}" rx="${effRadius}" fill="none" stroke="url(#${uid}-grad)" stroke-width="${strokeW}" stroke-linecap="round"/>`;
  } else if (animation.borderEffect === 'dual-beam') {
    const seg = Math.round(perimeter * 0.16);
    const gap = Math.round(perimeter * 0.34);
    if (enabled) {
      cssRules.push(
        `@keyframes ${uid}-dbeam { 0% { stroke-dashoffset: ${perimeter}; } 100% { stroke-dashoffset: 0; } }`,
        `.${uid}-border-dbeam { stroke-dasharray: ${seg} ${gap}; animation: ${uid}-dbeam ${sec(4.8, speed)} linear infinite; }`
      );
    }
    borderLayer = `
  <rect x="${inset}" y="${inset}" width="${rectW}" height="${rectH}" rx="${effRadius}" fill="none" stroke="${palette.border}" stroke-width="1"/>
  <rect class="${uid}-border-dbeam" x="${inset}" y="${inset}" width="${rectW}" height="${rectH}" rx="${effRadius}" fill="none" stroke="url(#${uid}-grad)" stroke-width="${strokeW}" stroke-linecap="round"/>`;
  } else if (animation.borderEffect === 'rainbow-flow') {
    if (enabled) {
      cssRules.push(
        `@keyframes ${uid}-rflow { 0% { stroke-dashoffset: ${perimeter}; } 100% { stroke-dashoffset: 0; } }`,
        `.${uid}-border-rflow { stroke-dasharray: ${Math.round(perimeter * 0.65)} ${Math.round(perimeter * 0.35)}; animation: ${uid}-rflow ${sec(5.2, speed)} linear infinite; }`
      );
    }
    borderLayer = `
  <rect x="${inset}" y="${inset}" width="${rectW}" height="${rectH}" rx="${effRadius}" fill="none" stroke="url(#${uid}-rainbow)" stroke-opacity="0.35" stroke-width="${Math.max(1, Number((strokeW * 0.7).toFixed(1)))}"/>
  <rect class="${uid}-border-rflow" x="${inset}" y="${inset}" width="${rectW}" height="${rectH}" rx="${effRadius}" fill="none" stroke="url(#${uid}-rainbow)" stroke-width="${strokeW}" stroke-linecap="round"/>`;
  } else if (animation.borderEffect === 'gradient-shimmer') {
    if (enabled) {
      cssRules.push(
        `@keyframes ${uid}-shim { 0%,100% { opacity: 0.55; } 50% { opacity: 1; } }`,
        `.${uid}-border-shim { animation: ${uid}-shim ${sec(3.8, speed)} ease-in-out infinite; }`
      );
    }
    borderLayer = `<rect class="${uid}-border-shim" x="${inset}" y="${inset}" width="${rectW}" height="${rectH}" rx="${effRadius}" fill="none" stroke="url(#${uid}-grad)" stroke-width="${strokeW}"/>`;
  } else if (animation.borderEffect === 'marching-dashes') {
    if (enabled) {
      cssRules.push(
        `@keyframes ${uid}-march { 0% { stroke-dashoffset: 0; } 100% { stroke-dashoffset: -36; } }`,
        `.${uid}-border-march { animation: ${uid}-march ${sec(2.4, speed)} linear infinite; }`
      );
    }
    borderLayer = `<rect class="${uid}-border-march" x="${inset}" y="${inset}" width="${rectW}" height="${rectH}" rx="${effRadius}" fill="none" stroke="${palette.primary}" stroke-width="${strokeW}" stroke-dasharray="10 8"/>`;
  } else if (animation.borderEffect === 'pulse-glow') {
    if (enabled) {
      cssRules.push(
        `@keyframes ${uid}-pulse { 0%,100% { stroke-opacity: 0.35; } 50% { stroke-opacity: 1; } }`,
        `.${uid}-border-pulse { animation: ${uid}-pulse ${sec(3.2, speed)} ease-in-out infinite; }`
      );
    }
    borderLayer = `<rect class="${uid}-border-pulse" x="${inset}" y="${inset}" width="${rectW}" height="${rectH}" rx="${effRadius}" fill="none" stroke="${palette.primary}" stroke-width="${strokeW}"/>`;
  } else if (animation.borderEffect === 'breathe-halo') {
    if (enabled) {
      cssRules.push(
        `@keyframes ${uid}-halo { 0%,100% { stroke-opacity: 0.16; } 50% { stroke-opacity: 0.5; } }`,
        `.${uid}-border-halo { animation: ${uid}-halo ${sec(3.6, speed)} ease-in-out infinite; }`
      );
    }
    borderLayer = `
  <rect class="${uid}-border-halo" x="${inset}" y="${inset}" width="${rectW}" height="${rectH}" rx="${effRadius}" fill="none" stroke="url(#${uid}-grad)" stroke-width="${Number((strokeW + 2.8).toFixed(1))}"/>
  <rect x="${inset}" y="${inset}" width="${rectW}" height="${rectH}" rx="${effRadius}" fill="none" stroke="url(#${uid}-grad)" stroke-width="${strokeW}"/>`;
  } else if (animation.borderEffect === 'hud-corners') {
    const c = 18;
    if (enabled) {
      cssRules.push(
        `@keyframes ${uid}-hud { 0%,100% { opacity: 0.65; } 50% { opacity: 1; } }`,
        `.${uid}-hud-c { animation: ${uid}-hud ${sec(2.6, speed)} ease-in-out infinite; }`
      );
    }
    borderLayer = `
  <rect x="${inset}" y="${inset}" width="${rectW}" height="${rectH}" rx="${Math.min(effRadius, 8)}" fill="none" stroke="${palette.border}" stroke-width="1"/>
  <g class="${uid}-hud-c" fill="none" stroke="${palette.primary}" stroke-width="${Math.max(2, strokeW)}" stroke-linecap="square">
    <path d="M ${inset} ${c} L ${inset} ${inset} L ${c} ${inset}"/>
    <path d="M ${width - c} ${inset} L ${width - inset} ${inset} L ${width - inset} ${c}"/>
    <path d="M ${inset} ${height - c} L ${inset} ${height - inset} L ${c} ${height - inset}"/>
    <path d="M ${width - c} ${height - inset} L ${width - inset} ${height - inset} L ${width - inset} ${height - c}"/>
  </g>`;
  } else if (animation.borderEffect === 'cyber-brackets') {
    const b = 26;
    if (enabled) {
      cssRules.push(
        `@keyframes ${uid}-cbrk { 0%,100% { opacity: 0.6; } 50% { opacity: 1; } }`,
        `.${uid}-cbrk { animation: ${uid}-cbrk ${sec(2.8, speed)} ease-in-out infinite; }`
      );
    }
    borderLayer = `
  <rect x="${inset}" y="${inset}" width="${rectW}" height="${rectH}" rx="${effRadius}" fill="none" stroke="${palette.border}" stroke-width="1"/>
  <g class="${uid}-cbrk" fill="none" stroke="url(#${uid}-grad)" stroke-width="${Math.max(2, strokeW)}" stroke-linecap="round">
    <path d="M ${inset + 6} ${b} L ${inset + 6} ${inset + 6} L ${b + 10} ${inset + 6}"/>
    <path d="M ${width - b - 10} ${inset + 6} L ${width - inset - 6} ${inset + 6} L ${width - inset - 6} ${b}"/>
    <path d="M ${inset + 6} ${height - b} L ${inset + 6} ${height - inset - 6} L ${b + 10} ${height - inset - 6}"/>
    <path d="M ${width - b - 10} ${height - inset - 6} L ${width - inset - 6} ${height - inset - 6} L ${width - inset - 6} ${height - b}"/>
  </g>`;
  }

  /* --- Animated Text Effects (9 options) --- */
  if (enabled && animation.textEffect !== 'none') {
    titleClass = `${uid}-title-fx`;
    if (animation.textEffect === 'shimmer') {
      cssRules.push(
        `@keyframes ${uid}-tshim { 0%,100% { opacity: 0.78; } 50% { opacity: 1; } }`,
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
    } else if (animation.textEffect === 'neon-pulse') {
      cssRules.push(
        `@keyframes ${uid}-tneon { 0%,100% { fill: ${palette.text}; opacity: 0.92; } 50% { fill: ${stopB}; opacity: 1; } }`,
        `.${titleClass} { animation: ${uid}-tneon ${sec(2.8, speed)} ease-in-out infinite; }`
      );
    } else if (animation.textEffect === 'wave-float') {
      cssRules.push(
        `@keyframes ${uid}-tfloat { 0%,100% { transform: translateY(0px); } 50% { transform: translateY(-2.5px); } }`,
        `.${titleClass} { animation: ${uid}-tfloat ${sec(3.4, speed)} ease-in-out infinite; }`
      );
    } else if (animation.textEffect === 'tracking-expand') {
      cssRules.push(
        `@keyframes ${uid}-ttrack { 0%,100% { letter-spacing: 0px; } 50% { letter-spacing: 1.4px; } }`,
        `.${titleClass} { animation: ${uid}-ttrack ${sec(4.2, speed)} ease-in-out infinite; }`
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

export function wrapAnimatedSvgCard(options: {
  uid: string;
  width: number;
  height: number;
  targetHeight?: number;
  contentFillsHeight?: boolean;
  ariaLabel: string;
  palette: StudioPalette;
  typography: TypographyConfig;
  animation: AnimationConfig;
  surfaceMode: SurfaceMode;
  extraDefs?: string;
  extraStyles?: string;
  body: string;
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

  const radius = Math.max(
    0,
    Math.min(28, Math.round(animation.borderRadius ?? typography.cardRadius ?? 12))
  );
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

  const safeBgFill = bgFill
    ? sanitizeHexColor(bgFill, palette.cardBg)
    : sanitizeHexColor(palette.cardBg, '#161B22');

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${finalHeight}" viewBox="0 0 ${width} ${finalHeight}" role="img" aria-label="${escapeXml(ariaLabel)}">
  ${combinedStyles ? `<style>${combinedStyles}</style>` : ''}
  <defs>
    ${fx.defsBlock}
    ${extraDefs}
  </defs>
  <g clip-path="url(#${uid}-clip)">
    <rect x="0" y="0" width="${width}" height="${finalHeight}" fill="${safeBgFill}"/>
    ${fx.backgroundLayer}
    ${positionedBody}
  </g>
  ${fx.borderLayer}
</svg>`;
}
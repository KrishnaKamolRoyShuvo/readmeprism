import type { FontPresetId, ProfileData, SurfaceMode } from '../types';
import {
  SLOT_PIXEL_WIDTHS,
  type AnimationConfig,
  type CardChromeStyle,
  type LayoutDocument,
  type SlotSizeKey,
  type StudioPalette,
  type TypographyConfig,
  type WidgetNode,
} from '../layoutTypes';
import type { StoredMediaRecord } from '../mediaStore';
import { ensureContrastColor } from '../colorContrast';
import { sanitizeHexColor, sanitizePalette } from '../sanitize';
import { buildCardChrome } from './cardChromes';
import { buildSvgEffectsBundle } from './svgEffects';

export { buildSvgEffectsBundle };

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
  /** When true, layoutCompiler omits this widget (and collapses empty rows) */
  omitted?: boolean;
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

const GRAPHEME_SEGMENTER =
  typeof Intl !== 'undefined' && typeof (Intl as { Segmenter?: unknown }).Segmenter === 'function'
    ? new Intl.Segmenter(undefined, { granularity: 'grapheme' })
    : null;

export function splitGraphemes(input: string): string[] {
  const str = String(input || '');
  if (!str) return [];
  if (GRAPHEME_SEGMENTER) {
    return Array.from(GRAPHEME_SEGMENTER.segment(str), (seg) => seg.segment);
  }
  return Array.from(str);
}

export function isNonLatinText(input: string): boolean {
  return /[\u0600-\u06FF\u0900-\u0DFF\u0E00-\u0E7F\u3040-\u30FF\u3400-\u9FFF\uAC00-\uD7AF]/.test(
    String(input || '')
  );
}

export function truncateText(input: string, maxChars: number): string {
  const clean = String(input || '').replace(/\s+/g, ' ').trim();
  const limit = Math.max(2, Math.floor(maxChars));
  const graphemes = splitGraphemes(clean);
  if (graphemes.length <= limit) return clean;

  const cut = graphemes.slice(0, Math.max(1, limit - 1)).join('');
  // Prefer snapping back to the last word boundary when it keeps >= 55% of the line
  const lastSpace = cut.lastIndexOf(' ');
  const minBoundary = Math.floor((limit - 1) * 0.55);
  const base = lastSpace >= minBoundary ? cut.slice(0, lastSpace) : cut;
  const trimmed = base.replace(/[\s·,.;:\-_/]+$/u, '').trimEnd();
  return `${trimmed || cut.trimEnd()}…`;
}

const TECH_SHORT_LABELS: Record<string, string> = {
  'tailwind css': 'Tailwind',
  'asp.net core': 'ASP.NET',
  'github actions': 'GH Actions',
  'styled components': 'Styled',
  'google cloud': 'GCP',
  'react native': 'RN',
  'framer motion': 'Framer',
  'hugging face': 'HF',
  'tanstack query': 'TanStack',
  'visual studio code': 'VS Code',
  'postgresql': 'Postgres',
  'typescript': 'TS',
  'javascript': 'JS',
  'python': 'Py',
  'node.js': 'Node',
  'kubernetes': 'K8s',
  'mongodb': 'Mongo',
  'graphql': 'GQL',
  'next.js': 'Next',
  'express.js': 'Express',
  'kotlin': 'Kt',
};

const COMPACT_PHRASE_REPLACEMENTS: Array<[RegExp, string]> = [
  [/\bOpen to Full-Time Roles\s*&\s*Collaborations\b/i, 'Open to Full-Time Roles'],
  [/\bOpen to Principal Engineering Roles\b/i, 'Open to Principal Roles'],
  [/\bBSc in Computer Science(?:\s*&\s*Engineering)?\b/i, 'BSc CSE'],
  [/\bBSc Software Engineering\b/i, 'BSc SE'],
  [/\bMSc Distributed Systems\b/i, 'MSc Systems'],
  [/\bBEng Computer Engineering\b/i, 'BEng CE'],
  [/\bMEng Computing Science\b/i, 'MEng CS'],
];

/**
 * Formats verbose technology names for compact tiles and chart labels without ellipsis.
 */
export function formatTechTileLabel(raw: string, maxChars: number): string {
  const clean = String(raw || '').replace(/\s+/g, ' ').trim();
  const limit = Math.max(2, Math.floor(maxChars));
  if (!clean) return '';
  if (splitGraphemes(clean).length <= limit) return clean;

  const mapped = TECH_SHORT_LABELS[clean.toLowerCase()];
  if (mapped && splitGraphemes(mapped).length <= limit) return mapped;

  // Try stripping trailing version/qualifier tokens cleanly without ellipsis
  const words = clean.split(/\s+/);
  if (words.length > 1) {
    let acc = '';
    for (const w of words) {
      const next = acc ? `${acc} ${w}` : w;
      if (splitGraphemes(next).length <= limit) acc = next;
      else break;
    }
    if (acc) return acc;
  }

  return mapped ?? clean;
}

/**
 * Shortens status, degree, role, or focus phrases cleanly at clause/word boundaries without ellipsis.
 */
export function compactPhraseNoEllipsis(raw: string, maxChars: number): string {
  const clean = String(raw || '').replace(/\s+/g, ' ').trim();
  const limit = Math.max(2, Math.floor(maxChars));
  if (!clean) return '';
  if (splitGraphemes(clean).length <= limit) return clean;

  // Strip trailing secondary clauses after common separators
  let current = clean;
  const separators = [' & ', ' · ', ', ', ' — ', ' | '];
  for (const sep of separators) {
    if (splitGraphemes(current).length <= limit) return current;
    const idx = current.indexOf(sep);
    if (idx > 0) {
      const head = current.slice(0, idx).replace(/[\s·,.;:\-_/]+$/u, '').trim();
      if (head && splitGraphemes(head).length <= limit) return head;
      if (head && splitGraphemes(head).length < splitGraphemes(current).length) {
        current = head;
      }
    }
  }

  // Apply common compact degree/status abbreviations if still over budget
  for (const [pattern, replacement] of COMPACT_PHRASE_REPLACEMENTS) {
    if (pattern.test(current)) {
      const replaced = current.replace(pattern, replacement).replace(/\s+/g, ' ').trim();
      if (splitGraphemes(replaced).length <= limit) return replaced;
      current = replaced;
    }
  }

  // Keep as many complete words as fit within limit
  const words = current.split(/\s+/).filter(Boolean);
  let acc = '';
  for (const word of words) {
    const candidate = acc ? `${acc} ${word}` : word;
    if (splitGraphemes(candidate).length <= limit) {
      acc = candidate;
    } else {
      break;
    }
  }
  const result = (acc || words[0] || current).replace(/[\s·,.;:\-_/]+$/u, '').trim();
  return result || clean;
}

/**
 * Trims longer descriptions to the last complete sentence or clean word boundary without ellipsis.
 */
export function trimToCleanSentence(raw: string, maxChars: number): string {
  const clean = String(raw || '').replace(/\s+/g, ' ').trim();
  const limit = Math.max(8, Math.floor(maxChars));
  if (!clean) return '';
  if (splitGraphemes(clean).length <= limit) return clean;

  const slice = splitGraphemes(clean).slice(0, limit).join('');
  const minSentenceLen = Math.floor(limit * 0.42);
  let lastSentenceEnd = -1;
  for (let i = slice.length - 1; i >= minSentenceLen; i -= 1) {
    const ch = slice[i];
    if (ch === '.' || ch === '!' || ch === '?') {
      const next = slice[i + 1];
      if (!next || next === ' ') {
        lastSentenceEnd = i + 1;
        break;
      }
    }
  }
  if (lastSentenceEnd >= minSentenceLen) {
    return slice.slice(0, lastSentenceEnd).trim();
  }

  const lastSpace = slice.lastIndexOf(' ');
  const wordCut = lastSpace >= minSentenceLen ? slice.slice(0, lastSpace) : slice;
  return wordCut
    .replace(/\s+(?:and|or|with|for|of|to|in|on|at|the|a|an|by)$/i, '')
    .replace(/[\s·,.;:\-_/]+$/u, '')
    .trim();
}

/**
 * Clamps an inline SVG font size so the full label fits inside maxWidthPx without truncation.
 */
export function fitInlineFontSize(
  text: string,
  maxWidthPx: number,
  preferredPx: number,
  minPx: number,
  charFactor = 0.58
): number {
  const count = Math.max(1, splitGraphemes(String(text || '')).length);
  const nonLatinBoost = isNonLatinText(text) ? 1.15 : 1;
  const maxFit = maxWidthPx / (count * charFactor * nonLatinBoost);
  const clamped = Math.max(minPx, Math.min(preferredPx, maxFit));
  return Number(clamped.toFixed(1));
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

/**
 * Estimates a safe display font size so long or non-Latin names fit inside maxWidthPx
 * without mid-word truncation.
 */
export function fitDisplayFontSize(
  text: string,
  basePx: number,
  maxWidthPx: number,
  fontId: FontPresetId,
  minPx = 14
): number {
  const clean = String(text || '').replace(/\s+/g, ' ').trim();
  const graphemeCount = splitGraphemes(clean).length;
  if (graphemeCount === 0 || maxWidthPx <= 0) return basePx;

  const baseFactor = getFontCharWidthFactor(fontId);
  const scriptFactor = isNonLatinText(clean) ? 1.12 : 1.0;
  const estimatedAtBase = graphemeCount * basePx * baseFactor * scriptFactor;
  if (estimatedAtBase <= maxWidthPx) return Math.round(basePx * 10) / 10;

  const fitted = (basePx * maxWidthPx) / estimatedAtBase;
  return Math.max(minPx, Math.round(fitted * 10) / 10);
}

/**
 * Fits a hero display name without ever cutting it with an ellipsis.
 * First shrinks font size down to minPx; if still wider than maxWidthPx,
 * splits cleanly at a word boundary onto two lines.
 */
export function formatHeroDisplayName(
  name: string,
  basePx: number,
  maxWidthPx: number,
  fontId: FontPresetId,
  minPx = 16
): { lines: string[]; fontSize: number } {
  const clean = String(name || '').replace(/\s+/g, ' ').trim();
  if (!clean) return { lines: ['Developer'], fontSize: basePx };

  const fitted = fitDisplayFontSize(clean, basePx, maxWidthPx, fontId, minPx);
  const scriptFactor = isNonLatinText(clean) ? 1.12 : 1.0;
  const factor = getFontCharWidthFactor(fontId) * scriptFactor;
  const estWidth = splitGraphemes(clean).length * fitted * factor;

  if (estWidth <= maxWidthPx * 1.03 || !clean.includes(' ')) {
    return { lines: [clean], fontSize: fitted };
  }

  // Split into two balanced lines at a whitespace boundary
  const words = clean.split(' ');
  let bestIdx = 1;
  let bestDiff = Infinity;
  for (let i = 1; i < words.length; i += 1) {
    const l1 = splitGraphemes(words.slice(0, i).join(' ')).length;
    const l2 = splitGraphemes(words.slice(i).join(' ')).length;
    const diff = Math.abs(l1 - l2);
    if (diff < bestDiff) {
      bestDiff = diff;
      bestIdx = i;
    }
  }
  const line1 = words.slice(0, bestIdx).join(' ');
  const line2 = words.slice(bestIdx).join(' ');
  const maxLineLen = Math.max(splitGraphemes(line1).length, splitGraphemes(line2).length);
  const twoLineFont = fitDisplayFontSize(
    'M'.repeat(maxLineLen),
    Math.min(basePx * 0.88, basePx),
    maxWidthPx,
    fontId,
    Math.min(minPx, 13.5)
  );
  return { lines: [line1, line2], fontSize: twoLineFont };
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

  const widthFactor = getFontCharWidthFactor(typography.fontId) * (isNonLatinText(clean) ? 1.1 : 1.0);
  const avgCharPx = fontSizePx * widthFactor + Math.max(0, typography.letterSpacing || 0);
  const charsPerLine = Math.max(12, Math.floor(maxWidthPx / Math.max(5, avgCharPx)));

  const words = clean.split(' ');
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (splitGraphemes(candidate).length <= charsPerLine) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = splitGraphemes(word).length > charsPerLine ? truncateText(word, charsPerLine) : word;
      if (lines.length >= maxLines - 1) break;
    }
  }

  if (current && lines.length < maxLines) {
    lines.push(current);
  }

  if (lines.length === maxLines) {
    const consumedWords = lines.join(' ').split(' ').length;
    if (consumedWords < words.length) {
      lines[maxLines - 1] = lines[maxLines - 1]
        .replace(/[\s,;:\-_/]+$/u, '')
        .replace(/\s+(?:and|or|with|for|of|to|in|on|at|the|a|an|by)$/i, '')
        .replace(/[\s,;:\-_/]+$/u, '')
        .trim();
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


function resolveDefaultChromeTitle(
  chrome: CardChromeStyle,
  ariaLabel: string
): string | undefined {
  if (chrome !== 'macos-terminal' && chrome !== 'win95-bevel') return undefined;
  const label = ariaLabel.toLowerCase();
  const isWin = chrome === 'win95-bevel';
  if (/currently building|status|availability|beacon/.test(label)) {
    return isWin ? 'STATUS.INI' : 'status.env';
  }
  if (/rpg|stats|telemetry|kpi|signal bar/.test(label)) {
    return isWin ? 'STATS.DAT' : 'stats.json';
  }
  if (/streak|odometer|charge/.test(label)) {
    return isWin ? 'STREAK.LOG' : 'streak.log';
  }
  if (/oscilloscope|velocity|activity|candlestick|contribution graph|30-day/.test(label)) {
    return isWin ? 'ACTIVITY.LOG' : 'activity.log';
  }
  if (/heatmap|snake|invader|skyline|garden|boss|dungeon|52-week/.test(label)) {
    return isWin ? 'COMMITS.MAP' : 'commits.map';
  }
  if (/language|orbit|transit|radar|donut|top lang/.test(label)) {
    return isWin ? 'LANGS.CFG' : 'languages.json';
  }
  if (/skill|tech stack|stack/.test(label)) {
    return isWin ? 'STACK.SYS' : 'stack.json';
  }
  if (/project|featured|tracklist|case stud/.test(label)) {
    return isWin ? 'PROJECTS.DIR' : 'projects.ts';
  }
  if (/career|journey|timeline|experience|ledger|git log/.test(label)) {
    return isWin ? 'CAREER.LOG' : 'career.git';
  }
  if (/about|bio|passport|neofetch/.test(label)) {
    return isWin ? 'ABOUT.TXT' : 'about.md';
  }
  if (/social|action dock|links/.test(label)) {
    return isWin ? 'LINKS.LNK' : 'links.sh';
  }
  if (/ticker|banner|footer|quote/.test(label)) {
    return isWin ? 'BANNER.BMP' : 'banner.svg';
  }
  return isWin ? 'PROFILE.EXE' : 'profile.sh';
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
  chrome?: CardChromeStyle;
  chromeTitle?: string;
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
    chrome = 'default',
    chromeTitle,
    extraDefs = '',
    extraStyles = '',
    body,
    bgFill,
  } = options;

  const chromeHeaderOffset =
    chrome === 'macos-terminal'
      ? 30
      : chrome === 'win95-bevel'
        ? 26
        : chrome === 'cyber-deck'
          ? 22
          : chrome === 'polaroid-frame'
            ? 10
            : chrome === 'paper-receipt'
              ? 4
              : 0;
  const minRequiredH = Math.round(height + chromeHeaderOffset);
  const finalHeight =
    targetHeight && targetHeight > minRequiredH ? Math.round(targetHeight) : minRequiredH;

  const radius = Math.max(
    0,
    Math.min(28, Math.round(animation.borderRadius ?? typography.cardRadius ?? 12))
  );

  const chromeBundle = buildCardChrome({
    uid,
    chrome,
    width,
    height: finalHeight,
    radius,
    palette,
    title: chromeTitle || resolveDefaultChromeTitle(chrome, ariaLabel),
  });

  const availableH = finalHeight - chromeBundle.contentOffsetY;
  const padY =
    chromeBundle.contentOffsetY +
    (!contentFillsHeight && availableH > height
      ? Math.round((availableH - height) / 2)
      : 0);

  const fx = buildSvgEffectsBundle({
    uid,
    width,
    height: finalHeight,
    radius: chromeBundle.effectiveRadius,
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

  const outerClipId = chrome === 'default' ? `${uid}-clip` : `${uid}-chrome-clip`;
  const chromeClipDef =
    chrome === 'default'
      ? ''
      : `<clipPath id="${uid}-chrome-clip">${chromeBundle.clipPathMarkup}</clipPath>`;
  const renderFxBorder = chrome === 'default' || animation.borderEffect !== 'none';

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${finalHeight}" viewBox="0 0 ${width} ${finalHeight}" role="img" aria-label="${escapeXml(ariaLabel)}">
  ${combinedStyles ? `<style>${combinedStyles}</style>` : ''}
  <defs>
    ${fx.defsBlock}
    ${chromeClipDef}
    ${chromeBundle.defsBlock}
    ${extraDefs}
  </defs>
  ${chromeBundle.underLayer}
  <g clip-path="url(#${outerClipId})">
    <rect x="0" y="0" width="${width}" height="${finalHeight}" fill="${safeBgFill}"/>
    ${fx.backgroundLayer}
    ${positionedBody}
    ${chromeBundle.overLayer}
  </g>
  ${renderFxBorder ? fx.borderLayer : ''}
</svg>`;
}
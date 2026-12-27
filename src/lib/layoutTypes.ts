import type {
  BadgeColorMode,
  FontPresetId,
  HeaderAlign,
  SurfaceMode,
} from './types';

/* ============================================================================
   1. REAL GITHUB GRAPHQL & LANGUAGE TELEMETRY TYPES
   ============================================================================ */

export interface ContributionDayPoint {
  date: string;
  count: number;
}

export interface GitHubContributionStats {
  totalContributions: number;
  totalCommits: number;
  totalPRs: number;
  totalIssues: number;
  totalReposCreated: number;
  restrictedCount: number;
  currentStreak: number;
  longestStreak: number;
  recentDays: ContributionDayPoint[];
  /** Up to 52 weeks, each containing 1–7 intensity levels (0..4) */
  heatmapWeeks: number[][];
}

export interface LanguageBreakdownItem {
  name: string;
  bytes: number;
  color: string;
  percent: number;
}

/* ============================================================================
   2. RESPONSIVE ROW-SLOT LAYOUT MODEL (FULL / 50-50 / 60-40 / 40-60)
   ============================================================================ */

export type RowLayoutKind = 'full' | '50-50' | '60-40' | '40-60';

export type SlotSizeKey = 'full' | 'wide60' | 'half50' | 'narrow40';

export const SLOT_PIXEL_WIDTHS: Record<SlotSizeKey, number> = {
  full: 850,
  wide60: 510,
  half50: 425,
  narrow40: 340,
};

export const ROW_SLOT_SIZES: Record<RowLayoutKind, SlotSizeKey[]> = {
  full: ['full'],
  '50-50': ['half50', 'half50'],
  '60-40': ['wide60', 'narrow40'],
  '40-60': ['narrow40', 'wide60'],
};

export const ROW_HTML_PERCENTAGES: Record<RowLayoutKind, number[]> = {
  full: [100],
  '50-50': [50, 50],
  '60-40': [60, 40],
  '40-60': [40, 60],
};

export type WidgetType =
  | 'hero'
  | 'socials'
  | 'about'
  | 'skills'
  | 'projects'
  | 'journey'
  | 'stats'
  | 'streak'
  | 'contrib-graph'
  | 'contrib-heatmap'
  | 'lang-radar'
  | 'top-langs'
  | 'status'
  | 'media-banner'
  | 'publications'
  | 'open-source'
  | 'certifications'
  | 'services';

export type PlacementPosition = 'above' | 'below' | 'left' | 'right';

export interface WidgetCatalogMeta {
  type: WidgetType;
  label: string;
  shortDesc: string;
  category: 'identity' | 'metrics' | 'showcase' | 'media';
  /** False for wide full-span modules (Hero, 52-week Heatmap) so layouts never squish */
  canPairSideBySide: boolean;
  /** Suggested split ratio when paired beside another widget */
  preferredSplit: Exclude<RowLayoutKind, 'full'>;
  defaultVariant: string;
}

export const WIDGET_CATALOG: Record<WidgetType, WidgetCatalogMeta> = {
  hero: {
    type: 'hero',
    label: 'Hero Banner',
    shortDesc: 'Animated header banner with name, headline, and avatar or artwork',
    category: 'identity',
    canPairSideBySide: false,
    preferredSplit: '60-40',
    defaultVariant: 'aurora-wave',
  },
  socials: {
    type: 'socials',
    label: 'Social & Contact Bar',
    shortDesc: 'LinkedIn, portfolio, email, X, and GitHub pills or badges',
    category: 'identity',
    canPairSideBySide: true,
    preferredSplit: '50-50',
    defaultVariant: 'shields-for-the-badge',
  },
  about: {
    type: 'about',
    label: 'About Me',
    shortDesc: 'Bio intro, key highlights, education, and current focus',
    category: 'identity',
    canPairSideBySide: true,
    preferredSplit: '60-40',
    defaultVariant: 'editorial-card',
  },
  skills: {
    type: 'skills',
    label: 'Tech Stack',
    shortDesc: 'Icon tiles, categorized matrix, or monochrome/colored shields',
    category: 'showcase',
    canPairSideBySide: true,
    preferredSplit: '60-40',
    defaultVariant: 'icon-tiles',
  },
  projects: {
    type: 'projects',
    label: 'Featured Projects',
    shortDesc: 'Repository cards, spec tables, or spotlight showcase',
    category: 'showcase',
    canPairSideBySide: false,
    preferredSplit: '50-50',
    defaultVariant: 'cards-grid',
  },
  journey: {
    type: 'journey',
    label: 'Career & Education',
    shortDesc: 'Timeline of roles, internships, and academic milestones',
    category: 'showcase',
    canPairSideBySide: true,
    preferredSplit: '60-40',
    defaultVariant: 'timeline-card',
  },
  stats: {
    type: 'stats',
    label: 'GitHub Stats Card',
    shortDesc: 'Commits, PRs, stars, repositories, and rank ring',
    category: 'metrics',
    canPairSideBySide: true,
    preferredSplit: '50-50',
    defaultVariant: 'telemetry-card',
  },
  streak: {
    type: 'streak',
    label: 'Streak Counter',
    shortDesc: 'Total contributions, active streak ring, and longest streak',
    category: 'metrics',
    canPairSideBySide: true,
    preferredSplit: '50-50',
    defaultVariant: 'ring-triple',
  },
  'contrib-graph': {
    type: 'contrib-graph',
    label: 'Contribution Line Graph',
    shortDesc: '30-day commit activity curve with gradient area fill',
    category: 'metrics',
    canPairSideBySide: true,
    preferredSplit: '60-40',
    defaultVariant: 'smooth-wave',
  },
  'contrib-heatmap': {
    type: 'contrib-heatmap',
    label: 'Contribution Heatmap',
    shortDesc: '52-week GitHub contribution intensity calendar table',
    category: 'metrics',
    canPairSideBySide: false,
    preferredSplit: '60-40',
    defaultVariant: 'calendar-grid',
  },
  'lang-radar': {
    type: 'lang-radar',
    label: 'Language Radar Chart',
    shortDesc: 'Spider chart of byte-weighted repository languages',
    category: 'metrics',
    canPairSideBySide: true,
    preferredSplit: '50-50',
    defaultVariant: 'polygon-glow',
  },
  'top-langs': {
    type: 'top-langs',
    label: 'Top Languages Bars',
    shortDesc: 'Stacked bar and individual language percentage meters',
    category: 'metrics',
    canPairSideBySide: true,
    preferredSplit: '50-50',
    defaultVariant: 'progress-bars',
  },
  status: {
    type: 'status',
    label: 'Currently Building / Status',
    shortDesc: 'Live availability beacon, focus topic, and quick facts',
    category: 'identity',
    canPairSideBySide: true,
    preferredSplit: '40-60',
    defaultVariant: 'beacon-card',
  },
  'media-banner': {
    type: 'media-banner',
    label: 'Custom Media / Quote',
    shortDesc: 'Uploaded photo, GIF, animated sticker, or closing CTA banner',
    category: 'media',
    canPairSideBySide: true,
    preferredSplit: '40-60',
    defaultVariant: 'framed-media',
  },
  publications: {
    type: 'publications',
    label: 'Publications & Awards',
    shortDesc: 'Research papers, DOI links, thesis distinctions, and honors',
    category: 'showcase',
    canPairSideBySide: true,
    preferredSplit: '60-40',
    defaultVariant: 'academic-cards',
  },
  'open-source': {
    type: 'open-source',
    label: 'Open-Source Contributions',
    shortDesc: 'Merged PRs and issues on external repositories (auto-hidden if empty)',
    category: 'metrics',
    canPairSideBySide: true,
    preferredSplit: '50-50',
    defaultVariant: 'pr-ledger',
  },
  certifications: {
    type: 'certifications',
    label: 'Certifications',
    shortDesc: 'Verified licenses, cloud credentials, and course certificates',
    category: 'showcase',
    canPairSideBySide: true,
    preferredSplit: '50-50',
    defaultVariant: 'credential-grid',
  },
  services: {
    type: 'services',
    label: 'Services & Hire Me',
    shortDesc: 'Freelance availability beacon, service offerings, and booking CTA',
    category: 'identity',
    canPairSideBySide: true,
    preferredSplit: '50-50',
    defaultVariant: 'hire-me-card',
  },
};

/* ============================================================================
   3. STUDIO STYLING, TYPOGRAPHY, ANIMATION & MEDIA TOKENS
   ============================================================================ */

export type BorderAnimationEffect =
  | 'none'
  | 'neon-trace'
  | 'gradient-shimmer'
  | 'marching-dashes'
  | 'pulse-glow'
  | 'hud-corners'
  | 'rainbow-flow'
  | 'dual-beam'
  | 'cyber-brackets'
  | 'breathe-halo'
  | 'electric-arc'
  | 'conic-laser'
  | 'volumetric-neon'
  | 'holo-foil'
  | 'plasma-surge'
  | 'double-rail'
  | 'corner-sparks'
  | 'prism-frame'
  | 'glitch-frame'
  | 'liquid-mercury';

export type TextAnimationEffect =
  | 'none'
  | 'typewriter'
  | 'gradient-flow'
  | 'shimmer'
  | 'glitch'
  | 'soft-reveal'
  | 'neon-pulse'
  | 'wave-float'
  | 'tracking-expand'
  | 'chromatic-glitch'
  | 'redaction-wipe';

export type BackgroundMotionEffect =
  | 'none'
  | 'aurora-orbs'
  | 'drifting-grid'
  | 'starfield'
  | 'scanlines'
  | 'floating-particles'
  | 'matrix-rain'
  | 'circuit-pulse'
  | 'prism-beams'
  | 'cyber-waves'
  | 'liquid-glass'
  | 'gooey-metaball'
  | 'crt-phosphor'
  | 'riso-halftone'
  | 'constellation-mesh'
  | 'topographic-lines'
  | 'blueprint-grid';

export type CardChromeStyle =
  | 'default'
  | 'liquid-glass'
  | 'brutalist-offset'
  | 'macos-terminal'
  | 'win95-bevel'
  | 'pixel-stepped'
  | 'hud-chamfered'
  | 'editorial-hairline'
  | 'paper-receipt'
  | 'blueprint-drafting'
  | 'tarot-filigree'
  | 'boarding-stub'
  | 'cyber-deck'
  | 'vinyl-sleeve'
  | 'arcade-bezel'
  | 'polaroid-frame';

export type AnimationSpeed = 'calm' | 'normal' | 'vivid';

export type MediaFrameStyle =
  | 'none'
  | 'rounded'
  | 'circle'
  | 'polaroid'
  | 'glow-border';

export type MediaPurpose = 'avatar' | 'hero-banner' | 'about-visual' | 'widget-media';

export type MediaAspectPreset = '1:1' | '4:5' | '16:9' | '21:9' | 'auto';

export interface MediaCropConfig {
  /** Zoom scale 1.0 – 2.5 (default 1.0) */
  zoom: number;
  /** Horizontal focal point 0 – 100% (default 50) */
  panX: number;
  /** Vertical focal point 0 – 100% (default 50) */
  panY: number;
  /** Target visible crop aspect ratio */
  aspect: MediaAspectPreset;
}

export interface MediaAssetRef {
  id: string;
  purpose: MediaPurpose;
  filename: string;
  mimeType: string;
  sizeBytes: number;
  width?: number;
  height?: number;
  frameStyle: MediaFrameStyle;
  altText?: string;
  crop?: MediaCropConfig;
}

export interface AnimationConfig {
  enabled: boolean;
  speed: AnimationSpeed;
  borderEffect: BorderAnimationEffect;
  textEffect: TextAnimationEffect;
  backgroundEffect: BackgroundMotionEffect;
  /** Stroke thickness of the animated border in px (1 – 6, default 1.8) */
  borderWidth?: number;
  /** Optional dedicated corner radius for animated borders in px (0 – 28, falls back to typography.cardRadius) */
  borderRadius?: number;
  /** Border opacity multiplier (0.25 – 1.0, default 1) */
  borderOpacity?: number;
  /** Glow / bloom intensity multiplier (0 – 2.0, default 1) */
  glowIntensity?: number;
}

export interface StudioPalette {
  canvasBg: string;
  cardBg: string;
  border: string;
  text: string;
  muted: string;
  primary: string;
  accent: string;
  badgeLabelBg: string;
  /** 'gradient' blends primary -> accent; 'single' locks accents to primary */
  accentMode?: 'single' | 'gradient';
  /** Custom gradient angle in degrees (0 – 360, default 135) */
  gradientAngle?: number;
}



export interface TypographyConfig {
  fontId: FontPresetId;
  /** Multiplier 0.85 – 1.25 (default 1.0) */
  fontScale: number;
  /** Line-height ratio 1.2 – 2.0 (default 1.55) */
  lineHeight: number;
  /** Letter spacing in px -0.5 – 3.0 (default 0) */
  letterSpacing: number;
  /** Word spacing in px 0 – 6.0 (default 0) */
  wordSpacing: number;
  /** Vertical gap between rows in px 8 – 36 (default 16) */
  sectionGap: number;
  /** Corner radius in px 0 – 24 (default 12) */
  cardRadius: number;
}

export interface WidgetNode {
  id: string;
  type: WidgetType;
  variant: string;
  title?: string;
  align?: HeaderAlign;
  showHeading?: boolean;
  /** Optional ID referencing an uploaded asset in IndexedDB MediaVault */
  mediaAssetId?: string;
  /** Optional caption/quote text for media-banner or custom hero tagline */
  customText?: string;
  /** Optional max items cap for skills/projects/journey */
  maxItems?: number;
}

export interface LayoutRow {
  id: string;
  layout: RowLayoutKind;
  /** 1 widget when layout === 'full', 2 widgets when '50-50' | '60-40' | '40-60' */
  slots: WidgetNode[];
}

export type EmailVisibility = 'show' | 'contact-link' | 'hide';

export interface LayoutDocument {
  id: string;
  name: string;
  templateId: string;
  surfaceMode: SurfaceMode;
  /** Export both dark & light SVGs wrapped in GitHub <picture> tags */
  exportDualTheme: boolean;
  /** Controls how public email is rendered inside exported badges/links */
  emailVisibility?: EmailVisibility;
  badgeColorMode: BadgeColorMode;
  alignment: HeaderAlign;
  palette: StudioPalette;
  typography: TypographyConfig;
  animation: AnimationConfig;
  /** Optional structural card frame chrome shared across all SVG cards in this document */
  cardChrome?: CardChromeStyle;
  /** Optional custom uploaded avatar/banner overrides */
  heroMediaId?: string;
  heroMediaPosition?: 'right' | 'left';
  avatarMediaId?: string;
  rows: LayoutRow[];
}

/* ============================================================================
   4. GALLERY TEMPLATE METADATA (FOR 39 CURATED UNIQUE DESIGNS)
   ============================================================================ */

export type StudioTemplateCategory =
  | 'bento'
  | 'terminal-ide'
  | 'cyber-hud'
  | 'creative-pixel'
  | 'editorial-brutalist'
  | 'data-telemetry'
  | 'minimal-luxury'
  | 'role-flagship'
  | 'physical-artifacts';

export interface StudioTemplateDefinition {
  id: string;
  name: string;
  tagline: string;
  category: StudioTemplateCategory;
  tags: string[];
  animationLevel: 'vivid' | 'subtle' | 'static';
  density: 'compact' | 'balanced' | 'portfolio';
  featuredInCarousel?: boolean;
  document: LayoutDocument;
}

/* ============================================================================
   5. DEFAULT TOKENS & PURE LAYOUT MANIPULATION HELPERS
   ============================================================================ */

export const DEFAULT_TYPOGRAPHY: TypographyConfig = {
  fontId: 'modern-sans',
  fontScale: 1,
  lineHeight: 1.55,
  letterSpacing: 0,
  wordSpacing: 0,
  sectionGap: 16,
  cardRadius: 12,
};

export const DEFAULT_ANIMATION: AnimationConfig = {
  enabled: true,
  speed: 'normal',
  borderEffect: 'gradient-shimmer',
  textEffect: 'soft-reveal',
  backgroundEffect: 'aurora-orbs',
  borderWidth: 1.8,
  borderRadius: 12,
};

export function createWidgetNode(
  type: WidgetType,
  overrides: Partial<WidgetNode> = {}
): WidgetNode {
  const meta = WIDGET_CATALOG[type];
  return {
    id: `w-${type}-${Math.random().toString(36).slice(2, 8)}`,
    type,
    variant: meta.defaultVariant,
    showHeading: type !== 'hero' && type !== 'socials',
    ...overrides,
  };
}

export function createRowId(): string {
  return `row-${Math.random().toString(36).slice(2, 8)}`;
}

export function canPairRowWithWidget(
  targetRow: LayoutRow,
  incomingType: WidgetType
): { allowed: boolean; reason?: string } {
  const incomingMeta = WIDGET_CATALOG[incomingType];
  if (!incomingMeta.canPairSideBySide) {
    return {
      allowed: false,
      reason: `${incomingMeta.label} needs full width to stay crisp — place it above or below instead.`,
    };
  }
  if (targetRow.layout !== 'full' || targetRow.slots.length >= 2) {
    return {
      allowed: false,
      reason: 'This row already has 2 side-by-side blocks — place above or below, or unpair first.',
    };
  }
  const existing = targetRow.slots[0];
  if (existing && !WIDGET_CATALOG[existing.type].canPairSideBySide) {
    return {
      allowed: false,
      reason: `${WIDGET_CATALOG[existing.type].label} spans full width — place ${incomingMeta.label} above or below it.`,
    };
  }
  return { allowed: true };
}

export function insertWidgetRelative(
  rows: LayoutRow[],
  targetRowId: string,
  position: PlacementPosition,
  widget: WidgetNode,
  splitRatio: Exclude<RowLayoutKind, 'full'> = '50-50'
): { rows: LayoutRow[]; error?: string } {
  const idx = rows.findIndex((r) => r.id === targetRowId);
  if (idx === -1) {
    return {
      rows: [...rows, { id: createRowId(), layout: 'full', slots: [widget] }],
    };
  }

  if (position === 'above') {
    const next = [...rows];
    next.splice(idx, 0, { id: createRowId(), layout: 'full', slots: [widget] });
    return { rows: next };
  }

  if (position === 'below') {
    const next = [...rows];
    next.splice(idx + 1, 0, { id: createRowId(), layout: 'full', slots: [widget] });
    return { rows: next };
  }

  const targetRow = rows[idx];
  const guard = canPairRowWithWidget(targetRow, widget.type);
  if (!guard.allowed) {
    return { rows, error: guard.reason };
  }

  const existing = targetRow.slots[0];
  const pairedSlots = position === 'left' ? [widget, existing] : [existing, widget];
  const next = [...rows];
  next[idx] = {
    ...targetRow,
    layout: splitRatio,
    slots: pairedSlots,
  };
  return { rows: next };
}

export function swapRowSlots(rows: LayoutRow[], rowId: string): LayoutRow[] {
  return rows.map((row) => {
    if (row.id !== rowId || row.slots.length !== 2) return row;
    return {
      ...row,
      slots: [row.slots[1], row.slots[0]],
    };
  });
}

export function setRowRatio(
  rows: LayoutRow[],
  rowId: string,
  ratio: Exclude<RowLayoutKind, 'full'>
): LayoutRow[] {
  return rows.map((row) => {
    if (row.id !== rowId || row.slots.length !== 2) return row;
    return { ...row, layout: ratio };
  });
}

export function cycleRowRatio(rows: LayoutRow[], rowId: string): LayoutRow[] {
  const order: Array<Exclude<RowLayoutKind, 'full'>> = ['50-50', '60-40', '40-60'];
  return rows.map((row) => {
    if (row.id !== rowId || row.slots.length !== 2) return row;
    const currentIdx = order.indexOf(row.layout as Exclude<RowLayoutKind, 'full'>);
    const nextLayout = order[(currentIdx + 1) % order.length];
    return { ...row, layout: nextLayout };
  });
}

export function unpairRow(rows: LayoutRow[], rowId: string): LayoutRow[] {
  const idx = rows.findIndex((r) => r.id === rowId);
  if (idx === -1 || rows[idx].slots.length < 2) return rows;
  const [first, second] = rows[idx].slots;
  const next = [...rows];
  next.splice(
    idx,
    1,
    { id: createRowId(), layout: 'full', slots: [first] },
    { id: createRowId(), layout: 'full', slots: [second] }
  );
  return next;
}

export function removeWidgetById(rows: LayoutRow[], widgetId: string): LayoutRow[] {
  const next: LayoutRow[] = [];
  for (const row of rows) {
    const remaining = row.slots.filter((s) => s.id !== widgetId);
    if (remaining.length === 0) continue;
    next.push({
      ...row,
      layout: remaining.length === 1 ? 'full' : row.layout,
      slots: remaining,
    });
  }
  return next;
}

/**
 * Moves `sourceRowId` directly above or below `targetRowId` while preserving row order.
 */
export function moveRowToTarget(
  rows: LayoutRow[],
  sourceRowId: string,
  targetRowId: string,
  position: 'above' | 'below'
): LayoutRow[] {
  if (sourceRowId === targetRowId) return rows;
  const sourceIdx = rows.findIndex((r) => r.id === sourceRowId);
  const targetIdx = rows.findIndex((r) => r.id === targetRowId);
  if (sourceIdx === -1 || targetIdx === -1) return rows;

  const next = [...rows];
  const [moved] = next.splice(sourceIdx, 1);
  const adjustedTargetIdx = next.findIndex((r) => r.id === targetRowId);
  const insertAt = position === 'above' ? adjustedTargetIdx : adjustedTargetIdx + 1;
  next.splice(insertAt, 0, moved);
  return next;
}

/**
 * Handles drag-and-drop placement of one row onto another: either reordering
 * `above`/`below`, or smart-pairing two single-slot pairable widgets side-by-side.
 */
export function dropRowOntoTarget(
  rows: LayoutRow[],
  sourceRowId: string,
  targetRowId: string,
  mode: 'above' | 'below' | 'pair'
): { rows: LayoutRow[]; error?: string } {
  if (sourceRowId === targetRowId) return { rows };

  if (mode === 'above' || mode === 'below') {
    return { rows: moveRowToTarget(rows, sourceRowId, targetRowId, mode) };
  }

  const sourceRow = rows.find((r) => r.id === sourceRowId);
  const targetRow = rows.find((r) => r.id === targetRowId);
  if (!sourceRow || !targetRow) return { rows };

  if (sourceRow.slots.length !== 1 || targetRow.slots.length !== 1) {
    return {
      rows,
      error: 'Only single-widget rows can be paired side-by-side. Drop above or below to reorder.',
    };
  }

  const sourceWidget = sourceRow.slots[0];
  const guard = canPairRowWithWidget(targetRow, sourceWidget.type);
  if (!guard.allowed) {
    return { rows, error: guard.reason };
  }

  const next = rows
    .filter((r) => r.id !== sourceRowId)
    .map((r) =>
      r.id === targetRowId
        ? {
            ...r,
            layout: '50-50' as const,
            slots: [r.slots[0], sourceWidget],
          }
        : r
    );
  return { rows: next };
}

export interface GeneratedBundle {
  readmeMarkdown: string;
  assets: Record<string, string>;
}
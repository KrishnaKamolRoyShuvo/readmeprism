import {
  FONT_PRESETS,
  TEMPLATE_PRESETS,
  resolveDropdownValue,
  type BadgeColorMode,
  type BlueprintLayoutKind,
  type BlueprintSectionKey,
  type BorderStyle,
  type ClonedBlueprint,
  type CornerRadiusStyle,
  type FontPresetId,
  type HeaderAlign,
  type JourneyItem,
  type ProfileData,
  type ProjectItem,
  type SurfaceMode,
  type TemplateId,
  type TextureStyle,
} from './types';
import {
  analyzeScreenshotLocally,
  type ScreenshotDesignResult,
} from './screenshotAnalyzer';

const DEFAULT_WORKER_URL = 'https://readmeprism-ai.kk-roy-shuvo.workers.dev/';

function getWorkerUrl(): string {
  const fromEnv = (import.meta.env.PUBLIC_AI_WORKER_URL as string | undefined)?.trim();
  return fromEnv || DEFAULT_WORKER_URL;
}

const VALID_TEMPLATES = new Set<string>(TEMPLATE_PRESETS.map((t) => t.id));
const VALID_FONTS = new Set<string>(FONT_PRESETS.map((f) => f.id));
const VALID_SURFACES = new Set<string>(['dark', 'light']);
const VALID_RADII = new Set<string>(['sharp', 'rounded', 'pill']);
const VALID_TEXTURES = new Set<string>(['none', 'grid', 'dots', 'orbs', 'scanlines']);
const VALID_ALIGNS = new Set<string>(['left', 'center']);
const VALID_BORDERS = new Set<string>(['subtle', 'gradient', 'brutalist', 'none']);

const VALID_LAYOUT_KINDS = new Set<string>([
  'markdown-shields',
  'svg-cards',
  'hybrid-editorial',
  'terminal-minimal',
]);
const VALID_SECTIONS = new Set<string>([
  'header',
  'socials',
  'about',
  'skills',
  'projects',
  'journey',
  'stats',
  'footer',
]);
const VALID_COLOR_MODES = [
  'monochrome-dark',
  'monochrome-light',
  'accent-uniform',
  'brand-colored',
] as const;

function pickOne<T extends string>(val: unknown, allowed: readonly T[], fallback: T): T {
  return typeof val === 'string' && (allowed as readonly string[]).includes(val)
    ? (val as T)
    : fallback;
}

function isValidHex(val: unknown): val is string {
  return typeof val === 'string' && /^#[0-9a-fA-F]{6}$/.test(val.trim());
}

function pickHex(val: unknown, fallback: string): string {
  return isValidHex(val) ? val.trim().toUpperCase() : fallback;
}

function cleanStr(val: unknown, maxLen = 400): string {
  if (typeof val !== 'string') return '';
  return val.replace(/\s+/g, ' ').trim().slice(0, maxLen);
}

function cleanUrl(val: unknown): string {
  const s = cleanStr(val, 300);
  if (!s) return '';
  if (/^https?:\/\//i.test(s)) return s;
  if (/^[a-z0-9.-]+\.[a-z]{2,}(\/.*)?$/i.test(s)) return `https://${s}`;
  return '';
}

async function postWorker<T>(
  action: 'parse-cv' | 'analyze-screenshot' | 'polish-profile',
  payload: Record<string, unknown>,
  timeoutMs = 24000
): Promise<T> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetch(getWorkerUrl(), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action, payload }),
      signal: controller.signal,
    });

    const json = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      data?: T;
      error?: string;
    };

    if (!res.ok || !json.ok || !json.data) {
      throw new Error(json.error || `AI Worker returned status ${res.status}`);
    }

    return json.data;
  } finally {
    window.clearTimeout(timer);
  }
}

/**
 * Downscales large screenshots (e.g. Mac Retina PNGs) to JPEG <= 1200px so uploads stay fast & legible.
 */
async function compressImageToBase64(
  file: File
): Promise<{ imageBase64: string; mimeType: string }> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Could not decode screenshot image.'));
      el.src = objectUrl;
    });

    const maxEdge = 1200;
    const scale = Math.min(1, maxEdge / Math.max(img.width, img.height));
    const w = Math.max(16, Math.round(img.width * scale));
    const h = Math.max(16, Math.round(img.height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas unavailable.');

    ctx.drawImage(img, 0, 0, w, h);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
    const commaIdx = dataUrl.indexOf(',');
    if (commaIdx === -1) throw new Error('Failed to encode screenshot.');

    return {
      imageBase64: dataUrl.slice(commaIdx + 1),
      mimeType: 'image/jpeg',
    };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

/* ============================================================================
   1. AI CV / RESUME STRUCTURED EXTRACTION
   ============================================================================ */

interface RawAICVResponse {
  name?: string;
  username?: string;
  location?: string;
  roleCustom?: string;
  statusCustom?: string;
  educationCustom?: string;
  focusArea?: string;
  bio?: string;
  email?: string;
  portfolio?: string;
  linkedin?: string;
  twitter?: string;
  skills?: unknown[];
  projects?: Array<{
    name?: string;
    category?: string;
    description?: string;
    stack?: string;
    url?: string;
    demoUrl?: string;
  }>;
  journey?: Array<{
    title?: string;
    organization?: string;
    period?: string;
    detail?: string;
  }>;
}

export interface AICVParseResult {
  patch: Partial<ProfileData>;
  extractedSummary: string[];
}

export async function parseCVWithAI(
  text: string,
  links: string[]
): Promise<AICVParseResult> {
  const data = await postWorker<RawAICVResponse>(
    'parse-cv',
    { text: text.slice(0, 24000), links: links.slice(0, 30) },
    24000
  );

  const patch: Partial<ProfileData> = {};
  const extractedSummary: string[] = [];

  const name = cleanStr(data.name, 80);
  if (name) {
    patch.name = name;
    extractedSummary.push('name');
  }

  const username = cleanStr(data.username, 50)
    .replace(/^https?:\/\/(www\.)?github\.com\//i, '')
    .replace(/^@/, '')
    .split('/')[0]
    .replace(/[^a-zA-Z0-9-]/g, '');
  if (username) {
    patch.username = username;
    extractedSummary.push('GitHub handle');
  }

  const location = cleanStr(data.location, 80);
  if (location) patch.location = location;

  const roleCustom = cleanStr(data.roleCustom, 100);
  if (roleCustom) {
    patch.rolePreset = 'Other';
    patch.roleCustom = roleCustom;
    extractedSummary.push('headline');
  }

  const statusCustom = cleanStr(data.statusCustom, 80);
  if (statusCustom) {
    patch.statusPreset = 'Other';
    patch.statusCustom = statusCustom;
  }

  const educationCustom = cleanStr(data.educationCustom, 100);
  if (educationCustom) {
    patch.educationPreset = 'Other';
    patch.educationCustom = educationCustom;
    extractedSummary.push('education');
  }

  const focusArea = cleanStr(data.focusArea, 70);
  if (focusArea) patch.focusArea = focusArea;

  const bio = cleanStr(data.bio, 500);
  if (bio) {
    patch.bio = bio;
    extractedSummary.push('bio');
  }

  const email = cleanStr(data.email, 100);
  if (email && email.includes('@')) patch.email = email;

  const portfolio = cleanUrl(data.portfolio);
  if (portfolio) patch.portfolio = portfolio;

  const linkedin = cleanUrl(data.linkedin);
  if (linkedin) patch.linkedin = linkedin;

  const twitter = cleanUrl(data.twitter);
  if (twitter) patch.twitter = twitter;

  if (Array.isArray(data.skills)) {
    const cleanSkills = Array.from(
      new Set(
        data.skills
          .map((s) => cleanStr(s, 32))
          .filter((s) => s.length >= 1)
      )
    ).slice(0, 22);
    if (cleanSkills.length > 0) {
      patch.skills = cleanSkills;
      extractedSummary.push(`${cleanSkills.length} skills`);
    }
  }

  if (Array.isArray(data.projects)) {
    const projects: ProjectItem[] = data.projects
      .slice(0, 4)
      .map((p, idx) => ({
        id: `ai-proj-${Date.now()}-${idx}`,
        name: cleanStr(p?.name, 60),
        category: cleanStr(p?.category, 32),
        description: cleanStr(p?.description, 220),
        stack: cleanStr(p?.stack, 80),
        url: cleanUrl(p?.url),
        demoUrl: cleanUrl(p?.demoUrl),
      }))
      .filter((p) => Boolean(p.name));

    if (projects.length > 0) {
      patch.projects = projects;
      extractedSummary.push(`${projects.length} projects`);
    }
  }

  if (Array.isArray(data.journey)) {
    const journey: JourneyItem[] = data.journey
      .slice(0, 4)
      .map((j, idx) => ({
        id: `ai-jrn-${Date.now()}-${idx}`,
        title: cleanStr(j?.title, 70),
        organization: cleanStr(j?.organization, 70),
        period: cleanStr(j?.period, 36),
        detail: cleanStr(j?.detail, 220),
      }))
      .filter((j) => Boolean(j.title || j.organization));

    if (journey.length > 0) {
      patch.journey = journey;
      extractedSummary.push(`${journey.length} journey items`);
    }
  }

  return { patch, extractedSummary };
}

/* ============================================================================
   2. AI VISION SCREENSHOT-TO-BLUEPRINT (WITH AUTOMATIC LOCAL FALLBACK)
   ============================================================================ */

interface RawAIBlueprint {
  name?: unknown;
  layoutKind?: unknown;
  surfaceMode?: unknown;
  alignment?: unknown;
  sectionOrder?: unknown;
  header?: {
    style?: unknown;
    greetingPrefix?: unknown;
    greetingEmoji?: unknown;
    showSubtitle?: unknown;
    showWaveDivider?: unknown;
  };
  socials?: {
    style?: unknown;
    placement?: unknown;
    colorMode?: unknown;
  };
  headings?: {
    style?: unknown;
    align?: unknown;
    showDivider?: unknown;
    emojis?: {
      about?: unknown;
      skills?: unknown;
      projects?: unknown;
      journey?: unknown;
      stats?: unknown;
      connect?: unknown;
    };
  };
  about?: {
    style?: unknown;
    useEmojiBullets?: unknown;
    italicizeIntro?: unknown;
  };
  skills?: {
    style?: unknown;
    badgeStyle?: unknown;
    colorMode?: unknown;
    showCategoryHeaders?: unknown;
  };
  projects?: {
    style?: unknown;
    showRepoBadges?: unknown;
    maxProjects?: unknown;
  };
  stats?: {
    style?: unknown;
    showStreak?: unknown;
    showStatsCard?: unknown;
    showTopLangs?: unknown;
    showContributionGraph?: unknown;
    showBottomCounters?: unknown;
  };
  footer?: {
    style?: unknown;
  };
  palette?: {
    canvasBg?: unknown;
    cardBg?: unknown;
    border?: unknown;
    text?: unknown;
    muted?: unknown;
    primary?: unknown;
    accent?: unknown;
    badgeLabelBg?: unknown;
  };
}

interface RawAIScreenshotResponse {
  templateId?: string;
  fontId?: string;
  surfaceMode?: string;
  radius?: string;
  texture?: string;
  headerAlign?: string;
  borderStyle?: string;
  theme?: {
    primary?: string;
    accent?: string;
    surface?: string;
    bannerBg?: string;
  };
  styleSummary?: string;
  blueprint?: RawAIBlueprint;
}

function sanitizeBlueprint(
  raw: RawAIBlueprint | undefined,
  fallbackSurface: SurfaceMode,
  fallbackAlign: HeaderAlign,
  fallbackTheme: { primary: string; accent: string; surface: string; bannerBg: string }
): ClonedBlueprint | null {
  if (!raw || typeof raw !== 'object') return null;

  const surfaceMode: SurfaceMode = VALID_SURFACES.has(String(raw.surfaceMode))
    ? (raw.surfaceMode as SurfaceMode)
    : fallbackSurface;

  const isLight = surfaceMode === 'light';
  const layoutKind: BlueprintLayoutKind = VALID_LAYOUT_KINDS.has(String(raw.layoutKind))
    ? (raw.layoutKind as BlueprintLayoutKind)
    : 'markdown-shields';

  const alignment: HeaderAlign = VALID_ALIGNS.has(String(raw.alignment))
    ? (raw.alignment as HeaderAlign)
    : fallbackAlign;

  const rawSections = Array.isArray(raw.sectionOrder) ? raw.sectionOrder : [];
  const filteredSections = Array.from(
    new Set(
      rawSections
        .map((s) => String(s))
        .filter((s): s is BlueprintSectionKey => VALID_SECTIONS.has(s))
    )
  );
  const sectionOrder: BlueprintSectionKey[] =
    filteredSections.length > 0
      ? filteredSections
      : ['header', 'socials', 'about', 'skills', 'projects', 'stats', 'footer'];

  const maxProjectsRaw = Number(raw.projects?.maxProjects);
  const maxProjects = Number.isFinite(maxProjectsRaw)
    ? Math.max(1, Math.min(4, Math.round(maxProjectsRaw)))
    : 2;

  const defaultBadgeColorMode: BadgeColorMode = isLight
    ? 'brand-colored'
    : 'brand-colored';

  return {
    name: cleanStr(raw.name, 48) || 'Cloned Screenshot Layout',
    layoutKind,
    surfaceMode,
    alignment,
    sectionOrder,
    header: {
      style: pickOne(
        raw.header?.style,
        [
          'text-greeting',
          'svg-banner',
          'minimal-title',
          'terminal-box',
          'artistic-monochrome',
          'artistic-cyber',
        ] as const,
        layoutKind === 'svg-cards' ? 'svg-banner' : 'text-greeting'
      ),
      greetingPrefix: cleanStr(raw.header?.greetingPrefix, 32) || "Hey, I'm",
      greetingEmoji: cleanStr(raw.header?.greetingEmoji, 8),
      showSubtitle: raw.header?.showSubtitle !== false,
      showWaveDivider: Boolean(raw.header?.showWaveDivider),
    },
    socials: {
      style: pickOne(
        raw.socials?.style,
        ['shields-for-the-badge', 'shields-flat-square', 'svg-pills', 'text-links', 'none'] as const,
        layoutKind === 'markdown-shields' ? 'shields-for-the-badge' : 'svg-pills'
      ),
      placement: pickOne(
        raw.socials?.placement,
        ['under-header', 'bottom', 'both'] as const,
        'under-header'
      ),
      colorMode: pickOne(raw.socials?.colorMode, VALID_COLOR_MODES, defaultBadgeColorMode),
    },
    headings: {
      style: pickOne(
        raw.headings?.style,
        ['emoji-markdown', 'svg-bar', 'clean-markdown', 'terminal-comment'] as const,
        layoutKind === 'svg-cards' ? 'svg-bar' : 'emoji-markdown'
      ),
      align: pickOne(raw.headings?.align, ['center', 'left'] as const, alignment),
      showDivider: raw.headings?.showDivider !== false,
      emojis: {
        about: cleanStr(raw.headings?.emojis?.about, 6) || '🙋',
        skills: cleanStr(raw.headings?.emojis?.skills, 6) || '🛠️',
        projects: cleanStr(raw.headings?.emojis?.projects, 6) || '🚀',
        journey: cleanStr(raw.headings?.emojis?.journey, 6) || '💼',
        stats: cleanStr(raw.headings?.emojis?.stats, 6) || '📊',
        connect: cleanStr(raw.headings?.emojis?.connect, 6) || '📫',
      },
    },
    about: {
      style: pickOne(
        raw.about?.style,
        ['bullet-highlights', 'paragraph', 'quote-card', 'terminal-lines', 'split-visual'] as const,
        'bullet-highlights'
      ),
      useEmojiBullets: raw.about?.useEmojiBullets !== false,
      italicizeIntro: Boolean(raw.about?.italicizeIntro),
    },
    skills: {
      style: pickOne(
        raw.skills?.style,
        [
          'shields-categorized',
          'shields-inline',
          'shields-centered',
          'icon-tiles',
          'icon-grid',
          'minimal-pills',
        ] as const,
        layoutKind === 'svg-cards' ? 'icon-tiles' : 'shields-categorized'
      ),
      badgeStyle: pickOne(
        raw.skills?.badgeStyle,
        ['for-the-badge', 'flat-square', 'flat', 'plastic'] as const,
        'flat-square'
      ),
      colorMode: pickOne(raw.skills?.colorMode, VALID_COLOR_MODES, defaultBadgeColorMode),
      showCategoryHeaders: raw.skills?.showCategoryHeaders !== false,
    },
    projects: {
      style: pickOne(
        raw.projects?.style,
        ['featured-table', 'cards-2col', 'markdown-table', 'compact-list'] as const,
        layoutKind === 'markdown-shields' ? 'featured-table' : 'cards-2col'
      ),
      showRepoBadges: raw.projects?.showRepoBadges !== false,
      maxProjects,
    },
    stats: {
      style: pickOne(
        raw.stats?.style,
        [
          'classic-cards',
          'side-by-side-graph',
          'radar-and-bars',
          'kpi-grid',
          'compact-badges',
          'none',
        ] as const,
        layoutKind === 'markdown-shields' ? 'classic-cards' : 'side-by-side-graph'
      ),
      showStreak: raw.stats?.showStreak !== false,
      showStatsCard: raw.stats?.showStatsCard !== false,
      showTopLangs: raw.stats?.showTopLangs !== false,
      showContributionGraph: Boolean(raw.stats?.showContributionGraph),
      showBottomCounters: raw.stats?.showBottomCounters !== false,
    },
    footer: {
      style: pickOne(
        raw.footer?.style,
        ['counter-badges', 'wave-svg', 'cyber-banner', 'simple-text', 'none'] as const,
        layoutKind === 'markdown-shields' ? 'counter-badges' : 'wave-svg'
      ),
    },
    palette: {
      canvasBg: pickHex(raw.palette?.canvasBg, fallbackTheme.bannerBg),
      cardBg: pickHex(raw.palette?.cardBg, fallbackTheme.surface),
      border: pickHex(raw.palette?.border, isLight ? '#D0D7DE' : '#30363D'),
      text: pickHex(raw.palette?.text, isLight ? '#1F2328' : '#E6EDF3'),
      muted: pickHex(raw.palette?.muted, isLight ? '#656D76' : '#8B949E'),
      primary: pickHex(raw.palette?.primary, fallbackTheme.primary),
      accent: pickHex(raw.palette?.accent, fallbackTheme.accent),
      badgeLabelBg: pickHex(raw.palette?.badgeLabelBg, isLight ? '#57606A' : '#555555'),
    },
  };
}

export async function analyzeScreenshotWithAI(
  file: File
): Promise<ScreenshotDesignResult> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Please upload a PNG, JPG, or WEBP screenshot.');
  }

  try {
    const { imageBase64, mimeType } = await compressImageToBase64(file);
    const data = await postWorker<RawAIScreenshotResponse>(
      'analyze-screenshot',
      { imageBase64, mimeType },
      28000
    );

    const surfaceMode: SurfaceMode = VALID_SURFACES.has(String(data.surfaceMode))
      ? (data.surfaceMode as SurfaceMode)
      : 'dark';

    const templateId: TemplateId = VALID_TEMPLATES.has(String(data.templateId))
      ? (data.templateId as TemplateId)
      : surfaceMode === 'light'
        ? 'minimal-daylight'
        : 'signature-prism';

    const fontId: FontPresetId = VALID_FONTS.has(String(data.fontId))
      ? (data.fontId as FontPresetId)
      : 'modern-sans';

    const radius: CornerRadiusStyle = VALID_RADII.has(String(data.radius))
      ? (data.radius as CornerRadiusStyle)
      : 'rounded';

    const texture: TextureStyle = VALID_TEXTURES.has(String(data.texture))
      ? (data.texture as TextureStyle)
      : surfaceMode === 'light'
        ? 'dots'
        : 'orbs';

    const headerAlign: HeaderAlign = VALID_ALIGNS.has(String(data.headerAlign))
      ? (data.headerAlign as HeaderAlign)
      : 'left';

    const borderStyle: BorderStyle = VALID_BORDERS.has(String(data.borderStyle))
      ? (data.borderStyle as BorderStyle)
      : 'gradient';

    const primary = pickHex(
      data.theme?.primary,
      surfaceMode === 'light' ? '#0284C7' : '#38BDF8'
    );
    const accent = pickHex(
      data.theme?.accent,
      surfaceMode === 'light' ? '#0D9488' : '#2DD4BF'
    );
    const surface = pickHex(
      data.theme?.surface,
      surfaceMode === 'light' ? '#FFFFFF' : '#0F172A'
    );
    const bannerBg = pickHex(
      data.theme?.bannerBg,
      surfaceMode === 'light' ? '#F6F8FA' : '#090D16'
    );

    const blueprint = sanitizeBlueprint(data.blueprint, surfaceMode, headerAlign, {
      primary,
      accent,
      surface,
      bannerBg,
    });

    const effectiveSurface = blueprint?.surfaceMode ?? surfaceMode;
    const effectivePrimary = blueprint?.palette.primary ?? primary;
    const effectiveAccent = blueprint?.palette.accent ?? accent;
    const effectiveCard = blueprint?.palette.cardBg ?? surface;
    const effectiveCanvas = blueprint?.palette.canvasBg ?? bannerBg;

    const vibe =
      cleanStr(data.styleSummary, 90) ||
      `${effectiveSurface} palette (${effectivePrimary} & ${effectiveAccent})`;

    const summary = blueprint
      ? `AI cloned "${blueprint.name}" layout (${vibe}) from "${file.name}".`
      : `AI Vision matched "${vibe}" from "${file.name}".`;

    return {
      theme: {
        mode: 'custom',
        presetId: 'ai-screenshot-match',
        primary: effectivePrimary,
        accent: effectiveAccent,
        surface: effectiveCard,
        bannerBg: effectiveCanvas,
      },
      designPatch: {
        templateId,
        fontId,
        surfaceMode: effectiveSurface,
        radius,
        texture,
        headerAlign: blueprint?.alignment ?? headerAlign,
        borderStyle,
      },
      blueprint,
      summary,
      source: 'ai',
    };
  } catch {
    const localResult = await analyzeScreenshotLocally(file);
    return {
      ...localResult,
      blueprint: null,
      summary: `${localResult.summary} (local instant fallback)`,
    };
  }
}

/* ============================================================================
   3. AI BIO & PROJECT COPY POLISH
   ============================================================================ */

interface RawAIPolishResponse {
  roleCustom?: string;
  bio?: string;
  projects?: Array<{
    id?: string;
    name?: string;
    description?: string;
  }>;
}

export interface AIPolishResult {
  roleCustom?: string;
  bio?: string;
  projects?: Array<{ id: string; name: string; description: string }>;
}

export async function polishProfileWithAI(
  profile: ProfileData
): Promise<AIPolishResult> {
  const payload = {
    name: profile.name || profile.username,
    role: resolveDropdownValue(profile.rolePreset, profile.roleCustom),
    location: profile.location,
    education: resolveDropdownValue(profile.educationPreset, profile.educationCustom),
    bio: profile.bio,
    skills: profile.skills.slice(0, 16),
    projects: profile.projects.slice(0, 4).map((p) => ({
      id: p.id,
      name: p.name,
      description: p.description,
      stack: p.stack,
    })),
  };

  const data = await postWorker<RawAIPolishResponse>('polish-profile', payload, 20000);

  const result: AIPolishResult = {};
  const roleCustom = cleanStr(data.roleCustom, 100);
  if (roleCustom) result.roleCustom = roleCustom;

  const bio = cleanStr(data.bio, 500);
  if (bio) result.bio = bio;

  if (Array.isArray(data.projects)) {
    result.projects = data.projects
      .map((p) => ({
        id: cleanStr(p?.id, 80),
        name: cleanStr(p?.name, 60),
        description: cleanStr(p?.description, 160),
      }))
      .filter((p) => Boolean(p.id && p.description));
  }

  return result;
}
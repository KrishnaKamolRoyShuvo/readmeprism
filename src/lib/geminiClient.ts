import {
  FONT_PRESETS,
  TEMPLATE_PRESETS,
  resolveDropdownValue,
  type BorderStyle,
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

function isValidHex(val: unknown): val is string {
  return typeof val === 'string' && /^#[0-9a-fA-F]{6}$/.test(val.trim());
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
  timeoutMs = 20000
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
 * Downscales large screenshots (e.g. Mac Retina PNGs) to JPEG <= 1024px so uploads stay fast & compact.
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

    const maxEdge = 1024;
    const scale = Math.min(1, maxEdge / Math.max(img.width, img.height));
    const w = Math.max(16, Math.round(img.width * scale));
    const h = Math.max(16, Math.round(img.height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas unavailable.');

    ctx.drawImage(img, 0, 0, w, h);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.82);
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
   2. AI VISION SCREENSHOT-TO-DESIGN (WITH AUTOMATIC LOCAL FALLBACK)
   ============================================================================ */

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
      22000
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

    const primary = isValidHex(data.theme?.primary)
      ? data.theme.primary.toUpperCase()
      : surfaceMode === 'light'
        ? '#0284C7'
        : '#38BDF8';

    const accent = isValidHex(data.theme?.accent)
      ? data.theme.accent.toUpperCase()
      : surfaceMode === 'light'
        ? '#0D9488'
        : '#2DD4BF';

    const surface = isValidHex(data.theme?.surface)
      ? data.theme.surface.toUpperCase()
      : surfaceMode === 'light'
        ? '#FFFFFF'
        : '#0F172A';

    const bannerBg = isValidHex(data.theme?.bannerBg)
      ? data.theme.bannerBg.toUpperCase()
      : surfaceMode === 'light'
        ? '#F6F8FA'
        : '#090D16';

    const vibe = cleanStr(data.styleSummary, 90) || `${surfaceMode} palette (${primary} & ${accent})`;

    return {
      theme: {
        mode: 'custom',
        presetId: 'ai-screenshot-match',
        primary,
        accent,
        surface,
        bannerBg,
      },
      designPatch: {
        templateId,
        fontId,
        surfaceMode,
        radius,
        texture,
        headerAlign,
        borderStyle,
      },
      summary: `AI Vision matched "${vibe}" from "${file.name}".`,
      source: 'ai',
    };
  } catch {
    // Seamless offline / rate-limit fallback
    const localResult = await analyzeScreenshotLocally(file);
    return {
      ...localResult,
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
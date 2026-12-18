import type { JourneyItem, ProfileData, ProjectItem } from './types';
import {
  analyzeScreenshotLocallyToLayout,
  compressScreenshotForVision,
  mapVisionPayloadToLayoutDocument,
  type ClonedLayoutResult,
  type RawVisionLayoutPayload,
} from './screenshotLayoutCloner';

const DEFAULT_WORKER_URL = 'https://readmeprism-ai.kk-roy-shuvo.workers.dev/';

function getWorkerUrl(): string {
  const fromEnv = (import.meta.env.PUBLIC_AI_WORKER_URL as string | undefined)?.trim();
  return fromEnv || DEFAULT_WORKER_URL;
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
  action: 'parse-cv' | 'analyze-screenshot',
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

/** Sends extracted CV text and links to the ReadmePrism AI Worker for structured resume parsing. */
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

/**
 * Analyzes an uploaded profile/portfolio screenshot via Cloudflare Worker Vision AI
 * and maps it into a validated LayoutDocument, automatically falling back to local
 * browser canvas palette extraction if the Worker is offline or rate-limited.
 */
export async function cloneLayoutFromScreenshot(
  file: File
): Promise<ClonedLayoutResult> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Please upload a PNG, JPG, or WEBP screenshot.');
  }

  try {
    const { imageBase64, mimeType } = await compressScreenshotForVision(file);
    const data = await postWorker<RawVisionLayoutPayload>(
      'analyze-screenshot',
      { imageBase64, mimeType },
      20000
    );

    const mappedDoc = mapVisionPayloadToLayoutDocument(data);
    return {
      document: mappedDoc,
      source: 'ai',
      surfaceMode: mappedDoc.surfaceMode,
      detectedPalette: {
        canvasBg: mappedDoc.palette.canvasBg,
        cardBg: mappedDoc.palette.cardBg,
        primary: mappedDoc.palette.primary,
        accent: mappedDoc.palette.accent,
      },
      summary: `Cloned ${mappedDoc.surfaceMode}-mode layout (${mappedDoc.rows.length} rows) with AI Vision.`,
    };
  } catch {
    const localResult = await analyzeScreenshotLocallyToLayout(file);
    return {
      ...localResult,
      summary: 'Extracted palette & layout locally in your browser (AI Vision temporarily unavailable).',
    };
  }
}

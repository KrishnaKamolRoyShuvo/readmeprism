import {
  DEFAULT_PROFILE,
  KRISHNA_SHOWCASE_PROFILE,
  type CertificationItem,
  type JourneyItem,
  type OpenSourceContributionItem,
  type ProfileData,
  type ProjectItem,
  type PublicationItem,
} from './types';
import {
  DEFAULT_TYPOGRAPHY,
  WIDGET_CATALOG,
  type LayoutDocument,
  type LayoutRow,
  type RowLayoutKind,
  type StudioPalette,
  type WidgetNode,
  type WidgetType,
} from './layoutTypes';
import { sanitizeHref, sanitizePalette } from './sanitize';
import {
  DEFAULT_AUTO_REFRESH,
  sanitizeAutoRefreshConfig,
  type AutoRefreshConfig,
} from './autoRefresh';

export interface CvMergeToggles {
  bio: boolean;
  headline: boolean;
  education: boolean;
  skills: boolean;
  projects: boolean;
  journey: boolean;
  contact: boolean;
  publications?: boolean;
  certifications?: boolean;
}

export interface CvAdditionSummary {
  hasCv: boolean;
  addedSkillCount: number;
  addedProjectCount: number;
  addedJourneyCount: number;
  addedEducation: boolean;
  addedBio: boolean;
  addedHeadline: boolean;
  addedContactCount: number;
  badges: string[];
}

export interface SavedStudioDraft {
  id: string;
  name: string;
  savedAt: number;
  templateId: string;
  username: string;
  state: StudioSessionState;
}

export interface StudioSessionState {
  version: 2;
  /** Raw snapshot imported from GitHub (REST + GraphQL) */
  githubPatch: Partial<ProfileData> | null;
  githubImportedAt: number | null;
  /** Raw snapshot extracted from uploaded CV/Resume */
  cvPatch: Partial<ProfileData> | null;
  cvFilename: string | null;
  cvImportedAt: number | null;
  /** Field-level controls so users can toggle individual CV additions */
  cvToggles: CvMergeToggles;
  /** Manual tweaks edited directly inside Studio */
  manualPatch: Partial<ProfileData>;
  /** Active template ID from our gallery */
  selectedTemplateId: string;
  /** Unmodified snapshot of the chosen template (for Original vs. Customized compare) */
  baseDocument: LayoutDocument | null;
  /** Opt-in flag for AI-enhanced CV parsing (local-only is default) */
  aiCvEnhancementEnabled?: boolean;
  /** Scheduled GitHub Actions auto-refresh configuration */
  autoRefresh?: AutoRefreshConfig;
  /** User-starred template IDs persisted in localStorage */
  favoriteTemplateIds?: string[];
  /** Live customized LayoutDocument */
  activeDocument: LayoutDocument | null;
  updatedAt: number;
}

const SESSION_STORAGE_KEY = 'readmeprism:studio:session:v2';
const DRAFTS_STORAGE_KEY = 'readmeprism:studio:drafts:v2';
const MAX_SAVED_DRAFTS = 12;

export const DEFAULT_CV_TOGGLES: CvMergeToggles = {
  bio: true,
  headline: true,
  education: true,
  skills: true,
  projects: true,
  journey: true,
  contact: true,
  publications: true,
  certifications: true,
};

/**
 * Builds a base-aware URL that respects Astro's `base: '/readmeprism'` and `trailingSlash: 'always'`.
 */
export function studioUrl(path: string, query?: Record<string, string | undefined>): string {
  const envBase =
    typeof import.meta !== 'undefined' && import.meta.env
      ? import.meta.env.BASE_URL
      : undefined;
  const rawBase = (envBase || '/').replace(/\/+$/, '');
  const cleanPath = path.replace(/^\/+/, '').replace(/\/+$/, '');
  const baseHref = cleanPath ? `${rawBase}/${cleanPath}/` : `${rawBase}/`;

  if (!query) return baseHref;
  const params = new URLSearchParams();
  for (const [k, v] of Object.entries(query)) {
    if (v !== undefined && v !== '') params.set(k, v);
  }
  const qs = params.toString();
  return qs ? `${baseHref}?${qs}` : baseHref;
}

export function deepClone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

export function createEmptyStudioState(): StudioSessionState {
  return {
    version: 2,
    githubPatch: null,
    githubImportedAt: null,
    cvPatch: null,
    cvFilename: null,
    cvImportedAt: null,
    cvToggles: { ...DEFAULT_CV_TOGGLES },
    manualPatch: {},
    selectedTemplateId: 'bento-obsidian-prism',
    baseDocument: null,
    activeDocument: null,
    autoRefresh: { ...DEFAULT_AUTO_REFRESH },
    favoriteTemplateIds: [],
    updatedAt: Date.now(),
  };
}

const DEFAULT_SAFE_PALETTE: StudioPalette = {
  canvasBg: '#090D16',
  cardBg: '#111827',
  border: '#263147',
  text: '#F1F5F9',
  muted: '#94A3B8',
  primary: '#38BDF8',
  accent: '#2DD4BF',
  badgeLabelBg: '#1E293B',
  accentMode: 'gradient',
  gradientAngle: 135,
};

const VALID_ROW_LAYOUTS = new Set<RowLayoutKind>(['full', '50-50', '60-40', '40-60']);
const VALID_WIDGET_TYPES = new Set<string>(Object.keys(WIDGET_CATALOG));

function clampNumber(val: unknown, min: number, max: number, fallback: number): number {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

function sanitizeWidgetNode(raw: unknown): WidgetNode | null {
  if (!raw || typeof raw !== 'object') return null;
  const w = raw as Partial<WidgetNode>;
  if (!w.type || !VALID_WIDGET_TYPES.has(String(w.type))) return null;
  const widgetType = w.type as WidgetType;
  return {
    ...w,
    id: String(w.id || `w-${widgetType}-${Math.random().toString(36).slice(2, 7)}`).slice(0, 64),
    type: widgetType,
    variant: String(w.variant || WIDGET_CATALOG[widgetType].defaultVariant).slice(0, 48),
    title: typeof w.title === 'string' ? w.title.slice(0, 120) : undefined,
    customText: typeof w.customText === 'string' ? w.customText.slice(0, 600) : undefined,
    maxItems:
      w.maxItems !== undefined
        ? Math.round(clampNumber(w.maxItems, 1, 24, 16))
        : undefined,
  };
}

export function sanitizeLayoutDocument(doc: LayoutDocument | null | undefined): LayoutDocument | null {
  if (!doc || typeof doc !== 'object') return null;
  const rawRows = Array.isArray(doc.rows) ? doc.rows : [];
  const rows: LayoutRow[] = [];

  for (const r of rawRows) {
    if (!r || typeof r !== 'object') continue;
    const rawSlots = Array.isArray(r.slots) ? r.slots : [];
    const slots = rawSlots.map(sanitizeWidgetNode).filter((s): s is WidgetNode => s !== null);
    if (slots.length === 0) continue;
    const layout: RowLayoutKind = VALID_ROW_LAYOUTS.has(r.layout) ? r.layout : 'full';
    rows.push({
      id: String(r.id || `row-${rows.length + 1}`).slice(0, 64),
      layout: slots.length === 1 ? 'full' : layout,
      slots: slots.slice(0, 2),
    });
  }

  const typo = doc.typography ?? DEFAULT_TYPOGRAPHY;
  const anim = doc.animation ?? {
    enabled: true,
    speed: 'normal',
    borderEffect: 'gradient-shimmer',
    textEffect: 'soft-reveal',
    backgroundEffect: 'aurora-orbs',
  };

  return {
    ...doc,
    id: String(doc.id || 'doc-custom').slice(0, 80),
    name: String(doc.name || 'Custom README').slice(0, 100),
    templateId: String(doc.templateId || 'bento-obsidian-prism').slice(0, 80),
    surfaceMode: doc.surfaceMode === 'light' ? 'light' : 'dark',
    exportDualTheme: Boolean(doc.exportDualTheme),
    emailVisibility:
      doc.emailVisibility === 'show' || doc.emailVisibility === 'hide'
        ? doc.emailVisibility
        : 'contact-link',
    alignment: doc.alignment === 'center' ? 'center' : 'left',
    palette: sanitizePalette(doc.palette, DEFAULT_SAFE_PALETTE),
    typography: {
      ...DEFAULT_TYPOGRAPHY,
      ...typo,
      fontScale: clampNumber(typo.fontScale, 0.85, 1.25, DEFAULT_TYPOGRAPHY.fontScale),
      lineHeight: clampNumber(typo.lineHeight, 1.2, 2.0, DEFAULT_TYPOGRAPHY.lineHeight),
      letterSpacing: clampNumber(typo.letterSpacing, -0.5, 3.0, DEFAULT_TYPOGRAPHY.letterSpacing),
      wordSpacing: clampNumber(typo.wordSpacing, 0, 6.0, DEFAULT_TYPOGRAPHY.wordSpacing),
      sectionGap: Math.round(clampNumber(typo.sectionGap, 8, 36, DEFAULT_TYPOGRAPHY.sectionGap)),
      cardRadius: Math.round(clampNumber(typo.cardRadius, 0, 28, DEFAULT_TYPOGRAPHY.cardRadius)),
    },
    animation: {
      ...anim,
      enabled: Boolean(anim.enabled),
      borderWidth: clampNumber(anim.borderWidth, 1, 6, 1.8),
      borderRadius: Math.round(clampNumber(anim.borderRadius, 0, 28, typo.cardRadius ?? 12)),
    },
    rows,
  };
}

export function sanitizeProfilePatch(
  patch: Partial<ProfileData> | null | undefined
): Partial<ProfileData> | null {
  if (!patch || typeof patch !== 'object') return null;
  const clean: Partial<ProfileData> = { ...patch };

  if (typeof clean.portfolio === 'string') {
    clean.portfolio = clean.portfolio.trim() ? sanitizeHref(clean.portfolio, { allowMailto: false }) : '';
  }
  if (typeof clean.linkedin === 'string') {
    clean.linkedin = clean.linkedin.trim() ? sanitizeHref(clean.linkedin, { allowMailto: false }) : '';
  }
  if (typeof clean.twitter === 'string') {
    clean.twitter = clean.twitter.trim() ? sanitizeHref(clean.twitter, { allowMailto: false }) : '';
  }
  if (Array.isArray(clean.projects)) {
    clean.projects = clean.projects.slice(0, 12).map((p) => ({
      ...p,
      url: typeof p.url === 'string' && p.url.trim() ? sanitizeHref(p.url, { allowMailto: false }) : '',
      demoUrl:
        typeof p.demoUrl === 'string' && p.demoUrl.trim()
          ? sanitizeHref(p.demoUrl, { allowMailto: false })
          : '',
    }));
  }
  if (Array.isArray(clean.publications)) {
    clean.publications = clean.publications.slice(0, 12).map((item) => ({
      ...item,
      kind: item.kind === 'award' ? 'award' : 'publication',
      url: typeof item.url === 'string' && item.url.trim() ? sanitizeHref(item.url, { allowMailto: false }) : '',
    }));
  }
  if (Array.isArray(clean.openSourceContributions)) {
    clean.openSourceContributions = clean.openSourceContributions.slice(0, 12).map((item) => ({
      ...item,
      kind: item.kind === 'issue' ? 'issue' : 'pr',
      state: item.state === 'open' || item.state === 'closed' ? item.state : 'merged',
      url: typeof item.url === 'string' && item.url.trim() ? sanitizeHref(item.url, { allowMailto: false }) : '',
    }));
  }
  if (Array.isArray(clean.certifications)) {
    clean.certifications = clean.certifications.slice(0, 12).map((item) => ({
      ...item,
      url: typeof item.url === 'string' && item.url.trim() ? sanitizeHref(item.url, { allowMailto: false }) : '',
    }));
  }
  if (clean.services && typeof clean.services === 'object') {
    const svc = clean.services;
    clean.services = {
      headline: String(svc.headline || '').slice(0, 100),
      availability: String(svc.availability || '').slice(0, 64),
      offerings: Array.isArray(svc.offerings)
        ? svc.offerings.map((o) => String(o || '').trim()).filter(Boolean).slice(0, 8)
        : [],
      ctaLabel: String(svc.ctaLabel || '').slice(0, 32),
      ctaUrl: typeof svc.ctaUrl === 'string' && svc.ctaUrl.trim() ? sanitizeHref(svc.ctaUrl, { allowMailto: true }) : '',
    };
  }
  return clean;
}

export function migrateStudioState(raw: unknown): StudioSessionState {
  if (!raw || typeof raw !== 'object') return createEmptyStudioState();
  const parsed = raw as Partial<StudioSessionState> & { version?: number };
  if (parsed.version !== 2 && parsed.version !== 1) {
    return createEmptyStudioState();
  }

  return {
    ...createEmptyStudioState(),
    ...parsed,
    version: 2,
    githubPatch: sanitizeProfilePatch(parsed.githubPatch),
    cvPatch: sanitizeProfilePatch(parsed.cvPatch),
    manualPatch: sanitizeProfilePatch(parsed.manualPatch) ?? {},
    cvToggles: {
      ...DEFAULT_CV_TOGGLES,
      ...(parsed.cvToggles || {}),
    },
    baseDocument: sanitizeLayoutDocument(parsed.baseDocument),
    activeDocument: sanitizeLayoutDocument(parsed.activeDocument),
    autoRefresh: sanitizeAutoRefreshConfig(parsed.autoRefresh),
    favoriteTemplateIds: Array.isArray(parsed.favoriteTemplateIds)
      ? Array.from(
          new Set(
            parsed.favoriteTemplateIds
              .filter((id): id is string => typeof id === 'string' && id.trim().length > 0)
              .map((id) => id.trim())
          )
        ).slice(0, 40)
      : [],
  };
}

export function loadStudioState(): StudioSessionState {
  if (typeof window === 'undefined') return createEmptyStudioState();
  try {
    const raw = window.localStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) return createEmptyStudioState();
    return migrateStudioState(JSON.parse(raw));
  } catch {
    return createEmptyStudioState();
  }
}

let lastStorageError: string | null = null;

export function getLastStorageError(): string | null {
  return lastStorageError;
}

export function saveStudioState(state: StudioSessionState): boolean {
  if (typeof window === 'undefined') return true;
  try {
    const payload: StudioSessionState = {
      ...state,
      version: 2,
      updatedAt: Date.now(),
    };
    window.localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(payload));
    lastStorageError = null;
    return true;
  } catch (err) {
    const isQuota = err instanceof DOMException && err.name === 'QuotaExceededError';
    lastStorageError = isQuota
      ? 'Browser storage is full — delete old drafts or clear session data to save changes.'
      : 'Unable to persist workspace in this browser mode.';
    return false;
  }
}

export function clearStudioSessionData(): StudioSessionState {
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.removeItem(SESSION_STORAGE_KEY);
    } catch {
      // Ignore storage restrictions
    }
  }
  lastStorageError = null;
  return createEmptyStudioState();
}

export function subscribeStudioState(
  listener: (next: StudioSessionState) => void
): () => void {
  if (typeof window === 'undefined') return () => {};
  const onStorage = (e: StorageEvent) => {
    if (e.key !== SESSION_STORAGE_KEY) return;
    listener(loadStudioState());
  };
  window.addEventListener('storage', onStorage);
  return () => window.removeEventListener('storage', onStorage);
}

export function updateStudioState(
  updater: (prev: StudioSessionState) => StudioSessionState
): StudioSessionState {
  const next = updater(loadStudioState());
  saveStudioState(next);
  return next;
}

export function toggleFavoriteTemplate(templateId: string): StudioSessionState {
  const cleanId = templateId.trim();
  return updateStudioState((prev) => {
    const existing = prev.favoriteTemplateIds ?? [];
    const hasIt = existing.includes(cleanId);
    const nextIds = hasIt
      ? existing.filter((id) => id !== cleanId)
      : [cleanId, ...existing].slice(0, 40);
    return {
      ...prev,
      favoriteTemplateIds: nextIds,
    };
  });
}

export function hasUserImportedData(state: StudioSessionState): boolean {
  return Boolean(
    state.githubPatch ||
      state.cvPatch ||
      Object.keys(state.manualPatch || {}).length > 0
  );
}

/* ============================================================================
   SMART PROFILE MERGE & COMPARISON ENGINE (GITHUB ONLY vs. GITHUB + CV)
   ============================================================================ */

function mergeUniqueSkills(primary: string[], extra: string[]): string[] {
  const seen = new Map<string, string>();
  for (const s of [...primary, ...extra]) {
    const clean = s.trim();
    if (!clean) continue;
    const key = clean.toLowerCase();
    if (!seen.has(key)) seen.set(key, clean);
  }
  return [...seen.values()].slice(0, 24);
}

function mergeUniqueProjects(primary: ProjectItem[], extra: ProjectItem[]): ProjectItem[] {
  const seen = new Set<string>();
  const out: ProjectItem[] = [];
  for (const item of [...primary, ...extra]) {
    const key = (item.name || '').trim().toLowerCase();
    if (!key || seen.has(key)) continue;
    seen.add(key);
    out.push(item);
  }
  return out.slice(0, 6);
}

function mergeUniqueJourney(primary: JourneyItem[], extra: JourneyItem[]): JourneyItem[] {
  const seen = new Set<string>();
  const out: JourneyItem[] = [];
  for (const item of [...primary, ...extra]) {
    const key = `${item.title || ''}::${item.organization || ''}`.trim().toLowerCase();
    if (!key || key === '::' || seen.has(key)) continue;
    seen.add(key);
    out.push(item);
  }
  return out.slice(0, 6);
}

function mergeUniquePublications(
  primary: PublicationItem[],
  extra: PublicationItem[]
): PublicationItem[] {
  const seen = new Set<string>();
  const out: PublicationItem[] = [];
  for (const item of [...primary, ...extra]) {
    const key = `${item.title || ''}::${item.venue || ''}`.trim().toLowerCase();
    if (!key || key === '::' || seen.has(key)) continue;
    seen.add(key);
    out.push(item);
  }
  return out.slice(0, 8);
}

function mergeUniqueCertifications(
  primary: CertificationItem[],
  extra: CertificationItem[]
): CertificationItem[] {
  const seen = new Set<string>();
  const out: CertificationItem[] = [];
  for (const item of [...primary, ...extra]) {
    const key = `${item.name || ''}::${item.issuer || ''}`.trim().toLowerCase();
    if (!key || key === '::' || seen.has(key)) continue;
    seen.add(key);
    out.push(item);
  }
  return out.slice(0, 8);
}

function mergeUniqueOpenSource(
  primary: OpenSourceContributionItem[],
  extra: OpenSourceContributionItem[]
): OpenSourceContributionItem[] {
  const seen = new Set<string>();
  const out: OpenSourceContributionItem[] = [];
  for (const item of [...primary, ...extra]) {
    const key = `${item.repo || ''}::${item.title || ''}`.trim().toLowerCase();
    if (!key || key === '::' || seen.has(key)) continue;
    seen.add(key);
    out.push(item);
  }
  return out.slice(0, 8);
}

function applyCvWithToggles(
  base: ProfileData,
  cv: Partial<ProfileData>,
  toggles: CvMergeToggles
): ProfileData {
  const next: ProfileData = { ...base };

  // Basic identity fill only if missing on base
  if (!next.name.trim() && cv.name?.trim()) next.name = cv.name.trim();
  if (!next.username.trim() && cv.username?.trim()) next.username = cv.username.trim();

  if (toggles.headline) {
    if (cv.roleCustom?.trim()) {
      next.rolePreset = cv.rolePreset || 'Other';
      next.roleCustom = cv.roleCustom.trim();
    } else if (cv.rolePreset?.trim()) {
      next.rolePreset = cv.rolePreset.trim();
    }
    if (cv.statusCustom?.trim()) {
      next.statusPreset = cv.statusPreset || 'Other';
      next.statusCustom = cv.statusCustom.trim();
    } else if (cv.statusPreset?.trim()) {
      next.statusPreset = cv.statusPreset.trim();
    }
    if (cv.focusArea?.trim()) {
      next.focusArea = cv.focusArea.trim();
    }
  }

  if (toggles.education) {
    if (cv.educationCustom?.trim()) {
      next.educationPreset = cv.educationPreset || 'Other';
      next.educationCustom = cv.educationCustom.trim();
    } else if (cv.educationPreset?.trim()) {
      next.educationPreset = cv.educationPreset.trim();
    }
  }

  if (toggles.bio && cv.bio?.trim()) {
    next.bio = cv.bio.trim();
  }

  if (toggles.contact) {
    if (cv.email?.trim() && !next.email.trim()) next.email = cv.email.trim();
    if (cv.linkedin?.trim() && !next.linkedin.trim()) next.linkedin = cv.linkedin.trim();
    if (cv.portfolio?.trim() && !next.portfolio.trim()) next.portfolio = cv.portfolio.trim();
    if (cv.twitter?.trim() && !next.twitter.trim()) next.twitter = cv.twitter.trim();
    if (cv.location?.trim() && !next.location.trim()) next.location = cv.location.trim();
  }

  if (toggles.skills && Array.isArray(cv.skills) && cv.skills.length > 0) {
    next.skills = mergeUniqueSkills(next.skills, cv.skills);
  }

  if (toggles.projects && Array.isArray(cv.projects) && cv.projects.length > 0) {
    // Prefer CV curated projects first so they aren't pushed past maxItems by GitHub repos
    next.projects = mergeUniqueProjects(cv.projects, next.projects);
  }

  if (toggles.journey && Array.isArray(cv.journey) && cv.journey.length > 0) {
    // CV usually holds richer experience & education than GitHub's single `company` field
    next.journey = mergeUniqueJourney(cv.journey, next.journey);
  }

  if (
    (toggles.publications ?? true) &&
    Array.isArray(cv.publications) &&
    cv.publications.length > 0
  ) {
    next.publications = mergeUniquePublications(cv.publications, next.publications ?? []);
  }

  if (
    (toggles.certifications ?? true) &&
    Array.isArray(cv.certifications) &&
    cv.certifications.length > 0
  ) {
    next.certifications = mergeUniqueCertifications(
      cv.certifications,
      next.certifications ?? []
    );
  }

  if (Array.isArray(cv.openSourceContributions) && cv.openSourceContributions.length > 0) {
    next.openSourceContributions = mergeUniqueOpenSource(
      next.openSourceContributions ?? [],
      cv.openSourceContributions
    );
  }

  return next;
}

export type ProfileResolveMode = 'combined' | 'github-only' | 'cv-only';

/**
 * Resolves the active ProfileData for preview, export, or side-by-side comparison.
 * Falls back to a rich showcase profile only when the user has not imported GitHub or CV yet.
 */
export function resolveStudioProfile(
  state: StudioSessionState,
  mode: ProfileResolveMode = 'combined',
  fallbackToShowcase = true
): ProfileData {
  if (!hasUserImportedData(state)) {
    return deepClone(fallbackToShowcase ? KRISHNA_SHOWCASE_PROFILE : DEFAULT_PROFILE);
  }

  const base: ProfileData = {
    ...deepClone(DEFAULT_PROFILE),
    skills: [],
    projects: [],
    journey: [],
  };

  if (mode === 'github-only') {
    return {
      ...base,
      ...(state.githubPatch ? deepClone(state.githubPatch) : {}),
    };
  }

  if (mode === 'cv-only') {
    return state.cvPatch
      ? applyCvWithToggles(base, state.cvPatch, DEFAULT_CV_TOGGLES)
      : base;
  }

  // 'combined': GitHub snapshot -> toggled CV enrichments -> manual Studio edits
  let merged: ProfileData = {
    ...base,
    ...(state.githubPatch ? deepClone(state.githubPatch) : {}),
  };

  if (state.cvPatch) {
    merged = applyCvWithToggles(merged, state.cvPatch, state.cvToggles);
  }

  if (state.manualPatch && Object.keys(state.manualPatch).length > 0) {
    merged = {
      ...merged,
      ...deepClone(state.manualPatch),
    };
  }

  return merged;
}

/**
 * Summarizes exactly what CV data enriches the GitHub snapshot so the UI can show clear badges.
 */
export function summarizeCvAdditions(
  githubPatch: Partial<ProfileData> | null,
  cvPatch: Partial<ProfileData> | null
): CvAdditionSummary {
  if (!cvPatch) {
    return {
      hasCv: false,
      addedSkillCount: 0,
      addedProjectCount: 0,
      addedJourneyCount: 0,
      addedEducation: false,
      addedBio: false,
      addedHeadline: false,
      addedContactCount: 0,
      badges: [],
    };
  }

  const ghSkills = new Set((githubPatch?.skills ?? []).map((s) => s.trim().toLowerCase()));
  const addedSkillCount = (cvPatch.skills ?? []).filter(
    (s) => s.trim() && !ghSkills.has(s.trim().toLowerCase())
  ).length;

  const ghProjects = new Set((githubPatch?.projects ?? []).map((p) => p.name.trim().toLowerCase()));
  const addedProjectCount = (cvPatch.projects ?? []).filter(
    (p) => p.name.trim() && !ghProjects.has(p.name.trim().toLowerCase())
  ).length;

  const ghJourney = new Set(
    (githubPatch?.journey ?? []).map((j) =>
      `${j.title}::${j.organization}`.trim().toLowerCase()
    )
  );
  const addedJourneyCount = (cvPatch.journey ?? []).filter((j) => {
    const key = `${j.title}::${j.organization}`.trim().toLowerCase();
    return key !== '::' && !ghJourney.has(key);
  }).length;

  const addedEducation = Boolean(
    cvPatch.educationCustom?.trim() || cvPatch.educationPreset?.trim()
  );
  const addedBio = Boolean(cvPatch.bio?.trim());
  const addedHeadline = Boolean(
    cvPatch.roleCustom?.trim() || cvPatch.rolePreset?.trim()
  );

  let addedContactCount = 0;
  if (cvPatch.email?.trim() && !githubPatch?.email?.trim()) addedContactCount += 1;
  if (cvPatch.linkedin?.trim() && !githubPatch?.linkedin?.trim()) addedContactCount += 1;
  if (cvPatch.portfolio?.trim() && !githubPatch?.portfolio?.trim()) addedContactCount += 1;
  if (cvPatch.twitter?.trim() && !githubPatch?.twitter?.trim()) addedContactCount += 1;

  const badges: string[] = [];
  if (addedSkillCount > 0) badges.push(`+${addedSkillCount} skills`);
  if (addedJourneyCount > 0) badges.push(`+${addedJourneyCount} experience`);
  if (addedProjectCount > 0) badges.push(`+${addedProjectCount} projects`);
  const addedPubCount = (cvPatch.publications ?? []).length;
  const addedCertCount = (cvPatch.certifications ?? []).length;
  if (addedPubCount > 0) badges.push(`+${addedPubCount} publications`);
  if (addedCertCount > 0) badges.push(`+${addedCertCount} certifications`);
  if (addedEducation) badges.push('education');
  if (addedHeadline) badges.push('headline');
  if (addedBio) badges.push('bio');
  if (addedContactCount > 0) badges.push(`+${addedContactCount} links`);

  return {
    hasCv: true,
    addedSkillCount,
    addedProjectCount,
    addedJourneyCount,
    addedEducation,
    addedBio,
    addedHeadline,
    addedContactCount,
    badges,
  };
}

/**
 * Checks whether the user has customized the LayoutDocument relative to the base template.
 */
export function hasLayoutCustomizations(state: StudioSessionState): boolean {
  if (!state.baseDocument || !state.activeDocument) return false;
  return JSON.stringify(state.baseDocument) !== JSON.stringify(state.activeDocument);
}

/* ============================================================================
   SAVED DRAFTS & PORTABLE .readmeprism.json EXPORT / IMPORT
   ============================================================================ */

export function listSavedDrafts(): SavedStudioDraft[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(DRAFTS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as SavedStudioDraft[];
    return Array.isArray(parsed)
      ? parsed.sort((a, b) => b.savedAt - a.savedAt)
      : [];
  } catch {
    return [];
  }
}

export function saveNamedDraft(name: string, state: StudioSessionState): SavedStudioDraft {
  const cleanName = name.trim() || `Draft ${new Date().toLocaleDateString()}`;
  const draft: SavedStudioDraft = {
    id: `draft-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    name: cleanName,
    savedAt: Date.now(),
    templateId: state.selectedTemplateId,
    username: state.githubPatch?.username || state.cvPatch?.username || 'profile',
    state: deepClone(state),
  };

  if (typeof window !== 'undefined') {
    try {
      const existing = listSavedDrafts().filter((d) => d.id !== draft.id);
      const next = [draft, ...existing].slice(0, MAX_SAVED_DRAFTS);
      window.localStorage.setItem(DRAFTS_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore quota errors
    }
  }
  return draft;
}

export function deleteSavedDraft(id: string): SavedStudioDraft[] {
  const next = listSavedDrafts().filter((d) => d.id !== id);
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(DRAFTS_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore quota errors
    }
  }
  return next;
}

export function exportStudioConfigJson(state: StudioSessionState): void {
  if (typeof window === 'undefined') return;
  const user = (state.githubPatch?.username || state.cvPatch?.username || 'readmeprism')
    .replace(/[^a-zA-Z0-9_-]/g, '')
    .toLowerCase();
  const blob = new Blob([JSON.stringify(state, null, 2)], {
    type: 'application/json',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${user}.readmeprism.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1200);
}

export function parseImportedStudioConfig(rawJson: string): StudioSessionState {
  const parsed = JSON.parse(rawJson) as Partial<StudioSessionState> | null;
  if (!parsed || (parsed.version !== 2 && parsed.version !== 1)) {
    throw new Error('Invalid .readmeprism.json file. Please choose a config exported from ReadmePrism.');
  }
  return {
    ...migrateStudioState(parsed),
    updatedAt: Date.now(),
  };
}
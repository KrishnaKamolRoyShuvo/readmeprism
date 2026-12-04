import {
  DEFAULT_PROFILE,
  KRISHNA_SHOWCASE_PROFILE,
  type JourneyItem,
  type ProfileData,
  type ProjectItem,
} from './types';
import type { LayoutDocument } from './layoutTypes';

export interface CvMergeToggles {
  bio: boolean;
  headline: boolean;
  education: boolean;
  skills: boolean;
  projects: boolean;
  journey: boolean;
  contact: boolean;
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
};

/**
 * Builds a base-aware URL that respects Astro's `base: '/readmeprism'` and `trailingSlash: 'always'`.
 */
export function studioUrl(path: string, query?: Record<string, string | undefined>): string {
  const rawBase = (import.meta.env.BASE_URL || '/').replace(/\/+$/, '');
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
    updatedAt: Date.now(),
  };
}

export function loadStudioState(): StudioSessionState {
  if (typeof window === 'undefined') return createEmptyStudioState();
  try {
    const raw = window.localStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) return createEmptyStudioState();
    const parsed = JSON.parse(raw) as Partial<StudioSessionState>;
    if (!parsed || parsed.version !== 2) return createEmptyStudioState();
    return {
      ...createEmptyStudioState(),
      ...parsed,
      cvToggles: {
        ...DEFAULT_CV_TOGGLES,
        ...(parsed.cvToggles || {}),
      },
      manualPatch: parsed.manualPatch || {},
    };
  } catch {
    return createEmptyStudioState();
  }
}

export function saveStudioState(state: StudioSessionState): void {
  if (typeof window === 'undefined') return;
  try {
    const payload: StudioSessionState = {
      ...state,
      version: 2,
      updatedAt: Date.now(),
    };
    window.localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage quota or private-mode errors
  }
}

export function updateStudioState(
  updater: (prev: StudioSessionState) => StudioSessionState
): StudioSessionState {
  const next = updater(loadStudioState());
  saveStudioState(next);
  return next;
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

function applyCvWithToggles(
  base: ProfileData,
  cv: Partial<ProfileData>,
  toggles: CvMergeToggles
): ProfileData {
  const next: ProfileData = { ...base };

  // Basic identity fill only if missing on base
  if (!next.name.trim() && cv.name?.trim()) next.name = cv.name.trim();
  if (!next.username.trim() && cv.username?.trim()) next.username = cv.username.trim();
  if (!next.location.trim() && cv.location?.trim()) next.location = cv.location.trim();

  if (toggles.headline) {
    if (cv.roleCustom?.trim()) {
      next.rolePreset = cv.rolePreset || 'Other';
      next.roleCustom = cv.roleCustom.trim();
    }
    if (cv.statusCustom?.trim()) {
      next.statusPreset = cv.statusPreset || 'Other';
      next.statusCustom = cv.statusCustom.trim();
    }
    if (cv.focusArea?.trim()) {
      next.focusArea = cv.focusArea.trim();
    }
  }

  if (toggles.education && cv.educationCustom?.trim()) {
    next.educationPreset = cv.educationPreset || 'Other';
    next.educationCustom = cv.educationCustom.trim();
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
    // Prefer CV curated projects blended cleanly with GitHub top repos
    next.projects = mergeUniqueProjects(next.projects, cv.projects);
  }

  if (toggles.journey && Array.isArray(cv.journey) && cv.journey.length > 0) {
    // CV usually holds richer experience & education than GitHub's single `company` field
    next.journey = mergeUniqueJourney(cv.journey, next.journey);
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
    const cvApplied = state.cvPatch
      ? applyCvWithToggles(base, state.cvPatch, DEFAULT_CV_TOGGLES)
      : base;
    return {
      ...cvApplied,
      ...deepClone(state.manualPatch || {}),
    };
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

  const addedEducation = Boolean(cvPatch.educationCustom?.trim());
  const addedBio = Boolean(cvPatch.bio?.trim());
  const addedHeadline = Boolean(cvPatch.roleCustom?.trim());

  let addedContactCount = 0;
  if (cvPatch.email?.trim() && !githubPatch?.email?.trim()) addedContactCount += 1;
  if (cvPatch.linkedin?.trim() && !githubPatch?.linkedin?.trim()) addedContactCount += 1;
  if (cvPatch.portfolio?.trim() && !githubPatch?.portfolio?.trim()) addedContactCount += 1;
  if (cvPatch.twitter?.trim() && !githubPatch?.twitter?.trim()) addedContactCount += 1;

  const badges: string[] = [];
  if (addedSkillCount > 0) badges.push(`+${addedSkillCount} skills`);
  if (addedJourneyCount > 0) badges.push(`+${addedJourneyCount} experience`);
  if (addedProjectCount > 0) badges.push(`+${addedProjectCount} projects`);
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
  const parsed = JSON.parse(rawJson) as Partial<StudioSessionState>;
  if (!parsed || parsed.version !== 2) {
    throw new Error('Invalid .readmeprism.json file. Please choose a config exported from ReadmePrism.');
  }
  return {
    ...createEmptyStudioState(),
    ...parsed,
    cvToggles: {
      ...DEFAULT_CV_TOGGLES,
      ...(parsed.cvToggles || {}),
    },
    manualPatch: parsed.manualPatch || {},
    updatedAt: Date.now(),
  };
}
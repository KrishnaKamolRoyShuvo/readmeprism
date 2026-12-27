import type {
  LanguageStatItem,
  OpenSourceContributionItem,
  ProfileData,
  ProjectItem,
} from './types';
import type {
  GitHubContributionStats,
  LanguageBreakdownItem,
} from './layoutTypes';

interface GitHubUserResponse {
  login: string;
  name: string | null;
  avatar_url: string;
  bio: string | null;
  location: string | null;
  blog: string | null;
  email: string | null;
  twitter_username: string | null;
  public_repos: number;
  followers: number;
  company: string | null;
}

interface GitHubRepoResponse {
  id: number;
  name: string;
  description: string | null;
  html_url: string;
  homepage: string | null;
  language: string | null;
  stargazers_count: number;
  fork: boolean;
  topics?: string[];
  updated_at: string;
}

export interface GitHubImportResult {
  patch: Partial<ProfileData>;
  repoCount: number;
  languageCount: number;
}

export interface GitHubUserSuggestion {
  login: string;
  avatarUrl: string;
  type: string;
}

export interface GitHubRepoSuggestion {
  id: number;
  name: string;
  ownerLogin: string;
  ownerAvatar: string;
  description: string;
  stars: number;
  language: string;
}

export interface SearchSuggestionsResult {
  users: GitHubUserSuggestion[];
  repos: GitHubRepoSuggestion[];
  errorKind?: 'offline' | 'rate-limit';
}

class GitHubUserFacingError extends Error {}

const DEFAULT_WORKER_ORIGIN = 'https://readmeprism-ai.kk-roy-shuvo.workers.dev';
const PROFILE_STORAGE_PREFIX = 'readmeprism:gh:profile:v3:';
const PROFILE_CACHE_TTL_MS = 20 * 60 * 1000; // 20 minutes
const DEGRADED_CACHE_TTL_MS = 60 * 1000; // 60 seconds when GraphQL telemetry was unavailable
const MAX_CACHED_PROFILES = 8;
const SEARCH_CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes
const MAX_SEARCH_CACHE_ENTRIES = 60;
const FETCH_TIMEOUT_MS = 10000;

const searchCache = new Map<string, { expiresAt: number; data: SearchSuggestionsResult }>();

function setSearchCacheEntry(key: string, data: SearchSuggestionsResult): void {
  if (searchCache.size >= MAX_SEARCH_CACHE_ENTRIES) {
    const oldestKey = searchCache.keys().next().value;
    if (oldestKey !== undefined) searchCache.delete(oldestKey);
  }
  searchCache.set(key, { expiresAt: Date.now() + SEARCH_CACHE_TTL_MS, data });
}

async function fetchWithTimeout(
  url: string,
  init: RequestInit = {},
  timeoutMs = FETCH_TIMEOUT_MS
): Promise<Response> {
  const controller = new AbortController();
  const externalSignal = init.signal;
  const onExternalAbort = () => controller.abort();

  if (externalSignal) {
    if (externalSignal.aborted) {
      controller.abort();
    } else {
      externalSignal.addEventListener('abort', onExternalAbort, { once: true });
    }
  }

  const timer = globalThis.setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    globalThis.clearTimeout(timer);
    if (externalSignal) {
      externalSignal.removeEventListener('abort', onExternalAbort);
    }
  }
}

function getWorkerOrigin(): string {
  const fromEnv = (import.meta.env.PUBLIC_AI_WORKER_URL as string | undefined)?.trim();
  const base = fromEnv || DEFAULT_WORKER_ORIGIN;
  return base.replace(/\/+$/, '');
}

export function cleanGitHubUsername(raw: string): string {
  return raw
    .trim()
    .replace(/^https?:\/\/(www\.)?github\.com\//i, '')
    .replace(/^@/, '')
    .split('/')[0]
    .replace(/[^a-zA-Z0-9-]/g, '');
}

export type GitHubUsernameValidation =
  | { ok: true; username: string }
  | { ok: false; title: string; message: string };

const GITHUB_USERNAME_RE = /^[a-zA-Z0-9](?:[a-zA-Z0-9]|-(?=[a-zA-Z0-9])){0,38}$/;

/**
 * Validates a GitHub username or profile URL locally before making any network request.
 */
export function validateGitHubUsernameInput(raw: string): GitHubUsernameValidation {
  const trimmed = String(raw ?? '').trim();
  if (!trimmed) {
    return {
      ok: false,
      title: 'Enter a GitHub username',
      message: 'Type a GitHub username like octocat or paste a github.com/username link.',
    };
  }

  const candidate = trimmed
    .replace(/^https?:\/\/(www\.)?github\.com\//i, '')
    .replace(/^@/, '')
    .split(/[/?#]/)[0]
    .trim();

  if (!candidate) {
    return {
      ok: false,
      title: 'Enter a GitHub username',
      message: 'Type a GitHub username like octocat or paste a github.com/username link.',
    };
  }

  if (/\s/.test(candidate)) {
    return {
      ok: false,
      title: 'Usernames cannot contain spaces',
      message: 'GitHub usernames use 1 to 39 letters, digits, or single hyphens — no spaces.',
    };
  }

  if (candidate.length > 39) {
    return {
      ok: false,
      title: 'Username is too long',
      message: 'GitHub usernames can be at most 39 characters long.',
    };
  }

  if (!GITHUB_USERNAME_RE.test(candidate)) {
    return {
      ok: false,
      title: 'Invalid GitHub username',
      message:
        'Use 1 to 39 English letters, digits, or single hyphens (cannot start or end with a hyphen).',
    };
  }

  return { ok: true, username: candidate };
}

function normalizeUrl(raw: string | null): string {
  if (!raw || !raw.trim()) return '';
  const cleaned = raw.trim();
  if (/^https?:\/\//i.test(cleaned)) return cleaned;
  return `https://${cleaned}`;
}

function cleanLocation(raw: string | null): string {
  if (!raw) return '';
  return raw
    .trim()
    .replace(/\.+$/, '')
    .replace(/,\s*/g, ', ')
    .replace(/\s+/g, ' ');
}

function humanizeRepoName(name: string): string {
  return name
    .replace(/[-_]+/g, ' ')
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/\s+/g, ' ')
    .trim();
}

function formatRateLimitMessage(resetEpochSec: number | null): string {
  if (resetEpochSec && Number.isFinite(resetEpochSec)) {
    const minsLeft = Math.max(1, Math.ceil((resetEpochSec * 1000 - Date.now()) / 60000));
    return `GitHub API rate limit reached — resets in ~${minsLeft} min. You can still upload your CV locally.`;
  }
  return 'GitHub API rate limit reached. Try again in a few minutes or upload your CV locally.';
}

function readCachedProfile(username: string): GitHubImportResult | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(`${PROFILE_STORAGE_PREFIX}${username.toLowerCase()}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { expiresAt: number; data: GitHubImportResult };
    if (!parsed || Date.now() > parsed.expiresAt) {
      window.localStorage.removeItem(`${PROFILE_STORAGE_PREFIX}${username.toLowerCase()}`);
      return null;
    }
    return parsed.data;
  } catch {
    return null;
  }
}

function writeCachedProfile(
  username: string,
  data: GitHubImportResult,
  ttlMs = PROFILE_CACHE_TTL_MS
): void {
  if (typeof window === 'undefined') return;
  try {
    const now = Date.now();
    const entries: Array<{ key: string; expiresAt: number }> = [];
    for (let i = 0; i < window.localStorage.length; i += 1) {
      const k = window.localStorage.key(i);
      if (!k || !k.startsWith(PROFILE_STORAGE_PREFIX)) continue;
      try {
        const parsed = JSON.parse(window.localStorage.getItem(k) || '') as {
          expiresAt?: number;
        };
        const exp = Number(parsed?.expiresAt ?? 0);
        if (!exp || now > exp) {
          window.localStorage.removeItem(k);
        } else {
          entries.push({ key: k, expiresAt: exp });
        }
      } catch {
        window.localStorage.removeItem(k);
      }
    }

    if (entries.length >= MAX_CACHED_PROFILES) {
      entries.sort((a, b) => a.expiresAt - b.expiresAt);
      const excess = entries.length - MAX_CACHED_PROFILES + 1;
      for (let i = 0; i < excess; i += 1) {
        window.localStorage.removeItem(entries[i].key);
      }
    }

    window.localStorage.setItem(
      `${PROFILE_STORAGE_PREFIX}${username.toLowerCase()}`,
      JSON.stringify({ expiresAt: now + ttlMs, data })
    );
  } catch {
    // Ignore storage quota / private-mode errors
  }
}

const TOPIC_TECH_ALIASES: Record<string, string> = {
  react: 'React',
  reactjs: 'React',
  'react-js': 'React',
  nextjs: 'Next.js',
  'next-js': 'Next.js',
  typescript: 'TypeScript',
  javascript: 'JavaScript',
  nodejs: 'Node.js',
  'node-js': 'Node.js',
  node: 'Node.js',
  express: 'Express',
  expressjs: 'Express',
  mongodb: 'MongoDB',
  mongoose: 'MongoDB',
  postgresql: 'PostgreSQL',
  postgres: 'PostgreSQL',
  mysql: 'MySQL',
  sqlite: 'SQLite',
  mssql: 'SQL Server',
  sqlserver: 'SQL Server',
  redis: 'Redis',
  prisma: 'Prisma',
  supabase: 'Supabase',
  firebase: 'Firebase',
  dotnet: '.NET',
  csharp: 'C#',
  'asp-net': 'ASP.NET Core',
  aspnetcore: 'ASP.NET Core',
  'aspnet-core': 'ASP.NET Core',
  'entity-framework': 'Entity Framework',
  astro: 'Astro',
  tailwindcss: 'Tailwind CSS',
  tailwind: 'Tailwind CSS',
  bootstrap: 'Bootstrap',
  vue: 'Vue.js',
  vuejs: 'Vue.js',
  angular: 'Angular',
  svelte: 'Svelte',
  vite: 'Vite',
  flutter: 'Flutter',
  dart: 'Dart',
  android: 'Android',
  kotlin: 'Kotlin',
  swift: 'Swift',
  python: 'Python',
  django: 'Django',
  fastapi: 'FastAPI',
  flask: 'Flask',
  pytorch: 'PyTorch',
  tensorflow: 'TensorFlow',
  opencv: 'OpenCV',
  mediapipe: 'MediaPipe',
  'scikit-learn': 'Scikit-learn',
  pandas: 'Pandas',
  java: 'Java',
  springboot: 'Spring Boot',
  'spring-boot': 'Spring Boot',
  cpp: 'C++',
  cplusplus: 'C++',
  golang: 'Go',
  rust: 'Rust',
  php: 'PHP',
  laravel: 'Laravel',
  wordpress: 'WordPress',
  woocommerce: 'WooCommerce',
  elementor: 'Elementor',
  webflow: 'Webflow',
  docker: 'Docker',
  kubernetes: 'Kubernetes',
  aws: 'AWS',
  azure: 'Azure',
  cloudflare: 'Cloudflare',
  vercel: 'Vercel',
  linux: 'Linux',
  nginx: 'Nginx',
  graphql: 'GraphQL',
  git: 'Git',
  'github-actions': 'GitHub Actions',
  jest: 'Jest',
  selenium: 'Selenium',
  html: 'HTML',
  html5: 'HTML',
  css: 'CSS',
  css3: 'CSS',
};

const TEXT_TECH_MATCHERS: Array<{ name: string; pattern: RegExp }> = [
  { name: 'ASP.NET Core', pattern: /\basp\.?net(?:\s*core)?\b/i },
  { name: '.NET', pattern: /(?:^|[\s/,·(|])\.net\b/i },
  { name: 'C#', pattern: /(?:^|[\s/,·(|])c#(?=$|[\s/,·)|.])/i },
  { name: 'C++', pattern: /(?:^|[\s/,·(|])c\+\+(?=$|[\s/,·)|.])/i },
  { name: 'TypeScript', pattern: /\btypescript\b/i },
  { name: 'JavaScript', pattern: /\bjavascript\b/i },
  { name: 'React Native', pattern: /\breact[\s-]?native\b/i },
  { name: 'React', pattern: /\breact(?:\.?js)?\b/i },
  { name: 'Next.js', pattern: /\bnext\.?js\b/i },
  { name: 'Node.js', pattern: /\bnode\.?js\b/i },
  { name: 'Express', pattern: /\bexpress\.?js\b/i },
  { name: 'Astro', pattern: /\bastro\b/i },
  { name: 'Tailwind CSS', pattern: /\btailwind(?:\s*css)?\b/i },
  { name: 'Bootstrap', pattern: /\bbootstrap\b/i },
  { name: 'Vue.js', pattern: /\bvue\.?js\b/i },
  { name: 'Angular', pattern: /\bangular\b/i },
  { name: 'Svelte', pattern: /\bsvelte\b/i },
  { name: 'MongoDB', pattern: /\bmongodb\b/i },
  { name: 'PostgreSQL', pattern: /\bpostgres(?:ql)?\b/i },
  { name: 'MySQL', pattern: /\bmysql\b/i },
  { name: 'SQL Server', pattern: /\b(?:sql\s*server|mssql)\b/i },
  { name: 'Redis', pattern: /\bredis\b/i },
  { name: 'Supabase', pattern: /\bsupabase\b/i },
  { name: 'Firebase', pattern: /\bfirebase\b/i },
  { name: 'Prisma', pattern: /\bprisma\b/i },
  { name: 'Flutter', pattern: /\bflutter\b/i },
  { name: 'Android', pattern: /\bandroid\b/i },
  { name: 'Python', pattern: /\bpython\b/i },
  { name: 'Django', pattern: /\bdjango\b/i },
  { name: 'FastAPI', pattern: /\bfastapi\b/i },
  { name: 'Flask', pattern: /\bflask\b/i },
  { name: 'PyTorch', pattern: /\bpytorch\b/i },
  { name: 'TensorFlow', pattern: /\btensorflow\b/i },
  { name: 'OpenCV', pattern: /\bopencv\b/i },
  { name: 'MediaPipe', pattern: /\bmediapipe\b/i },
  { name: 'Spring Boot', pattern: /\bspring\s*boot\b/i },
  { name: 'Laravel', pattern: /\blaravel\b/i },
  { name: 'WordPress', pattern: /\bwordpress\b/i },
  { name: 'WooCommerce', pattern: /\bwoocommerce\b/i },
  { name: 'Docker', pattern: /\bdocker\b/i },
  { name: 'Kubernetes', pattern: /\bkubernetes\b/i },
  { name: 'Cloudflare', pattern: /\bcloudflare\b/i },
  { name: 'GraphQL', pattern: /\bgraphql\b/i },
  { name: 'Entity Framework', pattern: /\bentity\s*framework\b/i },
];

function extractRealTechFromGitHub(
  user: GitHubUserResponse,
  ownRepos: GitHubRepoResponse[]
): { skills: string[]; languageStats: LanguageStatItem[] } {
  const langCounts = new Map<string, number>();
  const skillScore = new Map<string, number>();

  const bumpSkill = (name: string, weight: number) => {
    const clean = name.trim();
    if (!clean) return;
    skillScore.set(clean, (skillScore.get(clean) || 0) + weight);
  };

  for (const repo of ownRepos) {
    if (repo.language) {
      langCounts.set(repo.language, (langCounts.get(repo.language) || 0) + 1);
      bumpSkill(repo.language, 4);
    }

    if (Array.isArray(repo.topics)) {
      for (const rawTopic of repo.topics) {
        const mapped = TOPIC_TECH_ALIASES[rawTopic.toLowerCase().trim()];
        if (mapped) bumpSkill(mapped, 3);
      }
    }

    const repoText = `${repo.name.replace(/[-_]+/g, ' ')} ${repo.description || ''}`;
    for (const matcher of TEXT_TECH_MATCHERS) {
      if (matcher.pattern.test(repoText)) {
        bumpSkill(matcher.name, 2);
      }
    }
  }

  if (user.bio) {
    for (const matcher of TEXT_TECH_MATCHERS) {
      if (matcher.pattern.test(user.bio)) {
        bumpSkill(matcher.name, 3);
      }
    }
    if (/\bmern\b/i.test(user.bio)) {
      bumpSkill('MongoDB', 2);
      bumpSkill('Express', 2);
      bumpSkill('React', 2);
      bumpSkill('Node.js', 2);
    }
  }

  const totalLangRepos = [...langCounts.values()].reduce((a, b) => a + b, 0);
  const languageStats: LanguageStatItem[] = [...langCounts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([name, count]) => ({
      name,
      count,
      percent:
        totalLangRepos > 0 ? Math.round((count / totalLangRepos) * 1000) / 10 : 0,
    }));

  const skills = [...skillScore.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([name]) => name)
    .slice(0, 18);

  return { skills, languageStats };
}

async function fetchExternalOpenSourceContributions(
  username: string
): Promise<OpenSourceContributionItem[]> {
  try {
    const q = `author:${username} type:pr is:merged -user:${username}`;
    const res = await fetchWithTimeout(
      `https://api.github.com/search/issues?q=${encodeURIComponent(q)}&sort=updated&per_page=5`,
      { headers: { Accept: 'application/vnd.github+json' } },
      3500
    );
    if (!res.ok) return [];
    const data = (await res.json()) as {
      items?: Array<{
        id: number;
        title: string;
        html_url: string;
        repository_url?: string;
        closed_at?: string;
        updated_at?: string;
      }>;
    };
    return (data.items ?? []).slice(0, 5).map((item) => {
      const repoMatch = (item.repository_url || '').match(/\/repos\/([^/]+\/[^/]+)$/);
      const repo = repoMatch?.[1] || 'open-source';
      const dateRaw = item.closed_at || item.updated_at || '';
      return {
        id: `gh-pr-${item.id}`,
        repo,
        title: (item.title || 'Merged pull request').trim(),
        kind: 'pr' as const,
        state: 'merged' as const,
        url: item.html_url || '',
        date: dateRaw ? dateRaw.slice(0, 10) : '',
      };
    });
  } catch {
    return [];
  }
}

function buildImportResult(
  user: GitHubUserResponse,
  repos: GitHubRepoResponse[],
  contributions: GitHubContributionStats | null = null,
  languageBreakdown: LanguageBreakdownItem[] = [],
  openSourceContributions: OpenSourceContributionItem[] = []
): GitHubImportResult {
  const totalStars = repos.reduce((sum, r) => sum + (r.stargazers_count || 0), 0);

  const ownRepos = repos.filter(
    (r) => !r.fork && r.name.toLowerCase() !== user.login.toLowerCase()
  );

  const rankedRepos = [...ownRepos].sort((a, b) => {
    const scoreA = a.stargazers_count * 5 + (a.description ? 3 : 0) + (a.homepage ? 2 : 0);
    const scoreB = b.stargazers_count * 5 + (b.description ? 3 : 0) + (b.homepage ? 2 : 0);
    if (scoreB !== scoreA) return scoreB - scoreA;
    const timeB = new Date(b.updated_at).getTime();
    const timeA = new Date(a.updated_at).getTime();
    return (Number.isFinite(timeB) ? timeB : 0) - (Number.isFinite(timeA) ? timeA : 0);
  });

  const projects: ProjectItem[] = rankedRepos.slice(0, 4).map((repo) => {
    const rawDesc = (repo.description || '').trim();
    const descIsOnlyUrl = /^https?:\/\/\S+$/i.test(rawDesc);

    const extractedDemo = normalizeUrl(repo.homepage) || (descIsOnlyUrl ? rawDesc : '');
    const cleanDescription =
      rawDesc && !descIsOnlyUrl
        ? rawDesc
        : `${humanizeRepoName(repo.name)} — ${
            repo.language ? `${repo.language} application` : 'open-source project'
          } built and maintained on GitHub.`;

    return {
      id: `gh-${repo.id}`,
      name: repo.name,
      description: cleanDescription,
      url: repo.html_url,
      demoUrl: extractedDemo,
      stack:
        [repo.language, ...(repo.topics?.slice(0, 2) ?? [])].filter(Boolean).join(' · ') ||
        'Open Source',
      stars: repo.stargazers_count,
    };
  });

  const { skills: repoSkills, languageStats: repoLangStats } =
    extractRealTechFromGitHub(user, ownRepos);

  const normalizedBreakdown: LanguageBreakdownItem[] = Array.isArray(languageBreakdown)
    ? languageBreakdown
        .filter((item) => item && typeof item.name === 'string' && item.percent > 0)
        .slice(0, 8)
    : [];

  const repoCountByLang = new Map(
    repoLangStats.map((item) => [item.name.toLowerCase(), item.count])
  );

  const finalLanguageStats: LanguageStatItem[] =
    normalizedBreakdown.length > 0
      ? normalizedBreakdown.slice(0, 6).map((item) => ({
          name: item.name,
          count: repoCountByLang.get(item.name.toLowerCase()) ?? 1,
          percent: item.percent,
          bytes: item.bytes,
          color: item.color,
        }))
      : repoLangStats;

  // Merge byte-verified languages at the front while keeping detected frameworks/tools
  const mergedSkillSet = new Map<string, string>();
  for (const item of normalizedBreakdown.slice(0, 6)) {
    mergedSkillSet.set(item.name.toLowerCase(), item.name);
  }
  for (const skill of repoSkills) {
    const key = skill.toLowerCase();
    if (!mergedSkillSet.has(key)) {
      mergedSkillSet.set(key, skill);
    }
  }
  const finalSkills = [...mergedSkillSet.values()].slice(0, 20);

  const patch: Partial<ProfileData> = {
    username: user.login,
    name: user.name || user.login,
    avatarUrl: user.avatar_url,
    location: cleanLocation(user.location),
    bio: (user.bio || '').replace(/\s+/g, ' ').trim(),
    portfolio: normalizeUrl(user.blog),
    email: user.email || '',
    twitter: user.twitter_username ? `https://x.com/${user.twitter_username}` : '',
    publicRepos: user.public_repos,
    followers: user.followers,
    totalStars,
    skills: finalSkills,
    languageStats: finalLanguageStats,
    languageBreakdown: normalizedBreakdown,
    contributions,
    focusArea: finalSkills.slice(0, 3).join(', '),
    projects,
    openSourceContributions,
  };

  if (user.company) {
    patch.journey = [
      {
        id: 'gh-company',
        title: 'Developer',
        organization: user.company.replace(/^@/, ''),
        period: 'Current',
        detail: patch.bio || 'Shipping production software and open-source tools.',
      },
    ];
  }

  return {
    patch,
    repoCount: ownRepos.length,
    languageCount: finalSkills.length,
  };
}

export async function searchGitHubSuggestions(
  rawQuery: string,
  signal?: AbortSignal
): Promise<SearchSuggestionsResult> {
  const trimmed = rawQuery.trim().replace(/^@/, '');
  if (trimmed.length < 3) {
    return { users: [], repos: [] };
  }

  const urlMatch = trimmed.match(/github\.com\/([a-zA-Z0-9-]+)(?:\/([a-zA-Z0-9._-]+))?/i);
  const effectiveQuery = urlMatch
    ? urlMatch[2]
      ? `${urlMatch[1]}/${urlMatch[2]}`
      : urlMatch[1]
    : trimmed;

  const includeRepos = effectiveQuery.includes('/');
  const cacheKey = `${effectiveQuery.toLowerCase()}::${includeRepos ? '1' : '0'}`;
  const cached = searchCache.get(cacheKey);
  if (cached && Date.now() < cached.expiresAt) {
    return cached.data;
  }

  // Primary path: Authenticated Cloudflare Worker Proxy + Edge Cache
  try {
    const workerUrl = `${getWorkerOrigin()}/github/search?q=${encodeURIComponent(
      effectiveQuery
    )}&repos=${includeRepos ? '1' : '0'}`;
    const res = await fetchWithTimeout(workerUrl, { signal });
    if (res.ok) {
      const json = (await res.json()) as {
        ok?: boolean;
        users?: GitHubUserSuggestion[];
        repos?: GitHubRepoSuggestion[];
      };
      if (json.ok) {
        const result: SearchSuggestionsResult = {
          users: json.users ?? [],
          repos: json.repos ?? [],
        };
        setSearchCacheEntry(cacheKey, result);
        return result;
      }
    }
    if (res.status === 429) {
      return { users: [], repos: [], errorKind: 'rate-limit' };
    }
  } catch (err) {
    if (signal?.aborted) throw err;
    // Fall through to direct GitHub search only on network error
  }

  // Fallback path: Direct users-only search (repos only if query has "/" or 0 users found)
  const headers: HeadersInit = { Accept: 'application/vnd.github+json' };
  const slashParts = effectiveQuery.split('/').filter(Boolean);
  const userQuery = slashParts[0] || effectiveQuery;
  const repoQuery =
    slashParts.length >= 2 ? `${slashParts[1]} user:${slashParts[0]}` : effectiveQuery;

  let usersRes: Response;
  try {
    usersRes = await fetchWithTimeout(
      `https://api.github.com/search/users?q=${encodeURIComponent(userQuery)}&per_page=4`,
      { headers, signal }
    );
  } catch (err) {
    if (signal?.aborted) throw err;
    return { users: [], repos: [], errorKind: 'offline' };
  }

  if (usersRes.status === 403 || usersRes.status === 429) {
    return { users: [], repos: [], errorKind: 'rate-limit' };
  }

  let users: GitHubUserSuggestion[] = [];
  if (usersRes.ok) {
    const data = (await usersRes.json()) as {
      items?: Array<{ login: string; avatar_url: string; type: string }>;
    };
    users = (data.items ?? []).map((u) => ({
      login: u.login,
      avatarUrl: u.avatar_url,
      type: u.type,
    }));
  }

  let repos: GitHubRepoSuggestion[] = [];
  if (includeRepos || users.length === 0) {
    try {
      const reposRes = await fetchWithTimeout(
        `https://api.github.com/search/repositories?q=${encodeURIComponent(repoQuery)}&per_page=4`,
        { headers, signal }
      );
      if (reposRes.ok) {
        const data = (await reposRes.json()) as {
          items?: Array<{
            id: number;
            name: string;
            description: string | null;
            stargazers_count: number;
            language: string | null;
            owner: { login: string; avatar_url: string };
          }>;
        };
        repos = (data.items ?? []).map((r) => ({
          id: r.id,
          name: r.name,
          ownerLogin: r.owner.login,
          ownerAvatar: r.owner.avatar_url,
          description: r.description || '',
          stars: r.stargazers_count || 0,
          language: r.language || '',
        }));
      }
    } catch (err) {
      if (signal?.aborted) throw err;
    }
  }

  const result: SearchSuggestionsResult = { users, repos };
  if (usersRes.ok) {
    setSearchCacheEntry(cacheKey, result);
  }
  return result;
}

export async function fetchGitHubProfile(rawInput: string): Promise<GitHubImportResult> {
  const username = cleanGitHubUsername(rawInput);
  if (!username) {
    throw new Error('Please enter a valid GitHub username.');
  }

  // 1. Instant browser localStorage hit (0 network calls)
  const localHit = readCachedProfile(username);
  if (localHit) {
    return localHit;
  }

  // 2. Primary path: Authenticated Cloudflare Worker Proxy + Edge Cache (5,000 req/hr)
  let workerUnavailable = false;
  try {
    const workerRes = await fetchWithTimeout(
      `${getWorkerOrigin()}/github/profile?username=${encodeURIComponent(username)}`
    );

    const contentType = workerRes.headers.get('content-type') || '';
    const json = contentType.includes('application/json')
      ? ((await workerRes.json().catch(() => ({}))) as {
          ok?: boolean;
          user?: GitHubUserResponse;
          repos?: GitHubRepoResponse[];
          contributions?: GitHubContributionStats | null;
          languageBreakdown?: LanguageBreakdownItem[];
          openSourceContributions?: OpenSourceContributionItem[];
          error?: string;
          resetAt?: number | null;
        })
      : {};

    if (workerRes.ok && json.ok && json.user) {
      const externalPrs = Array.isArray(json.openSourceContributions)
        ? json.openSourceContributions
        : await fetchExternalOpenSourceContributions(json.user.login);
      const result = buildImportResult(
        json.user,
        json.repos ?? [],
        json.contributions ?? null,
        json.languageBreakdown ?? [],
        externalPrs
      );
      writeCachedProfile(username, result);
      if (result.patch.username) {
        writeCachedProfile(result.patch.username, result);
      }
      return result;
    }

    // Only treat 404 as "user not found" when the Worker itself returned a JSON error
    if (
      workerRes.status === 404 &&
      typeof json.error === 'string' &&
      json.error.toLowerCase().includes('not found')
    ) {
      throw new GitHubUserFacingError(
        `GitHub user "@${username}" was not found. Try picking a matching profile from the search dropdown.`
      );
    }

    if (workerRes.status === 429) {
      throw new GitHubUserFacingError(formatRateLimitMessage(json.resetAt ?? null));
    }

    workerUnavailable = true;
  } catch (err) {
    if (err instanceof GitHubUserFacingError) {
      throw err;
    }
    workerUnavailable = true;
  }

  // 3. Fallback path: Direct GitHub public API (only if Worker cannot be reached)
  if (!workerUnavailable) {
    throw new Error('Could not fetch GitHub profile. Please try again.');
  }

  const headers: HeadersInit = { Accept: 'application/vnd.github+json' };
  const [userRes, reposRes, externalPrs] = await Promise.all([
    fetchWithTimeout(`https://api.github.com/users/${encodeURIComponent(username)}`, { headers }),
    fetchWithTimeout(
      `https://api.github.com/users/${encodeURIComponent(username)}/repos?sort=updated&per_page=30`,
      { headers }
    ),
    fetchExternalOpenSourceContributions(username),
  ]);

  if (userRes.status === 404) {
    throw new Error(
      `GitHub user "@${username}" was not found. Try picking a matching profile from the search dropdown.`
    );
  }
  if (userRes.status === 403 || userRes.status === 429) {
    const resetHeader = userRes.headers.get('x-ratelimit-reset');
    const resetEpoch = resetHeader ? Number.parseInt(resetHeader, 10) : null;
    throw new Error(formatRateLimitMessage(resetEpoch));
  }
  if (!userRes.ok) {
    throw new Error(`GitHub API returned status ${userRes.status}. Please try again.`);
  }

  const user = (await userRes.json()) as GitHubUserResponse;
  const repos: GitHubRepoResponse[] = reposRes.ok
    ? ((await reposRes.json()) as GitHubRepoResponse[])
    : [];

  const result = buildImportResult(user, repos, null, [], externalPrs);
  // Short TTL on degraded REST-only fallback so next sync retries GraphQL promptly
  writeCachedProfile(username, result, DEGRADED_CACHE_TTL_MS);
  return result;
}
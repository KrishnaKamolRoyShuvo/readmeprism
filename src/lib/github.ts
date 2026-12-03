import type { ProfileData, ProjectItem } from './types';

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
}

class GitHubUserFacingError extends Error {}

const DEFAULT_WORKER_ORIGIN = 'https://readmeprism-ai.kk-roy-shuvo.workers.dev';
const PROFILE_STORAGE_PREFIX = 'readmeprism:gh:profile:v1:';
const PROFILE_CACHE_TTL_MS = 20 * 60 * 1000; // 20 minutes
const SEARCH_CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes

const searchCache = new Map<string, { expiresAt: number; data: SearchSuggestionsResult }>();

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

function writeCachedProfile(username: string, data: GitHubImportResult): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      `${PROFILE_STORAGE_PREFIX}${username.toLowerCase()}`,
      JSON.stringify({ expiresAt: Date.now() + PROFILE_CACHE_TTL_MS, data })
    );
  } catch {
    // Ignore storage quota / private-mode errors
  }
}

function buildImportResult(
  user: GitHubUserResponse,
  repos: GitHubRepoResponse[]
): GitHubImportResult {
  const totalStars = repos.reduce((sum, r) => sum + (r.stargazers_count || 0), 0);

  const ownRepos = repos.filter(
    (r) => !r.fork && r.name.toLowerCase() !== user.login.toLowerCase()
  );

  const rankedRepos = [...ownRepos].sort((a, b) => {
    const scoreA = a.stargazers_count * 5 + (a.description ? 3 : 0) + (a.homepage ? 2 : 0);
    const scoreB = b.stargazers_count * 5 + (b.description ? 3 : 0) + (b.homepage ? 2 : 0);
    if (scoreB !== scoreA) return scoreB - scoreA;
    return new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime();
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

  const langCounts = new Map<string, number>();
  for (const repo of ownRepos) {
    if (repo.language) {
      langCounts.set(repo.language, (langCounts.get(repo.language) || 0) + 1);
    }
  }

  const detectedLangs = [...langCounts.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([lang]) => lang)
    .slice(0, 12);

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
  };

  if (detectedLangs.length > 0) {
    patch.skills = detectedLangs;
    patch.focusArea = detectedLangs.slice(0, 3).join(', ');
  }

  if (projects.length > 0) {
    patch.projects = projects;
  }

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
    languageCount: detectedLangs.length,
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
    const res = await fetch(workerUrl, { signal });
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
        searchCache.set(cacheKey, { expiresAt: Date.now() + SEARCH_CACHE_TTL_MS, data: result });
        return result;
      }
    }
    if (res.status === 429) {
      return { users: [], repos: [] };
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

  const usersRes = await fetch(
    `https://api.github.com/search/users?q=${encodeURIComponent(userQuery)}&per_page=4`,
    { headers, signal }
  );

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
    const reposRes = await fetch(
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
  }

  const result = { users, repos };
  if (usersRes.ok) {
    searchCache.set(cacheKey, { expiresAt: Date.now() + SEARCH_CACHE_TTL_MS, data: result });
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
    const workerRes = await fetch(
      `${getWorkerOrigin()}/github/profile?username=${encodeURIComponent(username)}`
    );

    const contentType = workerRes.headers.get('content-type') || '';
    const json = contentType.includes('application/json')
      ? ((await workerRes.json().catch(() => ({}))) as {
          ok?: boolean;
          user?: GitHubUserResponse;
          repos?: GitHubRepoResponse[];
          error?: string;
          resetAt?: number | null;
        })
      : {};

    if (workerRes.ok && json.ok && json.user) {
      const result = buildImportResult(json.user, json.repos ?? []);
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
  const [userRes, reposRes] = await Promise.all([
    fetch(`https://api.github.com/users/${encodeURIComponent(username)}`, { headers }),
    fetch(
      `https://api.github.com/users/${encodeURIComponent(username)}/repos?sort=updated&per_page=30`,
      { headers }
    ),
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

  const result = buildImportResult(user, repos);
  writeCachedProfile(username, result);
  return result;
}
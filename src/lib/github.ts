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

const searchCache = new Map<string, SearchSuggestionsResult>();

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

export async function searchGitHubSuggestions(
  rawQuery: string,
  signal?: AbortSignal
): Promise<SearchSuggestionsResult> {
  const trimmed = rawQuery.trim().replace(/^@/, '');
  if (trimmed.length < 2) {
    return { users: [], repos: [] };
  }

  const urlMatch = trimmed.match(/github\.com\/([a-zA-Z0-9-]+)(?:\/([a-zA-Z0-9._-]+))?/i);
  const effectiveQuery = urlMatch
    ? urlMatch[2]
      ? `${urlMatch[1]}/${urlMatch[2]}`
      : urlMatch[1]
    : trimmed;

  const cacheKey = effectiveQuery.toLowerCase();
  const cached = searchCache.get(cacheKey);
  if (cached) return cached;

  const headers: HeadersInit = {
    Accept: 'application/vnd.github+json',
  };

  const userQuery = urlMatch ? urlMatch[1] : effectiveQuery;
  const repoQuery = urlMatch && urlMatch[2] ? `${urlMatch[2]} user:${urlMatch[1]}` : effectiveQuery;

  const [usersRes, reposRes] = await Promise.all([
    fetch(
      `https://api.github.com/search/users?q=${encodeURIComponent(userQuery)}&per_page=4`,
      { headers, signal }
    ),
    fetch(
      `https://api.github.com/search/repositories?q=${encodeURIComponent(repoQuery)}&per_page=4`,
      { headers, signal }
    ),
  ]);

  let users: GitHubUserSuggestion[] = [];
  let repos: GitHubRepoSuggestion[] = [];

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

  const result = { users, repos };
  if (usersRes.ok || reposRes.ok) {
    searchCache.set(cacheKey, result);
  }
  return result;
}

export async function fetchGitHubProfile(rawInput: string): Promise<GitHubImportResult> {
  const username = cleanGitHubUsername(rawInput);
  if (!username) {
    throw new Error('Please enter a valid GitHub username.');
  }

  const headers: HeadersInit = {
    Accept: 'application/vnd.github+json',
  };

  const [userRes, reposRes] = await Promise.all([
    fetch(`https://api.github.com/users/${encodeURIComponent(username)}`, { headers }),
    fetch(
      `https://api.github.com/users/${encodeURIComponent(username)}/repos?sort=updated&per_page=30`,
      { headers }
    ),
  ]);

  if (userRes.status === 404) {
    throw new Error(
      `GitHub user "@${username}" was not found. Try picking a matching profile or repository from the search dropdown.`
    );
  }
  if (userRes.status === 403) {
    throw new Error(
      'GitHub public API rate limit reached for this IP. Try again shortly or upload your CV locally.'
    );
  }
  if (!userRes.ok) {
    throw new Error(`GitHub API returned status ${userRes.status}. Please try again.`);
  }

  const user = (await userRes.json()) as GitHubUserResponse;
  const repos: GitHubRepoResponse[] = reposRes.ok
    ? ((await reposRes.json()) as GitHubRepoResponse[])
    : [];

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
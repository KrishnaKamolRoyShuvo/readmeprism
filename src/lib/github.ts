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
    throw new Error(`GitHub user "@${username}" was not found. Check the spelling or upload your CV instead.`);
  }
  if (userRes.status === 403) {
    throw new Error('GitHub public API rate limit reached for this IP. Try again shortly or upload your CV locally.');
  }
  if (!userRes.ok) {
    throw new Error(`GitHub API returned status ${userRes.status}. Please try again.`);
  }

  const user = (await userRes.json()) as GitHubUserResponse;
  const repos: GitHubRepoResponse[] = reposRes.ok ? ((await reposRes.json()) as GitHubRepoResponse[]) : [];

  const totalStars = repos.reduce((sum, r) => sum + (r.stargazers_count || 0), 0);

  // Rank original (non-fork, non-profile) repositories by stars + description quality + recency
  const ownRepos = repos.filter(
    (r) => !r.fork && r.name.toLowerCase() !== user.login.toLowerCase()
  );

  const rankedRepos = [...ownRepos].sort((a, b) => {
    const scoreA = a.stargazers_count * 5 + (a.description ? 3 : 0) + (a.homepage ? 2 : 0);
    const scoreB = b.stargazers_count * 5 + (b.description ? 3 : 0) + (b.homepage ? 2 : 0);
    if (scoreB !== scoreA) return scoreB - scoreA;
    return new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime();
  });

  const projects: ProjectItem[] = rankedRepos.slice(0, 4).map((repo) => ({
    id: `gh-${repo.id}`,
    name: repo.name,
    description: repo.description || 'Built and maintained on GitHub.',
    url: repo.html_url,
    demoUrl: normalizeUrl(repo.homepage),
    stack: [repo.language, ...(repo.topics?.slice(0, 2) ?? [])].filter(Boolean).join(' · ') || 'Open Source',
    stars: repo.stargazers_count,
  }));

  // Count languages across repositories
  const langCounts = new Map<string, number>();
  for (const repo of ownRepos) {
    if (repo.language) {
      langCounts.set(repo.language, (langCounts.get(repo.language) || 0) + 1);
    }
  }

  const detectedLangs = [...langCounts.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([lang]) => lang)
    .slice(0, 10);

  const patch: Partial<ProfileData> = {
    username: user.login,
    name: user.name || user.login,
    avatarUrl: user.avatar_url,
    location: user.location || '',
    bio: user.bio || '',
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
        detail: user.bio || 'Shipping production software and open-source tools.',
      },
    ];
  }

  return {
    patch,
    repoCount: ownRepos.length,
    languageCount: detectedLangs.length,
  };
}
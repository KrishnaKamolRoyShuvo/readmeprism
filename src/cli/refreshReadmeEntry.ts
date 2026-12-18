import fs from 'node:fs';
import path from 'node:path';
import type { ProfileData, ProjectItem, LanguageStatItem } from '../lib/types';
import type {
  ContributionDayPoint,
  GitHubContributionStats,
  LanguageBreakdownItem,
} from '../lib/layoutTypes';
import {
  collectDocumentMediaIds,
  compileLayoutDocument,
} from '../lib/layoutCompiler';
import type { StoredMediaRecord } from '../lib/mediaStore';
import {
  migrateStudioState,
  resolveStudioProfile,
  sanitizeLayoutDocument,
} from '../lib/studioStore';
import { cloneTemplateDocument } from '../lib/studioTemplates';

interface GraphQLRepoNode {
  name: string;
  description: string | null;
  url: string;
  homepageUrl: string | null;
  stargazerCount: number;
  isFork: boolean;
  updatedAt: string;
  primaryLanguage: { name: string; color: string | null } | null;
  languages?: {
    edges: Array<{ size: number; node: { name: string; color: string | null } }>;
  };
  repositoryTopics?: {
    nodes: Array<{ topic: { name: string } }>;
  };
}

interface GraphQLUserResponse {
  data?: {
    user?: {
      login: string;
      name: string | null;
      avatarUrl: string;
      bio: string | null;
      location: string | null;
      websiteUrl: string | null;
      email: string | null;
      twitterUsername: string | null;
      company: string | null;
      followers: { totalCount: number };
      repositories: {
        totalCount: number;
        nodes: GraphQLRepoNode[];
      };
      contributionsCollection: {
        totalCommitContributions: number;
        totalPullRequestContributions: number;
        totalIssueContributions: number;
        totalRepositoryContributions: number;
        restrictedContributionsCount: number;
        contributionCalendar: {
          totalContributions: number;
          weeks: Array<{
            contributionDays: Array<{
              date: string;
              contributionCount: number;
              contributionLevel: string;
            }>;
          }>;
        };
      };
    };
  };
  errors?: Array<{ message?: string }>;
}

const CONTRIBUTION_LEVEL_MAP: Record<string, number> = {
  NONE: 0,
  FIRST_QUARTILE: 1,
  SECOND_QUARTILE: 2,
  THIRD_QUARTILE: 3,
  FOURTH_QUARTILE: 4,
};

function cleanUsername(raw: string): string {
  return raw
    .trim()
    .replace(/^https?:\/\/(www\.)?github\.com\//i, '')
    .replace(/^@/, '')
    .split('/')[0]
    .replace(/[^a-zA-Z0-9-]/g, '');
}

function normalizeHttpUrl(raw?: string | null): string {
  const s = String(raw || '').trim();
  if (!s) return '';
  if (/^https?:\/\//i.test(s)) return s;
  return `https://${s}`;
}

function humanizeRepoName(name: string): string {
  return name
    .replace(/[-_]+/g, ' ')
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/\s+/g, ' ')
    .trim();
}

function computeStreaks(days: ContributionDayPoint[]): { current: number; longest: number } {
  let longest = 0;
  let running = 0;
  for (const d of days) {
    if (d.count > 0) {
      running += 1;
      if (running > longest) longest = running;
    } else {
      running = 0;
    }
  }

  let current = 0;
  for (let i = days.length - 1; i >= 0; i -= 1) {
    if (days[i].count > 0) {
      current += 1;
    } else if (i === days.length - 1) {
      // Allow today to have 0 commits yet while preserving yesterday's streak
      continue;
    } else {
      break;
    }
  }

  return { current, longest };
}

async function fetchViaGraphQL(
  username: string,
  token: string
): Promise<Partial<ProfileData> | null> {
  const query = `query($login: String!) {
    user(login: $login) {
      login
      name
      avatarUrl
      bio
      location
      websiteUrl
      email
      twitterUsername
      company
      followers { totalCount }
      repositories(first: 100, ownerAffiliations: OWNER, isFork: false, orderBy: { field: UPDATED_AT, direction: DESC }) {
        totalCount
        nodes {
          name
          description
          url
          homepageUrl
          stargazerCount
          isFork
          updatedAt
          primaryLanguage { name color }
          languages(first: 6, orderBy: { field: SIZE, direction: DESC }) {
            edges {
              size
              node { name color }
            }
          }
          repositoryTopics(first: 5) {
            nodes { topic { name } }
          }
        }
      }
      contributionsCollection {
        totalCommitContributions
        totalPullRequestContributions
        totalIssueContributions
        totalRepositoryContributions
        restrictedContributionsCount
        contributionCalendar {
          totalContributions
          weeks {
            contributionDays {
              date
              contributionCount
              contributionLevel
            }
          }
        }
      }
    }
  }`;

  const res = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      'User-Agent': 'ReadmePrism-AutoRefresh/1.1',
    },
    body: JSON.stringify({ query, variables: { login: username } }),
  });

  if (!res.ok) return null;
  const json = (await res.json()) as GraphQLUserResponse;
  const user = json.data?.user;
  if (!user) return null;

  const ownRepos = (user.repositories?.nodes || []).filter((r) => !r.isFork);
  const totalStars = ownRepos.reduce((sum, r) => sum + (r.stargazerCount || 0), 0);

  const langBytes = new Map<string, { bytes: number; color: string; count: number }>();
  for (const repo of ownRepos) {
    const edges = repo.languages?.edges || [];
    if (edges.length > 0) {
      for (const edge of edges) {
        const key = edge.node.name;
        const prev = langBytes.get(key) || {
          bytes: 0,
          color: edge.node.color || '#6366F1',
          count: 0,
        };
        langBytes.set(key, {
          bytes: prev.bytes + edge.size,
          color: prev.color,
          count: prev.count + 1,
        });
      }
    } else if (repo.primaryLanguage?.name) {
      const key = repo.primaryLanguage.name;
      const prev = langBytes.get(key) || {
        bytes: 0,
        color: repo.primaryLanguage.color || '#6366F1',
        count: 0,
      };
      langBytes.set(key, { bytes: prev.bytes + 1000, color: prev.color, count: prev.count + 1 });
    }
  }

  const totalBytes = [...langBytes.values()].reduce((s, v) => s + v.bytes, 0) || 1;
  const sortedLangs = [...langBytes.entries()]
    .sort((a, b) => b[1].bytes - a[1].bytes)
    .slice(0, 8);

  const languageBreakdown: LanguageBreakdownItem[] = sortedLangs.map(([name, info]) => ({
    name,
    bytes: info.bytes,
    color: info.color,
    percent: Math.round((info.bytes / totalBytes) * 1000) / 10,
  }));

  const languageStats: LanguageStatItem[] = sortedLangs.slice(0, 6).map(([name, info]) => ({
    name,
    count: info.count,
    percent: Math.round((info.bytes / totalBytes) * 1000) / 10,
    bytes: info.bytes,
    color: info.color,
  }));

  const sortedRepos = [...ownRepos].sort((a, b) => {
    if (b.stargazerCount !== a.stargazerCount) return b.stargazerCount - a.stargazerCount;
    return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
  });

  const projects: ProjectItem[] = sortedRepos.slice(0, 6).map((repo, idx) => ({
    id: `gh-repo-${idx + 1}`,
    name: repo.name,
    category: repo.primaryLanguage?.name || 'Software',
    description:
      (repo.description || '').trim() ||
      `${humanizeRepoName(repo.name)} — open-source project on GitHub.`,
    stack:
      [
        repo.primaryLanguage?.name,
        ...(repo.repositoryTopics?.nodes || []).map((t) => t.topic.name).slice(0, 3),
      ]
        .filter(Boolean)
        .join(', ') || 'GitHub',
    url: repo.url,
    demoUrl: normalizeHttpUrl(repo.homepageUrl),
  }));

  const cc = user.contributionsCollection;
  const calWeeks = cc?.contributionCalendar?.weeks || [];
  const allDays: ContributionDayPoint[] = [];
  const heatmapWeeks: number[][] = calWeeks.slice(-52).map((week) =>
    week.contributionDays.map((day) => {
      allDays.push({ date: day.date, count: day.contributionCount });
      return CONTRIBUTION_LEVEL_MAP[day.contributionLevel] ?? (day.contributionCount > 0 ? 1 : 0);
    })
  );

  const streaks = computeStreaks(allDays);
  const contributions: GitHubContributionStats = {
    totalContributions: cc?.contributionCalendar?.totalContributions ?? 0,
    totalCommits: cc?.totalCommitContributions ?? 0,
    totalPRs: cc?.totalPullRequestContributions ?? 0,
    totalIssues: cc?.totalIssueContributions ?? 0,
    totalReposCreated: cc?.totalRepositoryContributions ?? 0,
    restrictedCount: cc?.restrictedContributionsCount ?? 0,
    currentStreak: streaks.current,
    longestStreak: streaks.longest,
    recentDays: allDays.slice(-30),
    heatmapWeeks,
  };

  const skills = sortedLangs.map(([name]) => name).slice(0, 18);

  return {
    username: user.login,
    name: user.name || user.login,
    avatarUrl: user.avatarUrl,
    location: (user.location || '').trim(),
    bio: (user.bio || '').replace(/\s+/g, ' ').trim(),
    portfolio: normalizeHttpUrl(user.websiteUrl),
    email: user.email || '',
    twitter: user.twitterUsername ? `https://x.com/${user.twitterUsername}` : '',
    publicRepos: user.repositories?.totalCount ?? ownRepos.length,
    followers: user.followers?.totalCount ?? 0,
    totalStars,
    skills,
    languageStats,
    languageBreakdown,
    contributions,
    focusArea: skills.slice(0, 3).join(', '),
    projects,
  };
}

async function fetchViaRestFallback(
  username: string,
  token?: string
): Promise<Partial<ProfileData>> {
  const headers: Record<string, string> = {
    Accept: 'application/vnd.github+json',
    'User-Agent': 'ReadmePrism-AutoRefresh/1.1',
  };
  if (token) headers.Authorization = `Bearer ${token}`;

  const [userRes, reposRes] = await Promise.all([
    fetch(`https://api.github.com/users/${encodeURIComponent(username)}`, { headers }),
    fetch(
      `https://api.github.com/users/${encodeURIComponent(username)}/repos?per_page=100&sort=updated`,
      { headers }
    ),
  ]);

  if (!userRes.ok) {
    throw new Error(`GitHub user lookup failed (${userRes.status})`);
  }

  const user = (await userRes.json()) as {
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
  };

  const repos = reposRes.ok
    ? ((await reposRes.json()) as Array<{
        name: string;
        description: string | null;
        html_url: string;
        homepage: string | null;
        language: string | null;
        stargazers_count: number;
        fork: boolean;
        updated_at: string;
      }>)
    : [];

  const ownRepos = repos.filter((r) => !r.fork);
  const totalStars = ownRepos.reduce((sum, r) => sum + (r.stargazers_count || 0), 0);

  const langCounts = new Map<string, number>();
  for (const r of ownRepos) {
    if (r.language) {
      langCounts.set(r.language, (langCounts.get(r.language) || 0) + 1);
    }
  }
  const totalLangHits = [...langCounts.values()].reduce((s, n) => s + n, 0) || 1;
  const languageStats: LanguageStatItem[] = [...langCounts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([name, count]) => ({
      name,
      count,
      percent: Math.round((count / totalLangHits) * 1000) / 10,
    }));

  const projects: ProjectItem[] = [...ownRepos]
    .sort((a, b) => b.stargazers_count - a.stargazers_count)
    .slice(0, 6)
    .map((repo, idx) => ({
      id: `gh-repo-${idx + 1}`,
      name: repo.name,
      category: repo.language || 'Software',
      description:
        (repo.description || '').trim() ||
        `${humanizeRepoName(repo.name)} — open-source project on GitHub.`,
      stack: repo.language || 'GitHub',
      url: repo.html_url,
      demoUrl: normalizeHttpUrl(repo.homepage),
    }));

  const skills = languageStats.map((l) => l.name);

  return {
    username: user.login,
    name: user.name || user.login,
    avatarUrl: user.avatar_url,
    location: (user.location || '').trim(),
    bio: (user.bio || '').replace(/\s+/g, ' ').trim(),
    portfolio: normalizeHttpUrl(user.blog),
    email: user.email || '',
    twitter: user.twitter_username ? `https://x.com/${user.twitter_username}` : '',
    publicRepos: user.public_repos,
    followers: user.followers,
    totalStars,
    skills,
    languageStats,
    focusArea: skills.slice(0, 3).join(', '),
    projects,
  };
}

function buildFallbackMediaRecords(
  docMediaIds: string[],
  assetsDir: string
): Record<string, StoredMediaRecord> {
  const mediaMap: Record<string, StoredMediaRecord> = {};
  if (docMediaIds.length === 0 || !fs.existsSync(assetsDir)) {
    return mediaMap;
  }

  const files = fs
    .readdirSync(assetsDir)
    .filter((f) => /\.(png|jpe?g|webp|gif)$/i.test(f));

  for (const mediaId of docMediaIds) {
    const match = files.find((f) => f.includes(mediaId));
    if (!match) continue;
    const ext = path.extname(match).toLowerCase().slice(1);
    const mime =
      ext === 'jpg'
        ? 'image/jpeg'
        : ext === 'gif'
          ? 'image/gif'
          : ext === 'webp'
            ? 'image/webp'
            : 'image/png';
    const rawBytes = fs.readFileSync(path.join(assetsDir, match));
    const dataUrl = `data:${mime};base64,${rawBytes.toString('base64')}`;

    mediaMap[mediaId] = {
      ref: {
        id: mediaId,
        filename: match,
        purpose: 'hero-banner',
        mimeType: mime,
        sizeBytes: rawBytes.byteLength,
        frameStyle: 'rounded',
      },
      dataUrl,
      createdAt: Date.now(),
    };
  }

  return mediaMap;
}

async function run(): Promise<void> {
  const cwd = process.cwd();
  const configPath = path.join(cwd, 'readmeprism-config.json');

  if (!fs.existsSync(configPath)) {
    throw new Error('readmeprism-config.json not found in repository root.');
  }

  const rawConfig = JSON.parse(fs.readFileSync(configPath, 'utf8'));
  const state = migrateStudioState(rawConfig);

  const username = cleanUsername(
    process.env.GH_USERNAME ||
      state.githubPatch?.username ||
      state.manualPatch?.username ||
      ''
  );
  if (!username) {
    throw new Error('No GitHub username found in GH_USERNAME or readmeprism-config.json.');
  }

  let freshGithubPatch: Partial<ProfileData> | null = null;
  const mockPath = process.env.READMEPRISM_MOCK_GITHUB_JSON;

  if (mockPath && fs.existsSync(mockPath)) {
    freshGithubPatch = JSON.parse(fs.readFileSync(mockPath, 'utf8')) as Partial<ProfileData>;
  } else {
    const token = (process.env.GITHUB_TOKEN || '').trim();
    if (token) {
      try {
        freshGithubPatch = await fetchViaGraphQL(username, token);
      } catch {
        freshGithubPatch = null;
      }
    }
    if (!freshGithubPatch) {
      freshGithubPatch = await fetchViaRestFallback(username, token || undefined);
    }
  }

  const nextState = {
    ...state,
    githubPatch: {
      ...(state.githubPatch || {}),
      ...freshGithubPatch,
      username,
    },
    githubImportedAt: Date.now(),
    updatedAt: Date.now(),
  };

  const activeDoc =
    sanitizeLayoutDocument(nextState.activeDocument) ||
    cloneTemplateDocument(nextState.selectedTemplateId || 'creator-midnight-signature');

  const assetsDir = path.join(cwd, 'assets');
  const mediaIds = collectDocumentMediaIds(activeDoc);
  const mediaMap = buildFallbackMediaRecords(mediaIds, assetsDir);

  const profile = resolveStudioProfile(nextState, 'combined', false);
  const compiled = compileLayoutDocument(profile, activeDoc, mediaMap);

  fs.writeFileSync(path.join(cwd, 'README.md'), compiled.readmeMarkdown, 'utf8');
  fs.mkdirSync(assetsDir, { recursive: true });

  const svgKeys = Object.keys(compiled.assets || {}).sort();
  for (const relPath of svgKeys) {
    const targetPath = path.join(cwd, relPath);
    fs.mkdirSync(path.dirname(targetPath), { recursive: true });
    fs.writeFileSync(targetPath, compiled.assets[relPath], 'utf8');
  }

  fs.writeFileSync(configPath, `${JSON.stringify(nextState, null, 2)}\n`, 'utf8');
  console.log(
    `ReadmePrism auto-refresh complete: updated README.md and ${svgKeys.length} SVG assets for @${username}.`
  );
}

run().catch((err) => {
  console.error('ReadmePrism auto-refresh failed:', err instanceof Error ? err.message : err);
  process.exit(1);
});

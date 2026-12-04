/**
 * ReadmePrism Free AI & GitHub Proxy Worker (v3)
 *
 * POST / (Free Multi-Model Gemini Chain + Optional Mistral Backup):
 *  - "parse-cv"           -> Extracts structured ProfileData from CV text + PDF hyperlinks
 *  - "analyze-screenshot" -> Extracts Layout Blueprint + design tokens from any screenshot
 *  - "polish-profile"     -> Rewrites raw GitHub bio & repo descriptions into recruiter copy
 *
 * GET /github/profile?username=<user>   -> Authenticated GitHub user + repos + GraphQL stats & byte-weighted languages (15m edge cache)
 * GET /github/search?q=<query>&repos=0  -> Authenticated GitHub search (5m edge cache)
 */

const ALLOWED_ORIGINS = new Set([
  'https://krishnakamolroyshuvo.github.io',
  'http://localhost:4321',
  'http://127.0.0.1:4321',
]);

// Separate per-isolate rate limiters so GitHub lookups never drain AI quota
const aiIpBuckets = new Map();
const ghIpBuckets = new Map();
const MAX_AI_REQ_PER_HOUR = 30;
const MAX_GH_REQ_PER_HOUR = 120;
const WINDOW_MS = 60 * 60 * 1000;

const GH_CACHE_NAME = 'readmeprism-gh-v3';
const PROFILE_TTL_SEC = 900; // 15 minutes
const SEARCH_TTL_SEC = 300; // 5 minutes

// Ordered free-tier model chain (auto-fails over on 404/429/503)
const DEFAULT_GEMINI_MODELS = [
  'gemini-4-hydrogen',
  'gemini-3.8-flash',
  'gemini-2.5-flash',
  'gemini-3.5-flash-lite',
];

const CONTRIBUTION_LEVEL_MAP = {
  NONE: 0,
  FIRST_QUARTILE: 1,
  SECOND_QUARTILE: 2,
  THIRD_QUARTILE: 3,
  FOURTH_QUARTILE: 4,
};

function corsHeaders(origin) {
  const allowed = ALLOWED_ORIGINS.has(origin)
    ? origin
    : 'https://krishnakamolroyshuvo.github.io';
  return {
    'Access-Control-Allow-Origin': allowed,
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    Vary: 'Origin',
  };
}

function jsonResponse(body, status, origin, extraHeaders = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json',
      ...corsHeaders(origin),
      ...extraHeaders,
    },
  });
}

function checkRateLimit(bucketMap, ip, maxReq) {
  const now = Date.now();
  const entry = bucketMap.get(ip);
  if (!entry || now > entry.resetAt) {
    bucketMap.set(ip, { count: 1, resetAt: now + WINDOW_MS });
    return true;
  }
  if (entry.count >= maxReq) return false;
  entry.count += 1;
  return true;
}

function buildGitHubHeaders(env) {
  const headers = {
    Accept: 'application/vnd.github+json',
    'User-Agent': 'ReadmePrism-Worker',
    'X-GitHub-Api-Version': '2022-11-28',
  };
  if (env.GITHUB_TOKEN) {
    headers.Authorization = `Bearer ${env.GITHUB_TOKEN}`;
  }
  return headers;
}

function parseResetEpoch(res) {
  const raw = res.headers.get('x-ratelimit-reset');
  const parsed = raw ? Number.parseInt(raw, 10) : NaN;
  return Number.isFinite(parsed) ? parsed : null;
}

/**
 * Fetches real contribution totals, streaks, 52-week heatmap, 30-day trend,
 * and byte-weighted language distribution via GitHub GraphQL API.
 */
async function fetchGitHubGraphQLInsights(username, env) {
  if (!env.GITHUB_TOKEN) return { contributions: null, languageBreakdown: [] };

  const query = `
    query($login: String!) {
      user(login: $login) {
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
        repositories(
          first: 30
          ownerAffiliations: OWNER
          isFork: false
          orderBy: { field: UPDATED_AT, direction: DESC }
        ) {
          nodes {
            name
            languages(first: 8, orderBy: { field: SIZE, direction: DESC }) {
              edges {
                size
                node {
                  name
                  color
                }
              }
            }
          }
        }
      }
    }
  `;

  try {
    const res = await fetch('https://api.github.com/graphql', {
      method: 'POST',
      headers: {
        ...buildGitHubHeaders(env),
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ query, variables: { login: username } }),
    });

    if (!res.ok) return { contributions: null, languageBreakdown: [] };
    const json = await res.json();
    const userNode = json?.data?.user;
    if (!userNode) return { contributions: null, languageBreakdown: [] };

    // 1. Parse contribution calendar & streaks
    let contributions = null;
    const cc = userNode.contributionsCollection;
    const cal = cc?.contributionCalendar;
    if (cc && cal && Array.isArray(cal.weeks)) {
      const flatDays = [];
      const heatmapWeeks = [];

      for (const week of cal.weeks) {
        const days = Array.isArray(week?.contributionDays) ? week.contributionDays : [];
        const weekLevels = [];
        for (const d of days) {
          const count = Number(d?.contributionCount) || 0;
          const level = CONTRIBUTION_LEVEL_MAP[d?.contributionLevel] ?? (count > 0 ? 1 : 0);
          flatDays.push({ date: String(d?.date || ''), count, level });
          weekLevels.push(level);
        }
        if (weekLevels.length > 0) heatmapWeeks.push(weekLevels);
      }

      // Compute longest streak across the past year
      let longestStreak = 0;
      let run = 0;
      for (const day of flatDays) {
        if (day.count > 0) {
          run += 1;
          if (run > longestStreak) longestStreak = run;
        } else {
          run = 0;
        }
      }

      // Compute current streak (allow today=0 so streak stays valid before today's first commit)
      let currentStreak = 0;
      if (flatDays.length > 0) {
        let idx = flatDays.length - 1;
        if (flatDays[idx].count === 0 && idx > 0) {
          idx -= 1;
        }
        while (idx >= 0 && flatDays[idx].count > 0) {
          currentStreak += 1;
          idx -= 1;
        }
      }

      const recentDays = flatDays.slice(-30).map((d) => ({
        date: d.date,
        count: d.count,
      }));

      contributions = {
        totalContributions: Number(cal.totalContributions) || 0,
        totalCommits: Number(cc.totalCommitContributions) || 0,
        totalPRs: Number(cc.totalPullRequestContributions) || 0,
        totalIssues: Number(cc.totalIssueContributions) || 0,
        totalReposCreated: Number(cc.totalRepositoryContributions) || 0,
        restrictedCount: Number(cc.restrictedContributionsCount) || 0,
        currentStreak,
        longestStreak,
        recentDays,
        heatmapWeeks: heatmapWeeks.slice(-52),
      };
    }

    // 2. Aggregate true byte-weighted language totals across non-fork repos
    const langBytes = new Map();
    const langColors = new Map();
    const repoNodes = Array.isArray(userNode.repositories?.nodes)
      ? userNode.repositories.nodes
      : [];

    for (const repo of repoNodes) {
      if (!repo || String(repo.name || '').toLowerCase() === username.toLowerCase()) {
        continue;
      }
      const edges = Array.isArray(repo.languages?.edges) ? repo.languages.edges : [];
      for (const edge of edges) {
        const name = edge?.node?.name;
        const size = Number(edge?.size) || 0;
        if (!name || size <= 0) continue;
        langBytes.set(name, (langBytes.get(name) || 0) + size);
        if (edge?.node?.color && !langColors.has(name)) {
          langColors.set(name, edge.node.color);
        }
      }
    }

    const totalBytes = [...langBytes.values()].reduce((sum, n) => sum + n, 0);
    const languageBreakdown =
      totalBytes > 0
        ? [...langBytes.entries()]
            .sort((a, b) => b[1] - a[1])
            .slice(0, 8)
            .map(([name, bytes]) => ({
              name,
              bytes,
              color: langColors.get(name) || '',
              percent: Math.round((bytes / totalBytes) * 1000) / 10,
            }))
        : [];

    return { contributions, languageBreakdown };
  } catch {
    return { contributions: null, languageBreakdown: [] };
  }
}

async function handleGitHubProfile(url, env, ctx, origin) {
  const rawUserParam = (url.searchParams.get('username') || '').trim();
  const username = rawUserParam.replace(/^@/, '').replace(/[^a-zA-Z0-9-]/g, '');

  if (!username || username.length > 39) {
    return jsonResponse({ error: 'Invalid GitHub username.' }, 400, origin);
  }

  const cache = await caches.open(GH_CACHE_NAME);
  const cacheKey = new Request(
    `https://readmeprism-edge-cache.internal/gh/profile/${username.toLowerCase()}`
  );

  const cached = await cache.match(cacheKey);
  if (cached) {
    const cachedBody = await cached.text();
    return new Response(cachedBody, {
      status: 200,
      headers: {
        'Content-Type': 'application/json',
        'Cache-Control': `public, max-age=${PROFILE_TTL_SEC}`,
        'X-Cache': 'HIT',
        ...corsHeaders(origin),
      },
    });
  }

  const headers = buildGitHubHeaders(env);
  const [userRes, reposRes, gqlInsights] = await Promise.all([
    fetch(`https://api.github.com/users/${encodeURIComponent(username)}`, { headers }),
    fetch(
      `https://api.github.com/users/${encodeURIComponent(username)}/repos?sort=updated&per_page=30`,
      { headers }
    ),
    fetchGitHubGraphQLInsights(username, env),
  ]);

  if (userRes.status === 404) {
    return jsonResponse({ error: `GitHub user "@${username}" was not found.` }, 404, origin);
  }

  if (userRes.status === 403 || userRes.status === 429) {
    return jsonResponse(
      {
        error: 'GitHub API rate limit reached.',
        resetAt: parseResetEpoch(userRes),
      },
      429,
      origin
    );
  }

  if (!userRes.ok) {
    return jsonResponse(
      { error: `GitHub API returned status ${userRes.status}.` },
      502,
      origin
    );
  }

  const rawUser = await userRes.json();
  const rawRepos = reposRes.ok ? await reposRes.json() : [];

  const user = {
    login: rawUser.login,
    name: rawUser.name,
    avatar_url: rawUser.avatar_url,
    bio: rawUser.bio,
    location: rawUser.location,
    blog: rawUser.blog,
    email: rawUser.email,
    twitter_username: rawUser.twitter_username,
    public_repos: rawUser.public_repos,
    followers: rawUser.followers,
    company: rawUser.company,
  };

  const repos = Array.isArray(rawRepos)
    ? rawRepos.map((r) => ({
        id: r.id,
        name: r.name,
        description:
          typeof r.description === 'string' ? r.description.slice(0, 240) : null,
        html_url: r.html_url,
        homepage: r.homepage,
        language: r.language,
        stargazers_count: r.stargazers_count,
        fork: r.fork,
        topics: Array.isArray(r.topics) ? r.topics.slice(0, 6) : [],
        updated_at: r.updated_at,
      }))
    : [];

  const payload = JSON.stringify({
    ok: true,
    authenticated: Boolean(env.GITHUB_TOKEN),
    user,
    repos,
    contributions: gqlInsights.contributions,
    languageBreakdown: gqlInsights.languageBreakdown,
  });

  const responseToCache = new Response(payload, {
    status: 200,
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': `public, max-age=${PROFILE_TTL_SEC}`,
    },
  });
  ctx.waitUntil(cache.put(cacheKey, responseToCache));

  return new Response(payload, {
    status: 200,
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': `public, max-age=${PROFILE_TTL_SEC}`,
      'X-Cache': 'MISS',
      ...corsHeaders(origin),
    },
  });
}

async function handleGitHubSearch(url, env, ctx, origin) {
  const q = (url.searchParams.get('q') || '').trim().slice(0, 80);
  const wantRepos = url.searchParams.get('repos') === '1';

  if (q.length < 2) {
    return jsonResponse({ ok: true, users: [], repos: [] }, 200, origin);
  }

  const cache = await caches.open(GH_CACHE_NAME);
  const cacheKey = new Request(
    `https://readmeprism-edge-cache.internal/gh/search?q=${encodeURIComponent(
      q.toLowerCase()
    )}&repos=${wantRepos ? '1' : '0'}`
  );

  const cached = await cache.match(cacheKey);
  if (cached) {
    const cachedBody = await cached.text();
    return new Response(cachedBody, {
      status: 200,
      headers: {
        'Content-Type': 'application/json',
        'Cache-Control': `public, max-age=${SEARCH_TTL_SEC}`,
        'X-Cache': 'HIT',
        ...corsHeaders(origin),
      },
    });
  }

  const headers = buildGitHubHeaders(env);
  const slashParts = q.split('/').filter(Boolean);
  const userQuery = slashParts[0] || q;
  const repoQuery = slashParts.length >= 2 ? `${slashParts[1]} user:${slashParts[0]}` : q;

  const usersRes = await fetch(
    `https://api.github.com/search/users?q=${encodeURIComponent(userQuery)}&per_page=4`,
    { headers }
  );

  if (usersRes.status === 403 || usersRes.status === 429) {
    return jsonResponse(
      { error: 'GitHub search rate limit reached.', resetAt: parseResetEpoch(usersRes) },
      429,
      origin
    );
  }

  let users = [];
  if (usersRes.ok) {
    const data = await usersRes.json();
    users = (data.items || []).map((u) => ({
      login: u.login,
      avatarUrl: u.avatar_url,
      type: u.type,
    }));
  }

  let repos = [];
  if (wantRepos || users.length === 0) {
    const reposRes = await fetch(
      `https://api.github.com/search/repositories?q=${encodeURIComponent(repoQuery)}&per_page=4`,
      { headers }
    );
    if (reposRes.ok) {
      const data = await reposRes.json();
      repos = (data.items || []).map((r) => ({
        id: r.id,
        name: r.name,
        ownerLogin: r.owner?.login || '',
        ownerAvatar: r.owner?.avatar_url || '',
        description: r.description || '',
        stars: r.stargazers_count || 0,
        language: r.language || '',
      }));
    }
  }

  const payload = JSON.stringify({ ok: true, users, repos });

  const responseToCache = new Response(payload, {
    status: 200,
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': `public, max-age=${SEARCH_TTL_SEC}`,
    },
  });
  ctx.waitUntil(cache.put(cacheKey, responseToCache));

  return new Response(payload, {
    status: 200,
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': `public, max-age=${SEARCH_TTL_SEC}`,
      'X-Cache': 'MISS',
      ...corsHeaders(origin),
    },
  });
}

function parseModelJson(rawText) {
  const cleaned = String(rawText || '')
    .trim()
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/```$/i, '')
    .trim();
  return JSON.parse(cleaned);
}

/**
 * Calls free-tier Gemini models in priority order with automatic failover
 * on 404/429/503, plus optional Mistral free-credit backup if MISTRAL_API_KEY is set.
 */
async function callAIJson(env, parts, temperature = 0.2) {
  const customFirst = (env.GEMINI_MODEL || '').trim();
  const modelChain = customFirst
    ? [customFirst, ...DEFAULT_GEMINI_MODELS.filter((m) => m !== customFirst)]
    : DEFAULT_GEMINI_MODELS;

  let lastErr = null;

  for (const model of modelChain) {
    const endpoint = `[https://generativelanguage.googleapis.com/v1beta/models/$](https://generativelanguage.googleapis.com/v1beta/models/$){encodeURIComponent(
      model
    )}:generateContent?key=${encodeURIComponent(env.GEMINI_API_KEY)}`;

    for (let attempt = 0; attempt < 2; attempt += 1) {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ role: 'user', parts }],
          generationConfig: {
            temperature,
            responseMimeType: 'application/json',
          },
        }),
      });

      if (res.status === 503 && attempt === 0) {
        await new Promise((resolve) => setTimeout(resolve, 650));
        continue;
      }

      if (!res.ok) {
        const errText = await res.text().catch(() => '');
        const err = new Error(`Gemini (${model}) error ${res.status}: ${errText.slice(0, 160)}`);
        err.status = res.status;
        lastErr = err;
        // Fail over immediately to next model in chain on 404/429/503/400
        break;
      }

      try {
        const data = await res.json();
        const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text;
        if (!rawText) throw new Error(`Gemini (${model}) returned empty text.`);
        return { parsed: parseModelJson(rawText), modelUsed: model };
      } catch (parseErr) {
        lastErr = parseErr;
        break;
      }
    }
  }

  // Optional Mistral free-credit fallback if configured in Worker secrets
  if (env.MISTRAL_API_KEY) {
    try {
      const content = parts.map((p) =>
        p.inlineData
          ? {
              type: 'image_url',
              image_url: `data:${p.inlineData.mimeType};base64,${p.inlineData.data}`,
            }
          : { type: 'text', text: p.text }
      );
      const res = await fetch('[https://api.mistral.ai/v1/chat/completions](https://api.mistral.ai/v1/chat/completions)', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${env.MISTRAL_API_KEY}`,
        },
        body: JSON.stringify({
          model: env.MISTRAL_MODEL || 'pixtral-12b-2409',
          temperature,
          response_format: { type: 'json_object' },
          messages: [{ role: 'user', content }],
        }),
      });
      if (res.ok) {
        const data = await res.json();
        const rawText = data?.choices?.[0]?.message?.content;
        if (rawText) {
          return {
            parsed: parseModelJson(rawText),
            modelUsed: env.MISTRAL_MODEL || 'pixtral-12b-2409',
          };
        }
      }
    } catch (mistralErr) {
      lastErr = mistralErr;
    }
  }

  throw lastErr || new Error('All configured AI models failed.');
}

export default {
  async fetch(request, env, ctx) {
    const origin = request.headers.get('Origin') || '';
    const url = new URL(request.url);

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: corsHeaders(origin) });
    }

    if (origin && !ALLOWED_ORIGINS.has(origin)) {
      return jsonResponse({ error: 'Origin not allowed' }, 403, origin);
    }

    const clientIp = request.headers.get('CF-Connecting-IP') || 'unknown';

    // GET routes: GitHub Proxy + Cloudflare Edge Cache
    if (request.method === 'GET') {
      if (url.pathname === '/github/profile') {
        if (!checkRateLimit(ghIpBuckets, clientIp, MAX_GH_REQ_PER_HOUR)) {
          return jsonResponse({ error: 'Too many profile lookups. Try again shortly.' }, 429, origin);
        }
        return handleGitHubProfile(url, env, ctx, origin);
      }

      if (url.pathname === '/github/search') {
        if (!checkRateLimit(ghIpBuckets, clientIp, MAX_GH_REQ_PER_HOUR)) {
          return jsonResponse({ error: 'Too many searches. Try again shortly.' }, 429, origin);
        }
        return handleGitHubSearch(url, env, ctx, origin);
      }

      return jsonResponse({ error: 'Method not allowed' }, 405, origin);
    }

    if (request.method !== 'POST') {
      return jsonResponse({ error: 'Method not allowed' }, 405, origin);
    }

    if (!env.GEMINI_API_KEY) {
      return jsonResponse({ error: 'Worker missing GEMINI_API_KEY secret' }, 500, origin);
    }

    if (!checkRateLimit(aiIpBuckets, clientIp, MAX_AI_REQ_PER_HOUR)) {
      return jsonResponse(
        { error: 'Hourly AI limit reached. Falling back to local mode.' },
        429,
        origin
      );
    }

    let body;
    try {
      body = await request.json();
    } catch {
      return jsonResponse({ error: 'Invalid JSON payload' }, 400, origin);
    }

    const { action, payload } = body || {};

    try {
      if (action === 'parse-cv') {
        const text = String(payload?.text || '').slice(0, 24000);
        const links = Array.isArray(payload?.links) ? payload.links.slice(0, 30) : [];

        if (text.trim().length < 30) {
          return jsonResponse({ error: 'Not enough readable text in CV.' }, 400, origin);
        }

        const prompt = `You are a precise developer resume parser for a GitHub Profile README builder.
Extract structured JSON from the resume text and embedded hyperlinks below.
Return ONLY valid JSON with this exact schema (use "" or [] if not found, never invent fake facts):
{
  "name": "Full name",
  "username": "GitHub username only (no @ or URL)",
  "location": "City, Country",
  "roleCustom": "Concise headline (e.g. Full-Stack Software Engineer · ASP.NET Core · MERN)",
  "statusCustom": "Availability or career goal if stated, else empty string",
  "educationCustom": "Concise degree + institution + year (e.g. BSc CSE, IUBAT 2026)",
  "focusArea": "Top 2-3 core specializations (e.g. .NET, Node, Full-Stack)",
  "bio": "2-3 crisp first-person recruiter-ready sentences summarizing their background and strengths.",
  "email": "email@domain.com",
  "portfolio": "full portfolio URL if present",
  "linkedin": "full linkedin profile URL if present",
  "twitter": "full x or twitter URL if present",
  "skills": ["Up to 20 clean standardized tech names like TypeScript, React, ASP.NET Core, Python, Docker"],
  "projects": [
    {
      "name": "Project Title",
      "category": "Short uppercase tag like FULL-STACK or ML RESEARCH",
      "description": "1 concise sentence describing what it does and key outcome.",
      "stack": "Tech1 · Tech2 · Tech3",
      "url": "GitHub or paper URL if present, else empty string",
      "demoUrl": "Live demo URL if present, else empty string"
    }
  ],
  "journey": [
    {
      "title": "Job title, internship, or degree",
      "organization": "Company or university",
      "period": "e.g. Apr 2026 – Jul 2026",
      "detail": "1 concise line summarizing key impact or focus."
    }
  ]
}
Limit projects to max 4 best items and journey to max 4 milestones.

EMBEDDED HYPERLINKS:
${links.join('\n')}

RESUME TEXT:
${text}`;

        const { parsed, modelUsed } = await callAIJson(env, [{ text: prompt }], 0.15);
        return jsonResponse({ ok: true, modelUsed, data: parsed }, 200, origin);
      }

      if (action === 'analyze-screenshot') {
        const imageBase64 = String(payload?.imageBase64 || '');
        const mimeType = String(payload?.mimeType || 'image/png');

        if (!imageBase64 || imageBase64.length > 3_500_000) {
          return jsonResponse({ error: 'Invalid or oversized image (max ~2.5MB).' }, 400, origin);
        }

        const prompt = `You are a precision GitHub Profile README reverse-engineering engine.
Inspect the README content area of the screenshot (ignore GitHub's left sidebar if visible) and extract its EXACT visual architecture so our renderer faithfully reproduces the layout, alignment, badge color palette, tech grid style, and stats visualization using another developer's real data.

CRITICAL MATCHING RULES:
1. "blueprint.sectionOrder": Include ONLY sections visibly present in the README, in exact top-to-bottom order. Valid keys: "header", "socials", "about", "skills", "projects", "journey", "stats", "footer".
   - If the socials/contacts appear near the bottom (above a footer banner), place "socials" near the end of sectionOrder and set socials.placement = "bottom".
   - If a language radar/bar chart is shown as the main languages/stats section, include "stats" with stats.style = "radar-and-bars".
2. "header.style":
   - "artistic-monochrome": Black/white/grayscale artistic banner or monochrome landscape/scenic header.
   - "artistic-cyber": Dark moody/gothic/anime/neon/cyber visual hero banner with glowing or dramatic art.
   - "svg-banner": Clean graphical gradient/accent banner card.
   - "terminal-box": Monospace/CLI terminal window header.
   - "text-greeting": Plain Markdown heading like "Hi, I'm Name".
   - "minimal-title": Minimal plain title without banner art.
3. "headings.align": Look carefully! If section titles ("About Me", "Technologies", "Statistics", "Contacts") are centered horizontally across the README, set "headings.align": "center". Otherwise "left".
4. "socials.colorMode" and "skills.colorMode":
   - "monochrome-dark": All badges are black/dark-gray with white icons/text (like monochrome B&W profiles).
   - "monochrome-light": All badges are white/light-gray with dark icons/text.
   - "accent-uniform": All badges share ONE uniform accent color (e.g. all teal, all cyan, all purple).
   - "brand-colored": Each badge uses its own colorful brand color (blue, orange, green, etc.).
5. "skills.style":
   - "icon-tiles": Square dark/light app-icon tiles arranged in a neat centered grid (like skillicons.dev).
   - "shields-centered": Centered rows of Shields.io badges without category headers.
   - "shields-categorized": Shields.io badges grouped under Backend/Frontend/Database headers.
   - "shields-inline": Left-aligned inline Shields.io badges.
   - "icon-grid": Card container with categorized skill pills.
   - "minimal-pills": Inline text/code pills.
6. "about.style":
   - "split-visual": Two-column about section (text/bullets on left, graphic/mascot/visual card on right).
   - "bullet-highlights": Intro sentence + bullet points.
   - "paragraph": Paragraph text only.
   - "quote-card": Blockquote card.
   - "terminal-lines": Code block key-value pairs.
7. "stats.style":
   - "radar-and-bars": Language radar/spider chart on left + horizontal language percentage bars on right + 4-column metric bar underneath.
   - "side-by-side-graph": GitHub Stats card + Streak card placed SIDE-BY-SIDE in one row, with a Contribution Activity line graph underneath.
   - "classic-cards": Vertically stacked Streak / Stats / Top Languages cards.
   - "kpi-grid": 4 clean KPI number boxes.
   - "compact-badges": Counter badges only.
   - "none": No stats section visible.
8. "footer.style":
   - "cyber-banner": Wide dark glowing/artistic visual banner at the bottom.
   - "wave-svg": Accent wave footer.
   - "counter-badges": Shields counter badges at bottom.
   - "simple-text": Text/back-to-top footer.
   - "none": No footer.

Return ONLY valid JSON with this exact schema:
{
  "templateId": "Closest fallback from: krishna-template, signature-prism, prism-indigo, terminal-hacker, cyberpunk-neon, bento-studio, minimal-daylight, neo-brutalist, cad-blueprint, editorial-serif, aurora-daylight",
  "fontId": "One of: modern-sans, humanist-ui, developer-mono, editorial-serif, classic-book, geometric-display, technical-grotesk",
  "surfaceMode": "dark or light",
  "radius": "sharp, rounded, or pill",
  "texture": "none, grid, dots, orbs, or scanlines",
  "headerAlign": "left or center",
  "borderStyle": "subtle, gradient, brutalist, or none",
  "theme": {
    "primary": "#HEX primary accent observed in screenshot",
    "accent": "#HEX secondary accent observed in screenshot",
    "surface": "#HEX card background",
    "bannerBg": "#HEX canvas background"
  },
  "styleSummary": "Short 6-10 word description of the cloned layout style",
  "blueprint": {
    "name": "Short 2-4 word layout title",
    "layoutKind": "markdown-shields | svg-cards | hybrid-editorial | terminal-minimal",
    "surfaceMode": "dark | light",
    "alignment": "center | left",
    "sectionOrder": ["header", "socials", "about", "skills", "stats", "footer"],
    "header": {
      "style": "text-greeting | svg-banner | minimal-title | terminal-box | artistic-monochrome | artistic-cyber",
      "greetingPrefix": "Greeting text before name if text-greeting (e.g. Hi, I'm)",
      "greetingEmoji": "Trailing emoji if visible or empty string",
      "showSubtitle": true,
      "showWaveDivider": false
    },
    "socials": {
      "style": "shields-for-the-badge | shields-flat-square | svg-pills | text-links | none",
      "placement": "under-header | bottom | both",
      "colorMode": "monochrome-dark | monochrome-light | accent-uniform | brand-colored"
    },
    "headings": {
      "style": "emoji-markdown | svg-bar | clean-markdown | terminal-comment",
      "align": "center | left",
      "showDivider": true,
      "emojis": {
        "about": "",
        "skills": "",
        "projects": "",
        "journey": "",
        "stats": "",
        "connect": ""
      }
    },
    "about": {
      "style": "bullet-highlights | paragraph | quote-card | terminal-lines | split-visual",
      "useEmojiBullets": true,
      "italicizeIntro": false
    },
    "skills": {
      "style": "shields-categorized | shields-inline | shields-centered | icon-tiles | icon-grid | minimal-pills",
      "badgeStyle": "for-the-badge | flat-square | flat | plastic",
      "colorMode": "monochrome-dark | monochrome-light | accent-uniform | brand-colored",
      "showCategoryHeaders": false
    },
    "projects": {
      "style": "featured-table | cards-2col | markdown-table | compact-list",
      "showRepoBadges": true,
      "maxProjects": 2
    },
    "stats": {
      "style": "classic-cards | side-by-side-graph | radar-and-bars | kpi-grid | compact-badges | none",
      "showStreak": true,
      "showStatsCard": true,
      "showTopLangs": false,
      "showContributionGraph": true,
      "showBottomCounters": false
    },
    "footer": {
      "style": "counter-badges | wave-svg | cyber-banner | simple-text | none"
    },
    "palette": {
      "canvasBg": "#0D1117",
      "cardBg": "#161B22",
      "border": "#30363D",
      "text": "#E6EDF3",
      "muted": "#8B949E",
      "primary": "#14B8A6",
      "accent": "#38BDF8",
      "badgeLabelBg": "#0D1117"
    }
  }
}`;

        const { parsed, modelUsed } = await callAIJson(
          env,
          [{ text: prompt }, { inlineData: { mimeType, data: imageBase64 } }],
          0.12
        );
        return jsonResponse({ ok: true, modelUsed, data: parsed }, 200, origin);
      }

      if (action === 'polish-profile') {
        const prompt = `Polish this GitHub developer profile so it reads cleanly to engineering recruiters.
Keep every fact 100% faithful (do NOT invent companies, metrics, or technologies).
Return ONLY valid JSON:
{
  "roleCustom": "Sharp 3-6 word headline",
  "bio": "2-3 clear, natural first-person sentences (no clichés or buzzword fluff).",
  "projects": [
    {
      "id": "keep exact original id",
      "name": "Clean human-readable project title",
      "description": "1 crisp outcome-oriented sentence under 115 characters."
    }
  ]
}

INPUT PROFILE:
${JSON.stringify(payload || {}).slice(0, 12000)}`;

        const { parsed, modelUsed } = await callAIJson(env, [{ text: prompt }], 0.25);
        return jsonResponse({ ok: true, modelUsed, data: parsed }, 200, origin);
      }

      return jsonResponse({ error: `Unknown action: ${action}` }, 400, origin);
    } catch (err) {
      const status = err?.status === 429 ? 429 : 502;
      return jsonResponse(
        { error: err instanceof Error ? err.message : 'AI processing failed.' },
        status,
        origin
      );
    }
  },
};
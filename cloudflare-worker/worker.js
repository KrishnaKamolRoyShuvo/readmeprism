/**
 * ReadmePrism Free AI & GitHub Proxy Worker
 *
 * POST / (Gemini 3.5 Flash-Lite):
 *  - "parse-cv"           -> Extracts structured ProfileData from CV text + PDF hyperlinks
 *  - "analyze-screenshot" -> Extracts template, font, layout & hex palette from screenshot
 *  - "polish-profile"     -> Rewrites raw GitHub bio & repo descriptions into recruiter copy
 *
 * GET /github/profile?username=<user>   -> Authenticated, trimmed GitHub user + repos (15m edge cache)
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
const MAX_AI_REQ_PER_HOUR = 20;
const MAX_GH_REQ_PER_HOUR = 120;
const WINDOW_MS = 60 * 60 * 1000;

// Bumped to v2 so Cloudflare immediately replaces older 135KB cached entries
const GH_CACHE_NAME = 'readmeprism-gh-v2';
const PROFILE_TTL_SEC = 900; // 15 minutes
const SEARCH_TTL_SEC = 300; // 5 minutes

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
  const [userRes, reposRes] = await Promise.all([
    fetch(`https://api.github.com/users/${encodeURIComponent(username)}`, { headers }),
    fetch(
      `https://api.github.com/users/${encodeURIComponent(username)}/repos?sort=updated&per_page=30`,
      { headers }
    ),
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

  // Keep only the exact fields consumed by src/lib/github.ts (cuts ~135KB -> ~4KB)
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
        topics: Array.isArray(r.topics) ? r.topics.slice(0, 3) : [],
        updated_at: r.updated_at,
      }))
    : [];

  const payload = JSON.stringify({
    ok: true,
    authenticated: Boolean(env.GITHUB_TOKEN),
    user,
    repos,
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

  // Query users first; only search repos when explicitly requested (contains "/") or if 0 users match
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

async function callGemini(apiKey, parts, temperature = 0.2) {
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${encodeURIComponent(
    apiKey
  )}`;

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

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    const err = new Error(`Gemini API error (${res.status}): ${errText.slice(0, 180)}`);
    err.status = res.status;
    throw err;
  }

  const data = await res.json();
  const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!rawText) {
    throw new Error('Gemini returned an empty response.');
  }

  const cleaned = rawText
    .trim()
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/```$/i, '')
    .trim();

  return JSON.parse(cleaned);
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
  "portfolio": "https://...",
  "linkedin": "[https://linkedin.com/in/](https://linkedin.com/in/)...",
  "twitter": "[https://x.com/](https://x.com/)...",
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

        const parsed = await callGemini(env.GEMINI_API_KEY, [{ text: prompt }], 0.15);
        return jsonResponse({ ok: true, data: parsed }, 200, origin);
      }

      if (action === 'analyze-screenshot') {
        const imageBase64 = String(payload?.imageBase64 || '');
        const mimeType = String(payload?.mimeType || 'image/png');

        if (!imageBase64 || imageBase64.length > 3_500_000) {
          return jsonResponse({ error: 'Invalid or oversized image (max ~2.5MB).' }, 400, origin);
        }

        const prompt = `Analyze this UI/GitHub profile screenshot and map its visual design into ReadmePrism design tokens.
Return ONLY valid JSON with this exact schema:
{
  "templateId": "One of: krishna-template, signature-prism, prism-indigo, terminal-hacker, cyberpunk-neon, bento-studio, minimal-daylight, neo-brutalist, cad-blueprint, editorial-serif, aurora-daylight",
  "fontId": "One of: modern-sans, humanist-ui, developer-mono, editorial-serif, classic-book, geometric-display, technical-grotesk",
  "surfaceMode": "dark or light",
  "radius": "sharp, rounded, or pill",
  "texture": "none, grid, dots, orbs, or scanlines",
  "headerAlign": "left or center",
  "borderStyle": "subtle, gradient, brutalist, or none",
  "theme": {
    "primary": "#HEX primary accent with strong contrast",
    "accent": "#HEX secondary accent",
    "surface": "#HEX card background",
    "bannerBg": "#HEX canvas background"
  },
  "styleSummary": "Short 6-10 word description of the matched visual vibe"
}`;

        const parsed = await callGemini(
          env.GEMINI_API_KEY,
          [{ text: prompt }, { inlineData: { mimeType, data: imageBase64 } }],
          0.2
        );
        return jsonResponse({ ok: true, data: parsed }, 200, origin);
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

        const parsed = await callGemini(env.GEMINI_API_KEY, [{ text: prompt }], 0.25);
        return jsonResponse({ ok: true, data: parsed }, 200, origin);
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
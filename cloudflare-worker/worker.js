/**
 * ReadmePrism Free AI Worker (Cloudflare Workers + Gemini 2.5 Flash)
 * Actions:
 *  - "parse-cv"            -> Extracts full structured ProfileData from CV text + PDF hyperlinks
 *  - "analyze-screenshot"  -> Extracts template, font, layout & hex palette from a UI screenshot
 *  - "polish-profile"      -> Rewrites raw GitHub bio & repo descriptions into crisp recruiter copy
 */

const ALLOWED_ORIGINS = new Set([
  'https://krishnakamolroyshuvo.github.io',
  'http://localhost:4321',
  'http://127.0.0.1:4321',
]);

// Lightweight per-isolate rate limiter (blocks rapid script spam)
const ipBuckets = new Map();
const MAX_REQ_PER_HOUR = 20;
const WINDOW_MS = 60 * 60 * 1000;

function corsHeaders(origin) {
  const allowed = ALLOWED_ORIGINS.has(origin)
    ? origin
    : 'https://krishnakamolroyshuvo.github.io';
  return {
    'Access-Control-Allow-Origin': allowed,
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Vary': 'Origin',
  };
}

function jsonResponse(body, status, origin) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json',
      ...corsHeaders(origin),
    },
  });
}

function checkRateLimit(ip) {
  const now = Date.now();
  const entry = ipBuckets.get(ip);
  if (!entry || now > entry.resetAt) {
    ipBuckets.set(ip, { count: 1, resetAt: now + WINDOW_MS });
    return true;
  }
  if (entry.count >= MAX_REQ_PER_HOUR) return false;
  entry.count += 1;
  return true;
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

  // Strip accidental markdown fences if present
  const cleaned = rawText
    .trim()
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/```$/i, '')
    .trim();

  return JSON.parse(cleaned);
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get('Origin') || '';

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: corsHeaders(origin) });
    }

    if (request.method !== 'POST') {
      return jsonResponse({ error: 'Method not allowed' }, 405, origin);
    }

    if (origin && !ALLOWED_ORIGINS.has(origin)) {
      return jsonResponse({ error: 'Origin not allowed' }, 403, origin);
    }

    if (!env.GEMINI_API_KEY) {
      return jsonResponse({ error: 'Worker missing GEMINI_API_KEY secret' }, 500, origin);
    }

    const clientIp = request.headers.get('CF-Connecting-IP') || 'unknown';
    if (!checkRateLimit(clientIp)) {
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
      // 1. AI CV / RESUME PARSER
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

      // 2. AI VISION SCREENSHOT-TO-DESIGN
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
          [
            { text: prompt },
            { inlineData: { mimeType, data: imageBase64 } },
          ],
          0.2
        );
        return jsonResponse({ ok: true, data: parsed }, 200, origin);
      }

      // 3. AI BIO & PROJECT COPY POLISH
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

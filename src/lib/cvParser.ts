import {
  EDUCATION_OPTIONS,
  ROLE_OPTIONS,
  type JourneyItem,
  type ProfileData,
  type ProjectItem,
} from './types';
import { parseCVWithAI } from './geminiClient';
import { sanitizeHref } from './sanitize';

const MAX_CV_BYTES = 10 * 1024 * 1024; // 10 MB safety limit

interface PdfToken {
  x: number;
  y: number;
  w: number;
  str: string;
}

function reconstructLinesFromTokens(tokens: PdfToken[]): string {
  const lines: Array<{ y: number; items: Array<{ x: number; str: string }> }> = [];
  for (const tok of tokens) {
    const existingLine = lines.find((l) => Math.abs(l.y - tok.y) <= 3.5);
    if (existingLine) {
      existingLine.items.push({ x: tok.x, str: tok.str });
    } else {
      lines.push({ y: tok.y, items: [{ x: tok.x, str: tok.str }] });
    }
  }
  lines.sort((a, b) => b.y - a.y);
  return lines
    .map((line) =>
      line.items
        .sort((a, b) => a.x - b.x)
        .map((item) => item.str)
        .join(' ')
        .replace(/\s+/g, ' ')
        .trim()
    )
    .filter(Boolean)
    .join('\n');
}

function detectTwoColumnGutter(tokens: PdfToken[], pageWidth: number): number | null {
  if (tokens.length < 16 || pageWidth < 200) return null;
  let bestGutter: number | null = null;
  let bestCrossings = Infinity;

  for (let ratio = 0.36; ratio <= 0.64; ratio += 0.04) {
    const gx = pageWidth * ratio;
    const crossings = tokens.filter((t) => t.x < gx - 4 && t.x + t.w > gx + 4).length;
    const leftCount = tokens.filter((t) => t.x + t.w <= gx + 4).length;
    const rightCount = tokens.filter((t) => t.x >= gx - 4).length;

    if (leftCount >= 6 && rightCount >= 6 && crossings <= 2 && crossings < bestCrossings) {
      bestCrossings = crossings;
      bestGutter = gx;
    }
  }
  return bestGutter;
}

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>');
}

export interface CVParseOptions {
  useAI?: boolean;
}

export interface CVParseResult {
  patch: Partial<ProfileData>;
  extractedSummary: string[];
  source: 'ai' | 'local';
  fallbackReason?: string;
}

interface ExtractedDoc {
  text: string;
  links: string[];
}

const KNOWN_SKILLS: Array<{ label: string; pattern: RegExp }> = [
  { label: 'TypeScript', pattern: /\btypescript\b/i },
  { label: 'JavaScript', pattern: /\bjavascript\b|\bjs\b/i },
  { label: 'Python', pattern: /\bpython\b/i },
  { label: 'C#', pattern: /\bc#|c\s*sharp\b/i },
  { label: 'C++', pattern: /\bc\+\+/i },
  { label: 'C', pattern: /(?:^|[\s/,·(|])c(?:$|[\s/,·)|])/i },
  { label: 'Java', pattern: /\bjava\b(?!script)/i },
  { label: 'Go', pattern: /\bgolang\b|\bgo\s+1\.\d+/i },
  { label: 'Rust', pattern: /\brust\b/i },
  { label: 'Swift', pattern: /\bswift(?:ui)?\b/i },
  { label: 'Kotlin', pattern: /\bkotlin\b/i },
  { label: 'Dart', pattern: /\bdart\b/i },
  { label: 'PHP', pattern: /\bphp\b/i },
  { label: 'Ruby', pattern: /\bruby\b/i },
  { label: 'SQL', pattern: /\bsql\b/i },
  { label: 'React', pattern: /\breact(?:\.js| native)?\b/i },
  { label: 'Next.js', pattern: /\bnext\.?js\b/i },
  { label: 'Astro', pattern: /\bastro\b/i },
  { label: 'Vue.js', pattern: /\bvue(?:\.js)?\b/i },
  { label: 'Nuxt', pattern: /\bnuxt(?:\.js)?\b/i },
  { label: 'Angular', pattern: /\bangular\b/i },
  { label: 'Svelte', pattern: /\bsvelte(?:kit)?\b/i },
  { label: 'Remix', pattern: /\bremix\b/i },
  { label: 'Tailwind CSS', pattern: /\btailwind(?:\s*css)?\b/i },
  { label: 'HTML5', pattern: /\bhtml5?\b/i },
  { label: 'CSS3', pattern: /\bcss3?\b/i },
  { label: 'Flutter', pattern: /\bflutter\b/i },
  { label: 'Blazor', pattern: /\bblazor\b/i },
  { label: 'Node.js', pattern: /\bnode\.?js\b/i },
  { label: 'Express', pattern: /\bexpress(?:\.js)?\b/i },
  { label: 'NestJS', pattern: /\bnest\.?js\b/i },
  { label: 'ASP.NET Core', pattern: /\basp\.?net(?:\s*core)?\b/i },
  { label: '.NET', pattern: /(?:^|[\s/,·(|])\.net\b/i },
  { label: 'Django', pattern: /\bdjango\b/i },
  { label: 'FastAPI', pattern: /\bfastapi\b/i },
  { label: 'Flask', pattern: /\bflask\b/i },
  { label: 'Spring Boot', pattern: /\bspring\s*boot\b/i },
  { label: 'Laravel', pattern: /\blaravel\b/i },
  { label: 'Ruby on Rails', pattern: /\brails\b|ruby on rails/i },
  { label: 'GraphQL', pattern: /\bgraphql\b/i },
  { label: 'gRPC', pattern: /\bgrpc\b/i },
  { label: 'PostgreSQL', pattern: /\bpostgres(?:ql)?\b/i },
  { label: 'MySQL', pattern: /\bmysql\b/i },
  { label: 'MongoDB', pattern: /\bmongodb\b/i },
  { label: 'Redis', pattern: /\bredis\b/i },
  { label: 'SQL Server', pattern: /\bsql\s*server\b|\bmssql\b/i },
  { label: 'SQLite', pattern: /\bsqlite\b/i },
  { label: 'Prisma', pattern: /\bprisma\b/i },
  { label: 'Drizzle', pattern: /\bdrizzle\b/i },
  { label: 'Supabase', pattern: /\bsupabase\b/i },
  { label: 'Firebase', pattern: /\bfirebase\b/i },
  { label: 'Elasticsearch', pattern: /\belasticsearch\b/i },
  { label: 'Kafka', pattern: /\bkafka\b/i },
  { label: 'WordPress', pattern: /\bwordpress\b/i },
  { label: 'PyTorch', pattern: /\bpytorch\b/i },
  { label: 'TensorFlow', pattern: /\btensorflow\b/i },
  { label: 'OpenCV', pattern: /\bopencv\b/i },
  { label: 'Scikit-learn', pattern: /\bscikit-?learn\b/i },
  { label: 'LangChain', pattern: /\blangchain\b/i },
  { label: 'Docker', pattern: /\bdocker\b/i },
  { label: 'Kubernetes', pattern: /\bkubernetes\b|\bk8s\b/i },
  { label: 'Terraform', pattern: /\bterraform\b/i },
  { label: 'Ansible', pattern: /\bansible\b/i },
  { label: 'Git', pattern: /\bgit\b(?!hub|lab)/i },
  { label: 'GitHub Actions', pattern: /\bgithub\s*actions\b/i },
  { label: 'CI/CD', pattern: /\bci\/cd\b/i },
  { label: 'Linux', pattern: /\blinux\b/i },
  { label: 'Nginx', pattern: /\bnginx\b/i },
  { label: 'Cloudflare', pattern: /\bcloudflare\b/i },
  { label: 'Vercel', pattern: /\bvercel\b/i },
  { label: 'AWS', pattern: /\baws\b|amazon web services/i },
  { label: 'Google Cloud', pattern: /\bgcp\b|google cloud/i },
  { label: 'Azure', pattern: /\bazure\b/i },
  { label: 'Playwright', pattern: /\bplaywright\b/i },
  { label: 'Vitest', pattern: /\bvitest\b/i },
  { label: 'Jest', pattern: /\bjest\b/i },
  { label: 'Cypress', pattern: /\bcypress\b/i },
  { label: 'WebAssembly', pattern: /\bwebassembly\b|\bwasm\b/i },
  { label: 'Solidity', pattern: /\bsolidity\b/i },
  { label: 'Unity', pattern: /\bunity\b/i },
  { label: 'Figma', pattern: /\bfigma\b/i },
];

const RESERVED_GITHUB_PATHS = new Set([
  'sponsors',
  'features',
  'orgs',
  'topics',
  'explore',
  'marketplace',
  'settings',
  'notifications',
  'pulls',
  'issues',
  'about',
  'pricing',
  'enterprise',
  'login',
  'join',
  'search',
]);

/**
 * Reconstructs visual reading lines by grouping PDF text items by Y coordinate (top -> bottom)
 * and sorting each line by X coordinate (left -> right), while also reading hidden PDF link annotations.
 */
async function extractPdfDocument(file: File): Promise<ExtractedDoc> {
  const pdfjsLib = await import('pdfjs-dist');
  const workerMod = await import('pdfjs-dist/build/pdf.worker.min.mjs?url');
  pdfjsLib.GlobalWorkerOptions.workerSrc = workerMod.default;

  const buffer = await file.arrayBuffer();
  const loadingTask = pdfjsLib.getDocument({ data: buffer });

  try {
    const pdf = await loadingTask.promise;
    const pageTexts: string[] = [];
    const linkSet = new Set<string>();

    for (let pageNum = 1; pageNum <= Math.min(pdf.numPages, 6); pageNum++) {
      const page = await pdf.getPage(pageNum);
      const viewport = page.getViewport({ scale: 1 });

      // 1. Extract embedded clickable hyperlinks (LinkedIn, GitHub, Portfolio, mailto)
      try {
        const annotations = (await page.getAnnotations()) as Array<{
          url?: unknown;
          unsafeUrl?: unknown;
        }>;
        for (const annot of annotations) {
          const rawUrl =
            typeof annot.url === 'string'
              ? annot.url
              : typeof annot.unsafeUrl === 'string'
                ? annot.unsafeUrl
                : '';
          if (rawUrl && /^(https?:\/\/|mailto:)/i.test(rawUrl.trim())) {
            linkSet.add(rawUrl.trim());
          }
        }
      } catch {
        // Ignore annotation errors on unusual PDFs
      }

      // 2. Coordinate-sorted + 2-column gutter-aware text reconstruction
      const content = await page.getTextContent();
      const tokens: PdfToken[] = [];

      for (const rawItem of content.items) {
        if (!('str' in rawItem) || !rawItem.str.trim()) continue;
        const transform =
          'transform' in rawItem && Array.isArray(rawItem.transform)
            ? (rawItem.transform as number[])
            : null;
        const x = transform ? Number(transform[4] ?? 0) : 0;
        const y = transform ? Number(transform[5] ?? 0) : 0;
        const w = 'width' in rawItem ? Math.max(0, Number(rawItem.width ?? 0)) : 0;
        tokens.push({ x, y, w, str: rawItem.str });
      }

      const gutterX = detectTwoColumnGutter(tokens, viewport.width);
      let reconstructed = '';
      if (gutterX !== null) {
        // Preserve full-width top header lines (above any multi-column split) first
        const leftTokens = tokens.filter((t) => t.x + t.w * 0.5 < gutterX);
        const rightTokens = tokens.filter((t) => t.x + t.w * 0.5 >= gutterX);
        const leftTop = leftTokens.length ? Math.max(...leftTokens.map((t) => t.y)) : 0;
        const rightTop = rightTokens.length ? Math.max(...rightTokens.map((t) => t.y)) : 0;
        const splitTop = Math.min(leftTop, rightTop) + 18;

        const headerTokens = tokens.filter((t) => t.y > splitTop);
        const leftBody = leftTokens.filter((t) => t.y <= splitTop);
        const rightBody = rightTokens.filter((t) => t.y <= splitTop);

        reconstructed = [
          reconstructLinesFromTokens(headerTokens),
          reconstructLinesFromTokens(leftBody),
          reconstructLinesFromTokens(rightBody),
        ]
          .filter(Boolean)
          .join('\n\n');
      } else {
        reconstructed = reconstructLinesFromTokens(tokens);
      }

      if (reconstructed) {
        pageTexts.push(reconstructed);
      }
    }

    return {
      text: pageTexts.join('\n\n'),
      links: Array.from(linkSet),
    };
  } catch (err) {
    const name = err instanceof Error ? err.name : '';
    const msg = err instanceof Error ? err.message : '';
    if (name === 'PasswordException' || /password/i.test(msg)) {
      throw new Error(
        'This PDF is password-protected. Unlock or export an unprotected PDF/DOCX and try again.'
      );
    }
    if (name === 'InvalidPDFException' || /invalid pdf/i.test(msg)) {
      throw new Error(
        'This file does not appear to be a valid PDF. Try re-exporting it or uploading a .docx/.txt resume.'
      );
    }
    throw err;
  } finally {
    await loadingTask.destroy().catch(() => {});
  }
}

interface MammothApi {
  extractRawText?: (opts: { arrayBuffer: ArrayBuffer }) => Promise<{ value: string }>;
  convertToHtml?: (opts: { arrayBuffer: ArrayBuffer }) => Promise<{ value: string }>;
  default?: {
    extractRawText?: (opts: { arrayBuffer: ArrayBuffer }) => Promise<{ value: string }>;
    convertToHtml?: (opts: { arrayBuffer: ArrayBuffer }) => Promise<{ value: string }>;
  };
}

async function extractDocxDocument(file: File): Promise<ExtractedDoc> {
  const mammothMod = (await import('mammoth')) as unknown as MammothApi;
  const extractRawText = mammothMod.extractRawText ?? mammothMod.default?.extractRawText;
  const convertToHtml = mammothMod.convertToHtml ?? mammothMod.default?.convertToHtml;

  if (!extractRawText) {
    throw new Error('Could not initialize DOCX parser in this browser.');
  }

  const arrayBuffer = await file.arrayBuffer();
  const rawResult = await extractRawText({ arrayBuffer });
  const linkSet = new Set<string>();

  if (convertToHtml) {
    try {
      const htmlResult = await convertToHtml({ arrayBuffer });
      const hrefMatches = htmlResult.value.matchAll(/href="((?:https?:\/\/|mailto:)[^"]+)"/gi);
      for (const match of hrefMatches) {
        if (match[1]) linkSet.add(decodeHtmlEntities(match[1].trim()));
      }
    } catch {
      // Raw text is already available
    }
  }

  return {
    text: rawResult.value || '',
    links: Array.from(linkSet),
  };
}

function guessRolePreset(text: string): string | undefined {
  if (/machine learning|deep learning|ai engineer|data scien/i.test(text)) {
    return ROLE_OPTIONS[3];
  }
  if (/frontend|ui\/ux|front-end/i.test(text)) {
    return ROLE_OPTIONS[1];
  }
  if (/backend|back-end|api developer|systems engineer/i.test(text)) {
    return ROLE_OPTIONS[2];
  }
  if (/mobile|flutter|android|ios developer/i.test(text)) {
    return ROLE_OPTIONS[4];
  }
  if (/devops|cloud engineer|sre|kubernetes/i.test(text)) {
    return ROLE_OPTIONS[5];
  }
  if (/freelance|wordpress/i.test(text)) {
    return ROLE_OPTIONS[7];
  }
  if (/full[- ]?stack|software engineer|software developer/i.test(text)) {
    return ROLE_OPTIONS[0];
  }
  return undefined;
}

function guessEducationPreset(text: string): string | undefined {
  if (/m\.?sc|master of science|masters/i.test(text)) return EDUCATION_OPTIONS[2];
  if (/software engineering/i.test(text) && /b\.?s|bachelor/i.test(text)) return EDUCATION_OPTIONS[1];
  if (/computer science|cse|b\.?sc/i.test(text)) return EDUCATION_OPTIONS[0];
  return undefined;
}

type CvSectionKey = 'summary' | 'experience' | 'projects' | 'education' | 'skills' | 'other';

function detectSectionHeader(line: string): CvSectionKey | null {
  const clean = line.replace(/[:\-_#|*]+$/g, '').trim();
  if (clean.length < 3 || clean.length > 42) return null;
  if (/^(?:summary|profile|about(?:\s+me)?|objective|bio)$/i.test(clean)) return 'summary';
  if (/^(?:work\s+)?(?:experience|employment|career|internships?)$/i.test(clean)) return 'experience';
  if (/^(?:selected\s+|featured\s+|key\s+)?projects?$/i.test(clean)) return 'projects';
  if (/^(?:education|academic(?:\s+background)?|qualifications?)$/i.test(clean)) return 'education';
  if (/^(?:technical\s+)?(?:skills?|technologies|tech\s+stack|tools?)$/i.test(clean)) return 'skills';
  if (/^(?:certifications?|awards?|honors?|languages?|publications?|references?)$/i.test(clean)) return 'other';
  return null;
}

function splitResumeSections(rawText: string): Record<CvSectionKey, string[]> {
  const buckets: Record<CvSectionKey, string[]> = {
    summary: [],
    experience: [],
    projects: [],
    education: [],
    skills: [],
    other: [],
  };
  let current: CvSectionKey | null = null;
  for (const rawLine of rawText.split(/\r?\n/)) {
    const line = rawLine.replace(/\s+/g, ' ').trim();
    if (!line) continue;
    const hdr = detectSectionHeader(line);
    if (hdr) {
      current = hdr;
      continue;
    }
    if (current) buckets[current].push(line);
  }
  return buckets;
}

const DATE_RANGE_RE =
  /((?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)[a-z]*\.?\s+\d{4}|\d{4})\s*(?:-|–|—|to)\s*((?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)[a-z]*\.?\s+\d{4}|\d{4}|Present|Current|Now)/i;

function extractLocalJourney(expLines: string[], eduLines: string[]): JourneyItem[] {
  const items: JourneyItem[] = [];
  for (let i = 0; i < expLines.length && items.length < 3; i += 1) {
    const line = expLines[i];
    if (/^[•\-*▪]\s+/.test(line)) continue;
    const dateMatch = line.match(DATE_RANGE_RE);
    const nextLine = expLines[i + 1] ?? '';
    const nextDate = nextLine.match(DATE_RANGE_RE);

    if (dateMatch || nextDate) {
      const period = (dateMatch?.[0] ?? nextDate?.[0] ?? '').trim();
      const head = line
        .replace(DATE_RANGE_RE, '')
        .replace(/[|•·]+$/g, '')
        .trim();
      const parts = head.split(/\s+(?:@|at|\||–|-)\s+/i).map((p) => p.trim()).filter(Boolean);
      const title = parts[0] || head || 'Software Engineer';
      const organization =
        parts[1] ||
        (nextDate ? nextLine.replace(DATE_RANGE_RE, '').replace(/[|•·]+$/g, '').trim() : '') ||
        'Organization';
      const detailSource = expLines[i + (nextDate ? 2 : 1)] ?? '';
      const detail = detailSource.replace(/^[•\-*▪]\s+/, '').slice(0, 140);

      if (title.length >= 2) {
        items.push({
          id: `cv-exp-${items.length + 1}`,
          title: title.slice(0, 72),
          organization: organization.slice(0, 64),
          period,
          detail,
        });
      }
    }
  }

  for (let i = 0; i < eduLines.length && items.length < 4; i += 1) {
    const line = eduLines[i];
    if (/b\.?sc|b\.?s\.?|m\.?sc|m\.?s\.?|bachelor|master|university|institute|college/i.test(line)) {
      const yearMatch = line.match(/\b(19|20)\d{2}\b/);
      const period = line.match(DATE_RANGE_RE)?.[0] ?? yearMatch?.[0] ?? '';
      const clean = line.replace(DATE_RANGE_RE, '').trim();
      const parts = clean.split(/\s*(?:@|at|\||,|–|-)\s*/i).map((p) => p.trim()).filter(Boolean);
      items.push({
        id: `cv-edu-${items.length + 1}`,
        title: (parts[0] || clean).slice(0, 72),
        organization: (parts[1] || 'University').slice(0, 64),
        period,
        detail: '',
      });
      break;
    }
  }

  return items;
}

function extractLocalProjects(
  projLines: string[],
  links: string[],
  skills: string[]
): ProjectItem[] {
  const out: ProjectItem[] = [];
  for (let i = 0; i < projLines.length && out.length < 4; i += 1) {
    const line = projLines[i];
    if (/^[•\-*▪]\s+/.test(line) && line.length > 65) continue;
    const cleanHead = line.replace(/^[•\-*▪]\s+/, '').trim();
    if (cleanHead.length < 3 || cleanHead.length > 90) continue;

    const splitTitle = cleanHead.split(/\s*(?:\||—|–|:)\s*/);
    const name = splitTitle[0].replace(/https?:\/\/\S+/gi, '').trim().slice(0, 48);
    if (!name || name.split(' ').length > 7) continue;

    const inlineRest = splitTitle.slice(1).join(' · ').trim();
    const nextLine = projLines[i + 1] && /^[•\-*▪]/.test(projLines[i + 1])
      ? projLines[i + 1].replace(/^[•\-*▪]\s+/, '').trim()
      : inlineRest;
    const slug = name.toLowerCase().replace(/[^a-z0-9]/g, '');
    const matchedUrl =
      links.find((l) => l.toLowerCase().includes(slug) && /github\.com/i.test(l)) ?? '';
    const matchedDemo =
      links.find((l) => l.toLowerCase().includes(slug) && !/github\.com/i.test(l)) ?? '';
    const stackHints = KNOWN_SKILLS.filter((s) =>
      s.pattern.test(`${cleanHead} ${nextLine}`)
    )
      .map((s) => s.label)
      .slice(0, 3);

    out.push({
      id: `cv-proj-${out.length + 1}`,
      name,
      description: (nextLine || 'Featured project from resume.').slice(0, 140),
      url: matchedUrl ? sanitizeHref(matchedUrl, { allowMailto: false }) : '',
      demoUrl: matchedDemo ? sanitizeHref(matchedDemo, { allowMailto: false }) : '',
      stack: (stackHints.length > 0 ? stackHints : skills.slice(0, 3)).join(' · '),
      category: 'PROJECT',
    });
  }
  return out;
}

function parseCVLocally(rawText: string, links: string[]): Omit<CVParseResult, 'source'> {
  const combinedSource = `${rawText}\n${links.join('\n')}`;
  const patch: Partial<ProfileData> = {};
  const extractedSummary: string[] = [];
  const sections = splitResumeSections(rawText);

  // 1. Email (check both mailto: annotations and raw text)
  const mailtoLink = links.find((l) => l.toLowerCase().startsWith('mailto:'));
  const emailMatch = combinedSource.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/);
  if (mailtoLink) {
    patch.email = mailtoLink.replace(/^mailto:/i, '').split('?')[0].trim();
    extractedSummary.push('email');
  } else if (emailMatch) {
    patch.email = emailMatch[0];
    extractedSummary.push('email');
  }

  // 2. GitHub username (filter reserved GitHub routes)
  const ghMatches = combinedSource.matchAll(/github\.com\/([a-zA-Z0-9-]{2,39})(?=[/?#\s]|$)/gi);
  for (const m of ghMatches) {
    const candidate = m[1];
    if (candidate && !RESERVED_GITHUB_PATHS.has(candidate.toLowerCase())) {
      patch.username = candidate;
      extractedSummary.push(`@${candidate}`);
      break;
    }
  }

  // 3. LinkedIn & X/Twitter URLs
  const liMatch = combinedSource.match(/(?:https?:\/\/)?(?:www\.)?linkedin\.com\/in\/[a-zA-Z0-9_-]+/i);
  if (liMatch) {
    const safeLi = sanitizeHref(liMatch[0], { allowMailto: false });
    if (safeLi) {
      patch.linkedin = safeLi;
      extractedSummary.push('LinkedIn');
    }
  }

  const twMatch = combinedSource.match(/(?:https?:\/\/)?(?:www\.)?(?:x|twitter)\.com\/([a-zA-Z0-9_]{2,20})/i);
  if (twMatch && !/^(?:intent|share|home|explore)$/i.test(twMatch[1])) {
    const safeTw = sanitizeHref(twMatch[0], { allowMailto: false });
    if (safeTw) patch.twitter = safeTw;
  }

  // 4. Portfolio URL
  const textUrls = rawText.match(/https?:\/\/[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}(?:\/[^\s,)]*)?/gi) ?? [];
  const allUrls = [...links.filter((l) => /^https?:\/\//i.test(l)), ...textUrls];
  const portfolioUrl = allUrls.find(
    (u) => !/github\.com|linkedin\.com|twitter\.com|x\.com|facebook\.com|instagram\.com|doi\.org/i.test(u)
  );
  if (portfolioUrl) {
    const safePort = sanitizeHref(portfolioUrl.replace(/[.,;)]+$/, ''), { allowMailto: false });
    if (safePort) {
      patch.portfolio = safePort;
      extractedSummary.push('portfolio');
    }
  }

  // 5. Name (supports Unicode accented/diacritic letters at visual top of document)
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.replace(/\s+/g, ' ').trim())
    .filter((l) => l.length >= 3 && l.length <= 48);

  const nameIdx = lines.findIndex(
    (line) =>
      !/resume|curriculum vitae|cv|email|phone|http|@|\d{4}/i.test(line) &&
      /^[\p{L}][\p{L}\p{M} .'-]+$/u.test(line) &&
      line.split(' ').length >= 2 &&
      line.split(' ').length <= 5
  );
  if (nameIdx !== -1) {
    patch.name = lines[nameIdx];
    extractedSummary.push('name');

    // Check line right below name for a clean headline
    const nextLine = lines[nameIdx + 1] ?? '';
    if (
      nextLine.length >= 6 &&
      nextLine.length <= 68 &&
      !/@|http|\+?\d{6,}/i.test(nextLine) &&
      !detectSectionHeader(nextLine)
    ) {
      patch.roleCustom = nextLine;
    }
  }

  // 6. Location (e.g. Dhaka, Bangladesh or San Francisco, CA or Remote)
  const locMatch = rawText
    .slice(0, 600)
    .match(/\b([A-Z][a-zA-Z.'-]+(?:\s+[A-Z][a-zA-Z.'-]+)?,\s*(?:[A-Z]{2}|[A-Z][a-zA-Z.'-]+))\b/);
  if (locMatch && !/university|college|institute/i.test(locMatch[1])) {
    patch.location = locMatch[1].trim();
  }

  // 7. Skills (scan text stripped of URLs/emails so .net domains never false-positive)
  const textWithoutUrls = rawText
    .replace(/https?:\/\/\S+/gi, ' ')
    .replace(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g, ' ');
  const foundSkills = KNOWN_SKILLS.filter((s) => s.pattern.test(textWithoutUrls)).map(
    (s) => s.label
  );
  if (foundSkills.length > 0) {
    patch.skills = foundSkills.slice(0, 20);
    patch.focusArea = foundSkills.slice(0, 4).join(', ');
    extractedSummary.push(`${foundSkills.length} skills`);
  }

  // 8. Role & Education presets + specific education line
  const roleGuess = guessRolePreset(rawText);
  if (roleGuess) patch.rolePreset = roleGuess;

  const eduGuess = guessEducationPreset(rawText);
  if (eduGuess) patch.educationPreset = eduGuess;
  if (sections.education.length > 0) {
    const eduLine = sections.education.find((l) =>
      /b\.?sc|b\.?s\.?|m\.?sc|m\.?s\.?|bachelor|master|ph\.?d|cse|computer science|engineering/i.test(l)
    );
    if (eduLine) patch.educationCustom = eduLine.slice(0, 80);
  }

  // 9. Bio / Summary paragraph (prefer multi-line Summary section, fallback to regex)
  if (sections.summary.length > 0) {
    const joined = sections.summary.slice(0, 3).join(' ').replace(/\s+/g, ' ').trim();
    if (joined.length >= 35) {
      patch.bio = joined.slice(0, 340);
      extractedSummary.push('bio');
    }
  } else {
    const summaryMatch = rawText.match(
      /(?:summary|profile|about me|objective)\s*[:\-]?\s*([^\n]{45,280})/i
    );
    if (summaryMatch) {
      patch.bio = summaryMatch[1].replace(/\s+/g, ' ').trim();
      extractedSummary.push('bio');
    }
  }

  // 10. Structured Projects & Experience / Education Journey
  const localProjects = extractLocalProjects(sections.projects, allUrls, foundSkills);
  if (localProjects.length > 0) {
    patch.projects = localProjects;
    extractedSummary.push(`${localProjects.length} projects`);
  }

  const localJourney = extractLocalJourney(sections.experience, sections.education);
  if (localJourney.length > 0) {
    patch.journey = localJourney;
    extractedSummary.push(`${localJourney.length} milestones`);
  }

  return { patch, extractedSummary };
}

function scrubSensitivePhoneNumbers(text: string): string {
  return text.replace(
    /(?:\+?\d{1,3}[\s.-]?)?(?:\(?\d{3}\)?[\s.-]?)\d{3}[\s.-]?\d{4}/g,
    '[PHONE]'
  );
}

export async function parseCVFile(
  file: File,
  options: CVParseOptions = {}
): Promise<CVParseResult> {
  const { useAI = false } = options;
  if (file.size > MAX_CV_BYTES) {
    throw new Error('Resume file exceeds the 10 MB limit. Please upload a smaller PDF, DOCX, or TXT file.');
  }

  const lower = file.name.toLowerCase();
  let doc: ExtractedDoc;

  if (lower.endsWith('.pdf')) {
    doc = await extractPdfDocument(file);
  } else if (lower.endsWith('.docx')) {
    doc = await extractDocxDocument(file);
  } else if (lower.endsWith('.txt') || lower.endsWith('.md')) {
    const text = await file.text();
    const links = text.match(/https?:\/\/[^\s,)]+/gi) ?? [];
    doc = { text, links };
  } else {
    throw new Error('Please upload a .pdf, .docx, or .txt CV file.');
  }

  if (doc.text.trim().length < 25) {
    throw new Error(
      'This file looks like a scanned image PDF with no selectable text. Try exporting a text-based PDF/DOCX or import by GitHub username.'
    );
  }

  // Always compute deterministic local baseline first (captures exact mailto/URLs/sections reliably)
  const local = parseCVLocally(doc.text, doc.links);

  if (!useAI) {
    return {
      ...local,
      source: 'local',
    };
  }

  // Opt-in AI extraction via Cloudflare Worker (scrub phone numbers first)
  try {
    const ai = await parseCVWithAI(scrubSensitivePhoneNumbers(doc.text), doc.links);
    const mergedPatch: Partial<ProfileData> = {
      ...local.patch,
      ...ai.patch,
      email: ai.patch.email || local.patch.email,
      username: ai.patch.username || local.patch.username,
      linkedin: ai.patch.linkedin || local.patch.linkedin,
      portfolio: ai.patch.portfolio || local.patch.portfolio,
      twitter: ai.patch.twitter || local.patch.twitter,
      skills:
        ai.patch.skills && ai.patch.skills.length > 0 ? ai.patch.skills : local.patch.skills,
      projects:
        ai.patch.projects && ai.patch.projects.length > 0
          ? ai.patch.projects
          : local.patch.projects,
      journey:
        ai.patch.journey && ai.patch.journey.length > 0
          ? ai.patch.journey
          : local.patch.journey,
    };

    const summary =
      ai.extractedSummary.length > 0 ? ai.extractedSummary : local.extractedSummary;

    return {
      patch: mergedPatch,
      extractedSummary: summary,
      source: 'ai',
    };
  } catch {
    return {
      ...local,
      source: 'local',
      fallbackReason:
        'AI enhancement was unavailable right now, so high-accuracy local browser parsing was used instead.',
    };
  }
}
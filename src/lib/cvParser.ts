import {
  EDUCATION_OPTIONS,
  ROLE_OPTIONS,
  type CertificationItem,
  type JourneyItem,
  type ProfileData,
  type ProjectItem,
  type PublicationItem,
} from './types';
import { sanitizeHref } from './sanitize';
import {
  KNOWN_SKILLS,
  dedupeSkillList,
  extractSkillsFromText,
} from './cvSkillsCatalog';

const MAX_CV_BYTES = 10 * 1024 * 1024; // 10 MB safety limit

export interface PdfToken {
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

/**
 * Reconstructs readable text from coordinate-positioned PDF tokens, preserving
 * full-width top headers before splitting left/right columns when a 2-column gutter exists.
 */
export function reconstructPdfPageText(tokens: PdfToken[], pageWidth: number): string {
  if (tokens.length === 0) return '';
  const gutterX = detectTwoColumnGutter(tokens, pageWidth);
  if (gutterX === null) {
    return reconstructLinesFromTokens(tokens);
  }

  const leftTokens = tokens.filter((t) => t.x + t.w * 0.5 < gutterX);
  const rightTokens = tokens.filter((t) => t.x + t.w * 0.5 >= gutterX);
  const leftTop = leftTokens.length ? Math.max(...leftTokens.map((t) => t.y)) : 0;
  const rightTop = rightTokens.length ? Math.max(...rightTokens.map((t) => t.y)) : 0;
  const splitTop = Math.min(leftTop, rightTop) + 18;

  const headerTokens = tokens.filter((t) => t.y > splitTop);
  const leftBody = leftTokens.filter((t) => t.y <= splitTop);
  const rightBody = rightTokens.filter((t) => t.y <= splitTop);

  return [
    reconstructLinesFromTokens(headerTokens),
    reconstructLinesFromTokens(leftBody),
    reconstructLinesFromTokens(rightBody),
  ]
    .filter(Boolean)
    .join('\n\n');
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

      const reconstructed = reconstructPdfPageText(tokens, viewport.width);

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

type CvSectionKey =
  | 'summary'
  | 'experience'
  | 'projects'
  | 'education'
  | 'skills'
  | 'publications'
  | 'awards'
  | 'certifications'
  | 'other';

const BULLET_LINE_RE = /^[•\-*▪◦‣▸➤]\s+/;

function detectSectionHeader(line: string): CvSectionKey | null {
  const clean = line
    .replace(/^[#•▪*—\-\s]+/, '')
    .replace(/[:\-_#|*]+$/g, '')
    .trim();
  if (clean.length < 3 || clean.length > 48) return null;
  if (/^(?:summary|profile|about(?:\s+me)?|objective|bio|(?:professional|executive)\s+summary)$/i.test(clean)) {
    return 'summary';
  }
  if (/^(?:(?:work|professional|relevant)\s+)?(?:experience|employment|career|work\s+history|internships?)$/i.test(clean)) {
    return 'experience';
  }
  if (/^(?:(?:selected|featured|key|personal|academic)\s+)?(?:projects?|open\s+source(?:\s+projects?)?)$/i.test(clean)) {
    return 'projects';
  }
  if (/^(?:education|academic(?:\s+background)?|qualifications?)$/i.test(clean)) {
    return 'education';
  }
  if (/^(?:(?:technical|core)\s+)?(?:skills?(?:\s*(?:&|and)\s*(?:tools?|technologies))?|technologies|tech\s+stack|core\s+competencies|tools?)$/i.test(clean)) {
    return 'skills';
  }
  if (/^(?:(?:selected|peer[- ]reviewed|research)\s+)?(?:publications?|papers?|research(?:\s+papers?)?)$/i.test(clean)) {
    return 'publications';
  }
  if (/^(?:awards?(?:\s*(?:&|and)\s*honors?)?|honors?(?:\s*(?:&|and)\s*awards?)?|achievements?|distinctions?)$/i.test(clean)) {
    return 'awards';
  }
  if (/^(?:(?:licenses?\s*(?:&|and)\s*)?certifications?|certificates?)$/i.test(clean)) {
    return 'certifications';
  }
  if (/^(?:languages?|references?)$/i.test(clean)) {
    return 'other';
  }
  return null;
}

function splitResumeSections(rawText: string): Record<CvSectionKey, string[]> {
  const buckets: Record<CvSectionKey, string[]> = {
    summary: [],
    experience: [],
    projects: [],
    education: [],
    skills: [],
    publications: [],
    awards: [],
    certifications: [],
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
    if (BULLET_LINE_RE.test(line)) continue;
    const dateMatch = line.match(DATE_RANGE_RE);
    const nextLine = expLines[i + 1] ?? '';
    const nextDate = !BULLET_LINE_RE.test(nextLine) ? nextLine.match(DATE_RANGE_RE) : null;

    if (dateMatch || nextDate) {
      const period = (dateMatch?.[0] ?? nextDate?.[0] ?? '').trim();
      const head = line
        .replace(DATE_RANGE_RE, '')
        .replace(/[|•·—–-]+$/g, '')
        .trim();
      const parts = head.split(/\s+(?:@|at|\||—|–|-)\s+/i).map((p) => p.trim()).filter(Boolean);
      const title = parts[0] || head || 'Software Engineer';

      let organization = parts[1] || '';
      if (!organization && nextDate) {
        organization = nextLine
          .replace(DATE_RANGE_RE, '')
          .replace(/^[|•·—–\s-]+|[|•·—–\s-]+$/g, '')
          .trim();
      }
      if (!organization) organization = 'Organization';

      const detailStart = i + (nextDate ? 2 : 1);
      const bullets: string[] = [];
      for (let b = detailStart; b < expLines.length && bullets.length < 2; b += 1) {
        const candidate = expLines[b];
        if (!BULLET_LINE_RE.test(candidate)) break;
        if (DATE_RANGE_RE.test(candidate)) break;
        bullets.push(candidate.replace(BULLET_LINE_RE, '').trim());
      }
      const fallbackDetail =
        bullets.length === 0 && expLines[detailStart] && !DATE_RANGE_RE.test(expLines[detailStart])
          ? expLines[detailStart].replace(BULLET_LINE_RE, '').trim()
          : '';
      const detail = (bullets.join(' ') || fallbackDetail).slice(0, 140);

      if (title.length >= 2) {
        items.push({
          id: `cv-exp-${items.length + 1}`,
          title: title.slice(0, 72),
          organization: organization.slice(0, 64),
          period,
          detail,
        });
      }

      // Advance past wrapped date line + bullets so nextLine is never re-parsed as a second job
      if (nextDate) i += 1;
      i += bullets.length;
    }
  }

  for (let i = 0; i < eduLines.length && items.length < 4; i += 1) {
    const line = eduLines[i];
    if (BULLET_LINE_RE.test(line)) continue;
    if (/b\.?sc|b\.?s\.?|m\.?sc|m\.?s\.?|ph\.?d|bachelor|master|university|institute|college/i.test(line)) {
      const nextLine = eduLines[i + 1] ?? '';
      const nextHasOrgOrYear =
        Boolean(nextLine) &&
        !BULLET_LINE_RE.test(nextLine) &&
        /university|institute|college|\b(19|20)\d{2}\b|gpa/i.test(nextLine);

      const dateMatch = line.match(DATE_RANGE_RE) ?? (nextHasOrgOrYear ? nextLine.match(DATE_RANGE_RE) : null);
      const yearMatch =
        line.match(/\b(19|20)\d{2}\b/) ?? (nextHasOrgOrYear ? nextLine.match(/\b(19|20)\d{2}\b/) : null);
      const period = (dateMatch?.[0] ?? yearMatch?.[0] ?? '').trim();

      const clean = line.replace(DATE_RANGE_RE, '').replace(/\b(19|20)\d{2}\b/g, '').trim();
      const parts = clean.split(/\s*(?:@|at|\||,|—|–|-)\s*/i).map((p) => p.trim()).filter(Boolean);

      let organization = parts[1] || '';
      if (!organization && nextHasOrgOrYear) {
        organization = nextLine
          .replace(DATE_RANGE_RE, '')
          .replace(/\b(19|20)\d{2}\b/g, '')
          .split(/\s*(?:\||·|,)\s*/)[0]
          .trim();
      }

      items.push({
        id: `cv-edu-${items.length + 1}`,
        title: (parts[0] || clean).slice(0, 72),
        organization: (organization || 'University').slice(0, 64),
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
    // Never treat bullet detail lines as new project headers
    if (BULLET_LINE_RE.test(line)) continue;
    const cleanHead = line.trim();
    if (cleanHead.length < 3 || cleanHead.length > 120) continue;

    // Parse Markdown link [Name](url) or bare URL on the header line
    const mdLinkMatch = cleanHead.match(/\[([^\]]{2,56})\]\((https?:\/\/[^\s)]+)\)/i);
    const bareUrlMatch = cleanHead.match(/https?:\/\/[^\s)]+/i);
    const headerUrl = mdLinkMatch?.[2] ?? bareUrlMatch?.[0] ?? '';

    const normalizedHead = cleanHead
      .replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/gi, '$1')
      .replace(/https?:\/\/\S+/gi, '')
      .trim();

    const splitTitle = normalizedHead.split(/\s*(?:\||—|–|:)\s*/);
    const name = splitTitle[0].trim().slice(0, 48);
    if (!name || name.split(' ').length > 7) continue;

    const inlineRest = splitTitle.slice(1).join(' · ').trim();
    const bullets: string[] = [];
    for (let b = i + 1; b < projLines.length && bullets.length < 2; b += 1) {
      if (!BULLET_LINE_RE.test(projLines[b])) break;
      bullets.push(projLines[b].replace(BULLET_LINE_RE, '').trim());
    }
    const descText = bullets.join(' ') || inlineRest || 'Featured project from resume.';

    const slug = name.toLowerCase().replace(/[^a-z0-9]/g, '');
    const matchedUrl =
      (headerUrl && /github\.com/i.test(headerUrl) ? headerUrl : '') ||
      links.find((l) => slug.length >= 3 && l.toLowerCase().includes(slug) && /github\.com/i.test(l)) ||
      '';
    const matchedDemo =
      (headerUrl && !/github\.com/i.test(headerUrl) ? headerUrl : '') ||
      links.find((l) => slug.length >= 3 && l.toLowerCase().includes(slug) && !/github\.com/i.test(l)) ||
      '';

    const stackHints = KNOWN_SKILLS.filter((s) =>
      s.pattern.test(`${normalizedHead} ${descText}`)
    )
      .map((s) => s.label)
      .slice(0, 3);

    out.push({
      id: `cv-proj-${out.length + 1}`,
      name,
      description: descText.slice(0, 140),
      url: matchedUrl ? sanitizeHref(matchedUrl, { allowMailto: false }) : '',
      demoUrl: matchedDemo ? sanitizeHref(matchedDemo, { allowMailto: false }) : '',
      stack: (stackHints.length > 0 ? stackHints : skills.slice(0, 3)).join(' · '),
      category: 'PROJECT',
    });

    i += bullets.length;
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

  // 4. Portfolio URL (prefer top header block; exclude social & academic paper domains)
  const NON_PORTFOLIO_DOMAIN_RE =
    /github\.com|linkedin\.com|twitter\.com|x\.com|facebook\.com|instagram\.com|doi\.org|arxiv\.org|springer\.com|ieee\.org|coursera\.org|udemy\.com|credly\.com/i;
  const headerBlock = rawText.slice(0, 650);
  const headerUrls = headerBlock.match(/https?:\/\/[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}(?:\/[^\s,)]*)?/gi) ?? [];
  const textUrls = rawText.match(/https?:\/\/[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}(?:\/[^\s,)]*)?/gi) ?? [];
  const allUrls = [...links.filter((l) => /^https?:\/\//i.test(l)), ...textUrls];
  const portfolioUrl =
    headerUrls.find((u) => !NON_PORTFOLIO_DOMAIN_RE.test(u)) ??
    allUrls.find((u) => !NON_PORTFOLIO_DOMAIN_RE.test(u));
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

  // 6. Location (e.g. Dhaka, Bangladesh or San Francisco, CA or Remote) — scan header lines before first section
  const headerTopLines: string[] = [];
  for (const rawLine of rawText.split(/\r?\n/)) {
    const t = rawLine.trim();
    if (!t) continue;
    if (detectSectionHeader(t)) break;
    headerTopLines.push(t);
    if (headerTopLines.length >= 10) break;
  }
  const topHeaderBlock = headerTopLines.join('\n');
  const locMatch = topHeaderBlock.match(
    /\b([A-Z][a-zA-Z.'-]+(?:[ \t]+[A-Z][a-zA-Z.'-]+)?,[ \t]*(?:[A-Z]{2}|[A-Z][a-zA-Z.'-]+))\b/
  );
  if (
    locMatch &&
    !/university|college|institute|skills|tools/i.test(locMatch[1]) &&
    !KNOWN_SKILLS.some((s) => s.label.toLowerCase() === locMatch[1].split(',')[0].trim().toLowerCase())
  ) {
    patch.location = locMatch[1].trim();
  } else if (/(?:^|[\s|·•])Remote\b/i.test(topHeaderBlock)) {
    patch.location = 'Remote';
  }

  // 7. Skills (scan text stripped of URLs/emails so .net domains never false-positive)
  const foundSkills = extractSkillsFromText(rawText);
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

  // 11. Publications, Awards & Certifications
  const localPublications = extractLocalPublications(
    sections.publications,
    sections.awards,
    allUrls
  );
  if (localPublications.length > 0) {
    patch.publications = localPublications;
    extractedSummary.push(`${localPublications.length} publications`);
  }

  const localCerts = extractLocalCertifications(sections.certifications, allUrls);
  if (localCerts.length > 0) {
    patch.certifications = localCerts;
    extractedSummary.push(`${localCerts.length} certifications`);
  }

  return { patch, extractedSummary };
}

const YEAR_RE = /\b(19|20)\d{2}\b/;
const INLINE_URL_RE = /https?:\/\/[^\s,)]+/i;
const ACADEMIC_URL_RE = /(?:doi\.org|arxiv\.org|springer\.com|ieeexplore\.ieee\.org|dl\.acm\.org|openreview\.net)/i;

function matchUrlForLine(line: string, candidateUrls: string[], preferAcademic = false): string {
  const inline = line.match(INLINE_URL_RE)?.[0];
  if (inline) return sanitizeHref(inline, { allowMailto: false });

  const doiMatch = line.match(/\b(10\.\d{4,9}\/[-._;()/:A-Z0-9]+)\b/i);
  if (doiMatch) return sanitizeHref(`https://doi.org/${doiMatch[1]}`, { allowMailto: false });

  const lowerWords = line
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length >= 4);
  for (const url of candidateUrls) {
    const lowUrl = url.toLowerCase();
    if (preferAcademic && !ACADEMIC_URL_RE.test(lowUrl)) continue;
    if (lowerWords.some((w) => lowUrl.includes(w))) {
      return sanitizeHref(url, { allowMailto: false });
    }
  }
  return '';
}

function extractLocalPublications(
  pubLines: string[],
  awardLines: string[],
  allUrls: string[]
): PublicationItem[] {
  const out: PublicationItem[] = [];
  const pushGroup = (lines: string[], kind: 'publication' | 'award') => {
    for (const rawLine of lines) {
      if (out.length >= 8) break;
      const line = rawLine.replace(BULLET_LINE_RE, '').trim();
      if (line.length < 6) continue;
      const url = matchUrlForLine(line, allUrls, kind === 'publication');
      const year = line.match(YEAR_RE)?.[0] ?? '';
      const stripped = line
        .replace(INLINE_URL_RE, '')
        .replace(/\bDOI\s*:\s*\S+/gi, '')
        .replace(/[()[\]]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
      const parts = stripped
        .split(/\s*[|—–·]\s*|\s+-\s+/)
        .map((p) => p.replace(/\b(19|20)\d{2}\b/g, '').trim())
        .filter((p) => p.length >= 2);
      const title = (parts[0] || stripped.replace(YEAR_RE, '').trim()).slice(0, 120);
      const venue = (parts[1] || (kind === 'publication' ? 'Research Publication' : 'Honor / Award')).slice(0, 80);
      if (title.length < 4) continue;
      out.push({
        id: `cv-${kind === 'publication' ? 'pub' : 'awd'}-${out.length + 1}`,
        kind,
        title,
        venue,
        year,
        url,
      });
    }
  };
  pushGroup(pubLines, 'publication');
  pushGroup(awardLines, 'award');
  return out;
}

function extractLocalCertifications(
  certLines: string[],
  allUrls: string[]
): CertificationItem[] {
  const out: CertificationItem[] = [];
  for (const rawLine of certLines) {
    if (out.length >= 8) break;
    const line = rawLine.replace(BULLET_LINE_RE, '').trim();
    if (line.length < 5) continue;
    const url = matchUrlForLine(line, allUrls, false);
    const year = line.match(YEAR_RE)?.[0] ?? '';
    const stripped = line
      .replace(INLINE_URL_RE, '')
      .replace(/[()[\]]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    const parts = stripped
      .split(/\s*[|—–·]\s*|\s+-\s+/)
      .map((p) => p.replace(/\b(19|20)\d{2}\b/g, '').trim())
      .filter((p) => p.length >= 2);
    const name = (parts[0] || stripped.replace(YEAR_RE, '').trim()).slice(0, 100);
    const issuer = (parts[1] || 'Certified Issuer').slice(0, 72);
    if (name.length < 3) continue;
    out.push({
      id: `cv-cert-${out.length + 1}`,
      name,
      issuer,
      year,
      url,
    });
  }
  return out;
}

/**
 * Deterministic text-based CV parser entrypoint (usable in browser & unit tests).
 */
export function parseCVText(
  rawText: string,
  links: string[] = []
): Omit<CVParseResult, 'source'> {
  const inlineUrls = rawText.match(/https?:\/\/[^\s,)]+/gi) ?? [];
  const mergedLinks = Array.from(new Set([...links, ...inlineUrls]));
  return parseCVLocally(rawText, mergedLinks);
}

/**
 * Merges deterministic local CV extraction with optional AI-enhanced extraction,
 * preserving exact email/URLs and deduplicating combined skill lists.
 */
export function mergeAiAndLocalPatches(
  local: Omit<CVParseResult, 'source'>,
  ai: Omit<CVParseResult, 'source'>
): CVParseResult {
  const mergedSkills = dedupeSkillList(ai.patch.skills, local.patch.skills, 20);
  const mergedPatch: Partial<ProfileData> = {
    ...local.patch,
    ...ai.patch,
    email: ai.patch.email || local.patch.email,
    username: ai.patch.username || local.patch.username,
    linkedin: ai.patch.linkedin || local.patch.linkedin,
    portfolio: ai.patch.portfolio || local.patch.portfolio,
    twitter: ai.patch.twitter || local.patch.twitter,
    skills: mergedSkills.length > 0 ? mergedSkills : local.patch.skills,
    projects:
      ai.patch.projects && ai.patch.projects.length > 0
        ? ai.patch.projects
        : local.patch.projects,
    journey:
      ai.patch.journey && ai.patch.journey.length > 0
        ? ai.patch.journey
        : local.patch.journey,
    publications:
      ai.patch.publications && ai.patch.publications.length > 0
        ? ai.patch.publications
        : local.patch.publications,
    certifications:
      ai.patch.certifications && ai.patch.certifications.length > 0
        ? ai.patch.certifications
        : local.patch.certifications,
  };

  const summary =
    ai.extractedSummary.length > 0 ? ai.extractedSummary : local.extractedSummary;

  return {
    patch: mergedPatch,
    extractedSummary: summary,
    source: 'ai',
  };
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
    const { parseCVWithAI } = await import('./geminiClient');
    const ai = await parseCVWithAI(scrubSensitivePhoneNumbers(doc.text), doc.links);
    return mergeAiAndLocalPatches(local, ai);
  } catch {
    return {
      ...local,
      source: 'local',
      fallbackReason:
        'AI enhancement was unavailable right now, so high-accuracy local browser parsing was used instead.',
    };
  }
}
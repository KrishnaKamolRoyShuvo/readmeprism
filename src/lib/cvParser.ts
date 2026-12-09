import { EDUCATION_OPTIONS, ROLE_OPTIONS, type ProfileData } from './types';
import { parseCVWithAI } from './geminiClient';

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

export interface CVParseResult {
  patch: Partial<ProfileData>;
  extractedSummary: string[];
  source: 'ai' | 'local';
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
  { label: 'Java', pattern: /\bjava\b(?!script)/i },
  { label: 'Go', pattern: /\bgolang\b/i },
  { label: 'Rust', pattern: /\brust\b/i },
  { label: 'PHP', pattern: /\bphp\b/i },
  { label: 'SQL', pattern: /\bsql\b/i },
  { label: 'React', pattern: /\breact(?:\.js)?\b/i },
  { label: 'Next.js', pattern: /\bnext\.?js\b/i },
  { label: 'Astro', pattern: /\bastro\b/i },
  { label: 'Vue.js', pattern: /\bvue(?:\.js)?\b/i },
  { label: 'Tailwind CSS', pattern: /\btailwind(?:\s*css)?\b/i },
  { label: 'HTML5', pattern: /\bhtml5?\b/i },
  { label: 'CSS3', pattern: /\bcss3?\b/i },
  { label: 'Flutter', pattern: /\bflutter\b/i },
  { label: 'Blazor', pattern: /\bblazor\b/i },
  { label: 'Node.js', pattern: /\bnode\.?js\b/i },
  { label: 'Express', pattern: /\bexpress(?:\.js)?\b/i },
  { label: 'ASP.NET Core', pattern: /\basp\.?net(?:\s*core)?\b/i },
  { label: '.NET', pattern: /\.net\b/i },
  { label: 'Django', pattern: /\bdjango\b/i },
  { label: 'FastAPI', pattern: /\bfastapi\b/i },
  { label: 'Spring Boot', pattern: /\bspring\s*boot\b/i },
  { label: 'PostgreSQL', pattern: /\bpostgres(?:ql)?\b/i },
  { label: 'MongoDB', pattern: /\bmongodb\b/i },
  { label: 'SQL Server', pattern: /\bsql\s*server\b|\bmssql\b/i },
  { label: 'SQLite', pattern: /\bsqlite\b/i },
  { label: 'WordPress', pattern: /\bwordpress\b/i },
  { label: 'PyTorch', pattern: /\bpytorch\b/i },
  { label: 'TensorFlow', pattern: /\btensorflow\b/i },
  { label: 'OpenCV', pattern: /\bopencv\b/i },
  { label: 'Scikit-learn', pattern: /\bscikit-?learn\b/i },
  { label: 'Docker', pattern: /\bdocker\b/i },
  { label: 'Git', pattern: /\bgit\b/i },
  { label: 'GitHub Actions', pattern: /\bgithub\s*actions\b/i },
  { label: 'Linux', pattern: /\blinux\b/i },
  { label: 'Figma', pattern: /\bfigma\b/i },
  { label: 'AWS', pattern: /\baws\b|amazon web services/i },
];

/**
 * Reconstructs visual reading lines by grouping PDF text items by Y coordinate (top -> bottom)
 * and sorting each line by X coordinate (left -> right), while also reading hidden PDF link annotations.
 */
async function extractPdfDocument(file: File): Promise<ExtractedDoc> {
  const pdfjsLib = await import('pdfjs-dist');
  const workerMod = await import('pdfjs-dist/build/pdf.worker.min.mjs?url');
  pdfjsLib.GlobalWorkerOptions.workerSrc = workerMod.default;

  const buffer = await file.arrayBuffer();
  let pdf: Awaited<ReturnType<typeof pdfjsLib.getDocument>['promise']> | null = null;

  try {
    pdf = await pdfjsLib.getDocument({ data: buffer }).promise;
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
    if (pdf) {
      await pdf.destroy().catch(() => {});
    }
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

function parseCVLocally(rawText: string, links: string[]): Omit<CVParseResult, 'source'> {
  const combinedSource = `${rawText}\n${links.join('\n')}`;
  const patch: Partial<ProfileData> = {};
  const extractedSummary: string[] = [];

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

  // 2. GitHub username
  const ghMatch = combinedSource.match(/github\.com\/([a-zA-Z0-9-]{2,39})/i);
  if (ghMatch) {
    patch.username = ghMatch[1];
    extractedSummary.push(`@${ghMatch[1]}`);
  }

  // 3. LinkedIn URL
  const liMatch = combinedSource.match(/(?:https?:\/\/)?(?:www\.)?linkedin\.com\/in\/[a-zA-Z0-9_-]+/i);
  if (liMatch) {
    patch.linkedin = liMatch[0].startsWith('http') ? liMatch[0] : `https://${liMatch[0]}`;
    extractedSummary.push('LinkedIn');
  }

  // 4. Portfolio URL
  const textUrls = rawText.match(/https?:\/\/[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}(?:\/[^\s,)]*)?/gi) ?? [];
  const allUrls = [...links.filter((l) => /^https?:\/\//i.test(l)), ...textUrls];
  const portfolioUrl = allUrls.find(
    (u) => !/github\.com|linkedin\.com|twitter\.com|x\.com|facebook\.com|instagram\.com|doi\.org/i.test(u)
  );
  if (portfolioUrl) {
    patch.portfolio = portfolioUrl.replace(/[.,;)]+$/, '');
    extractedSummary.push('portfolio');
  }

  // 5. Name (first clean short line from visual top of document)
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.replace(/\s+/g, ' ').trim())
    .filter((l) => l.length >= 3 && l.length <= 48);

  const nameCandidate = lines.find(
    (line) =>
      !/resume|curriculum vitae|cv|email|phone|http|@|\d{4}/i.test(line) &&
      /^[A-Za-z][A-Za-z .'-]+$/.test(line) &&
      line.split(' ').length >= 2 &&
      line.split(' ').length <= 5
  );
  if (nameCandidate) {
    patch.name = nameCandidate;
    extractedSummary.push('name');
  }

  // 6. Skills
  const foundSkills = KNOWN_SKILLS.filter((s) => s.pattern.test(rawText)).map((s) => s.label);
  if (foundSkills.length > 0) {
    patch.skills = foundSkills.slice(0, 18);
    patch.focusArea = foundSkills.slice(0, 4).join(', ');
    extractedSummary.push(`${foundSkills.length} skills`);
  }

  // 7. Role & Education presets
  const roleGuess = guessRolePreset(rawText);
  if (roleGuess) patch.rolePreset = roleGuess;

  const eduGuess = guessEducationPreset(rawText);
  if (eduGuess) patch.educationPreset = eduGuess;

  // 8. Bio/Summary paragraph
  const summaryMatch = rawText.match(
    /(?:summary|profile|about me|objective)\s*[:\-]?\s*([^\n]{45,280})/i
  );
  if (summaryMatch) {
    patch.bio = summaryMatch[1].replace(/\s+/g, ' ').trim();
    extractedSummary.push('bio');
  }

  return { patch, extractedSummary };
}

export async function parseCVFile(file: File): Promise<CVParseResult> {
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

  // Always compute deterministic local baseline first (captures exact mailto/URLs reliably)
  const local = parseCVLocally(doc.text, doc.links);

  // Try Gemini AI extraction via Cloudflare Worker, merging any local deterministic links AI missed
  try {
    const ai = await parseCVWithAI(doc.text, doc.links);
    const mergedPatch: Partial<ProfileData> = {
      ...local.patch,
      ...ai.patch,
      email: ai.patch.email || local.patch.email,
      username: ai.patch.username || local.patch.username,
      linkedin: ai.patch.linkedin || local.patch.linkedin,
      portfolio: ai.patch.portfolio || local.patch.portfolio,
      skills:
        ai.patch.skills && ai.patch.skills.length > 0 ? ai.patch.skills : local.patch.skills,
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
    };
  }
}
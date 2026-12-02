import {
  FONT_PRESETS,
  resolveDropdownValue,
  type BorderStyle,
  type CornerRadiusStyle,
  type ProfileData,
  type ProjectItem,
} from './types';
import {
  getBrandIconMeta,
  getCleanFirstSentence,
  getGreetingFirstName,
} from './brandIcons';

export interface GeneratedBundle {
  readmeMarkdown: string;
  assets: Record<string, string>;
}

export interface BundleOptions {
  /** Base64 data URI of krishna-lofi.gif so banner.svg embeds the pixel-art animation self-contained */
  lofiGifDataUri?: string;
}

const SILENT_ATTRIBUTION =
  'Crafted with ReadmePrism (https://krishnakamolroyshuvo.github.io/readmeprism/) by Krishna Kamol Roy Shuvo';

function escapeXml(input: string): string {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function smartTruncate(text: string, maxChars: number): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (clean.length <= maxChars) return clean;
  const sliced = clean.slice(0, maxChars - 1);
  const lastSpace = sliced.lastIndexOf(' ');
  const trimmed = lastSpace > maxChars * 0.55 ? sliced.slice(0, lastSpace) : sliced;
  return `${trimmed.replace(/[,.;:]+$/, '')}…`;
}

function compactLocation(raw: string): string {
  const clean = raw.trim().replace(/\.+$/, '');
  if (!clean) return 'Remote';
  const parts = clean
    .split(',')
    .map((p) => p.trim())
    .filter(Boolean);
  if (parts.length >= 3) {
    // e.g. "Uttara, Dhaka, Bangladesh" -> "Dhaka, Bangladesh"
    return smartTruncate(`${parts[parts.length - 2]}, ${parts[parts.length - 1]}`, 20);
  }
  return smartTruncate(clean, 20);
}

function compactEducation(raw: string): string {
  const clean = raw.trim();
  if (!clean) return 'Computer Science';
  const shortened = clean
    .replace(/BSc in Computer Science & Engineering/i, 'BSc in CSE')
    .replace(/Bachelor of Science in Computer Science/i, 'BSc in CS')
    .replace(/BS in Software Engineering/i, 'BS Software Eng.')
    .replace(/MSc in Computer Science \/ AI/i, 'MSc CS / AI');
  return smartTruncate(shortened, 20);
}

function wrapText(text: string, maxChars: number, maxLines: number): string[] {
  const words = text.replace(/\s+/g, ' ').trim().split(' ').filter(Boolean);
  if (words.length === 0) return [];

  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (candidate.length <= maxChars) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word.length > maxChars ? `${word.slice(0, maxChars - 1)}…` : word;
      if (lines.length === maxLines - 1) break;
    }
  }

  if (current && lines.length < maxLines) {
    lines.push(current);
  }

  const joined = lines.join(' ');
  if (joined.length < text.replace(/\s+/g, ' ').trim().length && lines.length > 0) {
    const last = lines[lines.length - 1];
    lines[lines.length - 1] =
      last.length >= maxChars ? `${last.slice(0, maxChars - 1)}…` : `${last}…`;
  }

  return lines;
}

interface ResolvedTokens {
  sans: string;
  mono: string;
  isLight: boolean;
  bg: string;
  surface: string;
  tileBg: string;
  pillBg: string;
  titleColor: string;
  bodyColor: string;
  mutedColor: string;
  dividerColor: string;
  borderColor: string;
  radiusLg: number;
  radiusMd: number;
  pillRadius: number;
  borderStyle: BorderStyle;
  animated: boolean;
}

function isHexLight(hex: string): boolean {
  const clean = hex.trim().replace(/^#/, '');
  if (!/^[0-9a-f]{6}$/i.test(clean)) return false;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 145;
}

function getTokens(profile: ProfileData): ResolvedTokens {
  const font = FONT_PRESETS.find((f) => f.id === profile.design.fontId) ?? FONT_PRESETS[0];
  const isLight = profile.design.surfaceMode === 'light';

  const radiusMap: Record<CornerRadiusStyle, { lg: number; md: number; pill: number }> = {
    sharp: { lg: 4, md: 4, pill: 4 },
    rounded: { lg: 18, md: 12, pill: 18 },
    pill: { lg: 28, md: 18, pill: 19 },
  };
  const rad = radiusMap[profile.design.radius];

  const bgMatchesMode = isHexLight(profile.theme.bannerBg) === isLight;
  const surfaceMatchesMode = isHexLight(profile.theme.surface) === isLight;

  const bg = bgMatchesMode
    ? profile.theme.bannerBg
    : isLight
      ? '#F6F8FA'
      : '#090D16';

  const surface = surfaceMatchesMode
    ? profile.theme.surface
    : isLight
      ? '#FFFFFF'
      : '#0F172A';

  return {
    sans: font.sans,
    mono: font.mono,
    isLight,
    bg,
    surface,
    tileBg: isLight ? '#F8FAFC' : '#090D16',
    pillBg: isLight ? '#F1F5F9' : '#090D16',
    titleColor: isLight ? '#0F172A' : '#FFFFFF',
    bodyColor: isLight ? '#334155' : '#C9D1D9',
    mutedColor: isLight ? '#64748B' : '#8B949E',
    dividerColor: isLight ? 'rgba(15, 23, 42, 0.10)' : 'rgba(255, 255, 255, 0.08)',
    borderColor: isLight ? 'rgba(15, 23, 42, 0.14)' : 'rgba(56, 189, 248, 0.28)',
    radiusLg: rad.lg,
    radiusMd: rad.md,
    pillRadius: rad.pill,
    borderStyle: profile.design.borderStyle,
    animated: profile.design.animated,
  };
}

/* ============================================================================
   KRISHNA'S TEMPLATE (1:1 CREATOR EDITION — FULL DAY & NIGHT SUPPORT)
   ============================================================================ */

function makeKrishnaBannerSvg(profile: ProfileData, lofiGifDataUri?: string): string {
  const t = getTokens(profile);
  const { primary, accent } = profile.theme;

  const name = escapeXml(
    smartTruncate(profile.name.trim() || profile.username.trim() || 'Developer Name', 28)
  );
  const role = escapeXml(
    smartTruncate(
      resolveDropdownValue(profile.rolePreset, profile.roleCustom) ||
        'Software Engineer · Full-Stack · ML Research',
      54
    )
  );
  const status = escapeXml(
    smartTruncate(
      (
        resolveDropdownValue(profile.statusPreset, profile.statusCustom) ||
        'OPEN TO FULL-TIME ROLES'
      ).toUpperCase(),
      34
    )
  );

  const rawTagline = getCleanFirstSentence(
    profile.bio,
    'Building real-time web apps, scalable APIs & clean software.'
  );
  const tagline = escapeXml(smartTruncate(rawTagline, 56));

  const locPart = compactLocation(profile.location);
  const focusPart = smartTruncate(
    profile.focusArea.trim() || profile.skills.slice(0, 2).join(' & ') || 'Full-Stack',
    18
  );
  const thirdPart = compactEducation(
    resolveDropdownValue(profile.educationPreset, profile.educationCustom)
  );

  const terminalSegments = [locPart, focusPart, thirdPart].filter(Boolean);
  const terminalText = escapeXml(terminalSegments.join('  |  '));
  const terminalPillW = Math.min(450, Math.max(220, terminalText.length * 6.9 + 52));
  const statusWidth = Math.min(340, Math.max(175, status.length * 6.9 + 40));

  // True SVG alpha <mask> dissolves the left edge of the artwork seamlessly into the background (0% seam)
  const rightArtwork = lofiGifDataUri
    ? `<g clip-path="url(#kr-card-clip)" mask="url(#kr-art-mask)">
    <image href="${lofiGifDataUri}" x="350" y="0" width="538" height="250" preserveAspectRatio="xMidYMid slice" />
    ${
      t.isLight
        ? '<rect x="350" y="0" width="538" height="250" fill="#FFFFFF" fill-opacity="0.14" />'
        : ''
    }
  </g>`
    : `<g clip-path="url(#kr-card-clip)" mask="url(#kr-art-mask)">
    <rect x="350" y="0" width="538" height="250" fill="${t.isLight ? '#E0F2FE' : '#0B1324'}" />
    <rect x="520" y="20" width="110" height="122" rx="4" fill="${t.isLight ? '#BAE6FD' : '#132A46'}" stroke="${primary}" stroke-opacity="0.35" />
    <line x1="520" y1="42" x2="630" y2="42" stroke="${primary}" stroke-opacity="0.3" stroke-width="3" />
    <line x1="520" y1="64" x2="630" y2="64" stroke="${primary}" stroke-opacity="0.3" stroke-width="3" />
    <line x1="520" y1="86" x2="630" y2="86" stroke="${primary}" stroke-opacity="0.3" stroke-width="3" />
    <line x1="520" y1="108" x2="630" y2="108" stroke="${primary}" stroke-opacity="0.3" stroke-width="3" />
    <rect x="495" y="176" width="390" height="74" rx="6" fill="${t.isLight ? '#CBD5E1' : '#162038'}" />
    <rect x="688" y="84" width="128" height="82" rx="8" fill="#0F172A" stroke="${primary}" stroke-width="2" />
    <rect x="696" y="92" width="112" height="64" rx="4" fill="#1D4ED8" fill-opacity="0.6" />
    <rect x="712" y="108" width="58" height="6" rx="3" fill="${accent}">
      ${
        t.animated
          ? '<animate attributeName="opacity" values="1;0.35;1" dur="1.6s" repeatCount="indefinite" />'
          : ''
      }
    </rect>
    <rect x="712" y="122" width="76" height="4" rx="2" fill="#E6EDF3" fill-opacity="0.65" />
    <rect x="712" y="132" width="48" height="4" rx="2" fill="#E6EDF3" fill-opacity="0.45" />
  </g>`;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="888" height="250" viewBox="0 0 888 250" fill="none">
  <desc>${SILENT_ATTRIBUTION}</desc>
  <defs>
    <linearGradient id="kr-bg" x1="0" y1="0" x2="888" y2="250" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="${t.bg}" />
      <stop offset="52%" stop-color="${t.surface}" />
      <stop offset="100%" stop-color="${t.bg}" />
    </linearGradient>
    <linearGradient id="kr-border" x1="0" y1="0" x2="888" y2="250" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="${primary}" stop-opacity="${t.isLight ? '0.45' : '0.52'}" />
      <stop offset="50%" stop-color="${accent}" stop-opacity="${t.isLight ? '0.32' : '0.32'}" />
      <stop offset="100%" stop-color="${primary}" stop-opacity="${t.isLight ? '0.45' : '0.52'}" />
    </linearGradient>
    <linearGradient id="kr-mask-grad" x1="350" y1="0" x2="645" y2="0" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#000000" />
      <stop offset="22%" stop-color="#141414" />
      <stop offset="52%" stop-color="#8A8A8A" />
      <stop offset="82%" stop-color="#ECECEC" />
      <stop offset="100%" stop-color="#FFFFFF" />
    </linearGradient>
    <mask id="kr-art-mask" maskUnits="userSpaceOnUse">
      <rect x="350" y="0" width="538" height="250" fill="url(#kr-mask-grad)" />
    </mask>
    <linearGradient id="kr-underline" x1="32" y1="0" x2="176" y2="0" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="${primary}" />
      <stop offset="70%" stop-color="${accent}" stop-opacity="0.7" />
      <stop offset="100%" stop-color="${accent}" stop-opacity="0" />
    </linearGradient>
    <pattern id="kr-dots" width="22" height="22" patternUnits="userSpaceOnUse">
      <circle cx="2" cy="2" r="1" fill="${t.isLight ? '#0F172A' : '#FFFFFF'}" fill-opacity="${t.isLight ? '0.075' : '0.06'}" />
    </pattern>
    <clipPath id="kr-card-clip">
      <rect x="1" y="1" width="886" height="248" rx="18" />
    </clipPath>
  </defs>

  <!-- Unified base card + subtle left dot field -->
  <rect x="1" y="1" width="886" height="248" rx="18" fill="url(#kr-bg)" />
  <rect x="2" y="2" width="540" height="246" rx="17" fill="url(#kr-dots)" />

  <!-- Seamless alpha-masked right-side artwork -->
  ${rightArtwork}

  <!-- Crisp outer border drawn over the full-bleed art -->
  <rect x="1" y="1" width="886" height="248" rx="18" stroke="url(#kr-border)" stroke-width="1.4" />

  <!-- Top Availability Beacon Pill -->
  <rect x="32" y="26" width="${statusWidth}" height="26" rx="13" fill="${t.pillBg}" fill-opacity="${t.isLight ? '0.94' : '0.82'}" stroke="${accent}" stroke-opacity="0.5" />
  <circle cx="47" cy="39" r="3.8" fill="#10B981">
    ${
      t.animated
        ? '<animate attributeName="r" values="3.2;5;3.2" dur="2.1s" repeatCount="indefinite" /><animate attributeName="opacity" values="1;0.45;1" dur="2.1s" repeatCount="indefinite" />'
        : ''
    }
  </circle>
  <text x="59" y="39.5" dominant-baseline="central" fill="${accent}" font-family="${t.mono}" font-size="10" font-weight="700" letter-spacing="1.1">
    ${status}
  </text>

  <!-- Bold Display Name + Glowing Accent Underline -->
  <text x="32" y="92" fill="${t.titleColor}" font-family="${t.sans}" font-size="31" font-weight="800" letter-spacing="-0.6">
    ${name}
  </text>
  <rect x="32" y="103" width="142" height="3.5" rx="1.75" fill="url(#kr-underline)" />

  <!-- Primary Role Stack -->
  <text x="32" y="131" fill="${t.titleColor}" fill-opacity="0.92" font-family="${t.sans}" font-size="14" font-weight="700">
    ${role}
  </text>

  <!-- Clean One-Line Tagline -->
  <text x="32" y="155" fill="${t.mutedColor}" font-family="${t.sans}" font-size="12.5">
    ${tagline}
  </text>

  <!-- Bottom >_ Terminal Metadata Pill -->
  <rect x="32" y="182" width="${terminalPillW}" height="34" rx="8" fill="${t.pillBg}" fill-opacity="${t.isLight ? '0.95' : '0.86'}" stroke="${primary}" stroke-opacity="0.34" />
  <text x="46" y="199.5" dominant-baseline="central" fill="${primary}" font-family="${t.mono}" font-size="11.5" font-weight="800">
    &gt;_
  </text>
  <text x="68" y="199.5" dominant-baseline="central" fill="${t.bodyColor}" font-family="${t.mono}" font-size="11.5" font-weight="600">
    ${terminalText}
  </text>
</svg>`;
}

function makeKrishnaFactsSvg(profile: ProfileData): string {
  const t = getTokens(profile);
  const { primary, accent } = profile.theme;

  const pills = [
    { dot: primary, text: compactLocation(profile.location) },
    {
      dot: accent,
      text: compactEducation(
        resolveDropdownValue(profile.educationPreset, profile.educationCustom)
      ),
    },
    {
      dot: primary,
      text: smartTruncate(
        profile.focusArea.trim() || profile.skills.slice(0, 3).join(', ') || 'Full-Stack & AI',
        22
      ),
    },
    {
      dot: '#10B981',
      text: smartTruncate(
        resolveDropdownValue(profile.statusPreset, profile.statusCustom) ||
          'Open to full-time roles',
        22
      ),
    },
  ];

  const pillW = 210;
  const gap = 14;

  const nodes = pills
    .map((p, idx) => {
      const x = idx * (pillW + gap);
      const label = escapeXml(p.text);
      return `<g transform="translate(${x} 0)">
    <rect x="0.75" y="0.75" width="${pillW - 1.5}" height="34.5" rx="17.25" fill="${t.surface}" stroke="${primary}" stroke-opacity="${t.isLight ? '0.32' : '0.28'}" stroke-width="1.2" />
    <circle cx="18" cy="18" r="3.5" fill="${p.dot}" />
    <text x="30" y="18.5" dominant-baseline="central" fill="${t.bodyColor}" font-family="${t.mono}" font-size="11.5" font-weight="600">
      ${label}
    </text>
  </g>`;
    })
    .join('\n  ');

  return `<svg xmlns="http://www.w3.org/2000/svg" width="882" height="36" viewBox="0 0 882 36" fill="none">
  <desc>${SILENT_ATTRIBUTION}</desc>
  ${nodes}
</svg>`;
}

function makeKrishnaStatsSvg(profile: ProfileData): string {
  const t = getTokens(profile);
  const { primary, accent } = profile.theme;

  const metrics =
    profile.customStats && profile.customStats.length === 4
      ? profile.customStats
      : [
          {
            value: String(profile.publicRepos || profile.projects.length || 12),
            label: 'Public repositories',
          },
          { value: `${profile.skills.length}+`, label: 'Core technologies' },
          { value: String(profile.totalStars || 10), label: 'GitHub stars' },
          { value: String(profile.followers || 15), label: 'Followers' },
        ];

  const cardW = 208;
  const gap = 16;

  const boxes = metrics
    .map((m, idx) => {
      const x = idx * (cardW + gap);
      const numColor = idx % 2 === 0 ? primary : accent;
      return `<g transform="translate(${x} 0)">
    <rect x="0.75" y="0.75" width="${cardW - 1.5}" height="82.5" rx="14" fill="${t.surface}" stroke="${primary}" stroke-opacity="${t.isLight ? '0.32' : '0.3'}" stroke-width="1.2" />
    <text x="${cardW / 2}" y="40" text-anchor="middle" fill="${numColor}" font-family="${t.sans}" font-size="27" font-weight="800">
      ${escapeXml(m.value)}
    </text>
    <text x="${cardW / 2}" y="65" text-anchor="middle" fill="${t.mutedColor}" font-family="${t.mono}" font-size="11" font-weight="600">
      ${escapeXml(smartTruncate(m.label, 24))}
    </text>
  </g>`;
    })
    .join('\n  ');

  return `<svg xmlns="http://www.w3.org/2000/svg" width="880" height="84" viewBox="0 0 880 84" fill="none">
  <desc>${SILENT_ATTRIBUTION}</desc>
  ${boxes}
</svg>`;
}

function makeKrishnaActionBtnSvg(
  label: string,
  badgeSymbol: string,
  badgeColor: string,
  profile: ProfileData
): string {
  const t = getTokens(profile);
  const { primary } = profile.theme;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="206" height="48" viewBox="0 0 206 48" fill="none">
  <desc>${SILENT_ATTRIBUTION}</desc>
  <rect x="1" y="1" width="204" height="46" rx="23" fill="${t.surface}" stroke="${primary}" stroke-opacity="${t.isLight ? '0.42' : '0.36'}" stroke-width="1.3" />
  <rect x="2" y="2" width="202" height="22" rx="20" fill="${t.isLight ? '#0F172A' : '#FFFFFF'}" fill-opacity="${t.isLight ? '0.02' : '0.03'}" />
  <rect x="26" y="13" width="22" height="22" rx="6" fill="${badgeColor}" fill-opacity="${t.isLight ? '0.14' : '0.2'}" stroke="${badgeColor}" stroke-opacity="0.55" />
  <text x="37" y="24.5" text-anchor="middle" dominant-baseline="central" fill="${badgeColor}" font-family="${t.mono}" font-size="11" font-weight="800">
    ${escapeXml(badgeSymbol)}
  </text>
  <text x="116" y="24.5" text-anchor="middle" dominant-baseline="central" fill="${t.titleColor}" font-family="${t.sans}" font-size="13.5" font-weight="700">
    ${escapeXml(label)}
  </text>
</svg>`;
}

function makeKrishnaSectionHeaderSvg(
  title: string,
  subtitle: string,
  profile: ProfileData
): string {
  const t = getTokens(profile);
  const { primary, accent } = profile.theme;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="880" height="48" viewBox="0 0 880 48" fill="none">
  <desc>${SILENT_ATTRIBUTION}</desc>
  <defs>
    <linearGradient id="kh-grad" x1="0" y1="0" x2="880" y2="48" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="${t.surface}" />
      <stop offset="100%" stop-color="${t.bg}" />
    </linearGradient>
  </defs>
  <rect x="0.75" y="0.75" width="878.5" height="46.5" rx="12" fill="url(#kh-grad)" stroke="${primary}" stroke-opacity="${t.isLight ? '0.32' : '0.25'}" stroke-width="1.2" />
  <rect x="14" y="11" width="4.5" height="26" rx="2.25" fill="${primary}" />
  <text x="30" y="24.5" dominant-baseline="central" fill="${t.titleColor}" font-family="${t.sans}" font-size="16" font-weight="800">
    ${escapeXml(title)}
  </text>
  <text x="860" y="24.5" text-anchor="end" dominant-baseline="central" fill="${accent}" fill-opacity="${t.isLight ? '0.92' : '0.78'}" font-family="${t.mono}" font-size="10.5" font-weight="700" letter-spacing="1.2">
    ${escapeXml(subtitle.toUpperCase())}
  </text>
</svg>`;
}

function makeKrishnaProjectCardSvg(project: ProjectItem, profile: ProfileData): string {
  const t = getTokens(profile);
  const { primary, accent } = profile.theme;
  const cat = escapeXml(
    smartTruncate((project.category || project.stack || 'FEATURED PROJECT').toUpperCase(), 28)
  );
  const title = escapeXml(smartTruncate(project.name.trim() || 'Project Title', 30));
  const descLines = wrapText(
    project.description.trim() || 'Built and maintained on GitHub.',
    50,
    3
  );
  const tags = (project.stack || 'Open Source')
    .split(/[·,|]/)
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 4);

  const descSvg = descLines
    .map(
      (line, idx) =>
        `<text x="24" y="${96 + idx * 19}" fill="${t.mutedColor}" font-family="${t.sans}" font-size="12.5">${escapeXml(
          line
        )}</text>`
    )
    .join('\n  ');

  let tagX = 24;
  const tagNodes: string[] = [];
  for (const tag of tags) {
    const cleanTag = smartTruncate(tag, 16);
    const w = Math.max(46, Math.round(cleanTag.length * 7.2 + 20));
    if (tagX + w > 406) break;
    tagNodes.push(`<g transform="translate(${tagX} 156)">
    <rect width="${w}" height="24" rx="6" fill="${primary}" fill-opacity="${t.isLight ? '0.10' : '0.12'}" stroke="${primary}" stroke-opacity="0.38" />
    <text x="${w / 2}" y="12.5" text-anchor="middle" dominant-baseline="central" fill="${t.bodyColor}" font-family="${t.mono}" font-size="10.5" font-weight="600">
      ${escapeXml(cleanTag)}
    </text>
  </g>`);
    tagX += w + 8;
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" width="430" height="196" viewBox="0 0 430 196" fill="none">
  <desc>${SILENT_ATTRIBUTION}</desc>
  <rect x="1" y="1" width="428" height="194" rx="16" fill="${t.surface}" stroke="${primary}" stroke-opacity="${t.isLight ? '0.35' : '0.32'}" stroke-width="1.3" />
  <rect x="24" y="18" width="${Math.min(240, cat.length * 6.8 + 22)}" height="22" rx="11" fill="${accent}" fill-opacity="${t.isLight ? '0.12' : '0.14'}" stroke="${accent}" stroke-opacity="0.42" />
  <text x="35" y="29.5" dominant-baseline="central" fill="${accent}" font-family="${t.mono}" font-size="10" font-weight="700" letter-spacing="0.8">
    ${cat}
  </text>
  <text x="404" y="30" text-anchor="end" fill="${primary}" font-family="${t.mono}" font-size="13" font-weight="700">↗</text>
  <text x="24" y="68" fill="${t.titleColor}" font-family="${t.sans}" font-size="17" font-weight="800">
    ${title}
  </text>
  ${descSvg}
  ${tagNodes.join('\n  ')}
</svg>`;
}

function makeKrishnaTechStackSvg(profile: ProfileData): string {
  const t = getTokens(profile);
  const { primary } = profile.theme;
  const skills = profile.skills.length > 0 ? profile.skills : ['TypeScript', 'React', 'Node.js'];

  const order: Array<ReturnType<typeof getBrandIconMeta>['category']> = [
    'PROGRAMMING LANGUAGES',
    'FRONTEND',
    'BACKEND & APIS',
    'DATABASES & CLOUD',
    'AI, TOOLS & DEVOPS',
  ];

  const grouped = new Map<string, string[]>();
  for (const skill of skills) {
    const { category } = getBrandIconMeta(skill);
    const list = grouped.get(category) ?? [];
    list.push(skill);
    grouped.set(category, list);
  }

  const activeGroups = order
    .map((cat) => ({ cat, items: grouped.get(cat) ?? [] }))
    .filter((g) => g.items.length > 0);

  const tileW = 80;
  const tileGap = 14;
  const maxPerRow = 8;

  let curY = 36;
  const groupBlocks: string[] = [];

  for (const grp of activeGroups) {
    const safeCat = escapeXml(grp.cat);
    const labelHalfW = Math.round(grp.cat.length * 3.7 + 16);

    groupBlocks.push(`
    <line x1="${440 - labelHalfW - 85}" y1="${curY}" x2="${440 - labelHalfW}" y2="${curY}" stroke="${t.dividerColor}" />
    <text x="440" y="${curY + 3.5}" text-anchor="middle" fill="${t.mutedColor}" font-family="${t.mono}" font-size="10.5" font-weight="700" letter-spacing="1.4">
      ${safeCat}
    </text>
    <line x1="${440 + labelHalfW}" y1="${curY}" x2="${440 + labelHalfW + 85}" y2="${curY}" stroke="${t.dividerColor}" />`);

    curY += 20;

    for (let i = 0; i < grp.items.length; i += maxPerRow) {
      const rowItems = grp.items.slice(i, i + maxPerRow);
      const rowWidth = rowItems.length * tileW + (rowItems.length - 1) * tileGap;
      const startX = (880 - rowWidth) / 2;

      rowItems.forEach((skill, idx) => {
        const x = startX + idx * (tileW + tileGap);
        const meta = getBrandIconMeta(skill);
        const shortLabel = escapeXml(smartTruncate(skill, 11));
        groupBlocks.push(`
    <g transform="translate(${x} ${curY})">
      <rect x="13" y="0" width="54" height="54" rx="14" fill="${t.tileBg}" stroke="${meta.color}" stroke-opacity="${t.isLight ? '0.45' : '0.34'}" stroke-width="1.25" />
      <svg x="25" y="12" width="30" height="30" viewBox="0 0 24 24">
        ${meta.svgContent}
      </svg>
      <text x="40" y="70" text-anchor="middle" fill="${t.bodyColor}" font-family="${t.sans}" font-size="11" font-weight="600">
        ${shortLabel}
      </text>
    </g>`);
      });

      curY += 94;
    }

    curY += 12;
  }

  const height = Math.max(150, curY + 8);

  return `<svg xmlns="http://www.w3.org/2000/svg" width="880" height="${height}" viewBox="0 0 880 ${height}" fill="none">
  <desc>${SILENT_ATTRIBUTION}</desc>
  <rect x="1" y="1" width="878" height="${height - 2}" rx="18" fill="${t.surface}" stroke="${primary}" stroke-opacity="${t.isLight ? '0.32' : '0.28'}" stroke-width="1.3" />
  ${groupBlocks.join('\n')}
</svg>`;
}

function makeKrishnaFooterSvg(profile: ProfileData): string {
  const t = getTokens(profile);
  const { primary, accent } = profile.theme;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="888" height="92" viewBox="0 0 888 92" fill="none">
  <desc>${SILENT_ATTRIBUTION}</desc>
  <defs>
    <linearGradient id="kf-wave" x1="0" y1="0" x2="888" y2="92" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="${t.isLight ? primary : '#3730A3'}" stop-opacity="${t.isLight ? '0.88' : '0.72'}" />
      <stop offset="50%" stop-color="${primary}" stop-opacity="${t.isLight ? '0.78' : '0.48'}" />
      <stop offset="100%" stop-color="${accent}" stop-opacity="${t.isLight ? '0.88' : '0.65'}" />
    </linearGradient>
    <clipPath id="kf-clip">
      <rect x="1" y="1" width="886" height="90" rx="16" />
    </clipPath>
  </defs>
  <rect x="1" y="1" width="886" height="90" rx="16" fill="${t.surface}" stroke="${primary}" stroke-opacity="${t.isLight ? '0.35' : '0.28'}" />
  <g clip-path="url(#kf-clip)">
    <path d="M 1 46 Q 222 14 444 44 T 887 38 L 887 91 L 1 91 Z" fill="url(#kf-wave)" />
  </g>
  <text x="444" y="64" text-anchor="middle" dominant-baseline="central" fill="#FFFFFF" font-family="${t.sans}" font-size="13.5" font-weight="600">
    Thanks for stopping by — let&apos;s build something great together.
  </text>
</svg>`;
}

function generateKrishnaBundle(profile: ProfileData, options?: BundleOptions): GeneratedBundle {
  const assets: Record<string, string> = {};
  const blocks: string[] = [];

  blocks.push(`<!-- ${SILENT_ATTRIBUTION} -->\n<a id="top"></a>`);

  const heroInner: string[] = [];

  if (profile.sections.banner) {
    const useCustomGif =
      profile.design.bannerMedia === 'custom-gif' &&
      /^https?:\/\/.+/i.test(profile.design.customBannerGifUrl.trim());

    if (useCustomGif) {
      heroInner.push(
        `<img src="${escapeXml(profile.design.customBannerGifUrl.trim())}" alt="${escapeXml(
          profile.name || profile.username || 'Profile'
        )}" width="100%" />`
      );
    } else {
      assets['assets/banner.svg'] = makeKrishnaBannerSvg(profile, options?.lofiGifDataUri);
      heroInner.push(
        `<img src="assets/banner.svg" alt="${escapeXml(
          profile.name || profile.username || 'Profile'
        )}" width="100%" />`
      );
    }
  }

  if (profile.sections.quickFacts) {
    assets['assets/facts.svg'] = makeKrishnaFactsSvg(profile);
    heroInner.push(`<br/><br/>\n\n<img src="assets/facts.svg" alt="Quick Facts" width="880" />`);
  }

  if (profile.sections.stats) {
    assets['assets/stats.svg'] = makeKrishnaStatsSvg(profile);
    heroInner.push(`<img src="assets/stats.svg" alt="Profile Snapshot" width="880" />`);
  }

  const btns: Array<{ file: string; label: string; symbol: string; color: string; href: string }> = [];
  if (profile.email.trim()) {
    const href = profile.email.trim().startsWith('mailto:')
      ? profile.email.trim()
      : `mailto:${profile.email.trim()}`;
    btns.push({ file: 'assets/btn-email.svg', label: 'Email', symbol: '@', color: '#E11D48', href });
  }
  if (profile.linkedin.trim()) {
    btns.push({
      file: 'assets/btn-linkedin.svg',
      label: 'LinkedIn',
      symbol: 'in',
      color: '#0284C7',
      href: profile.linkedin.trim(),
    });
  }
  if (profile.portfolio.trim()) {
    btns.push({
      file: 'assets/btn-portfolio.svg',
      label: 'Portfolio',
      symbol: '🌐',
      color: '#059669',
      href: profile.portfolio.trim(),
    });
  }
  if (profile.cvUrl.trim()) {
    btns.push({
      file: 'assets/btn-cv.svg',
      label: 'Download CV',
      symbol: 'CV',
      color: '#7C3AED',
      href: profile.cvUrl.trim(),
    });
  } else if (profile.username.trim()) {
    btns.push({
      file: 'assets/btn-github.svg',
      label: 'GitHub',
      symbol: 'GH',
      color: '#7C3AED',
      href: `https://github.com/${profile.username.trim()}`,
    });
  }

  if (btns.length > 0) {
    const btnWidth = btns.length >= 4 ? '23%' : btns.length === 3 ? '30%' : '45%';
    const btnMarkup = btns
      .map((b) => {
        assets[b.file] = makeKrishnaActionBtnSvg(b.label, b.symbol, b.color, profile);
        return `<a href="${b.href}"><img src="${b.file}" alt="${b.label}" height="50" width="${btnWidth}" /></a>`;
      })
      .join('&nbsp;\n');
    heroInner.push(`<br/>\n<div align="center">\n${btnMarkup}\n</div>`);
  }

  if (heroInner.length > 0) {
    blocks.push(`<div align="center">\n\n${heroInner.join('\n\n')}\n\n</div>`);
  }

  if (profile.sections.about) {
    assets['assets/h-about.svg'] = makeKrishnaSectionHeaderSvg(
      'About Me',
      'WHO I AM & WHAT I BUILD',
      profile
    );
    const firstName = getGreetingFirstName(profile.name, profile.username);
    const role = resolveDropdownValue(profile.rolePreset, profile.roleCustom) || 'software engineer';
    const loc = profile.location.trim().replace(/\.+$/, '');
    const status = resolveDropdownValue(profile.statusPreset, profile.statusCustom);
    const bioBody =
      profile.bio.trim() ||
      `I build full-stack web applications and enjoy solving complex engineering problems with clean architecture.`;

    blocks.push(
      `<br/>\n\n<p align="center"><img src="assets/h-about.svg" alt="About Me" width="880" /></p>\n\n<p><big>Hi, I'm <b>${escapeXml(
        firstName
      )}</b>, a ${escapeXml(role.toLowerCase())}${loc ? ` from ${escapeXml(loc)}` : ''}.</big></p>\n\n${bioBody}${
        status ? `\n\n**Current Focus:** ${status}` : ''
      }`
    );
  }

  const validProjects = profile.projects
    .filter((p) => p.name.trim() || p.description.trim())
    .slice(0, 4);

  if (profile.sections.projects && validProjects.length > 0) {
    assets['assets/h-projects.svg'] = makeKrishnaSectionHeaderSvg(
      'Featured Projects & Work',
      'SELECTED BUILDS & RESEARCH',
      profile
    );

    const rows: string[] = [];
    for (let i = 0; i < validProjects.length; i += 2) {
      const pair = validProjects.slice(i, i + 2).map((proj, offset) => {
        const idx = i + offset + 1;
        const file = `assets/card-project-${idx}.svg`;
        assets[file] = makeKrishnaProjectCardSvg(proj, profile);
        const codeHref =
          proj.url.trim() ||
          (profile.username ? `https://github.com/${profile.username}` : '#');
        const linkLine = proj.demoUrl.trim()
          ? `<a href="${codeHref}"><b>Code</b></a>&nbsp;&nbsp;·&nbsp;&nbsp;<a href="${proj.demoUrl.trim()}"><b>Live demo</b></a>`
          : `<a href="${codeHref}"><b>View Details</b></a>`;
        return `<td align="center" valign="top"><a href="${codeHref}"><img src="${file}" alt="${escapeXml(
          proj.name || `Project ${idx}`
        )}" width="430" /></a><br/>${linkLine}</td>`;
      });
      rows.push(`<tr>\n${pair.join('\n')}\n</tr>`);
    }

    blocks.push(
      `<br/>\n\n<div align="center"><img src="assets/h-projects.svg" alt="Featured Projects" width="880" /></div>\n\n<table align="center">\n${rows.join(
        '\n'
      )}\n</table>`
    );
  }

  if (profile.sections.techStack && profile.skills.length > 0) {
    assets['assets/h-stack.svg'] = makeKrishnaSectionHeaderSvg(
      'Tech Stack',
      'TOOLS & TECHNOLOGIES',
      profile
    );
    assets['assets/tech-stack.svg'] = makeKrishnaTechStackSvg(profile);

    blocks.push(
      `<br/>\n\n<div align="center"><img src="assets/h-stack.svg" alt="Tech Stack" width="880" /></div>\n\n<br/>\n<div align="center"><img src="assets/tech-stack.svg" alt="Tech Stack Matrix" width="880" /></div>`
    );
  }

  const validJourney = profile.journey.filter((j) => j.title.trim() || j.organization.trim());
  if (profile.sections.journey && validJourney.length > 0) {
    assets['assets/h-journey.svg'] = makeKrishnaSectionHeaderSvg(
      'Journey',
      'EXPERIENCE & EDUCATION',
      profile
    );

    const tableRows = validJourney
      .map((j) => {
        const when = j.period.trim() || 'Present';
        const heading = [j.title.trim(), j.organization.trim()].filter(Boolean).join(', ');
        const detail = j.detail.trim();
        return `| **${when}** | **${heading}**${detail ? `<br/>${detail}` : ''} |`;
      })
      .join('\n');

    blocks.push(
      `<br/>\n\n<div align="center"><img src="assets/h-journey.svg" alt="Journey" width="880" /></div>\n\n<br/>\n\n| When | What I did |\n| :--- | :--- |\n${tableRows}`
    );
  }

  assets['assets/h-connect.svg'] = makeKrishnaSectionHeaderSvg(
    "Let's Connect",
    'GET IN TOUCH',
    profile
  );
  assets['assets/footer.svg'] = makeKrishnaFooterSvg(profile);

  const contactLinks: string[] = [];
  if (profile.email.trim()) {
    contactLinks.push(`**[${profile.email.trim()}](mailto:${profile.email.trim()})**`);
  }
  if (profile.linkedin.trim()) {
    contactLinks.push(`**[LinkedIn ↗](${profile.linkedin.trim()})**`);
  }
  contactLinks.push('**[Back to top ↑](#top)**');

  const statusLine = resolveDropdownValue(profile.statusPreset, profile.statusCustom);

  blocks.push(
    `<br/>\n\n<div align="center"><img src="assets/h-connect.svg" alt="Let's Connect" width="880" /></div>\n\n<br/>\n\n<div align="center">\n\n${
      statusLine ? `**${statusLine}**<br/>\n` : ''
    }Reach out at ${contactLinks.join(' &nbsp;·&nbsp; ')}\n\n<br/><br/>\n\n<img src="assets/footer.svg" alt="Thanks for stopping by" width="100%" />\n\n</div>`
  );

  return {
    readmeMarkdown: `${blocks.join('\n\n')}\n`,
    assets,
  };
}

/* ============================================================================
   STANDARD 10 THEMES RENDERERS (FULL DAY & NIGHT SUPPORT)
   ============================================================================ */

function renderStandardCardFrame(
  w: number,
  h: number,
  radius: number,
  fill: string,
  primary: string,
  tokens: ResolvedTokens,
  gradId?: string
): string {
  const { borderStyle, isLight } = tokens;

  if (borderStyle === 'brutalist') {
    const shadowColor = isLight ? '#0F172A' : primary;
    return `
  <rect x="6" y="6" width="${w - 7}" height="${h - 7}" rx="${radius}" fill="${shadowColor}" fill-opacity="${
      isLight ? '0.88' : '0.45'
    }" />
  <rect x="1" y="1" width="${w - 7}" height="${h - 7}" rx="${radius}" fill="${fill}" stroke="${
      isLight ? '#0F172A' : primary
    }" stroke-width="2.2" />`;
  }

  if (borderStyle === 'none') {
    return `<rect x="0" y="0" width="${w}" height="${h}" rx="${radius}" fill="${fill}" />`;
  }

  if (borderStyle === 'gradient' && gradId) {
    return `<rect x="1" y="1" width="${w - 2}" height="${h - 2}" rx="${radius}" fill="${fill}" stroke="url(#${gradId})" stroke-width="1.5" />`;
  }

  return `<rect x="1" y="1" width="${w - 2}" height="${h - 2}" rx="${radius}" fill="${fill}" stroke="${primary}" stroke-opacity="${
    isLight ? '0.35' : '0.28'
  }" stroke-width="1.2" />`;
}

function makeBannerSvg(profile: ProfileData): string {
  const t = getTokens(profile);
  const { primary, accent } = profile.theme;
  const { texture, headerAlign, templateId } = profile.design;

  const name = escapeXml(
    smartTruncate(profile.name.trim() || profile.username.trim() || 'Developer Name', 30)
  );
  const role = escapeXml(
    smartTruncate(
      resolveDropdownValue(profile.rolePreset, profile.roleCustom) || 'Software Engineer',
      48
    )
  );
  const status = escapeXml(
    smartTruncate(resolveDropdownValue(profile.statusPreset, profile.statusCustom), 40)
  );
  const location = escapeXml(compactLocation(profile.location));
  const handle = escapeXml((profile.username.trim() || 'developer').toLowerCase());

  const isTerminal = templateId === 'terminal-hacker';
  const isHud = templateId === 'cyberpunk-neon' || templateId === 'cad-blueprint';
  const isLeft = headerAlign === 'left' || isTerminal;
  const textX = isLeft ? 44 : 450;
  const textAnchor = isLeft ? 'start' : 'middle';

  const pillWidth = Math.min(430, Math.max(175, status.length * 7.2 + 46));
  const pillX = isLeft ? 44 : (900 - pillWidth) / 2;

  const patternStroke = t.isLight ? '#0F172A' : '#FFFFFF';
  const patternOpacity = t.isLight ? '0.06' : '0.045';

  let textureDefs = '';
  let textureOverlay = '';

  if (texture === 'grid') {
    textureDefs = `<pattern id="rp-tex" width="32" height="32" patternUnits="userSpaceOnUse">
      <path d="M 32 0 L 0 0 0 32" fill="none" stroke="${patternStroke}" stroke-opacity="${patternOpacity}" stroke-width="1" />
    </pattern>`;
    textureOverlay = `<rect x="2" y="2" width="892" height="232" rx="${t.radiusLg}" fill="url(#rp-tex)" />`;
  } else if (texture === 'dots') {
    textureDefs = `<pattern id="rp-tex" width="22" height="22" patternUnits="userSpaceOnUse">
      <circle cx="3" cy="3" r="1.2" fill="${patternStroke}" fill-opacity="${
        t.isLight ? '0.11' : '0.09'
      }" />
    </pattern>`;
    textureOverlay = `<rect x="2" y="2" width="892" height="232" rx="${t.radiusLg}" fill="url(#rp-tex)" />`;
  } else if (texture === 'scanlines') {
    textureDefs = `<pattern id="rp-tex" width="6" height="6" patternUnits="userSpaceOnUse">
      <line x1="0" y1="0" x2="6" y2="0" stroke="${primary}" stroke-opacity="${t.isLight ? '0.08' : '0.11'}" stroke-width="1.5" />
    </pattern>`;
    textureOverlay = `<rect x="2" y="2" width="892" height="232" rx="${t.radiusLg}" fill="url(#rp-tex)" />`;
  } else if (texture === 'orbs') {
    textureDefs = `<radialGradient id="orb-l" cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(145 55) scale(240 145)">
      <stop offset="0%" stop-color="${primary}" stop-opacity="${t.isLight ? '0.16' : '0.32'}" />
      <stop offset="100%" stop-color="${primary}" stop-opacity="0" />
    </radialGradient>
    <radialGradient id="orb-r" cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(765 185) scale(250 150)">
      <stop offset="0%" stop-color="${accent}" stop-opacity="${t.isLight ? '0.14' : '0.26'}" />
      <stop offset="100%" stop-color="${accent}" stop-opacity="0" />
    </radialGradient>`;
    textureOverlay = `<rect x="2" y="2" width="892" height="232" rx="${t.radiusLg}" fill="url(#orb-l)" />
    <rect x="2" y="2" width="892" height="232" rx="${t.radiusLg}" fill="url(#orb-r)" />`;
  }

  let signatureArt = '';

  if (isTerminal) {
    const cursorX = Math.min(820, 44 + name.length * 22 + 12);
    signatureArt = `
  <line x1="2" y1="36" x2="898" y2="36" stroke="${primary}" stroke-opacity="0.28" />
  <circle cx="24" cy="19" r="5" fill="#EF4444" fill-opacity="0.85" />
  <circle cx="42" cy="19" r="5" fill="#F59E0B" fill-opacity="0.85" />
  <circle cx="60" cy="19" r="5" fill="#22C55E" fill-opacity="0.85" />
  <text x="82" y="23" fill="${t.mutedColor}" font-family="${t.mono}" font-size="11.5">zsh — ~/${handle}</text>
  <rect x="${cursorX}" y="72" width="14" height="32" rx="2" fill="${accent}">
    ${
      t.animated
        ? '<animate attributeName="opacity" values="1;0;1" dur="1.05s" repeatCount="indefinite" />'
        : ''
    }
  </rect>`;
  } else if (isHud) {
    signatureArt = `
  <path d="M 18 42 L 18 18 L 42 18 M 858 18 L 882 18 L 882 42 M 18 198 L 18 222 L 42 222 M 858 222 L 882 222 L 882 198" stroke="${accent}" stroke-width="2" fill="none" />
  <text x="866" y="34" text-anchor="end" fill="${primary}" font-family="${t.mono}" font-size="10.5" letter-spacing="1.4">SYS.READY // ${handle.toUpperCase()}</text>`;
  } else {
    signatureArt = isLeft
      ? `<g transform="translate(712, 46)">
    ${
      t.animated
        ? '<animateTransform attributeName="transform" type="translate" values="712 46; 712 38; 712 46" dur="4.8s" repeatCount="indefinite" />'
        : ''
    }
    <circle cx="68" cy="72" r="64" fill="${primary}" fill-opacity="${t.isLight ? '0.1' : '0.14'}" />
    <polygon points="18,118 64,22 66,80" fill="${primary}" fill-opacity="0.88" />
    <polygon points="22,123 68,87 120,123" fill="${primary}" fill-opacity="0.52" />
    <polygon points="70,23 72,80 123,116" fill="${accent}" fill-opacity="0.72" />
    <polygon points="98,20 124,44 98,44" fill="#FFFFFF" fill-opacity="${t.isLight ? '0.85' : '0.35'}" />
  </g>`
      : `<g opacity="0.55">
    <polygon points="74,56 96,38 92,68" fill="${primary}" fill-opacity="0.45">
      ${
        t.animated
          ? '<animateTransform attributeName="transform" type="translate" values="0 0; 0 -6; 0 0" dur="4.4s" repeatCount="indefinite" />'
          : ''
      }
    </polygon>
    <polygon points="814,174 838,152 832,186" fill="${accent}" fill-opacity="0.45">
      ${
        t.animated
          ? '<animateTransform attributeName="transform" type="translate" values="0 0; 0 6; 0 0" dur="5.1s" repeatCount="indefinite" />'
          : ''
      }
    </polygon>
  </g>`;
  }

  const sheenSvg = t.animated
    ? `<g clip-path="url(#banner-clip)" opacity="${t.isLight ? '0.32' : '0.18'}">
    <rect x="-180" y="0" width="120" height="240" fill="url(#sheen-grad)" transform="skewX(-20)">
      <animate attributeName="x" from="-180" to="1060" dur="5.6s" repeatCount="indefinite" />
    </rect>
  </g>`
    : '';

  const titleY = isTerminal ? 102 : 92;
  const roleY = isTerminal ? 136 : 130;
  const pillY = isTerminal ? 162 : 156;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="900" height="240" viewBox="0 0 900 240" fill="none">
  <desc>${SILENT_ATTRIBUTION}</desc>
  <defs>
    <linearGradient id="bg-grad" x1="0" y1="0" x2="900" y2="240" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="${t.bg}" />
      <stop offset="55%" stop-color="${t.surface}" />
      <stop offset="100%" stop-color="${t.bg}" />
    </linearGradient>
    <linearGradient id="title-grad" x1="160" y1="60" x2="720" y2="120" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="${t.titleColor}" />
      <stop offset="55%" stop-color="${primary}" />
      <stop offset="100%" stop-color="${accent}" />
    </linearGradient>
    <linearGradient id="border-grad" x1="0" y1="0" x2="900" y2="240" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="${primary}" stop-opacity="0.7" />
      <stop offset="50%" stop-color="${accent}" stop-opacity="0.45" />
      <stop offset="100%" stop-color="${primary}" stop-opacity="0.7" />
    </linearGradient>
    <linearGradient id="sheen-grad" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="#FFFFFF" stop-opacity="0" />
      <stop offset="50%" stop-color="#FFFFFF" stop-opacity="0.65" />
      <stop offset="100%" stop-color="#FFFFFF" stop-opacity="0" />
    </linearGradient>
    <clipPath id="banner-clip">
      <rect x="2" y="2" width="896" height="236" rx="${t.radiusLg}" />
    </clipPath>
    ${textureDefs}
  </defs>

  ${renderStandardCardFrame(900, 240, t.radiusLg, 'url(#bg-grad)', primary, t, 'border-grad')}
  ${textureOverlay}
  ${signatureArt}
  ${sheenSvg}

  <text x="${textX}" y="${titleY}" text-anchor="${textAnchor}" fill="url(#title-grad)" font-family="${t.sans}" font-size="38" font-weight="800" letter-spacing="-0.5">
    ${isTerminal ? `&gt; ${name}` : name}
  </text>

  <text x="${textX}" y="${roleY}" text-anchor="${textAnchor}" fill="${t.bodyColor}" font-family="${t.sans}" font-size="16" font-weight="600">
    ${role}${location ? `  ·  ${location}` : ''}
  </text>

  ${
    status
      ? `<g>
    <rect x="${pillX}" y="${pillY}" width="${pillWidth}" height="34" rx="${t.pillRadius}" fill="${primary}" fill-opacity="${
          t.isLight ? '0.11' : '0.16'
        }" stroke="${primary}" stroke-opacity="0.58" stroke-width="1.2" />
    <circle cx="${pillX + 20}" cy="${pillY + 17}" r="4" fill="${accent}">
      ${
        t.animated
          ? '<animate attributeName="r" values="3.4;5.2;3.4" dur="2.2s" repeatCount="indefinite" /><animate attributeName="opacity" values="1;0.45;1" dur="2.2s" repeatCount="indefinite" />'
          : ''
      }
    </circle>
    <text x="${pillX + pillWidth / 2 + 6}" y="${pillY + 17.5}" text-anchor="middle" dominant-baseline="central" fill="${
          t.titleColor
        }" font-family="${t.mono}" font-size="12" font-weight="600">
      ${status}
    </text>
  </g>`
      : ''
  }
</svg>`;
}

function makePillButtonSvg(label: string, profile: ProfileData): string {
  const t = getTokens(profile);
  const { primary, accent } = profile.theme;
  const safeLabel = escapeXml(label);
  const width = Math.max(128, Math.round(label.length * 8.2 + 48));

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="38" viewBox="0 0 ${width} 38" fill="none">
  <desc>${SILENT_ATTRIBUTION}</desc>
  <defs>
    <linearGradient id="pill-stroke" x1="0" y1="0" x2="${width}" y2="38" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="${primary}" stop-opacity="0.88" />
      <stop offset="100%" stop-color="${accent}" stop-opacity="0.78" />
    </linearGradient>
  </defs>
  ${renderStandardCardFrame(width, 38, t.pillRadius, t.surface, primary, t, 'pill-stroke')}
  <circle cx="18" cy="19" r="3.5" fill="${accent}">
    ${
      t.animated
        ? '<animate attributeName="opacity" values="1;0.4;1" dur="2.6s" repeatCount="indefinite" />'
        : ''
    }
  </circle>
  <text x="${width / 2 + 5}" y="19.5" text-anchor="middle" dominant-baseline="central" fill="${
    t.titleColor
  }" font-family="${t.mono}" font-size="12.5" font-weight="600">
    ${safeLabel}
  </text>
</svg>`;
}

function makeFactsSvg(profile: ProfileData): string {
  const t = getTokens(profile);
  const { primary, accent } = profile.theme;
  const education = compactEducation(
    resolveDropdownValue(profile.educationPreset, profile.educationCustom)
  );
  const focus = smartTruncate(
    profile.focusArea.trim() || profile.skills.slice(0, 3).join(', ') || 'Web & Systems',
    28
  );
  const loc = compactLocation(profile.location);

  const items = [
    { tag: 'FOCUS', val: focus },
    { tag: 'EDUCATION', val: education },
    { tag: 'BASED IN', val: loc },
  ];

  const colW = 286;
  const gap = 21;

  const cards = items
    .map((item, idx) => {
      const x = idx * (colW + gap);
      const safeVal = escapeXml(item.val);
      const badgeColor = idx === 1 ? accent : primary;
      return `<g transform="translate(${x} 0)">
    ${renderStandardCardFrame(colW, 76, t.radiusMd, t.surface, primary, t)}
    <rect x="18" y="1" width="44" height="3" rx="1.5" fill="${badgeColor}" />
    <text x="18" y="28" fill="${badgeColor}" font-family="${t.mono}" font-size="10.5" font-weight="700" letter-spacing="1.2">
      ${item.tag}
    </text>
    <text x="18" y="54" fill="${t.titleColor}" font-family="${t.sans}" font-size="13.5" font-weight="600">
      ${safeVal}
    </text>
  </g>`;
    })
    .join('\n  ');

  return `<svg xmlns="http://www.w3.org/2000/svg" width="900" height="78" viewBox="0 0 900 78" fill="none">
  <desc>${SILENT_ATTRIBUTION}</desc>
  ${cards}
</svg>`;
}

function makeAboutSvg(profile: ProfileData): string {
  const t = getTokens(profile);
  const { primary, accent } = profile.theme;
  const role = resolveDropdownValue(profile.rolePreset, profile.roleCustom) || 'Software Engineer';
  const fallbackBio = `Hi! I'm ${getGreetingFirstName(profile.name, profile.username)}, a ${role} focused on building fast, reliable, and user-friendly software.`;
  const lines = wrapText(profile.bio.trim() || fallbackBio, 96, 4);
  const height = Math.max(122, 74 + lines.length * 24);

  const textLines = lines
    .map(
      (line, idx) =>
        `<text x="28" y="${66 + idx * 24}" fill="${t.bodyColor}" font-family="${t.sans}" font-size="14.5" font-weight="400">${escapeXml(
          line
        )}</text>`
    )
    .join('\n  ');

  return `<svg xmlns="http://www.w3.org/2000/svg" width="900" height="${height}" viewBox="0 0 900 ${height}" fill="none">
  <desc>${SILENT_ATTRIBUTION}</desc>
  <defs>
    <linearGradient id="about-bg" x1="0" y1="0" x2="900" y2="${height}" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="${t.surface}" />
      <stop offset="100%" stop-color="${t.bg}" />
    </linearGradient>
    <linearGradient id="about-border" x1="0" y1="0" x2="900" y2="${height}" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="${primary}" stop-opacity="0.5" />
      <stop offset="100%" stop-color="${accent}" stop-opacity="0.35" />
    </linearGradient>
  </defs>
  ${renderStandardCardFrame(900, height, t.radiusLg, 'url(#about-bg)', primary, t, 'about-border')}
  <rect x="1" y="1" width="5" height="${height - 4}" rx="2.5" fill="${accent}" fill-opacity="0.9" />
  <text x="28" y="34" fill="${primary}" font-family="${t.mono}" font-size="11.5" font-weight="700" letter-spacing="1.4">
    ABOUT ME
  </text>
  ${textLines}
</svg>`;
}

function makeStatsSvg(profile: ProfileData): string {
  const t = getTokens(profile);
  const { primary, accent } = profile.theme;
  const metrics = [
    { label: 'PUBLIC REPOS', value: String(profile.publicRepos || profile.projects.length || 0) },
    { label: 'TOTAL STARS', value: String(profile.totalStars || 0) },
    { label: 'FOLLOWERS', value: String(profile.followers || 0) },
    { label: 'CORE SKILLS', value: String(profile.skills.length) },
  ];

  const cardW = 204;
  const gap = 16;
  const startX = 16;

  const boxes = metrics
    .map((m, i) => {
      const x = startX + i * (cardW + gap);
      const highlight = i % 2 === 0 ? primary : accent;
      return `<g transform="translate(${x} 19)">
    <rect width="${cardW}" height="74" rx="${t.radiusMd}" fill="${
        t.isLight ? '#0F172A' : '#FFFFFF'
      }" fill-opacity="${t.isLight ? '0.03' : '0.04'}" stroke="${t.dividerColor}" />
    <rect x="18" y="69" width="42" height="3" rx="1.5" fill="${highlight}" fill-opacity="0.85" />
    <text x="18" y="27" fill="${t.mutedColor}" font-family="${t.mono}" font-size="10.5" font-weight="700" letter-spacing="1.1">
      ${m.label}
    </text>
    <text x="18" y="56" fill="${highlight}" font-family="${t.sans}" font-size="24" font-weight="800">
      ${escapeXml(m.value)}
    </text>
  </g>`;
    })
    .join('\n  ');

  return `<svg xmlns="http://www.w3.org/2000/svg" width="900" height="114" viewBox="0 0 900 114" fill="none">
  <desc>${SILENT_ATTRIBUTION}</desc>
  <defs>
    <linearGradient id="stats-bg" x1="0" y1="0" x2="900" y2="114" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="${t.bg}" />
      <stop offset="100%" stop-color="${t.surface}" />
    </linearGradient>
    <linearGradient id="stats-border" x1="0" y1="0" x2="900" y2="114" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="${primary}" stop-opacity="0.45" />
      <stop offset="100%" stop-color="${accent}" stop-opacity="0.35" />
    </linearGradient>
  </defs>
  ${renderStandardCardFrame(900, 114, t.radiusLg, 'url(#stats-bg)', primary, t, 'stats-border')}
  ${boxes}
</svg>`;
}

function makeTechStackSvg(profile: ProfileData): string {
  const t = getTokens(profile);
  const { primary, accent } = profile.theme;
  const skills = profile.skills.length > 0 ? profile.skills : ['TypeScript', 'React', 'Node.js'];

  const padX = 28;
  const maxWidth = 900 - padX * 2;
  const pillH = 32;
  const gapX = 10;
  const gapY = 10;

  interface PlacedPill {
    label: string;
    x: number;
    y: number;
    w: number;
    useAccent: boolean;
  }

  const placed: PlacedPill[] = [];
  let cursorX = padX;
  let cursorY = 56;

  skills.forEach((skill, idx) => {
    const w = Math.max(76, Math.round(skill.length * 7.8 + 30));
    if (cursorX + w > padX + maxWidth && cursorX > padX) {
      cursorX = padX;
      cursorY += pillH + gapY;
    }
    placed.push({
      label: skill,
      x: cursorX,
      y: cursorY,
      w,
      useAccent: idx % 3 === 1,
    });
    cursorX += w + gapX;
  });

  const height = cursorY + pillH + 28;
  const badgeRadius = Math.min(16, t.radiusMd);

  const pillNodes = placed
    .map((p) => {
      const stroke = p.useAccent ? accent : primary;
      return `<g transform="translate(${p.x} ${p.y})">
    <rect width="${p.w}" height="${pillH}" rx="${badgeRadius}" fill="${stroke}" fill-opacity="${
        t.isLight ? '0.10' : '0.13'
      }" stroke="${stroke}" stroke-opacity="0.48" stroke-width="1.1" />
    <text x="${p.w / 2}" y="${pillH / 2 + 0.5}" text-anchor="middle" dominant-baseline="central" fill="${
        t.titleColor
      }" font-family="${t.mono}" font-size="12" font-weight="600">
      ${escapeXml(p.label)}
    </text>
  </g>`;
    })
    .join('\n  ');

  return `<svg xmlns="http://www.w3.org/2000/svg" width="900" height="${height}" viewBox="0 0 900 ${height}" fill="none">
  <desc>${SILENT_ATTRIBUTION}</desc>
  <defs>
    <linearGradient id="stack-bg" x1="0" y1="0" x2="900" y2="${height}" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="${t.surface}" />
      <stop offset="100%" stop-color="${t.bg}" />
    </linearGradient>
    <linearGradient id="stack-border" x1="0" y1="0" x2="900" y2="${height}" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="${primary}" stop-opacity="0.45" />
      <stop offset="100%" stop-color="${accent}" stop-opacity="0.35" />
    </linearGradient>
  </defs>
  ${renderStandardCardFrame(900, height, t.radiusLg, 'url(#stack-bg)', primary, t, 'stack-border')}
  <text x="28" y="34" fill="${primary}" font-family="${t.mono}" font-size="11.5" font-weight="700" letter-spacing="1.4">
    TECH STACK &amp; TOOLS
  </text>
  ${pillNodes}
</svg>`;
}

function makeProjectCardSvg(project: ProjectItem, profile: ProfileData): string {
  const t = getTokens(profile);
  const { primary, accent } = profile.theme;
  const title = escapeXml(smartTruncate(project.name.trim() || 'Featured Project', 30));
  const stack = escapeXml(smartTruncate(project.stack.trim() || 'Open Source', 34));
  const descLines = wrapText(
    project.description.trim() || 'Built and maintained on GitHub.',
    50,
    2
  );
  const starsBadge =
    typeof project.stars === 'number' && project.stars > 0 ? `★ ${project.stars}` : 'VIEW REPO →';

  const descSvg = descLines
    .map(
      (line, idx) =>
        `<text x="22" y="${72 + idx * 20}" fill="${t.mutedColor}" font-family="${t.sans}" font-size="13">${escapeXml(
          line
        )}</text>`
    )
    .join('\n  ');

  return `<svg xmlns="http://www.w3.org/2000/svg" width="436" height="148" viewBox="0 0 436 148" fill="none">
  <desc>${SILENT_ATTRIBUTION}</desc>
  <defs>
    <linearGradient id="proj-bg" x1="0" y1="0" x2="436" y2="148" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="${t.surface}" />
      <stop offset="100%" stop-color="${t.bg}" />
    </linearGradient>
    <linearGradient id="proj-border" x1="0" y1="0" x2="436" y2="148" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="${primary}" stop-opacity="0.48" />
      <stop offset="100%" stop-color="${accent}" stop-opacity="0.35" />
    </linearGradient>
  </defs>
  ${renderStandardCardFrame(436, 148, t.radiusLg, 'url(#proj-bg)', primary, t, 'proj-border')}

  <circle cx="26" cy="29" r="4.5" fill="${accent}">
    ${
      t.animated
        ? '<animate attributeName="opacity" values="1;0.35;1" dur="2.8s" repeatCount="indefinite" />'
        : ''
    }
  </circle>
  <text x="40" y="34" fill="${t.titleColor}" font-family="${t.sans}" font-size="16" font-weight="700">
    ${title}
  </text>

  ${descSvg}

  <line x1="22" y1="110" x2="412" y2="110" stroke="${t.dividerColor}" />
  <text x="22" y="130" fill="${primary}" font-family="${t.mono}" font-size="11.5" font-weight="600">
    ${stack}
  </text>
  <text x="412" y="130" text-anchor="end" fill="${accent}" font-family="${t.mono}" font-size="11.5" font-weight="700">
    ${escapeXml(starsBadge)}
  </text>
</svg>`;
}

function makeJourneySvg(profile: ProfileData): string {
  const t = getTokens(profile);
  const { primary, accent } = profile.theme;
  const items = profile.journey.filter((j) => j.title.trim() || j.organization.trim()).slice(0, 4);
  const rowH = 68;
  const height = 68 + items.length * rowH;

  const rows = items
    .map((item, idx) => {
      const y = 56 + idx * rowH;
      const heading = escapeXml(
        smartTruncate(
          [item.title.trim(), item.organization.trim()].filter(Boolean).join(' · '),
          60
        )
      );
      const period = escapeXml(smartTruncate(item.period.trim(), 22));
      const detail = escapeXml(smartTruncate(item.detail.trim(), 90));
      return `<g transform="translate(0 ${y})">
    <circle cx="34" cy="14" r="5" fill="${idx === 0 ? accent : primary}" />
    ${
      idx < items.length - 1
        ? `<line x1="34" y1="22" x2="34" y2="${rowH + 6}" stroke="${primary}" stroke-opacity="0.3" stroke-width="1.5" />`
        : ''
    }
    <text x="54" y="18" fill="${t.titleColor}" font-family="${t.sans}" font-size="14.5" font-weight="700">
      ${heading}
    </text>
    ${
      period
        ? `<text x="870" y="18" text-anchor="end" fill="${accent}" font-family="${t.mono}" font-size="11.5" font-weight="600">${period}</text>`
        : ''
    }
    <text x="54" y="40" fill="${t.mutedColor}" font-family="${t.sans}" font-size="13">
      ${detail || 'Building software, collaborating across teams, and shipping clean solutions.'}
    </text>
  </g>`;
    })
    .join('\n  ');

  return `<svg xmlns="http://www.w3.org/2000/svg" width="900" height="${height}" viewBox="0 0 900 ${height}" fill="none">
  <desc>${SILENT_ATTRIBUTION}</desc>
  <defs>
    <linearGradient id="journey-bg" x1="0" y1="0" x2="900" y2="${height}" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="${t.surface}" />
      <stop offset="100%" stop-color="${t.bg}" />
    </linearGradient>
    <linearGradient id="journey-border" x1="0" y1="0" x2="900" y2="${height}" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="${primary}" stop-opacity="0.45" />
      <stop offset="100%" stop-color="${accent}" stop-opacity="0.35" />
    </linearGradient>
  </defs>
  ${renderStandardCardFrame(900, height, t.radiusLg, 'url(#journey-bg)', primary, t, 'journey-border')}
  <text x="28" y="34" fill="${primary}" font-family="${t.mono}" font-size="11.5" font-weight="700" letter-spacing="1.4">
    EXPERIENCE &amp; JOURNEY
  </text>
  ${rows}
</svg>`;
}

export function generateReadmeBundle(
  profile: ProfileData,
  options?: BundleOptions
): GeneratedBundle {
  if (profile.design.templateId === 'krishna-template') {
    return generateKrishnaBundle(profile, options);
  }

  const assets: Record<string, string> = {};
  const blocks: string[] = [];
  const align = profile.design.headerAlign;

  blocks.push(`<!-- ${SILENT_ATTRIBUTION} -->`);

  if (profile.sections.banner) {
    const useCustomGif =
      profile.design.bannerMedia === 'custom-gif' &&
      /^https?:\/\/.+/i.test(profile.design.customBannerGifUrl.trim());

    if (useCustomGif) {
      const safeGifUrl = escapeXml(profile.design.customBannerGifUrl.trim());
      blocks.push(
        `<p align="${align}">\n  <img src="${safeGifUrl}" alt="${escapeXml(
          profile.name || profile.username || 'Profile'
        )} Banner" width="100%" />\n</p>`
      );
    } else {
      assets['assets/banner.svg'] = makeBannerSvg(profile);
      blocks.push(
        `<p align="${align}">\n  <img src="./assets/banner.svg" alt="${escapeXml(
          profile.name || profile.username || 'Profile'
        )} Banner" width="100%" />\n</p>`
      );
    }
  }

  const linkDefs: Array<{ file: string; label: string; href: string }> = [];
  if (profile.portfolio.trim()) {
    linkDefs.push({ file: 'assets/btn-portfolio.svg', label: 'Portfolio', href: profile.portfolio.trim() });
  }
  if (profile.linkedin.trim()) {
    linkDefs.push({ file: 'assets/btn-linkedin.svg', label: 'LinkedIn', href: profile.linkedin.trim() });
  }
  if (profile.email.trim()) {
    const emailHref = profile.email.trim().startsWith('mailto:')
      ? profile.email.trim()
      : `mailto:${profile.email.trim()}`;
    linkDefs.push({ file: 'assets/btn-email.svg', label: 'Email Me', href: emailHref });
  }
  if (profile.twitter.trim()) {
    linkDefs.push({ file: 'assets/btn-x.svg', label: 'X / Twitter', href: profile.twitter.trim() });
  }

  if (linkDefs.length > 0) {
    const pillsMarkup = linkDefs
      .map((item) => {
        assets[item.file] = makePillButtonSvg(item.label, profile);
        return `  <a href="${item.href}" target="_blank" rel="noopener noreferrer"><img src="./${item.file}" alt="${item.label}" height="38" /></a>`;
      })
      .join('&nbsp;&nbsp;\n');

    blocks.push(`<p align="${align}">\n${pillsMarkup}\n</p>`);
  }

  if (profile.sections.quickFacts) {
    assets['assets/facts.svg'] = makeFactsSvg(profile);
    blocks.push(
      `<p align="center">\n  <img src="./assets/facts.svg" alt="Quick Facts" width="100%" />\n</p>`
    );
  }

  if (profile.sections.about) {
    assets['assets/about.svg'] = makeAboutSvg(profile);
    blocks.push(
      `<p align="center">\n  <img src="./assets/about.svg" alt="About Me" width="100%" />\n</p>`
    );
  }

  if (profile.sections.stats) {
    assets['assets/stats.svg'] = makeStatsSvg(profile);
    blocks.push(
      `<p align="center">\n  <img src="./assets/stats.svg" alt="GitHub Snapshot" width="100%" />\n</p>`
    );
  }

  const validProjects = profile.projects
    .filter((p) => p.name.trim() || p.description.trim())
    .slice(0, 4);

  if (profile.sections.projects && validProjects.length > 0) {
    const cardLinks = validProjects.map((proj, idx) => {
      const filename = `assets/project-${idx + 1}.svg`;
      assets[filename] = makeProjectCardSvg(proj, profile);
      const href =
        proj.url.trim() ||
        proj.demoUrl.trim() ||
        (profile.username ? `https://github.com/${profile.username}` : '#');
      return `<a href="${href}" target="_blank" rel="noopener noreferrer"><img src="./${filename}" alt="${escapeXml(
        proj.name || `Project ${idx + 1}`
      )}" width="48.5%" /></a>`;
    });

    const rows: string[] = [];
    for (let i = 0; i < cardLinks.length; i += 2) {
      const pair = cardLinks.slice(i, i + 2).join('&nbsp;&nbsp;\n  ');
      rows.push(`<p align="center">\n  ${pair}\n</p>`);
    }

    blocks.push(`### Featured Projects\n\n${rows.join('\n\n')}`);
  }

  if (profile.sections.techStack && profile.skills.length > 0) {
    assets['assets/tech-stack.svg'] = makeTechStackSvg(profile);
    blocks.push(
      `<p align="center">\n  <img src="./assets/tech-stack.svg" alt="Tech Stack" width="100%" />\n</p>`
    );
  }

  const validJourney = profile.journey.filter((j) => j.title.trim() || j.organization.trim());
  if (profile.sections.journey && validJourney.length > 0) {
    assets['assets/journey.svg'] = makeJourneySvg(profile);
    blocks.push(
      `<p align="center">\n  <img src="./assets/journey.svg" alt="Experience and Journey" width="100%" />\n</p>`
    );
  }

  return {
    readmeMarkdown: `${blocks.join('\n\n')}\n`,
    assets,
  };
}
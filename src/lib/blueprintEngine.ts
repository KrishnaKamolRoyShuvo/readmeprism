import {
  resolveDropdownValue,
  type BlueprintSectionKey,
  type ClonedBlueprint,
  type ProfileData,
  type ProjectItem,
} from './types';
import type { GeneratedBundle } from './svgEngine';

import { getGreetingFirstName } from './brandIcons';

export interface SkillBadgeSpec {
  label: string;
  color: string;
  logo?: string;
  logoColor?: string;
}

export interface CategorizedSkillGroup {
  category: string;
  skills: SkillBadgeSpec[];
}

export interface SocialBadgeSpec {
  label: string;
  message: string;
  href: string;
  color: string;
  logo?: string;
}

const SILENT_ATTRIBUTION =
  'Crafted with ReadmePrism (https://krishnakamolroyshuvo.github.io/readmeprism/)';

function escapeXml(input: string): string {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function escapeMdTable(input: string): string {
  return input.replace(/\|/g, '\\|').replace(/\r?\n+/g, ' ').trim();
}

function stripHash(hex: string, fallback = '2F81F7'): string {
  const clean = hex.trim().replace(/^#/, '');
  return /^[0-9a-fA-F]{6}$/.test(clean) ? clean.toUpperCase() : fallback;
}

function encodeShieldsPart(text: string): string {
  return encodeURIComponent(
    text
      .trim()
      .replace(/-/g, '--')
      .replace(/_/g, '__')
  );
}

function truncateText(text: string, max: number): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (clean.length <= max) return clean;
  return `${clean.slice(0, Math.max(0, max - 1)).trimEnd()}…`;
}

function splitBioSentences(bio: string): string[] {
  const clean = bio.replace(/\s+/g, ' ').trim();
  if (!clean) return [];
  return clean
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

const KNOWN_TECH: Record<
  string,
  { category: string; color: string; logo?: string; logoColor?: string }
> = {
  // Backend
  java: { category: 'Backend', color: 'ED8B00', logo: 'openjdk', logoColor: 'white' },
  'spring boot': { category: 'Backend', color: '6DB33F', logo: 'springboot', logoColor: 'white' },
  'node.js': { category: 'Backend', color: '339933', logo: 'nodedotjs', logoColor: 'white' },
  nodejs: { category: 'Backend', color: '339933', logo: 'nodedotjs', logoColor: 'white' },
  node: { category: 'Backend', color: '339933', logo: 'nodedotjs', logoColor: 'white' },
  express: { category: 'Backend', color: '000000', logo: 'express', logoColor: 'white' },
  'express.js': { category: 'Backend', color: '000000', logo: 'express', logoColor: 'white' },
  'c#': { category: 'Backend', color: '512BD4', logo: 'dotnet', logoColor: 'white' },
  '.net': { category: 'Backend', color: '512BD4', logo: 'dotnet', logoColor: 'white' },
  'asp.net core': { category: 'Backend', color: '512BD4', logo: 'dotnet', logoColor: 'white' },
  'asp.net': { category: 'Backend', color: '512BD4', logo: 'dotnet', logoColor: 'white' },
  python: { category: 'Backend', color: '3776AB', logo: 'python', logoColor: 'white' },
  django: { category: 'Backend', color: '092E20', logo: 'django', logoColor: 'white' },
  fastapi: { category: 'Backend', color: '009688', logo: 'fastapi', logoColor: 'white' },
  flask: { category: 'Backend', color: '000000', logo: 'flask', logoColor: 'white' },
  go: { category: 'Backend', color: '00ADD8', logo: 'go', logoColor: 'white' },
  golang: { category: 'Backend', color: '00ADD8', logo: 'go', logoColor: 'white' },
  rust: { category: 'Backend', color: '000000', logo: 'rust', logoColor: 'white' },
  php: { category: 'Backend', color: '777BB4', logo: 'php', logoColor: 'white' },
  laravel: { category: 'Backend', color: 'FF2D20', logo: 'laravel', logoColor: 'white' },
  nestjs: { category: 'Backend', color: 'E0234E', logo: 'nestjs', logoColor: 'white' },
  graphql: { category: 'Backend', color: 'E10098', logo: 'graphql', logoColor: 'white' },
  'rest api': { category: 'Backend', color: '02569B', logo: 'openapiinitiative', logoColor: 'white' },
  'rest apis': { category: 'Backend', color: '02569B', logo: 'openapiinitiative', logoColor: 'white' },
  microservices: { category: 'Backend', color: 'FF6C37', logo: 'postman', logoColor: 'white' },

  // Frontend
  react: { category: 'Frontend', color: '20232A', logo: 'react', logoColor: '61DAFB' },
  'next.js': { category: 'Frontend', color: '000000', logo: 'nextdotjs', logoColor: 'white' },
  nextjs: { category: 'Frontend', color: '000000', logo: 'nextdotjs', logoColor: 'white' },
  typescript: { category: 'Frontend', color: '3178C6', logo: 'typescript', logoColor: 'white' },
  javascript: { category: 'Frontend', color: 'F7DF1E', logo: 'javascript', logoColor: 'black' },
  html: { category: 'Frontend', color: 'E34F26', logo: 'html5', logoColor: 'white' },
  html5: { category: 'Frontend', color: 'E34F26', logo: 'html5', logoColor: 'white' },
  css: { category: 'Frontend', color: '1572B6', logo: 'css3', logoColor: 'white' },
  css3: { category: 'Frontend', color: '1572B6', logo: 'css3', logoColor: 'white' },
  tailwind: { category: 'Frontend', color: '06B6D4', logo: 'tailwindcss', logoColor: 'white' },
  'tailwind css': { category: 'Frontend', color: '06B6D4', logo: 'tailwindcss', logoColor: 'white' },
  tailwindcss: { category: 'Frontend', color: '06B6D4', logo: 'tailwindcss', logoColor: 'white' },
  vue: { category: 'Frontend', color: '4FC08D', logo: 'vuedotjs', logoColor: 'white' },
  'vue.js': { category: 'Frontend', color: '4FC08D', logo: 'vuedotjs', logoColor: 'white' },
  angular: { category: 'Frontend', color: 'DD0031', logo: 'angular', logoColor: 'white' },
  svelte: { category: 'Frontend', color: 'FF3E00', logo: 'svelte', logoColor: 'white' },
  astro: { category: 'Frontend', color: 'BC52EE', logo: 'astro', logoColor: 'white' },
  vite: { category: 'Frontend', color: '646CFF', logo: 'vite', logoColor: 'white' },
  flutter: { category: 'Frontend', color: '02569B', logo: 'flutter', logoColor: 'white' },
  'react native': { category: 'Frontend', color: '20232A', logo: 'react', logoColor: '61DAFB' },

  // Database
  postgresql: { category: 'Database', color: '4169E1', logo: 'postgresql', logoColor: 'white' },
  postgres: { category: 'Database', color: '4169E1', logo: 'postgresql', logoColor: 'white' },
  mysql: { category: 'Database', color: '4479A1', logo: 'mysql', logoColor: 'white' },
  mongodb: { category: 'Database', color: '47A248', logo: 'mongodb', logoColor: 'white' },
  redis: { category: 'Database', color: 'DC382D', logo: 'redis', logoColor: 'white' },
  sqlite: { category: 'Database', color: '003B57', logo: 'sqlite', logoColor: 'white' },
  oracle: { category: 'Database', color: 'F80000', logo: 'oracle', logoColor: 'white' },
  'sql server': { category: 'Database', color: 'CC2927', logo: 'microsoftsqlserver', logoColor: 'white' },
  mssql: { category: 'Database', color: 'CC2927', logo: 'microsoftsqlserver', logoColor: 'white' },
  supabase: { category: 'Database', color: '3FCF8E', logo: 'supabase', logoColor: 'white' },
  firebase: { category: 'Database', color: 'FFCA28', logo: 'firebase', logoColor: 'black' },
  prisma: { category: 'Database', color: '2D3748', logo: 'prisma', logoColor: 'white' },

  // DevOps & Tooling
  docker: { category: 'DevOps & Tooling', color: '2496ED', logo: 'docker', logoColor: 'white' },
  kubernetes: { category: 'DevOps & Tooling', color: '326CE5', logo: 'kubernetes', logoColor: 'white' },
  'github actions': { category: 'DevOps & Tooling', color: '2088FF', logo: 'githubactions', logoColor: 'white' },
  git: { category: 'DevOps & Tooling', color: 'F05032', logo: 'git', logoColor: 'white' },
  github: { category: 'DevOps & Tooling', color: '181717', logo: 'github', logoColor: 'white' },
  linux: { category: 'DevOps & Tooling', color: 'FCC624', logo: 'linux', logoColor: 'black' },
  nginx: { category: 'DevOps & Tooling', color: '009639', logo: 'nginx', logoColor: 'white' },
  aws: { category: 'DevOps & Tooling', color: '232F3E', logo: 'amazonwebservices', logoColor: 'white' },
  azure: { category: 'DevOps & Tooling', color: '0078D4', logo: 'microsoftazure', logoColor: 'white' },
  cloudflare: { category: 'DevOps & Tooling', color: 'F38020', logo: 'cloudflare', logoColor: 'white' },
  vercel: { category: 'DevOps & Tooling', color: '000000', logo: 'vercel', logoColor: 'white' },
  kafka: { category: 'DevOps & Tooling', color: '231F20', logo: 'apachekafka', logoColor: 'white' },

  // AI, Testing & Core
  tensorflow: { category: 'AI & Testing', color: 'FF6F00', logo: 'tensorflow', logoColor: 'white' },
  pytorch: { category: 'AI & Testing', color: 'EE4C2C', logo: 'pytorch', logoColor: 'white' },
  'scikit-learn': { category: 'AI & Testing', color: 'F7931E', logo: 'scikitlearn', logoColor: 'white' },
  pandas: { category: 'AI & Testing', color: '150458', logo: 'pandas', logoColor: 'white' },
  selenium: { category: 'AI & Testing', color: '43B02A', logo: 'selenium', logoColor: 'white' },
  jest: { category: 'AI & Testing', color: 'C21325', logo: 'jest', logoColor: 'white' },
  'c++': { category: 'Languages & Core', color: '00599C', logo: 'cplusplus', logoColor: 'white' },
  c: { category: 'Languages & Core', color: 'A8B9CC', logo: 'c', logoColor: 'black' },
  kotlin: { category: 'Languages & Core', color: '7F52FF', logo: 'kotlin', logoColor: 'white' },
  swift: { category: 'Languages & Core', color: 'F05138', logo: 'swift', logoColor: 'white' },
  dart: { category: 'Languages & Core', color: '0175C2', logo: 'dart', logoColor: 'white' },
};

const CATEGORY_ORDER = [
  'Backend',
  'Frontend',
  'Database',
  'DevOps & Tooling',
  'AI & Testing',
  'Languages & Core',
  'Tools & Ecosystem',
];

export function buildSkillBadgeUrl(
  spec: SkillBadgeSpec,
  badgeStyle: ClonedBlueprint['skills']['badgeStyle']
): string {
  const encodedLabel = encodeShieldsPart(spec.label);
  const params = new URLSearchParams({ style: badgeStyle });
  if (spec.logo) params.set('logo', spec.logo);
  if (spec.logoColor) params.set('logoColor', spec.logoColor);
  return `https://img.shields.io/badge/${encodedLabel}-${spec.color}?${params.toString()}`;
}

export function buildSocialBadgeUrl(
  spec: SocialBadgeSpec,
  style: 'for-the-badge' | 'flat-square',
  labelBg: string
): string {
  const encodedLabel = encodeShieldsPart(spec.label);
  const encodedMsg = encodeShieldsPart(spec.message);
  const params = new URLSearchParams({
    style,
    labelColor: stripHash(labelBg, '555555'),
  });
  if (spec.logo) {
    params.set('logo', spec.logo);
    params.set('logoColor', 'white');
  }
  return `https://img.shields.io/badge/${encodedLabel}-${encodedMsg}-${spec.color}?${params.toString()}`;
}

export function categorizeSkillsForBlueprint(
  skills: string[],
  primaryHex: string
): CategorizedSkillGroup[] {
  const fallbackColor = stripHash(primaryHex, '2F81F7');
  const map = new Map<string, SkillBadgeSpec[]>();

  const cleanSkills = skills.length > 0 ? skills : ['TypeScript', 'React', 'Node.js', 'Git'];
  for (const raw of cleanSkills) {
    const label = raw.trim();
    if (!label) continue;
    const hit = KNOWN_TECH[label.toLowerCase()];
    const category = hit?.category ?? 'Tools & Ecosystem';
    const spec: SkillBadgeSpec = {
      label,
      color: hit?.color ?? fallbackColor,
      logo: hit?.logo,
      logoColor: hit?.logoColor ?? 'white',
    };
    const list = map.get(category) ?? [];
    list.push(spec);
    map.set(category, list);
  }

  return CATEGORY_ORDER.filter((cat) => (map.get(cat)?.length ?? 0) > 0).map((cat) => ({
    category: cat,
    skills: map.get(cat)!,
  }));
}

export function buildSocialBadges(
  profile: ProfileData,
  blueprint: ClonedBlueprint
): SocialBadgeSpec[] {
  const primary = stripHash(blueprint.palette.primary, '2F81F7');
  const accent = stripHash(blueprint.palette.accent, 'F59E0B');
  const items: SocialBadgeSpec[] = [];

  if (profile.linkedin.trim()) {
    const handle = profile.linkedin
      .replace(/^https?:\/\/(www\.)?linkedin\.com\/in\//i, '')
      .replace(/\/+$/, '');
    items.push({
      label: 'LINKEDIN',
      message: (handle || profile.name || 'PROFILE').toUpperCase().slice(0, 28),
      href: profile.linkedin.trim(),
      color: '0A66C2',
      logo: 'linkedin',
    });
  }

  if (profile.portfolio.trim()) {
    const host = profile.portfolio
      .replace(/^https?:\/\/(www\.)?/i, '')
      .replace(/\/+$/, '');
    items.push({
      label: 'WEBSITE',
      message: (host || 'PORTFOLIO').toUpperCase().slice(0, 30),
      href: profile.portfolio.trim(),
      color: accent,
      logo: 'googlechrome',
    });
  }

  if (profile.email.trim()) {
    items.push({
      label: 'EMAIL',
      message: profile.email.trim().toUpperCase().slice(0, 32),
      href: `mailto:${profile.email.trim()}`,
      color: primary,
      logo: 'gmail',
    });
  }

  if (profile.twitter.trim()) {
    const handle = profile.twitter
      .replace(/^https?:\/\/(www\.)?(x|twitter)\.com\//i, '')
      .replace(/\/+$/, '');
    items.push({
      label: 'X / TWITTER',
      message: `@${handle || profile.username || 'DEV'}`.toUpperCase().slice(0, 24),
      href: profile.twitter.trim(),
      color: '1D9BF0',
      logo: 'x',
    });
  }

  if (items.length === 0 && profile.username.trim()) {
    items.push({
      label: 'GITHUB',
      message: `@${profile.username.trim()}`.toUpperCase(),
      href: `https://github.com/${profile.username.trim()}`,
      color: primary,
      logo: 'github',
    });
  }

  return items;
}

/* ============================================================================
   SELF-HOSTED SVG GENERATORS FOR CLONED BLUEPRINTS
   ============================================================================ */

function renderClonedBannerSvg(profile: ProfileData, bp: ClonedBlueprint): string {
  const { palette, alignment, header } = bp;
  const displayName = escapeXml(profile.name.trim() || profile.username.trim() || 'Developer');
  const role = escapeXml(
    resolveDropdownValue(profile.rolePreset, profile.roleCustom) || 'Software Engineer'
  );
  const subParts = [
    profile.location.trim(),
    profile.focusArea.trim(),
    resolveDropdownValue(profile.educationPreset, profile.educationCustom),
  ].filter(Boolean);
  const metaLine = escapeXml(truncateText(subParts.join(' · '), 86));
  const isCenter = alignment === 'center';
  const textX = isCenter ? 425 : 40;
  const anchor = isCenter ? 'middle' : 'start';

  if (header.style === 'terminal-box') {
    const handle = escapeXml(profile.username.trim() || 'dev');
    return `<svg xmlns="http://www.w3.org/2000/svg" width="850" height="190" viewBox="0 0 850 190" role="img" aria-label="${displayName}">
  <rect x="1" y="1" width="848" height="188" rx="12" fill="${palette.cardBg}" stroke="${palette.border}" stroke-width="1.5"/>
  <rect x="1" y="1" width="848" height="34" rx="12" fill="${palette.canvasBg}"/>
  <circle cx="22" cy="18" r="5" fill="#FF5F56"/>
  <circle cx="40" cy="18" r="5" fill="#FFBD2E"/>
  <circle cx="58" cy="18" r="5" fill="#27C93F"/>
  <text x="425" y="22" text-anchor="middle" fill="${palette.muted}" font-family="SFMono-Regular, Consolas, monospace" font-size="12">${handle}@github: ~/profile</text>
  <text x="32" y="74" fill="${palette.primary}" font-family="SFMono-Regular, Consolas, monospace" font-size="14">$ whoami</text>
  <text x="32" y="108" fill="${palette.text}" font-family="SFMono-Regular, Consolas, monospace" font-size="26" font-weight="700">${displayName}</text>
  <text x="32" y="138" fill="${palette.accent}" font-family="SFMono-Regular, Consolas, monospace" font-size="14">&gt; ${role}</text>
  ${metaLine ? `<text x="32" y="164" fill="${palette.muted}" font-family="SFMono-Regular, Consolas, monospace" font-size="12">${metaLine}</text>` : ''}
</svg>`;
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" width="850" height="200" viewBox="0 0 850 200" role="img" aria-label="${displayName}">
  <defs>
    <linearGradient id="cb-grad" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="${palette.canvasBg}"/>
      <stop offset="100%" stop-color="${palette.cardBg}"/>
    </linearGradient>
    <linearGradient id="cb-accent" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="${palette.primary}"/>
      <stop offset="100%" stop-color="${palette.accent}"/>
    </linearGradient>
  </defs>
  <rect x="1" y="1" width="848" height="198" rx="14" fill="url(#cb-grad)" stroke="${palette.border}" stroke-width="1.5"/>
  <rect x="1" y="1" width="848" height="4" rx="2" fill="url(#cb-accent)"/>
  <text x="${textX}" y="84" text-anchor="${anchor}" fill="${palette.text}" font-family="'Segoe UI', -apple-system, sans-serif" font-size="34" font-weight="800">${displayName}</text>
  <text x="${textX}" y="120" text-anchor="${anchor}" fill="${palette.primary}" font-family="'Segoe UI', -apple-system, sans-serif" font-size="17" font-weight="600">${role}</text>
  ${metaLine ? `<text x="${textX}" y="154" text-anchor="${anchor}" fill="${palette.muted}" font-family="SFMono-Regular, Consolas, monospace" font-size="12.5">${metaLine}</text>` : ''}
</svg>`;
}

function renderClonedHeadingSvg(title: string, subtitle: string, bp: ClonedBlueprint): string {
  const { palette } = bp;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="850" height="46" viewBox="0 0 850 46" role="img" aria-label="${escapeXml(title)}">
  <rect x="1" y="1" width="848" height="44" rx="10" fill="${palette.cardBg}" stroke="${palette.border}" stroke-width="1"/>
  <rect x="14" y="12" width="4" height="22" rx="2" fill="${palette.primary}"/>
  <text x="30" y="29" fill="${palette.text}" font-family="'Segoe UI', -apple-system, sans-serif" font-size="16" font-weight="700">${escapeXml(title)}</text>
  <text x="832" y="28" text-anchor="end" fill="${palette.accent}" font-family="SFMono-Regular, Consolas, monospace" font-size="11" letter-spacing="1">${escapeXml(subtitle.toUpperCase())}</text>
</svg>`;
}

function renderClonedStreakSvg(profile: ProfileData, bp: ClonedBlueprint): string {
  const { palette } = bp;
  const totalRepos = profile.publicRepos || profile.projects.length;
  const skillCount = profile.skills.length;
  const starsAndFollowers = profile.totalStars + profile.followers;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="680" height="175" viewBox="0 0 680 175" role="img" aria-label="Developer Activity Highlights">
  <rect x="1" y="1" width="678" height="173" rx="10" fill="${palette.cardBg}" stroke="${palette.border}" stroke-width="1.2"/>
  <line x1="226" y1="28" x2="226" y2="147" stroke="${palette.border}" stroke-width="1"/>
  <line x1="454" y1="28" x2="454" y2="147" stroke="${palette.border}" stroke-width="1"/>

  <text x="113" y="82" text-anchor="middle" fill="${palette.text}" font-family="'Segoe UI', -apple-system, sans-serif" font-size="28" font-weight="800">${totalRepos}</text>
  <text x="113" y="112" text-anchor="middle" fill="${palette.text}" font-family="'Segoe UI', -apple-system, sans-serif" font-size="13" font-weight="600">Public Repositories</text>
  <text x="113" y="134" text-anchor="middle" fill="${palette.muted}" font-family="'Segoe UI', -apple-system, sans-serif" font-size="11">Active Portfolio</text>

  <circle cx="340" cy="68" r="34" fill="none" stroke="${palette.accent}" stroke-width="4.5"/>
  <text x="340" y="76" text-anchor="middle" fill="${palette.text}" font-family="'Segoe UI', -apple-system, sans-serif" font-size="24" font-weight="800">${skillCount}+</text>
  <text x="340" y="122" text-anchor="middle" fill="${palette.accent}" font-family="'Segoe UI', -apple-system, sans-serif" font-size="13.5" font-weight="700">Core Technologies</text>
  <text x="340" y="142" text-anchor="middle" fill="${palette.muted}" font-family="'Segoe UI', -apple-system, sans-serif" font-size="11">${escapeXml(truncateText(profile.focusArea || 'Full-Stack Engineering', 28))}</text>

  <text x="567" y="82" text-anchor="middle" fill="${palette.text}" font-family="'Segoe UI', -apple-system, sans-serif" font-size="28" font-weight="800">${starsAndFollowers}</text>
  <text x="567" y="112" text-anchor="middle" fill="${palette.text}" font-family="'Segoe UI', -apple-system, sans-serif" font-size="13" font-weight="600">Stars &amp; Followers</text>
  <text x="567" y="134" text-anchor="middle" fill="${palette.muted}" font-family="'Segoe UI', -apple-system, sans-serif" font-size="11">GitHub Community</text>
</svg>`;
}

function renderClonedStatsCardSvg(profile: ProfileData, bp: ClonedBlueprint): string {
  const { palette } = bp;
  const displayName = escapeXml(
    truncateText(profile.name.trim() || profile.username.trim() || 'Developer', 28)
  );
  const rank =
    profile.totalStars >= 50 || profile.publicRepos >= 35
      ? 'A+'
      : profile.publicRepos >= 15
        ? 'A'
        : 'B+';

  const rows = [
    ['Total Stars Earned:', String(profile.totalStars)],
    ['Public Repositories:', String(profile.publicRepos)],
    ['GitHub Followers:', String(profile.followers)],
    ['Featured Projects:', String(profile.projects.length)],
    ['Core Tech Stack:', `${profile.skills.length} skills`],
  ];

  const rowsSvg = rows
    .map(
      ([label, value], idx) => `
  <text x="26" y="${72 + idx * 24}" fill="${palette.muted}" font-family="'Segoe UI', -apple-system, sans-serif" font-size="13" font-weight="600">${escapeXml(label)}</text>
  <text x="260" y="${72 + idx * 24}" fill="${palette.text}" font-family="'Segoe UI', -apple-system, sans-serif" font-size="13" font-weight="700">${escapeXml(value)}</text>`
    )
    .join('');

  return `<svg xmlns="http://www.w3.org/2000/svg" width="520" height="195" viewBox="0 0 520 195" role="img" aria-label="${displayName}'s GitHub Stats">
  <rect x="1" y="1" width="518" height="193" rx="10" fill="${palette.cardBg}" stroke="${palette.border}" stroke-width="1.2"/>
  <text x="26" y="38" fill="${palette.text}" font-family="'Segoe UI', -apple-system, sans-serif" font-size="17" font-weight="700">${displayName}&apos;s GitHub Stats</text>
  ${rowsSvg}
  <circle cx="432" cy="110" r="40" fill="none" stroke="${palette.border}" stroke-width="6"/>
  <circle cx="432" cy="110" r="40" fill="none" stroke="${palette.primary}" stroke-width="6" stroke-dasharray="198 60" stroke-linecap="round" transform="rotate(-90 432 110)"/>
  <text x="432" y="119" text-anchor="middle" fill="${palette.text}" font-family="'Segoe UI', -apple-system, sans-serif" font-size="24" font-weight="800">${rank}</text>
</svg>`;
}

function renderClonedTopLangsSvg(profile: ProfileData, bp: ClonedBlueprint): string {
  const { palette } = bp;
  const rawLangs = (profile.skills.length > 0 ? profile.skills : ['TypeScript', 'JavaScript', 'Python', 'HTML']).slice(0, 6);
  const weights = [38, 24, 15, 10, 8, 5].slice(0, rawLangs.length);
  const weightSum = weights.reduce((a, b) => a + b, 0) || 1;
  const barColors = [
    palette.primary,
    palette.accent,
    '#3FB950',
    '#A371F7',
    '#F78166',
    '#79C0FF',
  ];

  const barWidth = 368;
  let cursorX = 26;
  const barSegments = rawLangs
    .map((lang, idx) => {
      const pct = Math.round((weights[idx] / weightSum) * 1000) / 10;
      const segW = idx === rawLangs.length - 1 ? 26 + barWidth - cursorX : Math.round((weights[idx] / weightSum) * barWidth);
      const rect = `<rect x="${cursorX}" y="54" width="${Math.max(4, segW)}" height="10" fill="${barColors[idx % barColors.length]}"/>`;
      cursorX += segW;
      return { lang, pct, color: barColors[idx % barColors.length], rect };
    });

  const legend = barSegments
    .map((seg, idx) => {
      const col = idx % 2;
      const row = Math.floor(idx / 2);
      const x = col === 0 ? 28 : 220;
      const y = 94 + row * 24;
      return `
  <circle cx="${x}" cy="${y - 4}" r="4.5" fill="${seg.color}"/>
  <text x="${x + 12}" y="${y}" fill="${palette.text}" font-family="'Segoe UI', -apple-system, sans-serif" font-size="12.5">${escapeXml(truncateText(seg.lang, 16))} ${seg.pct.toFixed(1)}%</text>`;
    })
    .join('');

  return `<svg xmlns="http://www.w3.org/2000/svg" width="420" height="170" viewBox="0 0 420 170" role="img" aria-label="Most Used Technologies">
  <defs>
    <clipPath id="lang-bar-clip">
      <rect x="26" y="54" width="${barWidth}" height="10" rx="5"/>
    </clipPath>
  </defs>
  <rect x="1" y="1" width="418" height="168" rx="10" fill="${palette.cardBg}" stroke="${palette.border}" stroke-width="1.2"/>
  <text x="26" y="36" fill="${palette.text}" font-family="'Segoe UI', -apple-system, sans-serif" font-size="16" font-weight="700">Most Used Technologies</text>
  <g clip-path="url(#lang-bar-clip)">
    ${barSegments.map((s) => s.rect).join('')}
  </g>
  ${legend}
</svg>`;
}

function renderClonedKpiGridSvg(profile: ProfileData, bp: ClonedBlueprint): string {
  const { palette } = bp;
  const items = [
    { val: String(profile.publicRepos), lbl: 'Public repositories', color: palette.primary },
    { val: `${profile.skills.length}+`, lbl: 'Core technologies', color: palette.accent },
    { val: String(profile.totalStars), lbl: 'GitHub stars', color: palette.primary },
    { val: String(profile.followers), lbl: 'Followers', color: palette.accent },
  ];

  const cards = items
    .map((item, idx) => {
      const x = 14 + idx * 208;
      return `
  <rect x="${x}" y="12" width="194" height="82" rx="10" fill="${palette.cardBg}" stroke="${palette.border}" stroke-width="1"/>
  <text x="${x + 97}" y="52" text-anchor="middle" fill="${item.color}" font-family="'Segoe UI', -apple-system, sans-serif" font-size="24" font-weight="800">${escapeXml(item.val)}</text>
  <text x="${x + 97}" y="76" text-anchor="middle" fill="${palette.muted}" font-family="'Segoe UI', -apple-system, sans-serif" font-size="12">${escapeXml(item.lbl)}</text>`;
    })
    .join('');

  return `<svg xmlns="http://www.w3.org/2000/svg" width="850" height="106" viewBox="0 0 850 106" role="img" aria-label="Profile Metrics">
  ${cards}
</svg>`;
}

function renderClonedProjectCardSvg(project: ProjectItem, bp: ClonedBlueprint): string {
  const { palette } = bp;
  const title = escapeXml(truncateText(project.name, 30));
  const desc = escapeXml(truncateText(project.description || 'Software project built on GitHub.', 78));
  const stack = escapeXml(truncateText(project.stack || 'Open Source', 42));
  const stars = project.stars ? `★ ${project.stars}` : 'VIEW REPO →';

  return `<svg xmlns="http://www.w3.org/2000/svg" width="415" height="150" viewBox="0 0 415 150" role="img" aria-label="${title}">
  <rect x="1" y="1" width="413" height="148" rx="12" fill="${palette.cardBg}" stroke="${palette.border}" stroke-width="1.2"/>
  <rect x="1" y="1" width="413" height="3.5" rx="2" fill="${palette.primary}"/>
  <text x="20" y="38" fill="${palette.text}" font-family="'Segoe UI', -apple-system, sans-serif" font-size="17" font-weight="700">${title}</text>
  <text x="20" y="68" fill="${palette.muted}" font-family="'Segoe UI', -apple-system, sans-serif" font-size="12.5">${desc.slice(0, 44)}</text>
  <text x="20" y="88" fill="${palette.muted}" font-family="'Segoe UI', -apple-system, sans-serif" font-size="12.5">${desc.slice(44)}</text>
  <text x="20" y="126" fill="${palette.accent}" font-family="SFMono-Regular, Consolas, monospace" font-size="11.5">${stack}</text>
  <text x="395" y="126" text-anchor="end" fill="${palette.primary}" font-family="SFMono-Regular, Consolas, monospace" font-size="11.5" font-weight="700">${escapeXml(stars)}</text>
</svg>`;
}

function renderClonedSkillsGridSvg(profile: ProfileData, bp: ClonedBlueprint): string {
  const { palette } = bp;
  const groups = categorizeSkillsForBlueprint(profile.skills, palette.primary);
  let y = 34;
  const parts: string[] = [];

  for (const group of groups) {
    parts.push(
      `<text x="28" y="${y}" fill="${palette.muted}" font-family="SFMono-Regular, Consolas, monospace" font-size="11.5" font-weight="700">${escapeXml(group.category.toUpperCase())}</text>`
    );
    y += 14;
    let x = 28;
    for (const skill of group.skills) {
      const pillW = Math.max(72, skill.label.length * 8.2 + 26);
      if (x + pillW > 822) {
        x = 28;
        y += 34;
      }
      parts.push(
        `<rect x="${x}" y="${y}" width="${pillW}" height="26" rx="6" fill="${palette.canvasBg}" stroke="${palette.border}" stroke-width="1"/>`,
        `<circle cx="${x + 12}" cy="${y + 13}" r="3.5" fill="#${skill.color}"/>`,
        `<text x="${x + 22}" y="${y + 17}" fill="${palette.text}" font-family="'Segoe UI', -apple-system, sans-serif" font-size="12" font-weight="600">${escapeXml(skill.label)}</text>`
      );
      x += pillW + 10;
    }
    y += 48;
  }

  const totalHeight = Math.max(120, y + 8);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="850" height="${totalHeight}" viewBox="0 0 850 ${totalHeight}" role="img" aria-label="Tech Stack">
  <rect x="1" y="1" width="848" height="${totalHeight - 2}" rx="12" fill="${palette.cardBg}" stroke="${palette.border}" stroke-width="1.2"/>
  ${parts.join('\n  ')}
</svg>`;
}

function renderClonedFooterWaveSvg(bp: ClonedBlueprint): string {
  const { palette } = bp;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="850" height="84" viewBox="0 0 850 84" role="img" aria-label="Footer Banner">
  <defs>
    <linearGradient id="cf-wave" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="${palette.primary}"/>
      <stop offset="100%" stop-color="${palette.accent}"/>
    </linearGradient>
  </defs>
  <rect x="1" y="1" width="848" height="82" rx="12" fill="${palette.cardBg}" stroke="${palette.border}" stroke-width="1"/>
  <path d="M1 44 Q 212 18, 425 46 T 849 40 L 849 83 L 1 83 Z" fill="url(#cf-wave)" opacity="0.88"/>
  <text x="425" y="62" text-anchor="middle" fill="#FFFFFF" font-family="'Segoe UI', -apple-system, sans-serif" font-size="13.5" font-weight="700">Thanks for stopping by — let&apos;s build something great together.</text>
</svg>`;
}

/* ============================================================================
   MAIN CLONED BLUEPRINT BUNDLE GENERATOR
   ============================================================================ */

export function generateClonedReadmeBundle(
  profile: ProfileData,
  blueprint: ClonedBlueprint
): GeneratedBundle {
  const assets: Record<string, string> = {};
  const chunks: string[] = [`<!-- ${SILENT_ATTRIBUTION} -->`, ''];

  const displayName = profile.name.trim() || profile.username.trim() || 'Developer';
  const role =
    resolveDropdownValue(profile.rolePreset, profile.roleCustom) || 'Full-Stack Developer';
  const status = resolveDropdownValue(profile.statusPreset, profile.statusCustom);
  const education = resolveDropdownValue(profile.educationPreset, profile.educationCustom);
  const firstName = getGreetingFirstName(profile.name, profile.username);

  const renderSectionHeading = (
    key: keyof ClonedBlueprint['headings']['emojis'],
    label: string,
    subtitle: string
  ): string => {
    const emoji = blueprint.headings.emojis[key];
    if (blueprint.headings.style === 'svg-bar') {
      const path = `assets/cloned-heading-${key}.svg`;
      assets[path] = renderClonedHeadingSvg(label, subtitle, blueprint);
      return `<p align="center">\n  <img src="./${path}" alt="${escapeXml(label)}" width="100%" />\n</p>\n`;
    }
    if (blueprint.headings.style === 'terminal-comment') {
      return `### \`// ${label.toUpperCase()}\`\n`;
    }
    if (blueprint.headings.style === 'clean-markdown') {
      return `## ${label}\n`;
    }
    return `## ${emoji ? `${emoji} ` : ''}${label}\n`;
  };

  const renderSocialRow = (): string => {
    if (blueprint.socials.style === 'none') return '';
    const badges = buildSocialBadges(profile, blueprint);
    if (badges.length === 0) return '';

    const alignAttr = blueprint.alignment === 'center' ? 'center' : 'left';
    if (blueprint.socials.style === 'text-links') {
      const links = badges.map((b) => `[**${b.label}**](${b.href})`).join(' · ');
      return `<p align="${alignAttr}">${links}</p>\n`;
    }

    const shieldStyle =
      blueprint.socials.style === 'shields-flat-square' ? 'flat-square' : 'for-the-badge';
    const imgs = badges
      .map((b) => {
        const url = buildSocialBadgeUrl(b, shieldStyle, blueprint.palette.badgeLabelBg);
        return `  <a href="${b.href}" target="_blank" rel="noopener noreferrer"><img src="${url}" alt="${escapeXml(b.label)}" /></a>`;
      })
      .join('\n');

    return `<p align="${alignAttr}">\n${imgs}\n</p>\n`;
  };

  const renderCounterBadges = (): string => {
    const labelBg = stripHash(blueprint.palette.badgeLabelBg, '161B22');
    const primary = stripHash(blueprint.palette.primary, '2F81F7');
    const accent = stripHash(blueprint.palette.accent, 'F59E0B');

    const followersUrl = `https://img.shields.io/badge/FOLLOWERS-${profile.followers}-${primary}?style=for-the-badge&logo=github&logoColor=white&labelColor=${labelBg}`;
    const starsUrl = `https://img.shields.io/badge/TOTAL%20STARS-${profile.totalStars}-${accent}?style=for-the-badge&logo=github&logoColor=white&labelColor=${labelBg}`;
    const reposUrl = `https://img.shields.io/badge/REPOSITORIES-${profile.publicRepos}-${primary}?style=for-the-badge&logo=git&logoColor=white&labelColor=${labelBg}`;

    return `<p align="center">\n  <img src="${followersUrl}" alt="Followers" />\n  <img src="${starsUrl}" alt="Total Stars" />\n  <img src="${reposUrl}" alt="Repositories" />\n</p>\n`;
  };

  let socialsRendered = false;

  const renderSection = (section: BlueprintSectionKey): void => {
    if (section === 'header') {
      if (!profile.sections.banner) return;
      const align = blueprint.alignment === 'center' ? 'center' : 'left';

      if (
        blueprint.header.style === 'svg-banner' ||
        blueprint.header.style === 'terminal-box'
      ) {
        const path = 'assets/cloned-banner.svg';
        assets[path] = renderClonedBannerSvg(profile, blueprint);
        chunks.push(
          `<p align="${align}">\n  <img src="./${path}" alt="${escapeXml(displayName)}" width="100%" />\n</p>\n`
        );
      } else if (blueprint.header.style === 'minimal-title') {
        chunks.push(`# ${displayName}\n`);
        if (blueprint.header.showSubtitle) {
          chunks.push(`**${role}**\n`);
        }
      } else {
        const prefix = blueprint.header.greetingPrefix || "Hey, I'm ";
        const emoji = blueprint.header.greetingEmoji ? ` ${blueprint.header.greetingEmoji}` : '';
        chunks.push(`<h1 align="${align}">${prefix}${displayName}${emoji}</h1>\n`);
        if (blueprint.header.showSubtitle) {
          chunks.push(`<p align="${align}"><strong>${role}</strong></p>\n`);
        }
      }
      return;
    }

    if (section === 'socials') {
      const row = renderSocialRow();
      if (row) {
        chunks.push(row);
        socialsRendered = true;
      }
      return;
    }

    if (section === 'about') {
      if (!profile.sections.about) return;
      chunks.push(renderSectionHeading('about', 'About Me', 'WHO I AM & WHAT I BUILD'));

      const sentences = splitBioSentences(profile.bio);
      const highlights: Array<{ emoji: string; text: string }> = [
        { emoji: '💻', text: `**Role:** ${role}` },
        profile.focusArea.trim()
          ? { emoji: '⚡', text: `**Core Focus:** ${profile.focusArea.trim()}` }
          : null,
        education ? { emoji: '🎓', text: `**Education:** ${education}` } : null,
        profile.location.trim()
          ? { emoji: '📍', text: `**Location:** ${profile.location.trim()}` }
          : null,
        status ? { emoji: '🚀', text: `**Current Status:** ${status}` } : null,
      ].filter((item): item is { emoji: string; text: string } => Boolean(item));

      if (blueprint.about.style === 'terminal-lines') {
        const lines = [
          `name     : ${displayName}`,
          `role     : ${role}`,
          profile.location.trim() ? `location : ${profile.location.trim()}` : '',
          profile.focusArea.trim() ? `focus    : ${profile.focusArea.trim()}` : '',
          status ? `status   : ${status}` : '',
        ].filter(Boolean);
        chunks.push(`\`\`\`txt\n${lines.join('\n')}\n\`\`\`\n`);
      } else if (blueprint.about.style === 'quote-card') {
        const intro =
          profile.bio.trim() ||
          `Hi, I'm ${firstName} — ${role} focused on building reliable, well-engineered software.`;
        chunks.push(`> ${intro}\n`);
      } else if (blueprint.about.style === 'paragraph') {
        const intro =
          profile.bio.trim() ||
          `Hi, I'm **${firstName}**, a ${role.toLowerCase()} focused on clean architecture and scalable systems.`;
        chunks.push(`${intro}\n`);
        if (status) {
          chunks.push(`**Current Focus:** ${status}\n`);
        }
      } else {
        if (sentences.length > 0) {
          const formatted = sentences
            .slice(0, 2)
            .map((s) => (blueprint.about.italicizeIntro ? `_${s}_` : s))
            .join(' ');
          chunks.push(`👋 ${formatted}\n`);
        }
        const bulletLines = highlights
          .map((h) => (blueprint.about.useEmojiBullets ? `- ${h.emoji} ${h.text}` : `- ${h.text}`))
          .join('\n');
        chunks.push(`${bulletLines}\n`);
      }
      return;
    }

    if (section === 'skills') {
      if (!profile.sections.techStack) return;
      chunks.push(renderSectionHeading('skills', 'Tech Stack', 'TOOLS & TECHNOLOGIES'));

      if (blueprint.skills.style === 'icon-grid') {
        const path = 'assets/cloned-skills.svg';
        assets[path] = renderClonedSkillsGridSvg(profile, blueprint);
        chunks.push(
          `<p align="center">\n  <img src="./${path}" alt="Tech Stack" width="100%" />\n</p>\n`
        );
        return;
      }

      const groups = categorizeSkillsForBlueprint(profile.skills, blueprint.palette.primary);

      if (blueprint.skills.style === 'minimal-pills') {
        for (const group of groups) {
          const pills = group.skills.map((s) => `\`${s.label}\``).join(' · ');
          chunks.push(`**${group.category}:** ${pills}\n`);
        }
        return;
      }

      if (blueprint.skills.style === 'shields-inline' || !blueprint.skills.showCategoryHeaders) {
        const allBadges = groups
          .flatMap((g) => g.skills)
          .map(
            (s) =>
              `<img src="${buildSkillBadgeUrl(s, blueprint.skills.badgeStyle)}" alt="${escapeXml(s.label)}" />`
          )
          .join(' ');
        chunks.push(`<p>${allBadges}</p>\n`);
        return;
      }

      for (const group of groups) {
        const badges = group.skills
          .map(
            (s) =>
              `<img src="${buildSkillBadgeUrl(s, blueprint.skills.badgeStyle)}" alt="${escapeXml(s.label)}" />`
          )
          .join(' ');
        chunks.push(`#### ${group.category}\n<p>${badges}</p>\n`);
      }
      return;
    }

    if (section === 'projects') {
      if (!profile.sections.projects || profile.projects.length === 0) return;
      const featured = profile.projects.slice(0, Math.max(1, blueprint.projects.maxProjects));

      if (blueprint.projects.style === 'featured-table') {
        const primaryProj = featured[0];
        chunks.push(
          renderSectionHeading(
            'projects',
            featured.length === 1
              ? `Featured Project — ${primaryProj.name}`
              : 'Featured Projects',
            'SELECTED WORK'
          )
        );

        for (const proj of featured) {
          if (featured.length > 1) {
            chunks.push(`### ${proj.name}\n`);
          }
          if (proj.description.trim()) {
            chunks.push(`> ${proj.description.trim()}\n`);
          }

          const stackParts = proj.stack
            .split(/[·,|/]/)
            .map((s) => s.trim())
            .filter(Boolean);
          const tableRows = [
            ['Stack', stackParts.join(' · ') || 'Full-Stack'],
            proj.category ? ['Category', proj.category] : null,
            proj.stars ? ['GitHub Stars', `★ ${proj.stars}`] : null,
            proj.demoUrl ? ['Live Deployment', `[Live Demo](${proj.demoUrl})`] : null,
          ].filter((r): r is [string, string] => Boolean(r));

          chunks.push(
            `| Aspect | Details |\n| :--- | :--- |\n${tableRows
              .map(([k, v]) => `| **${escapeMdTable(k)}** | ${escapeMdTable(v)} |`)
              .join('\n')}\n`
          );

          if (blueprint.projects.showRepoBadges) {
            const labelBg = stripHash(blueprint.palette.badgeLabelBg, '161B22');
            const primary = stripHash(blueprint.palette.primary, '2F81F7');
            const accent = stripHash(blueprint.palette.accent, 'F59E0B');
            const btns: string[] = [];
            if (proj.url.trim()) {
              btns.push(
                `<a href="${proj.url.trim()}" target="_blank" rel="noopener noreferrer"><img src="https://img.shields.io/badge/VIEW%20REPO-GITHUB-${labelBg}?style=for-the-badge&logo=github&logoColor=white&color=${primary}" alt="View Repository" /></a>`
              );
            }
            if (proj.demoUrl.trim()) {
              btns.push(
                `<a href="${proj.demoUrl.trim()}" target="_blank" rel="noopener noreferrer"><img src="https://img.shields.io/badge/LIVE%20DEMO-OPEN-${labelBg}?style=for-the-badge&logo=vercel&logoColor=white&color=${accent}" alt="Live Demo" /></a>`
              );
            }
            if (btns.length > 0) {
              chunks.push(`<p>${btns.join(' ')}</p>\n`);
            }
          }
        }
        return;
      }

      chunks.push(renderSectionHeading('projects', 'Featured Projects', 'SELECTED WORK'));

      if (blueprint.projects.style === 'cards-2col') {
        const cells = featured.map((proj, idx) => {
          const path = `assets/cloned-project-${idx + 1}.svg`;
          assets[path] = renderClonedProjectCardSvg(proj, blueprint);
          const href = proj.url.trim() || proj.demoUrl.trim() || `https://github.com/${profile.username}`;
          return `    <td width="50%" align="center"><a href="${href}" target="_blank" rel="noopener noreferrer"><img src="./${path}" alt="${escapeXml(proj.name)}" width="100%" /></a></td>`;
        });
        const rows: string[] = [];
        for (let i = 0; i < cells.length; i += 2) {
          const second = cells[i + 1] ?? '    <td width="50%"></td>';
          rows.push(`  <tr>\n${cells[i]}\n${second}\n  </tr>`);
        }
        chunks.push(`<table>\n${rows.join('\n')}\n</table>\n`);
        return;
      }

      if (blueprint.projects.style === 'markdown-table') {
        const mdRows = featured.map((p) => {
          const titleCell = p.url.trim() ? `[**${escapeMdTable(p.name)}**](${p.url.trim()})` : `**${escapeMdTable(p.name)}**`;
          const descCell = escapeMdTable(truncateText(p.description || 'Software project', 90));
          const stackCell = escapeMdTable(p.stack || 'Open Source');
          return `| ${titleCell} | ${descCell} | \`${stackCell}\` |`;
        });
        chunks.push(
          `| Project | Summary | Stack |\n| :--- | :--- | :--- |\n${mdRows.join('\n')}\n`
        );
        return;
      }

      const listLines = featured.map((p) => {
        const link = p.url.trim() ? `[**${p.name}**](${p.url.trim()})` : `**${p.name}**`;
        return `- ${link} — ${p.description.trim() || 'Open-source project'} (\`${p.stack || 'GitHub'}\`)`;
      });
      chunks.push(`${listLines.join('\n')}\n`);
      return;
    }

    if (section === 'journey') {
      if (!profile.sections.journey || profile.journey.length === 0) return;
      chunks.push(renderSectionHeading('journey', 'Experience & Journey', 'CAREER TIMELINE'));
      const lines = profile.journey.slice(0, 4).map((j) => {
        const header = [j.title, j.organization].filter(Boolean).join(' · ');
        const period = j.period ? ` _(${j.period})_` : '';
        const detail = j.detail ? ` — ${j.detail}` : '';
        return `- **${header}**${period}${detail}`;
      });
      chunks.push(`${lines.join('\n')}\n`);
      return;
    }

    if (section === 'stats') {
      if (!profile.sections.stats || blueprint.stats.style === 'none') return;
      chunks.push(renderSectionHeading('stats', 'GitHub Stats', 'ACTIVITY & METRICS'));

      if (blueprint.stats.style === 'kpi-grid') {
        const path = 'assets/cloned-kpi.svg';
        assets[path] = renderClonedKpiGridSvg(profile, blueprint);
        chunks.push(
          `<p align="center">\n  <img src="./${path}" alt="GitHub Metrics" width="100%" />\n</p>\n`
        );
        return;
      }

      if (blueprint.stats.style === 'compact-badges') {
        chunks.push(renderCounterBadges());
        return;
      }

      // classic-cards (self-hosted themed Streak + Stats + Languages SVGs)
      const statBlocks: string[] = [];
      if (blueprint.stats.showStreak) {
        const path = 'assets/cloned-streak.svg';
        assets[path] = renderClonedStreakSvg(profile, blueprint);
        statBlocks.push(
          `<p align="center">\n  <img src="./${path}" alt="Activity Highlights" width="84%" />\n</p>`
        );
      }
      if (blueprint.stats.showStatsCard) {
        const path = 'assets/cloned-stats.svg';
        assets[path] = renderClonedStatsCardSvg(profile, blueprint);
        statBlocks.push(
          `<p align="center">\n  <img src="./${path}" alt="GitHub Stats" width="70%" />\n</p>`
        );
      }
      if (blueprint.stats.showTopLangs) {
        const path = 'assets/cloned-langs.svg';
        assets[path] = renderClonedTopLangsSvg(profile, blueprint);
        statBlocks.push(
          `<p align="center">\n  <img src="./${path}" alt="Most Used Technologies" width="58%" />\n</p>`
        );
      }
      if (statBlocks.length > 0) {
        chunks.push(`${statBlocks.join('\n\n')}\n`);
      }
      return;
    }

    if (section === 'footer') {
      if (blueprint.socials.placement === 'bottom' || (blueprint.socials.placement === 'both' && !socialsRendered)) {
        const row = renderSocialRow();
        if (row) chunks.push(row);
      }

      if (blueprint.footer.style === 'none') return;

      if (blueprint.footer.style === 'wave-svg') {
        const path = 'assets/cloned-footer.svg';
        assets[path] = renderClonedFooterWaveSvg(blueprint);
        chunks.push(
          `<p align="center">\n  <img src="./${path}" alt="Footer" width="100%" />\n</p>\n`
        );
        return;
      }

      if (blueprint.footer.style === 'counter-badges') {
        chunks.push(renderCounterBadges());
        chunks.push(
          `<p align="center"><sub>${displayName} · ${role}</sub></p>\n`
        );
        return;
      }

      chunks.push(
        `<p align="center"><strong>${status || role}</strong></p>\n<p align="center"><a href="#top">Back to top ↑</a></p>\n`
      );
    }
  };

  for (const section of blueprint.sectionOrder) {
    renderSection(section);
  }

  return {
    readmeMarkdown: chunks.join('\n').replace(/\n{3,}/g, '\n\n').trim() + '\n',
    assets,
  };
}
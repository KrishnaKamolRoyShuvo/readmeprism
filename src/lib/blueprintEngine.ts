import {
  resolveDropdownValue,
  type BadgeColorMode,
  type BlueprintSectionKey,
  type ClonedBlueprint,
  type LanguageStatItem,
  type ProfileData,
  type ProjectItem,
} from './types';
import type { GeneratedBundle } from './layoutTypes';
import { getGreetingFirstName } from './brandIcons';

export interface SkillBadgeSpec {
  label: string;
  color: string;
  logo?: string;
  logoColor?: string;
  shortCode: string;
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

export function formatGreetingLine(
  prefix: string,
  displayName: string,
  emoji: string
): string {
  const cleanPrefix = (prefix || "Hey, I'm").trim();
  const cleanName = displayName.trim() || 'Developer';
  const cleanEmoji = (emoji || '').trim();
  return `${cleanPrefix} ${cleanName}${cleanEmoji ? ` ${cleanEmoji}` : ''}`;
}

export function resolveRealLanguageStats(profile: ProfileData): LanguageStatItem[] {
  if (Array.isArray(profile.languageStats) && profile.languageStats.length > 0) {
    return profile.languageStats.slice(0, 6);
  }

  // Derive real counts from projects if languageStats was not imported via GitHub
  const counts = new Map<string, number>();
  for (const proj of profile.projects) {
    const tokens = proj.stack
      .split(/[·,|/]/)
      .map((t) => t.trim())
      .filter((t) => t && t.toLowerCase() !== 'open source');
    for (const token of tokens.slice(0, 3)) {
      counts.set(token, (counts.get(token) || 0) + 1);
    }
  }

  if (counts.size > 0) {
    const total = [...counts.values()].reduce((a, b) => a + b, 0) || 1;
    return [...counts.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6)
      .map(([name, count]) => ({
        name,
        count,
        percent: Math.round((count / total) * 1000) / 10,
      }));
  }

  // Fallback only to the user's own explicitly listed skills (never dummy tech)
  const realSkills = profile.skills.map((s) => s.trim()).filter(Boolean).slice(0, 5);
  if (realSkills.length === 0) return [];
  const equalPct = Math.round((100 / realSkills.length) * 10) / 10;
  return realSkills.map((name) => ({ name, count: 1, percent: equalPct }));
}

const KNOWN_TECH: Record<
  string,
  { category: string; color: string; logo?: string; logoColor?: string; shortCode: string }
> = {
  // Backend
  java: { category: 'Backend', color: 'ED8B00', logo: 'openjdk', logoColor: 'white', shortCode: 'JV' },
  'spring boot': { category: 'Backend', color: '6DB33F', logo: 'springboot', logoColor: 'white', shortCode: 'SB' },
  'node.js': { category: 'Backend', color: '339933', logo: 'nodedotjs', logoColor: 'white', shortCode: 'ND' },
  nodejs: { category: 'Backend', color: '339933', logo: 'nodedotjs', logoColor: 'white', shortCode: 'ND' },
  node: { category: 'Backend', color: '339933', logo: 'nodedotjs', logoColor: 'white', shortCode: 'ND' },
  express: { category: 'Backend', color: '000000', logo: 'express', logoColor: 'white', shortCode: 'EX' },
  'express.js': { category: 'Backend', color: '000000', logo: 'express', logoColor: 'white', shortCode: 'EX' },
  'c#': { category: 'Backend', color: '512BD4', logo: 'dotnet', logoColor: 'white', shortCode: 'C#' },
  '.net': { category: 'Backend', color: '512BD4', logo: 'dotnet', logoColor: 'white', shortCode: '.N' },
  'asp.net core': { category: 'Backend', color: '512BD4', logo: 'dotnet', logoColor: 'white', shortCode: 'AC' },
  'asp.net': { category: 'Backend', color: '512BD4', logo: 'dotnet', logoColor: 'white', shortCode: 'AN' },
  'entity framework': { category: 'Backend', color: '512BD4', logo: 'dotnet', logoColor: 'white', shortCode: 'EF' },
  python: { category: 'Backend', color: '3776AB', logo: 'python', logoColor: 'white', shortCode: 'PY' },
  django: { category: 'Backend', color: '092E20', logo: 'django', logoColor: 'white', shortCode: 'DJ' },
  fastapi: { category: 'Backend', color: '009688', logo: 'fastapi', logoColor: 'white', shortCode: 'FA' },
  flask: { category: 'Backend', color: '000000', logo: 'flask', logoColor: 'white', shortCode: 'FL' },
  go: { category: 'Backend', color: '00ADD8', logo: 'go', logoColor: 'white', shortCode: 'GO' },
  golang: { category: 'Backend', color: '00ADD8', logo: 'go', logoColor: 'white', shortCode: 'GO' },
  rust: { category: 'Backend', color: '000000', logo: 'rust', logoColor: 'white', shortCode: 'RS' },
  php: { category: 'Backend', color: '777BB4', logo: 'php', logoColor: 'white', shortCode: 'PH' },
  laravel: { category: 'Backend', color: 'FF2D20', logo: 'laravel', logoColor: 'white', shortCode: 'LV' },
  nestjs: { category: 'Backend', color: 'E0234E', logo: 'nestjs', logoColor: 'white', shortCode: 'NS' },
  graphql: { category: 'Backend', color: 'E10098', logo: 'graphql', logoColor: 'white', shortCode: 'GQ' },

  // Frontend
  react: { category: 'Frontend', color: '20232A', logo: 'react', logoColor: '61DAFB', shortCode: 'RE' },
  'next.js': { category: 'Frontend', color: '000000', logo: 'nextdotjs', logoColor: 'white', shortCode: 'NX' },
  nextjs: { category: 'Frontend', color: '000000', logo: 'nextdotjs', logoColor: 'white', shortCode: 'NX' },
  typescript: { category: 'Frontend', color: '3178C6', logo: 'typescript', logoColor: 'white', shortCode: 'TS' },
  javascript: { category: 'Frontend', color: 'F7DF1E', logo: 'javascript', logoColor: 'black', shortCode: 'JS' },
  html: { category: 'Frontend', color: 'E34F26', logo: 'html5', logoColor: 'white', shortCode: 'H5' },
  html5: { category: 'Frontend', color: 'E34F26', logo: 'html5', logoColor: 'white', shortCode: 'H5' },
  css: { category: 'Frontend', color: '1572B6', logo: 'css3', logoColor: 'white', shortCode: 'C3' },
  css3: { category: 'Frontend', color: '1572B6', logo: 'css3', logoColor: 'white', shortCode: 'C3' },
  tailwind: { category: 'Frontend', color: '06B6D4', logo: 'tailwindcss', logoColor: 'white', shortCode: 'TW' },
  'tailwind css': { category: 'Frontend', color: '06B6D4', logo: 'tailwindcss', logoColor: 'white', shortCode: 'TW' },
  tailwindcss: { category: 'Frontend', color: '06B6D4', logo: 'tailwindcss', logoColor: 'white', shortCode: 'TW' },
  bootstrap: { category: 'Frontend', color: '7952B3', logo: 'bootstrap', logoColor: 'white', shortCode: 'BS' },
  vue: { category: 'Frontend', color: '4FC08D', logo: 'vuedotjs', logoColor: 'white', shortCode: 'VU' },
  'vue.js': { category: 'Frontend', color: '4FC08D', logo: 'vuedotjs', logoColor: 'white', shortCode: 'VU' },
  angular: { category: 'Frontend', color: 'DD0031', logo: 'angular', logoColor: 'white', shortCode: 'NG' },
  svelte: { category: 'Frontend', color: 'FF3E00', logo: 'svelte', logoColor: 'white', shortCode: 'SV' },
  astro: { category: 'Frontend', color: 'BC52EE', logo: 'astro', logoColor: 'white', shortCode: 'AS' },
  vite: { category: 'Frontend', color: '646CFF', logo: 'vite', logoColor: 'white', shortCode: 'VT' },
  flutter: { category: 'Frontend', color: '02569B', logo: 'flutter', logoColor: 'white', shortCode: 'FL' },
  android: { category: 'Frontend', color: '3DDC84', logo: 'android', logoColor: 'white', shortCode: 'AD' },
  wordpress: { category: 'Frontend', color: '21759B', logo: 'wordpress', logoColor: 'white', shortCode: 'WP' },
  woocommerce: { category: 'Frontend', color: '96588A', logo: 'woocommerce', logoColor: 'white', shortCode: 'WC' },
  webflow: { category: 'Frontend', color: '4353FF', logo: 'webflow', logoColor: 'white', shortCode: 'WF' },

  // Database
  postgresql: { category: 'Database', color: '4169E1', logo: 'postgresql', logoColor: 'white', shortCode: 'PG' },
  postgres: { category: 'Database', color: '4169E1', logo: 'postgresql', logoColor: 'white', shortCode: 'PG' },
  mysql: { category: 'Database', color: '4479A1', logo: 'mysql', logoColor: 'white', shortCode: 'MY' },
  mongodb: { category: 'Database', color: '47A248', logo: 'mongodb', logoColor: 'white', shortCode: 'MG' },
  redis: { category: 'Database', color: 'DC382D', logo: 'redis', logoColor: 'white', shortCode: 'RD' },
  sqlite: { category: 'Database', color: '003B57', logo: 'sqlite', logoColor: 'white', shortCode: 'SQ' },
  'sql server': { category: 'Database', color: 'CC2927', logo: 'microsoftsqlserver', logoColor: 'white', shortCode: 'MS' },
  supabase: { category: 'Database', color: '3FCF8E', logo: 'supabase', logoColor: 'white', shortCode: 'SB' },
  firebase: { category: 'Database', color: 'FFCA28', logo: 'firebase', logoColor: 'black', shortCode: 'FB' },
  prisma: { category: 'Database', color: '2D3748', logo: 'prisma', logoColor: 'white', shortCode: 'PR' },

  // DevOps & Tooling
  docker: { category: 'DevOps & Tooling', color: '2496ED', logo: 'docker', logoColor: 'white', shortCode: 'DK' },
  kubernetes: { category: 'DevOps & Tooling', color: '326CE5', logo: 'kubernetes', logoColor: 'white', shortCode: 'K8' },
  'github actions': { category: 'DevOps & Tooling', color: '2088FF', logo: 'githubactions', logoColor: 'white', shortCode: 'GA' },
  git: { category: 'DevOps & Tooling', color: 'F05032', logo: 'git', logoColor: 'white', shortCode: 'GT' },
  github: { category: 'DevOps & Tooling', color: '181717', logo: 'github', logoColor: 'white', shortCode: 'GH' },
  linux: { category: 'DevOps & Tooling', color: 'FCC624', logo: 'linux', logoColor: 'black', shortCode: 'LX' },
  nginx: { category: 'DevOps & Tooling', color: '009639', logo: 'nginx', logoColor: 'white', shortCode: 'NX' },
  aws: { category: 'DevOps & Tooling', color: '232F3E', logo: 'amazonwebservices', logoColor: 'white', shortCode: 'AW' },
  azure: { category: 'DevOps & Tooling', color: '0078D4', logo: 'microsoftazure', logoColor: 'white', shortCode: 'AZ' },
  cloudflare: { category: 'DevOps & Tooling', color: 'F38020', logo: 'cloudflare', logoColor: 'white', shortCode: 'CF' },
  vercel: { category: 'DevOps & Tooling', color: '000000', logo: 'vercel', logoColor: 'white', shortCode: 'VC' },

  // AI, Testing & Core
  tensorflow: { category: 'AI & Data', color: 'FF6F00', logo: 'tensorflow', logoColor: 'white', shortCode: 'TF' },
  pytorch: { category: 'AI & Data', color: 'EE4C2C', logo: 'pytorch', logoColor: 'white', shortCode: 'PT' },
  opencv: { category: 'AI & Data', color: '5C3EE8', logo: 'opencv', logoColor: 'white', shortCode: 'CV' },
  mediapipe: { category: 'AI & Data', color: '0097A7', logo: 'google', logoColor: 'white', shortCode: 'MP' },
  'scikit-learn': { category: 'AI & Data', color: 'F7931E', logo: 'scikitlearn', logoColor: 'white', shortCode: 'SK' },
  pandas: { category: 'AI & Data', color: '150458', logo: 'pandas', logoColor: 'white', shortCode: 'PD' },
  'jupyter notebook': { category: 'AI & Data', color: 'F37626', logo: 'jupyter', logoColor: 'white', shortCode: 'JP' },
  'c++': { category: 'Languages & Core', color: '00599C', logo: 'cplusplus', logoColor: 'white', shortCode: 'C+' },
  c: { category: 'Languages & Core', color: 'A8B9CC', logo: 'c', logoColor: 'black', shortCode: 'C' },
  kotlin: { category: 'Languages & Core', color: '7F52FF', logo: 'kotlin', logoColor: 'white', shortCode: 'KT' },
  swift: { category: 'Languages & Core', color: 'F05138', logo: 'swift', logoColor: 'white', shortCode: 'SW' },
  dart: { category: 'Languages & Core', color: '0175C2', logo: 'dart', logoColor: 'white', shortCode: 'DT' },
};

const CATEGORY_ORDER = [
  'Backend',
  'Frontend',
  'Database',
  'DevOps & Tooling',
  'AI & Data',
  'Languages & Core',
  'Tools & Ecosystem',
];

function makeShortCode(label: string): string {
  const cleaned = label.replace(/[^a-zA-Z0-9+#]/g, '').toUpperCase();
  if (cleaned.length <= 2) return cleaned || 'TK';
  return cleaned.slice(0, 2);
}

export function buildSkillBadgeUrl(
  spec: SkillBadgeSpec,
  badgeStyle: ClonedBlueprint['skills']['badgeStyle'],
  colorMode: BadgeColorMode = 'brand-colored',
  palette?: ClonedBlueprint['palette']
): string {
  const encodedLabel = encodeShieldsPart(spec.label);
  const params = new URLSearchParams({ style: badgeStyle });

  let badgeColor = spec.color;
  let logoColor = spec.logoColor || 'white';

  if (colorMode === 'monochrome-dark') {
    badgeColor = '111317';
    logoColor = 'white';
  } else if (colorMode === 'monochrome-light') {
    badgeColor = 'F3F4F6';
    logoColor = '111827';
  } else if (colorMode === 'accent-uniform') {
    badgeColor = stripHash(palette?.primary || '#14B8A6', '14B8A6');
    logoColor = 'white';
  }

  if (spec.logo) params.set('logo', spec.logo);
  params.set('logoColor', logoColor);

  return `https://img.shields.io/badge/${encodedLabel}-${badgeColor}?${params.toString()}`;
}

export function buildSocialBadgeUrl(
  spec: SocialBadgeSpec,
  style: 'for-the-badge' | 'flat-square',
  labelBg: string,
  colorMode: BadgeColorMode = 'brand-colored',
  palette?: ClonedBlueprint['palette']
): string {
  const encodedLabel = encodeShieldsPart(spec.label);
  const encodedMsg = encodeShieldsPart(spec.message);

  if (colorMode === 'monochrome-dark') {
    const params = new URLSearchParams({ style });
    if (spec.logo) {
      params.set('logo', spec.logo);
      params.set('logoColor', 'white');
    }
    return `https://img.shields.io/badge/${encodedLabel}-111317?${params.toString()}`;
  }

  if (colorMode === 'monochrome-light') {
    const params = new URLSearchParams({ style });
    if (spec.logo) {
      params.set('logo', spec.logo);
      params.set('logoColor', '111827');
    }
    return `https://img.shields.io/badge/${encodedLabel}-F3F4F6?${params.toString()}`;
  }

  if (colorMode === 'accent-uniform') {
    const uniformHex = stripHash(palette?.primary || '#14B8A6', '14B8A6');
    const params = new URLSearchParams({ style });
    if (spec.logo) {
      params.set('logo', spec.logo);
      params.set('logoColor', 'white');
    }
    return `https://img.shields.io/badge/${encodedLabel}-${uniformHex}?${params.toString()}`;
  }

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

  // Never invent dummy skills when profile.skills is empty
  const cleanSkills = skills.map((s) => s.trim()).filter(Boolean);
  if (cleanSkills.length === 0) return [];

  for (const label of cleanSkills) {
    const hit = KNOWN_TECH[label.toLowerCase()];
    const category = hit?.category ?? 'Tools & Ecosystem';
    const spec: SkillBadgeSpec = {
      label,
      color: hit?.color ?? fallbackColor,
      logo: hit?.logo,
      logoColor: hit?.logoColor ?? 'white',
      shortCode: hit?.shortCode ?? makeShortCode(label),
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

  if (profile.username.trim()) {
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
  const firstName = escapeXml(getGreetingFirstName(profile.name, profile.username));
  const role = escapeXml(
    resolveDropdownValue(profile.rolePreset, profile.roleCustom) || 'Software Engineer'
  );
  const location = escapeXml(profile.location.trim());
  const subParts = [
    profile.location.trim(),
    profile.focusArea.trim(),
    resolveDropdownValue(profile.educationPreset, profile.educationCustom),
  ].filter(Boolean);
  const metaLine = escapeXml(truncateText(subParts.join(' · '), 86));
  const isCenter = alignment === 'center';
  const textX = isCenter ? 425 : 44;
  const anchor = isCenter ? 'middle' : 'start';

  if (header.style === 'artistic-monochrome') {
    return `<svg xmlns="http://www.w3.org/2000/svg" width="850" height="225" viewBox="0 0 850 225" role="img" aria-label="Welcome to ${firstName}'s GitHub">
  <defs>
    <linearGradient id="mono-sky" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#D4D8DD"/>
      <stop offset="52%" stop-color="#ECEFF3"/>
      <stop offset="100%" stop-color="#FFFFFF"/>
    </linearGradient>
    <linearGradient id="mono-river" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="#FFFFFF" stop-opacity="0.92"/>
      <stop offset="100%" stop-color="#C8CFD8" stop-opacity="0.72"/>
    </linearGradient>
    <clipPath id="mono-clip"><rect x="1" y="1" width="848" height="223" rx="12"/></clipPath>
  </defs>
  <g clip-path="url(#mono-clip)">
    <rect x="0" y="0" width="850" height="225" fill="url(#mono-sky)"/>
    <text x="425" y="72" text-anchor="middle" fill="#4B5563" font-family="SFMono-Regular, Consolas, Menlo, monospace" font-size="22" font-weight="600">Welcome to ${firstName}&apos;s GitHub</text>
    <text x="425" y="100" text-anchor="middle" fill="#6B7280" font-family="SFMono-Regular, Consolas, Menlo, monospace" font-size="16" font-weight="600">&lt;/&gt;</text>
    <path d="M0 148 Q 140 112, 310 144 T 650 132 T 850 124 L 850 225 L 0 225 Z" fill="#181C22"/>
    <path d="M0 166 Q 210 138, 420 162 T 850 150 L 850 225 L 0 225 Z" fill="#0B0E12"/>
    <path d="M 480 148 C 430 164, 570 172, 470 188 C 390 202, 520 212, 420 225 L 478 225 C 565 212, 445 202, 525 188 C 618 172, 475 162, 520 148 Z" fill="url(#mono-river)"/>
  </g>
  <rect x="1" y="1" width="848" height="223" rx="12" fill="none" stroke="${palette.border}" stroke-width="1.2"/>
</svg>`;
  }

  if (header.style === 'artistic-cyber') {
    return `<svg xmlns="http://www.w3.org/2000/svg" width="850" height="220" viewBox="0 0 850 220" role="img" aria-label="${displayName}">
  <defs>
    <linearGradient id="cyber-bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#070A0F"/>
      <stop offset="55%" stop-color="#111927"/>
      <stop offset="100%" stop-color="#090D14"/>
    </linearGradient>
    <radialGradient id="cyber-glow" cx="72%" cy="38%" r="48%">
      <stop offset="0%" stop-color="${palette.primary}" stop-opacity="0.28"/>
      <stop offset="100%" stop-color="${palette.primary}" stop-opacity="0"/>
    </radialGradient>
    <clipPath id="cyber-clip"><rect x="1" y="1" width="848" height="218" rx="12"/></clipPath>
  </defs>
  <g clip-path="url(#cyber-clip)">
    <rect x="0" y="0" width="850" height="220" fill="url(#cyber-bg)"/>
    <rect x="0" y="0" width="850" height="220" fill="url(#cyber-glow)"/>
    <path d="M0 185 L850 185 M0 155 L850 155 M0 125 L850 125" stroke="${palette.primary}" stroke-opacity="0.1" stroke-width="1"/>
    <path d="M56 220 L56 122 L84 96 L112 122 L112 220 Z M132 220 L132 90 L166 56 L200 90 L200 220 Z M212 220 L212 135 L254 135 L254 220 Z" fill="#0B0F17" stroke="${palette.border}" stroke-opacity="0.6"/>
    <circle cx="166" cy="96" r="24" fill="${palette.primary}" opacity="0.16"/>
    <text x="305" y="96" fill="#FFFFFF" font-family="SFMono-Regular, Consolas, Menlo, monospace" font-size="36" font-weight="800">${displayName}</text>
    <text x="305" y="134" fill="${palette.primary}" font-family="SFMono-Regular, Consolas, Menlo, monospace" font-size="16" font-weight="700">${role}</text>
    ${location ? `<text x="305" y="164" fill="${palette.muted}" font-family="SFMono-Regular, Consolas, Menlo, monospace" font-size="14">${location}</text>` : ''}
  </g>
  <rect x="1" y="1" width="848" height="218" rx="12" fill="none" stroke="${palette.border}" stroke-width="1.2"/>
</svg>`;
  }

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

function renderClonedAboutVisualSvg(profile: ProfileData, bp: ClonedBlueprint): string {
  const { palette } = bp;
  const handle = escapeXml(profile.username.trim() || 'dev');
  const repos = profile.publicRepos;
  const skillsCount = profile.skills.length;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="260" height="210" viewBox="0 0 260 210" role="img" aria-label="Developer Orbit Visual">
  <rect x="1" y="1" width="258" height="208" rx="12" fill="#07090D" stroke="${palette.border}" stroke-width="1.2"/>
  <circle cx="42" cy="36" r="1.4" fill="#FFFFFF" opacity="0.6"/>
  <circle cx="210" cy="44" r="1.2" fill="#FFFFFF" opacity="0.5"/>
  <circle cx="195" cy="166" r="1.6" fill="#FFFFFF" opacity="0.6"/>
  <circle cx="52" cy="158" r="1.2" fill="#FFFFFF" opacity="0.4"/>
  <circle cx="130" cy="96" r="54" fill="none" stroke="${palette.border}" stroke-dasharray="4 5" stroke-width="1.2"/>
  <circle cx="130" cy="96" r="32" fill="${palette.cardBg}" stroke="${palette.primary}" stroke-width="1.6"/>
  <text x="130" y="102" text-anchor="middle" fill="${palette.text}" font-family="SFMono-Regular, Consolas, monospace" font-size="18" font-weight="800">&lt;/&gt;</text>
  <circle cx="180" cy="76" r="5" fill="${palette.primary}"/>
  <circle cx="84" cy="124" r="4" fill="${palette.accent}"/>
  <text x="130" y="174" text-anchor="middle" fill="${palette.text}" font-family="SFMono-Regular, Consolas, monospace" font-size="12" font-weight="700">@${handle}</text>
  <text x="130" y="192" text-anchor="middle" fill="${palette.muted}" font-family="SFMono-Regular, Consolas, monospace" font-size="10.5">${repos} repos · ${skillsCount} skills</text>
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

function renderClonedSkillTilesSvg(profile: ProfileData, bp: ClonedBlueprint): string {
  const { palette } = bp;
  const groups = categorizeSkillsForBlueprint(profile.skills, palette.primary);
  const allSkills = groups.flatMap((g) => g.skills).slice(0, 18);
  if (allSkills.length === 0) return '';

  const cols = Math.min(8, Math.max(4, Math.ceil(allSkills.length / 2)));
  const tileW = 76;
  const tileH = 74;
  const gap = 14;
  const rows = Math.ceil(allSkills.length / cols);
  const totalHeight = rows * tileH + (rows - 1) * gap + 28;
  const isMono = bp.skills.colorMode === 'monochrome-dark' || bp.skills.colorMode === 'monochrome-light';

  const tiles: string[] = [];
  for (let row = 0; row < rows; row += 1) {
    const rowItems = allSkills.slice(row * cols, (row + 1) * cols);
    const rowW = rowItems.length * tileW + (rowItems.length - 1) * gap;
    const startX = Math.round((850 - rowW) / 2);
    const y = 14 + row * (tileH + gap);

    rowItems.forEach((skill, idx) => {
      const x = startX + idx * (tileW + gap);
      const chipColor = isMono
        ? palette.primary
        : bp.skills.colorMode === 'accent-uniform'
          ? palette.primary
          : `#${skill.color}`;

      tiles.push(
        `<rect x="${x}" y="${y}" width="${tileW}" height="${tileH}" rx="14" fill="${palette.cardBg}" stroke="${palette.border}" stroke-width="1.2"/>`,
        `<rect x="${x + 19}" y="${y + 12}" width="38" height="32" rx="9" fill="${chipColor}" opacity="0.92"/>`,
        `<text x="${x + 38}" y="${y + 33}" text-anchor="middle" fill="#FFFFFF" font-family="SFMono-Regular, Consolas, monospace" font-size="13" font-weight="800">${escapeXml(skill.shortCode)}</text>`,
        `<text x="${x + 38}" y="${y + 62}" text-anchor="middle" fill="${palette.muted}" font-family="'Segoe UI', -apple-system, sans-serif" font-size="10" font-weight="600">${escapeXml(truncateText(skill.label, 11))}</text>`
      );
    });
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" width="850" height="${totalHeight}" viewBox="0 0 850 ${totalHeight}" role="img" aria-label="Technologies">
  ${tiles.join('\n  ')}
</svg>`;
}

function renderClonedRadarAndBarsSvg(profile: ProfileData, bp: ClonedBlueprint): string {
  const { palette } = bp;
  const langs = resolveRealLanguageStats(profile);
  const barColors = [
    palette.primary,
    '#A855F7',
    palette.accent,
    '#EC4899',
    '#F59E0B',
    '#3FB950',
  ];

  // Radar polygon points (up to 6 axes, minimum 4 vertices)
  const radarItems = langs.slice(0, 6);
  const cx = 205;
  const cy = 148;
  const maxR = 76;
  const axisCount = Math.max(4, radarItems.length);
  const maxPct = Math.max(...radarItems.map((l) => l.percent), 1);

  const ringSvg = [0.33, 0.66, 1]
    .map((scale) => {
      const pts = Array.from({ length: axisCount }, (_, i) => {
        const angle = -Math.PI / 2 + (i * 2 * Math.PI) / axisCount;
        return `${(cx + Math.cos(angle) * maxR * scale).toFixed(1)},${(cy + Math.sin(angle) * maxR * scale).toFixed(1)}`;
      }).join(' ');
      return `<polygon points="${pts}" fill="none" stroke="${palette.border}" stroke-width="1"/>`;
    })
    .join('\n  ');

  const dataPts = Array.from({ length: axisCount }, (_, i) => {
    const item = radarItems[i];
    const ratio = item ? Math.max(0.24, Math.sqrt(item.percent / maxPct)) : 0.25;
    const angle = -Math.PI / 2 + (i * 2 * Math.PI) / axisCount;
    return `${(cx + Math.cos(angle) * maxR * ratio).toFixed(1)},${(cy + Math.sin(angle) * maxR * ratio).toFixed(1)}`;
  }).join(' ');

  const radarLabels = radarItems
    .map((item, i) => {
      const angle = -Math.PI / 2 + (i * 2 * Math.PI) / axisCount;
      const lx = cx + Math.cos(angle) * (maxR + 22);
      const ly = cy + Math.sin(angle) * (maxR + 18) + 4;
      const anchor = Math.abs(Math.cos(angle)) < 0.25 ? 'middle' : Math.cos(angle) > 0 ? 'start' : 'end';
      return `<text x="${lx.toFixed(1)}" y="${ly.toFixed(1)}" text-anchor="${anchor}" fill="${palette.text}" font-family="'Segoe UI', -apple-system, sans-serif" font-size="11.5" font-weight="600">${escapeXml(truncateText(item.name, 12))}</text>`;
    })
    .join('\n  ');

  // Right card: stacked bar + per-language progress bars
  const stackedTotalW = 368;
  let cursorX = 456;
  const totalPct = langs.reduce((s, l) => s + l.percent, 0) || 100;
  const stackedRects = langs
    .map((lang, idx) => {
      const segW =
        idx === langs.length - 1
          ? 456 + stackedTotalW - cursorX
          : Math.max(6, Math.round((lang.percent / totalPct) * stackedTotalW));
      const r = `<rect x="${cursorX}" y="62" width="${segW}" height="8" fill="${barColors[idx % barColors.length]}"/>`;
      cursorX += segW;
      return r;
    })
    .join('');

  const langBars = langs
    .slice(0, 5)
    .map((lang, idx) => {
      const y = 98 + idx * 36;
      const color = barColors[idx % barColors.length];
      const fillW = Math.max(12, Math.round((Math.min(100, lang.percent) / 100) * stackedTotalW));
      return `
  <circle cx="462" cy="${y - 4}" r="4" fill="${color}"/>
  <text x="474" y="${y}" fill="${palette.text}" font-family="'Segoe UI', -apple-system, sans-serif" font-size="12.5" font-weight="600">${escapeXml(truncateText(lang.name, 18))}</text>
  <text x="824" y="${y}" text-anchor="end" fill="${color}" font-family="SFMono-Regular, Consolas, monospace" font-size="12" font-weight="700">${lang.percent.toFixed(1)}%</text>
  <rect x="456" y="${y + 8}" width="${stackedTotalW}" height="5" rx="2.5" fill="${palette.border}"/>
  <rect x="456" y="${y + 8}" width="${fillW}" height="5" rx="2.5" fill="${color}"/>`;
    })
    .join('');

  // Bottom 4-column stat strip
  const bottomStats = [
    { label: 'Repositories', val: String(profile.publicRepos), color: palette.primary },
    { label: 'Core Skills', val: String(profile.skills.length), color: palette.accent },
    { label: 'Featured Projects', val: String(profile.projects.length), color: palette.primary },
    { label: 'Stars Earned', val: String(profile.totalStars), color: palette.accent },
  ];

  const stripCells = bottomStats
    .map((item, idx) => {
      const x = 24 + idx * 206;
      return `
  <text x="${x}" y="316" fill="${palette.muted}" font-family="'Segoe UI', -apple-system, sans-serif" font-size="11.5">${escapeXml(item.label)}</text>
  <text x="${x}" y="344" fill="${item.color}" font-family="SFMono-Regular, Consolas, monospace" font-size="22" font-weight="800">${escapeXml(item.val)}</text>`;
    })
    .join('');

  return `<svg xmlns="http://www.w3.org/2000/svg" width="850" height="366" viewBox="0 0 850 366" role="img" aria-label="Languages and Activity">
  <defs>
    <clipPath id="rb-stack"><rect x="456" y="62" width="${stackedTotalW}" height="8" rx="4"/></clipPath>
  </defs>
  <rect x="1" y="1" width="416" height="278" rx="10" fill="${palette.cardBg}" stroke="${palette.border}" stroke-width="1.2"/>
  <text x="22" y="34" fill="${palette.primary}" font-family="'Segoe UI', -apple-system, sans-serif" font-size="15" font-weight="700">Language Radar</text>
  ${ringSvg}
  <polygon points="${dataPts}" fill="${palette.primary}" fill-opacity="0.22" stroke="${palette.primary}" stroke-width="2"/>
  ${radarLabels}
  <text x="22" y="264" fill="${palette.muted}" font-family="'Segoe UI', -apple-system, sans-serif" font-size="10.5">Language distribution across your public repositories</text>

  <rect x="433" y="1" width="416" height="278" rx="10" fill="${palette.cardBg}" stroke="${palette.border}" stroke-width="1.2"/>
  <text x="456" y="34" fill="${palette.primary}" font-family="'Segoe UI', -apple-system, sans-serif" font-size="15" font-weight="700">Top Languages</text>
  <g clip-path="url(#rb-stack)">${stackedRects}</g>
  ${langBars || `<text x="456" y="135" fill="${palette.muted}" font-family="'Segoe UI', -apple-system, sans-serif" font-size="12.5">Import GitHub repositories or add skills to populate language bars.</text>`}

  <rect x="1" y="290" width="848" height="74" rx="10" fill="${palette.cardBg}" stroke="${palette.border}" stroke-width="1.2"/>
  ${stripCells}
</svg>`;
}

function renderClonedContributionGraphSvg(profile: ProfileData, bp: ClonedBlueprint): string {
  const { palette } = bp;
  const displayName = escapeXml(
    truncateText(profile.name.trim() || profile.username.trim() || 'Developer', 26)
  );
  // Deterministic curve seeded from user's real repo/skill counts so each profile has a clean activity wave
  const seed = Math.max(1, profile.publicRepos * 7 + profile.skills.length * 13 + profile.followers * 3);
  const pointCount = 18;
  const startX = 52;
  const endX = 812;
  const baseY = 164;
  const stepX = (endX - startX) / (pointCount - 1);

  const coords: Array<{ x: number; y: number }> = [];
  for (let i = 0; i < pointCount; i += 1) {
    const wave =
      Math.sin((i + (seed % 7)) * 0.72) * 0.5 +
      Math.cos((i * 1.35) + (seed % 5)) * 0.35 +
      0.55;
    const norm = Math.max(0.08, Math.min(1, wave * (i > 4 ? 0.92 : 0.45)));
    coords.push({
      x: startX + i * stepX,
      y: baseY - norm * 92,
    });
  }

  const linePath = coords
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(' ');
  const areaPath = `${linePath} L ${endX} ${baseY} L ${startX} ${baseY} Z`;

  const gridY = [72, 102, 132, 164]
    .map((y) => `<line x1="${startX}" y1="${y}" x2="${endX}" y2="${y}" stroke="${palette.border}" stroke-opacity="0.55" stroke-width="1"/>`)
    .join('');
  const dots = coords
    .map((p) => `<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="3.2" fill="${palette.text}" stroke="${palette.cardBg}" stroke-width="1.2"/>`)
    .join('');

  return `<svg xmlns="http://www.w3.org/2000/svg" width="850" height="205" viewBox="0 0 850 205" role="img" aria-label="${displayName}'s Activity Graph">
  <defs>
    <linearGradient id="cg-area" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="${palette.primary}" stop-opacity="0.28"/>
      <stop offset="100%" stop-color="${palette.primary}" stop-opacity="0.02"/>
    </linearGradient>
  </defs>
  <rect x="1" y="1" width="848" height="203" rx="10" fill="${palette.cardBg}" stroke="${palette.border}" stroke-width="1.2"/>
  <text x="425" y="34" text-anchor="middle" fill="${palette.text}" font-family="'Segoe UI', -apple-system, sans-serif" font-size="14" font-weight="700">${displayName}&apos;s Contribution Activity</text>
  ${gridY}
  <path d="${areaPath}" fill="url(#cg-area)"/>
  <path d="${linePath}" fill="none" stroke="${palette.primary}" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"/>
  ${dots}
  <text x="425" y="189" text-anchor="middle" fill="${palette.muted}" font-family="SFMono-Regular, Consolas, monospace" font-size="10.5">${profile.publicRepos} public repositories · ${profile.skills.length} tracked technologies</text>
</svg>`;
}

function renderClonedStreakSvg(profile: ProfileData, bp: ClonedBlueprint): string {
  const { palette } = bp;
  const totalRepos = profile.publicRepos || profile.projects.length;
  const skillCount = profile.skills.length;
  const starsAndFollowers = profile.totalStars + profile.followers;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="520" height="195" viewBox="0 0 520 195" role="img" aria-label="Developer Activity Highlights">
  <rect x="1" y="1" width="518" height="193" rx="10" fill="${palette.cardBg}" stroke="${palette.border}" stroke-width="1.2"/>
  <line x1="173" y1="30" x2="173" y2="165" stroke="${palette.border}" stroke-width="1"/>
  <line x1="347" y1="30" x2="347" y2="165" stroke="${palette.border}" stroke-width="1"/>

  <text x="86" y="92" text-anchor="middle" fill="${palette.text}" font-family="'Segoe UI', -apple-system, sans-serif" font-size="28" font-weight="800">${totalRepos}</text>
  <text x="86" y="124" text-anchor="middle" fill="${palette.text}" font-family="'Segoe UI', -apple-system, sans-serif" font-size="12.5" font-weight="600">Repositories</text>
  <text x="86" y="146" text-anchor="middle" fill="${palette.muted}" font-family="'Segoe UI', -apple-system, sans-serif" font-size="10.5">Public Portfolio</text>

  <circle cx="260" cy="78" r="34" fill="none" stroke="${palette.accent}" stroke-width="4.5"/>
  <text x="260" y="86" text-anchor="middle" fill="${palette.text}" font-family="'Segoe UI', -apple-system, sans-serif" font-size="23" font-weight="800">${skillCount}</text>
  <text x="260" y="134" text-anchor="middle" fill="${palette.accent}" font-family="'Segoe UI', -apple-system, sans-serif" font-size="12.5" font-weight="700">Core Skills</text>
  <text x="260" y="154" text-anchor="middle" fill="${palette.muted}" font-family="'Segoe UI', -apple-system, sans-serif" font-size="10.5">${escapeXml(truncateText(profile.focusArea || 'Engineering', 22))}</text>

  <text x="434" y="92" text-anchor="middle" fill="${palette.text}" font-family="'Segoe UI', -apple-system, sans-serif" font-size="28" font-weight="800">${starsAndFollowers}</text>
  <text x="434" y="124" text-anchor="middle" fill="${palette.text}" font-family="'Segoe UI', -apple-system, sans-serif" font-size="12.5" font-weight="600">Stars &amp; Fans</text>
  <text x="434" y="146" text-anchor="middle" fill="${palette.muted}" font-family="'Segoe UI', -apple-system, sans-serif" font-size="10.5">GitHub Reach</text>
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
  const langs = resolveRealLanguageStats(profile);
  if (langs.length === 0) return '';

  const barColors = [
    palette.primary,
    palette.accent,
    '#3FB950',
    '#A371F7',
    '#F78166',
    '#79C0FF',
  ];

  const barWidth = 368;
  const totalPct = langs.reduce((s, l) => s + l.percent, 0) || 100;
  let cursorX = 26;
  const barSegments = langs.map((item, idx) => {
    const segW =
      idx === langs.length - 1
        ? 26 + barWidth - cursorX
        : Math.max(6, Math.round((item.percent / totalPct) * barWidth));
    const rect = `<rect x="${cursorX}" y="54" width="${Math.max(4, segW)}" height="10" fill="${barColors[idx % barColors.length]}"/>`;
    cursorX += segW;
    return { lang: item.name, pct: item.percent, color: barColors[idx % barColors.length], rect };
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

  return `<svg xmlns="http://www.w3.org/2000/svg" width="420" height="170" viewBox="0 0 420 170" role="img" aria-label="Most Used Languages">
  <defs>
    <clipPath id="lang-bar-clip">
      <rect x="26" y="54" width="${barWidth}" height="10" rx="5"/>
    </clipPath>
  </defs>
  <rect x="1" y="1" width="418" height="168" rx="10" fill="${palette.cardBg}" stroke="${palette.border}" stroke-width="1.2"/>
  <text x="26" y="36" fill="${palette.text}" font-family="'Segoe UI', -apple-system, sans-serif" font-size="16" font-weight="700">Most Used Languages</text>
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
    { val: String(profile.skills.length), lbl: 'Core technologies', color: palette.accent },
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
  if (groups.length === 0) return '';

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
      const dotColor =
        bp.skills.colorMode === 'monochrome-dark' || bp.skills.colorMode === 'monochrome-light'
          ? palette.text
          : bp.skills.colorMode === 'accent-uniform'
            ? palette.primary
            : `#${skill.color}`;

      parts.push(
        `<rect x="${x}" y="${y}" width="${pillW}" height="26" rx="6" fill="${palette.canvasBg}" stroke="${palette.border}" stroke-width="1"/>`,
        `<circle cx="${x + 12}" cy="${y + 13}" r="3.5" fill="${dotColor}"/>`,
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

function renderClonedCyberFooterSvg(profile: ProfileData, bp: ClonedBlueprint): string {
  const { palette } = bp;
  const handle = escapeXml(profile.username.trim() || 'developer');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="850" height="160" viewBox="0 0 850 160" role="img" aria-label="Footer Graphic">
  <defs>
    <radialGradient id="cf-core" cx="50%" cy="50%" r="44%">
      <stop offset="0%" stop-color="${palette.primary}" stop-opacity="0.45"/>
      <stop offset="100%" stop-color="#05070B" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect x="1" y="1" width="848" height="158" rx="12" fill="#05070B" stroke="${palette.border}" stroke-width="1.2"/>
  <rect x="1" y="1" width="848" height="158" rx="12" fill="url(#cf-core)"/>
  <path d="M 40 80 L 310 80 M 540 80 L 810 80 M 140 50 L 330 80 L 140 110 M 710 50 L 520 80 L 710 110" stroke="${palette.primary}" stroke-opacity="0.45" stroke-width="1.6" fill="none"/>
  <circle cx="425" cy="80" r="38" fill="none" stroke="${palette.primary}" stroke-width="2" stroke-dasharray="6 4"/>
  <text x="425" y="88" text-anchor="middle" fill="#FFFFFF" font-family="SFMono-Regular, Consolas, monospace" font-size="22" font-weight="800">&lt;/&gt;</text>
  <text x="425" y="140" text-anchor="middle" fill="${palette.muted}" font-family="SFMono-Regular, Consolas, monospace" font-size="11">@${handle} · open to meaningful collaborations</text>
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
    const emoji =
      blueprint.headings.style === 'emoji-markdown'
        ? (blueprint.headings.emojis[key] || '').trim()
        : '';

    if (blueprint.headings.style === 'svg-bar') {
      const path = `assets/cloned-heading-${key}.svg`;
      assets[path] = renderClonedHeadingSvg(label, subtitle, blueprint);
      return `<p align="center">\n  <img src="./${path}" alt="${escapeXml(label)}" width="100%" />\n</p>\n`;
    }
    if (blueprint.headings.style === 'terminal-comment') {
      return `### \`// ${label.toUpperCase()}\`\n`;
    }
    const text = `${emoji ? `${emoji} ` : ''}${label}`;
    if (blueprint.headings.align === 'center') {
      return `<h2 align="center">${text}</h2>\n`;
    }
    return `## ${text}\n`;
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
        const url = buildSocialBadgeUrl(
          b,
          shieldStyle,
          blueprint.palette.badgeLabelBg,
          blueprint.socials.colorMode,
          blueprint.palette
        );
        return `  <a href="${b.href}" target="_blank" rel="noopener noreferrer"><img src="${url}" alt="${escapeXml(b.label)}" /></a>`;
      })
      .join('\n');

    return `<p align="${alignAttr}">\n${imgs}\n</p>\n`;
  };

  const renderCounterBadges = (): string => {
    const isMono = blueprint.socials.colorMode === 'monochrome-dark';
    const labelBg = isMono ? '0D1117' : stripHash(blueprint.palette.badgeLabelBg, '161B22');
    const primary = isMono ? '22262C' : stripHash(blueprint.palette.primary, '2F81F7');
    const accent = isMono ? '22262C' : stripHash(blueprint.palette.accent, 'F59E0B');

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
        blueprint.header.style === 'terminal-box' ||
        blueprint.header.style === 'artistic-monochrome' ||
        blueprint.header.style === 'artistic-cyber'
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
        const greeting = formatGreetingLine(
          blueprint.header.greetingPrefix,
          displayName,
          blueprint.header.greetingEmoji
        );
        chunks.push(`<h1 align="${align}">${greeting}</h1>\n`);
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

      if (blueprint.about.style === 'split-visual') {
        const visualPath = 'assets/cloned-about-visual.svg';
        assets[visualPath] = renderClonedAboutVisualSvg(profile, blueprint);
        const bioLine =
          profile.bio.trim() ||
          `Hello! I'm **${displayName}**, a ${role.toLowerCase()} building clean, scalable software.`;
        const bulletsHtml = highlights
          .map((h) => `<li>${h.emoji} ${h.text.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')}</li>`)
          .join('');
        chunks.push(
          `<table>\n  <tr>\n    <td width="64%" valign="top">\n      <p>${bioLine}</p>\n      <ul>${bulletsHtml}</ul>\n    </td>\n    <td width="36%" align="center" valign="middle">\n      <img src="./${visualPath}" alt="Developer Visual" width="220" />\n    </td>\n  </tr>\n</table>\n`
        );
      } else if (blueprint.about.style === 'terminal-lines') {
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
          chunks.push(`${formatted}\n`);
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
      const groups = categorizeSkillsForBlueprint(profile.skills, blueprint.palette.primary);
      if (groups.length === 0) return;

      chunks.push(renderSectionHeading('skills', 'Technologies', 'TOOLS & TECHNOLOGIES'));

      if (blueprint.skills.style === 'icon-tiles') {
        const path = 'assets/cloned-skill-tiles.svg';
        const svg = renderClonedSkillTilesSvg(profile, blueprint);
        if (svg) {
          assets[path] = svg;
          chunks.push(
            `<p align="center">\n  <img src="./${path}" alt="Technologies" width="100%" />\n</p>\n`
          );
        }
        return;
      }

      if (blueprint.skills.style === 'icon-grid') {
        const path = 'assets/cloned-skills.svg';
        const svg = renderClonedSkillsGridSvg(profile, blueprint);
        if (svg) {
          assets[path] = svg;
          chunks.push(
            `<p align="center">\n  <img src="./${path}" alt="Tech Stack" width="100%" />\n</p>\n`
          );
        }
        return;
      }

      if (blueprint.skills.style === 'minimal-pills') {
        for (const group of groups) {
          const pills = group.skills.map((s) => `\`${s.label}\``).join(' · ');
          chunks.push(`**${group.category}:** ${pills}\n`);
        }
        return;
      }

      if (
        blueprint.skills.style === 'shields-centered' ||
        blueprint.skills.style === 'shields-inline' ||
        !blueprint.skills.showCategoryHeaders
      ) {
        const alignAttr =
          blueprint.skills.style === 'shields-centered' || blueprint.headings.align === 'center'
            ? 'center'
            : 'left';
        const allBadges = groups
          .flatMap((g) => g.skills)
          .map(
            (s) =>
              `<img src="${buildSkillBadgeUrl(s, blueprint.skills.badgeStyle, blueprint.skills.colorMode, blueprint.palette)}" alt="${escapeXml(s.label)}" />`
          )
          .join(' ');
        chunks.push(`<p align="${alignAttr}">${allBadges}</p>\n`);
        return;
      }

      for (const group of groups) {
        const badges = group.skills
          .map(
            (s) =>
              `<img src="${buildSkillBadgeUrl(s, blueprint.skills.badgeStyle, blueprint.skills.colorMode, blueprint.palette)}" alt="${escapeXml(s.label)}" />`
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
      const statsHeading =
        blueprint.stats.style === 'radar-and-bars' ? 'Languages and Activity' : 'Statistics';
      chunks.push(renderSectionHeading('stats', statsHeading, 'ACTIVITY & METRICS'));

      if (blueprint.stats.style === 'radar-and-bars') {
        const path = 'assets/cloned-radar-bars.svg';
        assets[path] = renderClonedRadarAndBarsSvg(profile, blueprint);
        chunks.push(
          `<p align="center">\n  <img src="./${path}" alt="Languages and Activity" width="100%" />\n</p>\n`
        );
        return;
      }

      if (blueprint.stats.style === 'side-by-side-graph') {
        const statsPath = 'assets/cloned-stats.svg';
        const streakPath = 'assets/cloned-streak.svg';
        assets[statsPath] = renderClonedStatsCardSvg(profile, blueprint);
        assets[streakPath] = renderClonedStreakSvg(profile, blueprint);
        chunks.push(
          `<table>\n  <tr>\n    <td width="50%" align="center"><img src="./${statsPath}" alt="GitHub Stats" width="100%" /></td>\n    <td width="50%" align="center"><img src="./${streakPath}" alt="Activity Highlights" width="100%" /></td>\n  </tr>\n</table>\n`
        );
        if (blueprint.stats.showContributionGraph) {
          const graphPath = 'assets/cloned-contrib-graph.svg';
          assets[graphPath] = renderClonedContributionGraphSvg(profile, blueprint);
          chunks.push(
            `<p align="center">\n  <img src="./${graphPath}" alt="Contribution Activity Graph" width="100%" />\n</p>\n`
          );
        }
        return;
      }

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

      // classic-cards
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
        const svg = renderClonedTopLangsSvg(profile, blueprint);
        if (svg) {
          const path = 'assets/cloned-langs.svg';
          assets[path] = svg;
          statBlocks.push(
            `<p align="center">\n  <img src="./${path}" alt="Most Used Languages" width="58%" />\n</p>`
          );
        }
      }
      if (blueprint.stats.showContributionGraph) {
        const graphPath = 'assets/cloned-contrib-graph.svg';
        assets[graphPath] = renderClonedContributionGraphSvg(profile, blueprint);
        statBlocks.push(
          `<p align="center">\n  <img src="./${graphPath}" alt="Contribution Activity Graph" width="100%" />\n</p>`
        );
      }
      if (statBlocks.length > 0) {
        chunks.push(`${statBlocks.join('\n\n')}\n`);
      }
      return;
    }

    if (section === 'footer') {
      if (
        blueprint.socials.placement === 'bottom' ||
        (blueprint.socials.placement === 'both' && !socialsRendered)
      ) {
        const row = renderSocialRow();
        if (row) chunks.push(row);
      }

      if (blueprint.footer.style === 'none') return;

      if (blueprint.footer.style === 'cyber-banner') {
        const path = 'assets/cloned-footer-cyber.svg';
        assets[path] = renderClonedCyberFooterSvg(profile, blueprint);
        chunks.push(
          `<p align="center">\n  <img src="./${path}" alt="Footer Banner" width="100%" />\n</p>\n`
        );
        return;
      }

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
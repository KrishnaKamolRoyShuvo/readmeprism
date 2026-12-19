import type { BadgeColorMode, ClonedBlueprint } from './types';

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
  blazor: { category: 'Frontend', color: '512BD4', logo: 'blazor', logoColor: 'white', shortCode: 'BZ' },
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
  sql: { category: 'Database', color: '336791', logo: 'postgresql', logoColor: 'white', shortCode: 'SQ' },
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

/** Builds a shields.io badge URL for a categorized skill item. */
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

/**
 * Trims and deduplicates a list of skills case-insensitively while preserving order
 * and first-seen casing.
 */
export function dedupeSkills(skills: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of skills) {
    const label = String(raw || '').trim();
    if (!label) continue;
    const key = label.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(label);
  }
  return out;
}

/** Groups flat skill labels into ordered engineering categories with brand colors. */
export function categorizeSkillsForBlueprint(
  skills: string[],
  primaryHex: string
): CategorizedSkillGroup[] {
  const fallbackColor = stripHash(primaryHex, '2F81F7');
  const map = new Map<string, SkillBadgeSpec[]>();

  const cleanSkills = dedupeSkills(skills);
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

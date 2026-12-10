export interface BrandIconMeta {
  category:
    | 'PROGRAMMING LANGUAGES'
    | 'FRONTEND'
    | 'BACKEND & APIS'
    | 'DATABASES & CLOUD'
    | 'AI, TOOLS & DEVOPS';
  color: string;
  /** SVG elements drawn inside a 24x24 viewBox */
  svgContent: string;
}

function badgeText(label: string, bg: string, fg = '#FFFFFF', fontSize = 10): string {
  return `<rect x="2" y="2" width="20" height="20" rx="5" fill="${bg}" />
  <text x="12" y="12.5" text-anchor="middle" dominant-baseline="central" fill="${fg}" font-family="'Segoe UI', Arial, sans-serif" font-size="${fontSize}" font-weight="800">${label}</text>`;
}

const ICONS: Record<string, BrandIconMeta> = {
  c: {
    category: 'PROGRAMMING LANGUAGES',
    color: '#60A5FA',
    svgContent: `<path d="M12 2L20.5 7V17L12 22L3.5 17V7L12 2Z" fill="#2563EB" />
      <path d="M15.4 9.2A4.5 4.5 0 1 0 15.4 14.8" stroke="#FFFFFF" stroke-width="2.4" stroke-linecap="round" fill="none" />`,
  },
  'c++': {
    category: 'PROGRAMMING LANGUAGES',
    color: '#38BDF8',
    svgContent: `<path d="M12 2L20.5 7V17L12 22L3.5 17V7L12 2Z" fill="#0284C7" />
      <path d="M12.5 9.3A4.1 4.1 0 1 0 12.5 14.7" stroke="#FFFFFF" stroke-width="2.2" stroke-linecap="round" fill="none" />
      <path d="M15 12H17.6M16.3 10.7V13.3M18.6 12H21.2M19.9 10.7V13.3" stroke="#FFFFFF" stroke-width="1.5" stroke-linecap="round" />`,
  },
  'c#': {
    category: 'PROGRAMMING LANGUAGES',
    color: '#A78BFA',
    svgContent: `<path d="M12 2L20.5 7V17L12 22L3.5 17V7L12 2Z" fill="#7C3AED" />
      <path d="M13 9.2A4.2 4.2 0 1 0 13 14.8" stroke="#FFFFFF" stroke-width="2.2" stroke-linecap="round" fill="none" />
      <path d="M15.6 10.8H19.4M15.4 13.2H19.2M16.7 9.6L16.2 14.4M18.4 9.6L17.9 14.4" stroke="#FFFFFF" stroke-width="1.3" stroke-linecap="round" />`,
  },
  java: {
    category: 'PROGRAMMING LANGUAGES',
    color: '#FB923C',
    svgContent: `<path d="M7 14.5H16.5C18.2 14.5 19.2 13.5 19.2 12.3C19.2 11.1 18.2 10.3 16.8 10.3H16" stroke="#FB923C" stroke-width="1.8" stroke-linecap="round" fill="none" />
      <path d="M6.5 11.5H16V15C16 17.5 14 19 11.2 19C8.5 19 6.5 17.5 6.5 15V11.5Z" fill="#EA580C" />
      <path d="M9.5 8.5C9.5 7 11.5 6.5 11.2 4.5M13 8.5C13 7 14.8 6.5 14.5 4.8" stroke="#38BDF8" stroke-width="1.6" stroke-linecap="round" fill="none" />`,
  },
  javascript: {
    category: 'PROGRAMMING LANGUAGES',
    color: '#FACC15',
    svgContent: badgeText('JS', '#FACC15', '#111827', 10.5),
  },
  typescript: {
    category: 'PROGRAMMING LANGUAGES',
    color: '#38BDF8',
    svgContent: badgeText('TS', '#2563EB', '#FFFFFF', 10.5),
  },
  python: {
    category: 'PROGRAMMING LANGUAGES',
    color: '#FBBF24',
    svgContent: `<path d="M11.8 3C8.5 3 8.8 4.4 8.8 4.4V6.2H12V6.8H7.2C7.2 6.8 5 6.5 5 9.8C5 13.1 6.9 13 6.9 13H8.2V11.3C8.2 11.3 8.1 9.4 10.1 9.4H13.4C13.4 9.4 15.2 9.4 15.2 7.6V4.7C15.2 4.7 15.5 3 11.8 3Z" fill="#38BDF8" />
      <path d="M12.2 21C15.5 21 15.2 19.6 15.2 19.6V17.8H12V17.2H16.8C16.8 17.2 19 17.5 19 14.2C19 10.9 17.1 11 17.1 11H15.8V12.7C15.8 12.7 15.9 14.6 13.9 14.6H10.6C10.6 14.6 8.8 14.6 8.8 16.4V19.3C8.8 19.3 8.5 21 12.2 21Z" fill="#FACC15" />
      <circle cx="10.2" cy="4.7" r="0.9" fill="#0F172A" />
      <circle cx="13.8" cy="19.3" r="0.9" fill="#0F172A" />`,
  },
  sql: {
    category: 'PROGRAMMING LANGUAGES',
    color: '#34D399',
    svgContent: `<ellipse cx="12" cy="6.2" rx="7" ry="2.8" fill="#10B981" />
      <path d="M5 6.2V11.8C5 13.3 8.1 14.6 12 14.6C15.9 14.6 19 13.3 19 11.8V6.2" stroke="#34D399" stroke-width="1.8" fill="none" />
      <path d="M5 11.8V17.4C5 18.9 8.1 20.2 12 20.2C15.9 20.2 19 18.9 19 17.4V11.8" stroke="#34D399" stroke-width="1.8" fill="none" />`,
  },
  go: {
    category: 'PROGRAMMING LANGUAGES',
    color: '#22D3EE',
    svgContent: badgeText('GO', '#0891B2', '#FFFFFF', 10),
  },
  rust: {
    category: 'PROGRAMMING LANGUAGES',
    color: '#FB923C',
    svgContent: `<circle cx="12" cy="12" r="9.2" fill="#1F2328" />
      <circle cx="12" cy="12" r="7.5" stroke="#FB923C" stroke-width="2.2" stroke-dasharray="3 2" fill="none" />
      <text x="12" y="12.6" text-anchor="middle" dominant-baseline="central" fill="#FFFFFF" font-family="Georgia, serif" font-size="11" font-weight="800">R</text>`,
  },
  php: {
    category: 'BACKEND & APIS',
    color: '#818CF8',
    svgContent: `<ellipse cx="12" cy="12" rx="9.5" ry="5.5" fill="#6366F1" />
      <text x="12" y="12.5" text-anchor="middle" dominant-baseline="central" fill="#FFFFFF" font-family="'Segoe UI', Arial, sans-serif" font-size="8.2" font-weight="800" font-style="italic">php</text>`,
  },
  html5: {
    category: 'FRONTEND',
    color: '#F97316',
    svgContent: `<path d="M4.5 3.5H19.5L18.1 18.5L12 20.5L5.9 18.5L4.5 3.5Z" fill="#EA580C" />
      <path d="M8.5 8H15.5L15.2 10.3H10.8L11 12.4H15L14.6 16.2L12 17L9.4 16.2L9.2 14.2" stroke="#FFFFFF" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" fill="none" />`,
  },
  css3: {
    category: 'FRONTEND',
    color: '#38BDF8',
    svgContent: `<path d="M4.5 3.5H19.5L18.1 18.5L12 20.5L5.9 18.5L4.5 3.5Z" fill="#0284C7" />
      <path d="M8.5 8H15.5L15.1 12H10.5M15.1 12L14.7 16.2L12 17L9.3 16.2L9.1 14.3" stroke="#FFFFFF" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" fill="none" />`,
  },
  react: {
    category: 'FRONTEND',
    color: '#38BDF8',
    svgContent: `<circle cx="12" cy="12" r="2.1" fill="#38BDF8" />
      <ellipse cx="12" cy="12" rx="9.2" ry="3.6" stroke="#38BDF8" stroke-width="1.4" fill="none" />
      <ellipse cx="12" cy="12" rx="9.2" ry="3.6" transform="rotate(60 12 12)" stroke="#38BDF8" stroke-width="1.4" fill="none" />
      <ellipse cx="12" cy="12" rx="9.2" ry="3.6" transform="rotate(120 12 12)" stroke="#38BDF8" stroke-width="1.4" fill="none" />`,
  },
  'next.js': {
    category: 'FRONTEND',
    color: '#E6EDF3',
    svgContent: `<circle cx="12" cy="12" r="8.8" fill="#111827" stroke="#E6EDF3" stroke-width="1.4" />
      <path d="M8.8 15.5V8.5L16.2 17.5M15.2 8.5V13.2" stroke="#FFFFFF" stroke-width="1.7" stroke-linecap="round" />`,
  },
  astro: {
    category: 'FRONTEND',
    color: '#FB7185',
    svgContent: `<path d="M12 3.5L17.5 17.5L13.8 15.8L12 19.5L10.2 15.8L6.5 17.5L12 3.5Z" fill="#F43F5E" />
      <circle cx="12" cy="11.5" r="1.8" fill="#FFFFFF" />`,
  },
  'tailwind css': {
    category: 'FRONTEND',
    color: '#22D3EE',
    svgContent: `<path d="M6.8 9.8C7.6 6.8 9.5 5.4 12.2 5.4C15.6 5.4 16.4 7.8 18.2 8.2C19.5 8.5 20.5 7.9 21.2 6.8C20.4 9.8 18.5 11.2 15.8 11.2C12.4 11.2 11.6 8.8 9.8 8.4C8.5 8.1 7.5 8.7 6.8 9.8ZM2.8 15.2C3.6 12.2 5.5 10.8 8.2 10.8C11.6 10.8 12.4 13.2 14.2 13.6C15.5 13.9 16.5 13.3 17.2 12.2C16.4 15.2 14.5 16.6 11.8 16.6C8.4 16.6 7.6 14.2 5.8 13.8C4.5 13.5 3.5 14.1 2.8 15.2Z" fill="#22D3EE" />`,
  },
  'vue.js': {
    category: 'FRONTEND',
    color: '#34D399',
    svgContent: `<path d="M3 5H7.2L12 13.2L16.8 5H21L12 20.2L3 5Z" fill="#10B981" />
      <path d="M7.2 5H10.2L12 8.2L13.8 5H16.8L12 13.2L7.2 5Z" fill="#064E3B" />`,
  },
  blazor: {
    category: 'FRONTEND',
    color: '#A78BFA',
    svgContent: badgeText('B', '#7C3AED', '#FFFFFF', 12),
  },
  flutter: {
    category: 'FRONTEND',
    color: '#38BDF8',
    svgContent: `<path d="M13.5 3L5 11.5L7.6 14.1L18.7 3H13.5ZM13.5 11.2L9.2 15.5L13.5 19.8H18.7L14.4 15.5L18.7 11.2H13.5Z" fill="#38BDF8" />`,
  },
  'asp.net core': {
    category: 'BACKEND & APIS',
    color: '#818CF8',
    svgContent: badgeText('.NET', '#512BD4', '#FFFFFF', 7.8),
  },
  '.net': {
    category: 'BACKEND & APIS',
    color: '#818CF8',
    svgContent: badgeText('.NET', '#512BD4', '#FFFFFF', 7.8),
  },
  'node.js': {
    category: 'BACKEND & APIS',
    color: '#4ADE80',
    svgContent: `<path d="M12 2.5L20 7.1V16.9L12 21.5L4 16.9V7.1L12 2.5Z" fill="#16A34A" />
      <text x="12" y="12.6" text-anchor="middle" dominant-baseline="central" fill="#FFFFFF" font-family="'Segoe UI', Arial, sans-serif" font-size="8.2" font-weight="800">JS</text>`,
  },
  express: {
    category: 'BACKEND & APIS',
    color: '#E6EDF3',
    svgContent: `<rect x="2.5" y="4" width="19" height="16" rx="4" fill="#1E293B" stroke="#94A3B8" stroke-width="1.2" />
      <text x="12" y="12.5" text-anchor="middle" dominant-baseline="central" fill="#F8FAFC" font-family="'Segoe UI', Arial, sans-serif" font-size="10.5" font-weight="500">ex</text>`,
  },
  wordpress: {
    category: 'BACKEND & APIS',
    color: '#38BDF8',
    svgContent: `<circle cx="12" cy="12" r="8.8" stroke="#38BDF8" stroke-width="1.7" fill="none" />
      <path d="M6.8 8.5L10.2 17.5L12.3 11.5L14.4 17.5L17.4 8.5" stroke="#38BDF8" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" fill="none" />`,
  },
  django: {
    category: 'BACKEND & APIS',
    color: '#34D399',
    svgContent: badgeText('dj', '#065F46', '#FFFFFF', 10.5),
  },
  fastapi: {
    category: 'BACKEND & APIS',
    color: '#2DD4BF',
    svgContent: `<circle cx="12" cy="12" r="8.8" fill="#0D9488" />
      <path d="M13 6.5L8.2 13H12L11 17.5L15.8 11H12L13 6.5Z" fill="#FFFFFF" />`,
  },
  'spring boot': {
    category: 'BACKEND & APIS',
    color: '#4ADE80',
    svgContent: `<path d="M12 3L19.5 7.5V16.5L12 21L4.5 16.5V7.5L12 3Z" fill="#15803D" />
      <path d="M12 7.5V12.5M8.8 9.5A4.5 4.5 0 1 0 15.2 9.5" stroke="#FFFFFF" stroke-width="1.8" stroke-linecap="round" fill="none" />`,
  },
  postgresql: {
    category: 'DATABASES & CLOUD',
    color: '#60A5FA',
    svgContent: `<ellipse cx="12" cy="11" rx="6.8" ry="6.2" fill="#2563EB" />
      <path d="M15.2 13.5V18.2C15.2 19.3 14.3 20 13.3 20C12.4 20 11.8 19.3 11.8 18.4V15.5" stroke="#93C5FD" stroke-width="1.8" stroke-linecap="round" fill="none" />
      <circle cx="10.2" cy="10.2" r="1" fill="#FFFFFF" />
      <circle cx="13.8" cy="10.2" r="1" fill="#FFFFFF" />`,
  },
  mongodb: {
    category: 'DATABASES & CLOUD',
    color: '#4ADE80',
    svgContent: `<path d="M12 3.2C12 3.2 16.8 7.6 16.8 13.1C16.8 16.7 14.2 18.8 12 19.8C9.8 18.8 7.2 16.7 7.2 13.1C7.2 7.6 12 3.2 12 3.2Z" fill="#16A34A" />
      <line x1="12" y1="8" x2="12" y2="21" stroke="#BBF7D0" stroke-width="1.3" stroke-linecap="round" />`,
  },
  'sql server': {
    category: 'DATABASES & CLOUD',
    color: '#F87171',
    svgContent: badgeText('SQL', '#DC2626', '#FFFFFF', 8.5),
  },
  sqlite: {
    category: 'DATABASES & CLOUD',
    color: '#38BDF8',
    svgContent: badgeText('DB', '#0284C7', '#FFFFFF', 9.5),
  },
  aws: {
    category: 'DATABASES & CLOUD',
    color: '#FBBF24',
    svgContent: `<rect x="2" y="3.5" width="20" height="17" rx="4" fill="#1F2328" />
      <text x="12" y="10.5" text-anchor="middle" dominant-baseline="central" fill="#FFFFFF" font-family="'Segoe UI', Arial, sans-serif" font-size="8.4" font-weight="800">aws</text>
      <path d="M5.5 15.2C9.5 17.6 14.5 17.6 18.5 15.2" stroke="#F59E0B" stroke-width="1.8" stroke-linecap="round" fill="none" />`,
  },
  pytorch: {
    category: 'AI, TOOLS & DEVOPS',
    color: '#FB7185',
    svgContent: `<path d="M15.6 7.4A6.2 6.2 0 1 1 7.6 8.2L12 3.8V7.2" stroke="#F97316" stroke-width="2.1" stroke-linecap="round" fill="none" />
      <circle cx="15.4" cy="5.6" r="1.4" fill="#F97316" />`,
  },
  tensorflow: {
    category: 'AI, TOOLS & DEVOPS',
    color: '#FB923C',
    svgContent: `<path d="M12 3.5L19.5 7.8V12.2L15 9.6V19.5L12 21.2V3.5ZM12 3.5L4.5 7.8V12.2L9 9.6V15.5L12 17.2" fill="#F97316" />`,
  },
  opencv: {
    category: 'AI, TOOLS & DEVOPS',
    color: '#34D399',
    svgContent: `<circle cx="12" cy="7" r="3" stroke="#F43F5E" stroke-width="2" fill="none" />
      <circle cx="7.4" cy="15.2" r="3" stroke="#22C55E" stroke-width="2" fill="none" />
      <circle cx="16.6" cy="15.2" r="3" stroke="#38BDF8" stroke-width="2" fill="none" />`,
  },
  'scikit-learn': {
    category: 'AI, TOOLS & DEVOPS',
    color: '#FBBF24',
    svgContent: `<circle cx="9.2" cy="13.5" r="4.8" fill="#F59E0B" />
      <circle cx="15.6" cy="9.5" r="3.4" fill="#38BDF8" />`,
  },
  git: {
    category: 'AI, TOOLS & DEVOPS',
    color: '#F97316',
    svgContent: `<rect x="4.5" y="4.5" width="15" height="15" rx="3" transform="rotate(45 12 12)" fill="#EA580C" />
      <circle cx="12" cy="9" r="1.4" fill="#FFFFFF" />
      <circle cx="12" cy="15" r="1.4" fill="#FFFFFF" />
      <circle cx="15" cy="12" r="1.4" fill="#FFFFFF" />
      <path d="M12 9V15M12 10.5L15 12" stroke="#FFFFFF" stroke-width="1.4" />`,
  },
  'github actions': {
    category: 'AI, TOOLS & DEVOPS',
    color: '#60A5FA',
    svgContent: `<circle cx="12" cy="12" r="8.2" stroke="#38BDF8" stroke-width="1.8" fill="none" />
      <polygon points="10.2,8.5 16,12 10.2,15.5" fill="#38BDF8" />`,
  },
  docker: {
    category: 'AI, TOOLS & DEVOPS',
    color: '#38BDF8',
    svgContent: `<path d="M4 13.5H19.5C19 17 16.2 19 11.8 19C7.2 19 4.5 16.8 4 13.5Z" fill="#0284C7" />
      <rect x="7" y="10.2" width="2.4" height="2.2" fill="#38BDF8" />
      <rect x="10.1" y="10.2" width="2.4" height="2.2" fill="#38BDF8" />
      <rect x="13.2" y="10.2" width="2.4" height="2.2" fill="#38BDF8" />
      <rect x="10.1" y="7.4" width="2.4" height="2.2" fill="#38BDF8" />
      <rect x="13.2" y="7.4" width="2.4" height="2.2" fill="#38BDF8" />`,
  },
  linux: {
    category: 'AI, TOOLS & DEVOPS',
    color: '#FACC15',
    svgContent: `<ellipse cx="12" cy="13.5" rx="5.2" ry="6.2" fill="#1E293B" stroke="#E2E8F0" stroke-width="1.3" />
      <circle cx="12" cy="7.5" r="3.4" fill="#1E293B" stroke="#E2E8F0" stroke-width="1.3" />
      <polygon points="10.5,8.2 13.5,8.2 12,10" fill="#FACC15" />`,
  },
  figma: {
    category: 'AI, TOOLS & DEVOPS',
    color: '#F472B6',
    svgContent: `<rect x="7.5" y="3.5" width="4.5" height="5.5" rx="2.25" fill="#F24E1E" />
      <rect x="12" y="3.5" width="4.5" height="5.5" rx="2.25" fill="#FF7262" />
      <rect x="7.5" y="9" width="4.5" height="5.5" rx="2.25" fill="#A259FF" />
      <circle cx="14.25" cy="11.75" r="2.6" fill="#1ABCFE" />
      <path d="M7.5 16.75A2.25 2.25 0 0 1 9.75 14.5H12V16.75A2.25 2.25 0 1 1 7.5 16.75Z" fill="#0ACF83" />`,
  },
};

export function getBrandIconMeta(skill: string): BrandIconMeta {
  const key = skill.trim().toLowerCase();
  if (ICONS[key]) return ICONS[key];

  // Fallback category inference + clean monogram badge
  let category: BrandIconMeta['category'] = 'AI, TOOLS & DEVOPS';
  let color = '#38BDF8';

  if (/^(c|c\+\+|c#|java|js|ts|python|sql|go|rust|php|kotlin|swift|dart|ruby)$/.test(key)) {
    category = 'PROGRAMMING LANGUAGES';
    color = '#60A5FA';
  } else if (/react|vue|angular|svelte|astro|next|nuxt|html|css|tailwind|blazor|flutter/.test(key)) {
    category = 'FRONTEND';
    color = '#38BDF8';
  } else if (/node|express|nest|spring|django|flask|fastapi|laravel|\.net|asp|graphql|wordpress/.test(key)) {
    category = 'BACKEND & APIS';
    color = '#818CF8';
  } else if (/postgres|mysql|mongo|sqlite|redis|firebase|supabase|aws|azure|gcp|cloud|oracle/.test(key)) {
    category = 'DATABASES & CLOUD';
    color = '#34D399';
  }

  const abbr = skill
    .trim()
    .replace(/[^a-zA-Z0-9+#]/g, '')
    .slice(0, 3)
    .toUpperCase() || 'DEV';

  return {
    category,
    color,
    svgContent: badgeText(abbr, '#1E293B', color, abbr.length >= 3 ? 8.2 : 10),
  };
}

/**
 * Extracts a natural first name without stopping on prefixes like "Md.", "Dr.", "Mr.", "Ms.", "Prof."
 */
export function getGreetingFirstName(fullName: string, username: string): string {
  const cleaned = fullName.trim();
  if (!cleaned) return username.trim() || 'there';

  const parts = cleaned.split(/\s+/).filter(Boolean);
  const prefixes = new Set(['md.', 'md', 'dr.', 'dr', 'mr.', 'mr', 'ms.', 'ms', 'mrs.', 'mrs', 'prof.', 'engr.']);

  if (parts.length > 1 && prefixes.has(parts[0].toLowerCase())) {
    return parts[1];
  }
  return parts[0];
}

/**
 * Extracts the first sentence safely without splitting on "Md.", "Dr.", "ASP.NET", "Node.js", etc.
 */
export function getCleanFirstSentence(bio: string, fallback: string): string {
  const normalized = bio.replace(/\s+/g, ' ').trim();
  if (!normalized) return fallback;

  // Mask common abbreviations & tech dots temporarily before splitting on sentence-ending periods
  const masked = normalized
    .replace(/\b(Md|Dr|Mr|Ms|Mrs|Prof|Engr|Ltd|Inc|Jr|Sr|vs|e\.g|i\.e)\./gi, '$1__DOT__')
    .replace(/\b(ASP\.NET|\.NET|Node\.js|Next\.js|Vue\.js|React\.js|Express\.js)\b/gi, (m) =>
      m.replace(/\./g, '__DOT__')
    );

  const match = masked.match(/^(.+?[.!?])(?:\s|$)/);
  const sentence = (match ? match[1] : masked).replace(/__DOT__/g, '.').trim();
  return sentence.endsWith('.') || sentence.endsWith('!') || sentence.endsWith('?')
    ? sentence
    : `${sentence}.`;
}
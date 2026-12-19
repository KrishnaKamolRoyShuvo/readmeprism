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
  /** True when the skill fell back to the generic neutral code chip */
  isFallback?: boolean;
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
    svgContent: `<circle cx="12" cy="12" r="9" fill="#512BD4" />
      <path d="M13.2 5.4C10.5 7.4 8.5 10.2 8.5 13C8.5 15.6 10.4 17.5 12.7 17.5C15.1 17.5 16.9 15.6 16.9 13.1C16.9 11.4 16 10 14.8 9.2C14.7 10.5 14 11.5 13.1 11.9C13.6 10.1 13.7 7.6 13.2 5.4Z" fill="#EDE9FE" />`,
  },
  svelte: {
    category: 'FRONTEND',
    color: '#FB923C',
    svgContent: `<path d="M15.8 5.2C14.3 3 11.2 2.4 9 3.9L5.8 6.1C4 7.4 3.4 9.9 4.5 11.9C4.8 12.4 5.2 12.9 5.7 13.2C5.2 14.4 5.3 15.8 6.1 17C7.6 19.2 10.7 19.8 12.9 18.3L16.1 16.1C17.9 14.8 18.5 12.3 17.4 10.3C17.1 9.8 16.7 9.3 16.2 9C16.7 7.8 16.6 6.4 15.8 5.2Z" fill="#FF3E00" />
      <path d="M10.4 14.8C9.6 15.3 8.5 15.1 8 14.3C7.7 13.8 7.7 13.1 8 12.6L11.8 10C12.3 9.7 12.9 9.8 13.2 10.3C13.5 10.8 13.4 11.4 12.9 11.7L10.4 13.4" stroke="#FFFFFF" stroke-width="1.5" stroke-linecap="round" fill="none" />`,
  },
  angular: {
    category: 'FRONTEND',
    color: '#F87171',
    svgContent: `<path d="M12 2.8L20 5.7L18.7 16.6L12 20.6L5.3 16.6L4 5.7L12 2.8Z" fill="#DD0031" />
      <path d="M12 6.2L16.4 15.8H14.5L13.6 13.7H10.4L9.5 15.8H7.6L12 6.2ZM12 9.4L11 12.1H13L12 9.4Z" fill="#FFFFFF" />`,
  },
  vite: {
    category: 'FRONTEND',
    color: '#A78BFA',
    svgContent: `<path d="M19.8 5.2L12.6 18.9C12.3 19.4 11.6 19.4 11.4 18.9L4.2 5.2C3.9 4.7 4.4 4.1 5 4.2L12 5.7L19 4.2C19.6 4.1 20.1 4.7 19.8 5.2Z" fill="#646CFF" />
      <path d="M14.2 4.5L9.8 11.2L12.5 10.6L11.2 16.4L15.8 9.2L13.1 9.8L14.2 4.5Z" fill="#FACC15" />`,
  },
  sass: {
    category: 'FRONTEND',
    color: '#F472B6',
    svgContent: `<circle cx="12" cy="12" r="9" fill="#CC6699" />
      <path d="M7.5 14.5C9.5 15.5 13 15.2 14.8 13C16.2 11.3 16 8.8 14 8C11.6 7 8.8 8.6 8.2 10.8C7.8 12.4 9 13.6 10.5 13.6" stroke="#FFFFFF" stroke-width="1.6" stroke-linecap="round" fill="none" />`,
  },
  bootstrap: {
    category: 'FRONTEND',
    color: '#A78BFA',
    svgContent: badgeText('B', '#7952B3', '#FFFFFF', 12),
  },
  flutter: {
    category: 'FRONTEND',
    color: '#38BDF8',
    svgContent: `<path d="M13.5 3L5 11.5L7.6 14.1L18.7 3H13.5ZM13.5 11.2L9.2 15.5L13.5 19.8H18.7L14.4 15.5L18.7 11.2H13.5Z" fill="#38BDF8" />`,
  },
  kotlin: {
    category: 'PROGRAMMING LANGUAGES',
    color: '#A78BFA',
    svgContent: `<path d="M4.5 4.5H19.5L12 12L19.5 19.5H4.5V4.5Z" fill="#7F52FF" />`,
  },
  swift: {
    category: 'PROGRAMMING LANGUAGES',
    color: '#FB923C',
    svgContent: `<rect x="2.5" y="2.5" width="19" height="19" rx="5" fill="#F05138" />
      <path d="M6.8 15.2C10.5 17.2 14.5 16.5 16.8 14C14.8 14.3 12.4 12.8 10.8 10.4C12.2 11 13.6 11.3 14.9 11.3C13.6 9.5 11.9 7.8 10.2 6.8C11.4 8.2 12 9.4 12 10.4C9.8 9.2 7.8 7.6 6.8 6.8C7.6 9.1 9.5 11.8 11.9 13.2C10 14.2 8.2 14.5 6.8 15.2Z" fill="#FFFFFF" />`,
  },
  dart: {
    category: 'PROGRAMMING LANGUAGES',
    color: '#38BDF8',
    svgContent: `<path d="M7.5 6.5L15.5 6.5L19.5 12L15.5 17.5L8.5 17.5L4.5 12L7.5 6.5Z" fill="#0175C2" />
      <path d="M8.5 6.5L15.5 12L12 17.5" stroke="#40C4FF" stroke-width="1.8" stroke-linecap="round" fill="none" />`,
  },
  ruby: {
    category: 'PROGRAMMING LANGUAGES',
    color: '#F87171',
    svgContent: `<polygon points="7,5 17,5 20.5,10 12,19.5 3.5,10" fill="#CC342D" />
      <polyline points="3.5,10 12,10.8 20.5,10" stroke="#FCA5A5" stroke-width="1.2" fill="none" />`,
  },
  'asp.net core': {
    category: 'BACKEND & APIS',
    color: '#818CF8',
    svgContent: `<rect x="2" y="2" width="20" height="20" rx="5" fill="#512BD4" />
      <circle cx="6.8" cy="14.5" r="1.3" fill="#FFFFFF" />
      <path d="M9.5 15.2V8.8L13.5 15.2V8.8M15.8 8.8H19M15.8 12H18.4M15.8 15.2H19M15.8 8.8V15.2" stroke="#FFFFFF" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round" fill="none" />`,
  },
  '.net': {
    category: 'BACKEND & APIS',
    color: '#818CF8',
    svgContent: `<rect x="2" y="2" width="20" height="20" rx="5" fill="#512BD4" />
      <circle cx="6.8" cy="14.5" r="1.3" fill="#FFFFFF" />
      <path d="M9.5 15.2V8.8L13.5 15.2V8.8M15.8 8.8H19M15.8 12H18.4M15.8 15.2H19M15.8 8.8V15.2" stroke="#FFFFFF" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round" fill="none" />`,
  },
  'node.js': {
    category: 'BACKEND & APIS',
    color: '#4ADE80',
    svgContent: `<path d="M12 2.4L20.1 7.1V16.9L12 21.6L3.9 16.9V7.1L12 2.4Z" fill="#15803D" />
      <path d="M12 6.8L16.2 9.2V14.8L12 17.2L7.8 14.8V9.2L12 6.8Z" fill="none" stroke="#86EFAC" stroke-width="1.5" />
      <path d="M12 9.6V14.4M12 9.6L14.5 11" stroke="#FFFFFF" stroke-width="1.6" stroke-linecap="round" fill="none" />`,
  },
  express: {
    category: 'BACKEND & APIS',
    color: '#E6EDF3',
    svgContent: `<circle cx="12" cy="12" r="9" fill="#0F172A" stroke="#CBD5E1" stroke-width="1.3" />
      <path d="M6.8 10.2H12M6.8 13.8H11.2M6.8 10.2V13.8M13.5 9.6L17.4 14.4M17.4 9.6L13.5 14.4" stroke="#F8FAFC" stroke-width="1.5" stroke-linecap="round" fill="none" />`,
  },
  graphql: {
    category: 'BACKEND & APIS',
    color: '#F472B6',
    svgContent: `<polygon points="12,3.4 19.4,7.7 19.4,16.3 12,20.6 4.6,16.3 4.6,7.7" stroke="#E10098" stroke-width="1.4" fill="none" />
      <polygon points="12,4.4 18.5,15.8 5.5,15.8" stroke="#E10098" stroke-width="1.3" fill="none" />
      <circle cx="12" cy="3.4" r="1.5" fill="#E10098" />
      <circle cx="19.4" cy="7.7" r="1.5" fill="#E10098" />
      <circle cx="19.4" cy="16.3" r="1.5" fill="#E10098" />
      <circle cx="12" cy="20.6" r="1.5" fill="#E10098" />
      <circle cx="4.6" cy="16.3" r="1.5" fill="#E10098" />
      <circle cx="4.6" cy="7.7" r="1.5" fill="#E10098" />`,
  },
  nestjs: {
    category: 'BACKEND & APIS',
    color: '#FB7185',
    svgContent: `<circle cx="12" cy="12" r="8.8" fill="#E0234E" />
      <path d="M8 14.8C8 11.4 10.6 8.5 14.2 8.2C13 9.5 12.6 10.6 12.8 11.8C14.1 11.1 15.3 11.2 16 12C15.5 14.4 13.2 16 10.6 16C9.5 16 8.7 15.6 8 14.8Z" fill="#FFFFFF" />`,
  },
  laravel: {
    category: 'BACKEND & APIS',
    color: '#F87171',
    svgContent: `<path d="M5.5 7.5L9.5 5.2L13.5 7.5V12.5L9.5 14.8L5.5 12.5V7.5ZM13.5 12.5L17.5 10.2L19.5 11.4V15.4L13.5 18.8L9.5 16.5V14.8" stroke="#FF2D20" stroke-width="1.6" stroke-linejoin="round" fill="none" />`,
  },
  flask: {
    category: 'BACKEND & APIS',
    color: '#E2E8F0',
    svgContent: `<path d="M9.5 4H14.5M10.5 4V9L6 17.8C5.5 18.7 6.2 19.8 7.2 19.8H16.8C17.8 19.8 18.5 18.7 18 17.8L13.5 9V4" stroke="#E2E8F0" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" fill="none" />`,
  },
  stripe: {
    category: 'BACKEND & APIS',
    color: '#818CF8',
    svgContent: `<rect x="2.5" y="2.5" width="19" height="19" rx="5" fill="#635BFF" />
      <path d="M14.6 9.3C13.9 8.8 12.8 8.5 11.7 8.5C10 8.5 9 9.2 9 10.4C9 12.6 14.7 11.7 14.7 14.4C14.7 15.8 13.4 16.6 11.5 16.6C10.2 16.6 9.1 16.2 8.4 15.7" stroke="#FFFFFF" stroke-width="1.9" stroke-linecap="round" fill="none" />`,
  },
  signalr: {
    category: 'BACKEND & APIS',
    color: '#38BDF8',
    svgContent: `<circle cx="12" cy="14" r="2.2" fill="#38BDF8" />
      <path d="M8.5 10.5A5 5 0 0 1 15.5 10.5M5.8 7.8A8.8 8.8 0 0 1 18.2 7.8" stroke="#38BDF8" stroke-width="1.7" stroke-linecap="round" fill="none" />`,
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
    svgContent: `<ellipse cx="12" cy="6.2" rx="6.8" ry="2.6" fill="#DC2626" />
      <path d="M5.2 6.2V11.8C5.2 13.2 8.2 14.4 12 14.4C15.8 14.4 18.8 13.2 18.8 11.8V6.2M5.2 11.8V17.4C5.2 18.8 8.2 20 12 20C15.8 20 18.8 18.8 18.8 17.4V11.8" stroke="#F87171" stroke-width="1.7" fill="none" />`,
  },
  mysql: {
    category: 'DATABASES & CLOUD',
    color: '#38BDF8',
    svgContent: `<ellipse cx="12" cy="6.5" rx="6.8" ry="2.6" fill="#0284C7" />
      <path d="M5.2 6.5V12C5.2 13.4 8.2 14.6 12 14.6C15.8 14.6 18.8 13.4 18.8 12V6.5M5.2 12V17.2C5.2 18.6 8.2 19.8 12 19.8C15.8 19.8 18.8 18.6 18.8 17.2V12" stroke="#38BDF8" stroke-width="1.6" fill="none" />`,
  },
  redis: {
    category: 'DATABASES & CLOUD',
    color: '#F87171',
    svgContent: `<polygon points="12,5 20.5,8.8 12,12.6 3.5,8.8" fill="#DC382D" />
      <polyline points="3.5,12.4 12,16.2 20.5,12.4" stroke="#EF4444" stroke-width="1.8" fill="none" stroke-linejoin="round" />
      <polyline points="3.5,15.8 12,19.6 20.5,15.8" stroke="#991B1B" stroke-width="1.8" fill="none" stroke-linejoin="round" />`,
  },
  supabase: {
    category: 'DATABASES & CLOUD',
    color: '#34D399',
    svgContent: `<path d="M13.2 3.2L5.6 13.6H11.8L10.8 20.8L18.4 10.4H12.2L13.2 3.2Z" fill="#3ECF8E" />`,
  },
  firebase: {
    category: 'DATABASES & CLOUD',
    color: '#FBBF24',
    svgContent: `<path d="M6.2 16.8L8.4 4.2L12.6 10.4L15.4 6.2L17.8 16.8L12 20.2L6.2 16.8Z" fill="#F59E0B" />
      <path d="M6.2 16.8L12.6 10.4L17.8 16.8L12 20.2L6.2 16.8Z" fill="#FBBF24" />`,
  },
  prisma: {
    category: 'DATABASES & CLOUD',
    color: '#E2E8F0',
    svgContent: `<path d="M11.6 3.2L4.6 15.8L11.8 20.2L19.2 17.6L11.6 3.2ZM11.9 6.6L16.3 16.2L12.2 17.8L11.9 6.6Z" fill="#E2E8F0" />`,
  },
  sqlite: {
    category: 'DATABASES & CLOUD',
    color: '#38BDF8',
    svgContent: `<rect x="4" y="4" width="16" height="16" rx="3.5" fill="#0369A1" />
      <path d="M7.5 8.5H16.5M7.5 12H16.5M7.5 15.5H13.5" stroke="#BAE6FD" stroke-width="1.6" stroke-linecap="round" />`,
  },
  azure: {
    category: 'DATABASES & CLOUD',
    color: '#38BDF8',
    svgContent: `<path d="M13.2 3.8L6 17.8H11.2L14.5 10.2L18 17.8H20.2L13.2 3.8ZM4.2 17.8L8.4 10.4L10.6 14.2L4.2 17.8Z" fill="#0078D4" />`,
  },
  cloudflare: {
    category: 'DATABASES & CLOUD',
    color: '#FB923C',
    svgContent: `<path d="M7.5 17.2H17.6C19.2 17.2 20.4 16 20.4 14.5C20.4 13.1 19.3 11.9 17.9 11.8C17.4 8.9 14.9 6.8 11.8 6.8C9.2 6.8 6.9 8.5 6 10.9C4.5 11.2 3.4 12.6 3.4 14.2C3.4 15.9 4.8 17.2 6.5 17.2H7.5Z" fill="#F38020" />`,
  },
  vercel: {
    category: 'DATABASES & CLOUD',
    color: '#F8FAFC',
    svgContent: `<polygon points="12,4.5 20.5,19 3.5,19" fill="#F8FAFC" />`,
  },
  netlify: {
    category: 'DATABASES & CLOUD',
    color: '#2DD4BF',
    svgContent: `<rect x="5" y="5" width="14" height="14" rx="2.5" transform="rotate(45 12 12)" fill="#00C7B7" />
      <path d="M8.5 12H15.5M12 8.5V15.5" stroke="#0F172A" stroke-width="1.6" stroke-linecap="round" />`,
  },
  kubernetes: {
    category: 'AI, TOOLS & DEVOPS',
    color: '#60A5FA',
    svgContent: `<polygon points="12,3 19.6,6.8 21,15 15.2,20.8 8.8,20.8 3,15 4.4,6.8" fill="#326CE5" />
      <circle cx="12" cy="12" r="4.2" stroke="#FFFFFF" stroke-width="1.5" fill="none" />
      <path d="M12 6.2V17.8M6.8 9.2L17.2 14.8M17.2 9.2L6.8 14.8" stroke="#FFFFFF" stroke-width="1.2" />`,
  },
  nginx: {
    category: 'AI, TOOLS & DEVOPS',
    color: '#4ADE80',
    svgContent: `<polygon points="12,3 19.8,7.5 19.8,16.5 12,21 4.2,16.5 4.2,7.5" fill="#009639" />
      <path d="M8.8 15.8V8.2L15.2 15.8V8.2" stroke="#FFFFFF" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" fill="none" />`,
  },
  github: {
    category: 'AI, TOOLS & DEVOPS',
    color: '#E2E8F0',
    svgContent: `<circle cx="12" cy="12" r="9" fill="#1F2328" stroke="#CBD5E1" stroke-width="1" />
      <path d="M9.6 18.2C9.6 17.5 9.6 16.5 9.6 15.8C7.6 16.2 7.2 14.8 7.2 14.8C6.9 14 6.4 13.8 6.4 13.8C5.7 13.3 6.5 13.3 6.5 13.3C7.2 13.4 7.6 14.1 7.6 14.1C8.3 15.2 9.4 14.9 9.7 14.7C9.8 14.2 10 13.9 10.2 13.7C8.6 13.5 7 12.9 7 10.2C7 9.4 7.3 8.8 7.7 8.3C7.6 8.1 7.4 7.4 7.8 6.5C7.8 6.5 8.4 6.3 9.7 7.2C10.3 7 10.9 6.9 11.6 6.9C12.3 6.9 12.9 7 13.5 7.2C14.8 6.3 15.4 6.5 15.4 6.5C15.8 7.4 15.6 8.1 15.5 8.3C15.9 8.8 16.2 9.4 16.2 10.2C16.2 12.9 14.6 13.5 13 13.7C13.3 14 13.5 14.5 13.5 15.2C13.5 16.3 13.5 17.5 13.5 18.2" fill="#FFFFFF" />`,
  },
  gitlab: {
    category: 'AI, TOOLS & DEVOPS',
    color: '#FB923C',
    svgContent: `<polygon points="12,19.8 4,13.6 6.5,5.4 9.5,11.6 14.5,11.6 17.5,5.4 20,13.6" fill="#FC6D26" />`,
  },
  terraform: {
    category: 'AI, TOOLS & DEVOPS',
    color: '#A78BFA',
    svgContent: `<polygon points="4.5,4.2 9.5,7.1 9.5,12.8 4.5,9.9" fill="#7B42BC" />
      <polygon points="10.2,7.5 15.2,10.4 15.2,16.1 10.2,13.2" fill="#7B42BC" />
      <polygon points="10.2,14 15.2,16.9 15.2,21.2 10.2,18.3" fill="#5C4EE5" />
      <polygon points="15.9,10.4 20.9,7.5 20.9,13.2 15.9,16.1" fill="#A78BFA" />`,
  },
  playwright: {
    category: 'AI, TOOLS & DEVOPS',
    color: '#4ADE80',
    svgContent: `<path d="M5.5 7.5C7.2 6.5 9.8 6.5 11.5 7.5V14.2C11.5 16.5 9.9 18.2 8.5 18.2C7.1 18.2 5.5 16.5 5.5 14.2V7.5Z" fill="#2EAD33" />
      <path d="M12.5 6.8C14.2 5.8 16.8 5.8 18.5 6.8V13.6C18.5 15.9 16.9 17.6 15.5 17.6C14.1 17.6 12.5 15.9 12.5 13.6V6.8Z" fill="#E2574C" />`,
  },
  jest: {
    category: 'AI, TOOLS & DEVOPS',
    color: '#FB7185',
    svgContent: `<circle cx="12" cy="12" r="8.8" fill="#99425B" />
      <circle cx="8.2" cy="9.2" r="1.4" fill="#FFFFFF" />
      <circle cx="15.8" cy="9.2" r="1.4" fill="#FFFFFF" />
      <path d="M8.5 13.5C9.5 16.5 14.5 16.5 15.5 13.5" stroke="#FFFFFF" stroke-width="1.6" stroke-linecap="round" fill="none" />`,
  },
  pandas: {
    category: 'AI, TOOLS & DEVOPS',
    color: '#A78BFA',
    svgContent: `<rect x="6.5" y="4" width="2.4" height="6.5" fill="#150458" />
      <rect x="6.5" y="12.5" width="2.4" height="7.5" fill="#FACC15" />
      <rect x="10.8" y="6.5" width="2.4" height="11" fill="#38BDF8" />
      <rect x="15.1" y="4" width="2.4" height="7.5" fill="#F43F5E" />
      <rect x="15.1" y="13.5" width="2.4" height="6.5" fill="#150458" />`,
  },
  jupyter: {
    category: 'AI, TOOLS & DEVOPS',
    color: '#FB923C',
    svgContent: `<circle cx="12" cy="12" r="5.2" fill="#F37626" />
      <ellipse cx="12" cy="12" rx="9" ry="4.5" stroke="#94A3B8" stroke-width="1.3" fill="none" />`,
  },
  mediapipe: {
    category: 'AI, TOOLS & DEVOPS',
    color: '#22D3EE',
    svgContent: `<circle cx="6.5" cy="12" r="2.2" fill="#0097A7" />
      <circle cx="12" cy="6.5" r="2.2" fill="#22D3EE" />
      <circle cx="17.5" cy="12" r="2.2" fill="#38BDF8" />
      <circle cx="12" cy="17.5" r="2.2" fill="#0EA5E9" />
      <path d="M6.5 12L12 6.5L17.5 12L12 17.5Z" stroke="#67E8F9" stroke-width="1.4" fill="none" />`,
  },
  bun: {
    category: 'BACKEND & APIS',
    color: '#FDE68A',
    svgContent: `<ellipse cx="12" cy="13" rx="8" ry="6.2" fill="#FBF0DF" stroke="#D6B98C" stroke-width="1.2" />
      <circle cx="9.2" cy="12.5" r="1.2" fill="#1F2328" />
      <circle cx="14.8" cy="12.5" r="1.2" fill="#1F2328" />
      <path d="M10.5 15.2Q12 16.4 13.5 15.2" stroke="#1F2328" stroke-width="1.2" fill="none" stroke-linecap="round" />`,
  },
  deno: {
    category: 'BACKEND & APIS',
    color: '#E2E8F0',
    svgContent: `<circle cx="12" cy="12" r="8.8" fill="#0F172A" stroke="#CBD5E1" stroke-width="1.2" />
      <path d="M9.5 18V12.5C9.5 9.8 11.5 8 14 8C15.8 8 17 9 17.2 10.6H14.5C13.4 10.6 12.6 11.3 12.6 12.4V18" stroke="#FFFFFF" stroke-width="1.6" fill="none" stroke-linecap="round" />`,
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

const ICON_ALIASES: Record<string, string> = {
  js: 'javascript',
  ts: 'typescript',
  py: 'python',
  golang: 'go',
  html: 'html5',
  css: 'css3',
  tailwind: 'tailwind css',
  tailwindcss: 'tailwind css',
  vue: 'vue.js',
  vuejs: 'vue.js',
  nextjs: 'next.js',
  next: 'next.js',
  nuxt: 'vue.js',
  'nuxt.js': 'vue.js',
  nodejs: 'node.js',
  node: 'node.js',
  'express.js': 'express',
  expressjs: 'express',
  'asp.net': 'asp.net core',
  aspnet: 'asp.net core',
  dotnet: '.net',
  'c sharp': 'c#',
  postgres: 'postgresql',
  mssql: 'sql server',
  'microsoft sql server': 'sql server',
  k8s: 'kubernetes',
  gcp: 'aws',
  'react native': 'react',
  scss: 'sass',
  vitest: 'vite',
  cypress: 'playwright',
  numpy: 'pandas',
  huggingface: 'pytorch',
  langchain: 'pytorch',
  'jupyter notebook': 'jupyter',
  rails: 'ruby',
  'github action': 'github actions',
  trpc: 'typescript',
  drizzle: 'sql',
  storybook: 'react',
  webpack: 'vite',
};

export function getBrandIconMeta(skill: string): BrandIconMeta {
  const rawKey = skill.trim().toLowerCase();
  const key = ICON_ALIASES[rawKey] ?? rawKey;
  if (ICONS[key]) return ICONS[key];

  // Fallback category inference + clean neutral geometric code chip (never fake letter logos)
  let category: BrandIconMeta['category'] = 'AI, TOOLS & DEVOPS';
  let color = '#94A3B8';

  if (/^(c|c\+\+|c#|java|js|ts|python|sql|go|rust|php|kotlin|swift|dart|ruby)$/.test(rawKey)) {
    category = 'PROGRAMMING LANGUAGES';
    color = '#60A5FA';
  } else if (/react|vue|angular|svelte|astro|next|nuxt|html|css|tailwind|blazor|flutter/.test(rawKey)) {
    category = 'FRONTEND';
    color = '#38BDF8';
  } else if (/node|express|nest|spring|django|flask|fastapi|laravel|\.net|asp|graphql|wordpress/.test(rawKey)) {
    category = 'BACKEND & APIS';
    color = '#818CF8';
  } else if (/postgres|mysql|mongo|sqlite|redis|firebase|supabase|aws|azure|gcp|cloud|oracle/.test(rawKey)) {
    category = 'DATABASES & CLOUD';
    color = '#34D399';
  }

  return {
    category,
    color,
    isFallback: true,
    svgContent: `<rect x="2.5" y="2.5" width="19" height="19" rx="5" fill="#1E293B" stroke="${color}" stroke-opacity="0.45" stroke-width="1.2" />
      <path d="M9.4 9.2L6.6 12L9.4 14.8M14.6 9.2L17.4 12L14.6 14.8M12.9 8.4L11.1 15.6" stroke="${color}" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" fill="none" />`,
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
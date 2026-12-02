export interface ProjectItem {
  id: string;
  name: string;
  description: string;
  url: string;
  demoUrl: string;
  stack: string;
  stars?: number;
}

export interface JourneyItem {
  id: string;
  title: string;
  organization: string;
  period: string;
  detail: string;
}

export type ColorMode = 'preset' | 'single' | 'custom';

export type TemplateId =
  | 'signature-prism'
  | 'prism-indigo'
  | 'terminal-hacker'
  | 'cyberpunk-neon'
  | 'bento-studio'
  | 'minimal-daylight'
  | 'neo-brutalist'
  | 'cad-blueprint'
  | 'editorial-serif'
  | 'aurora-daylight';

export type FontPresetId =
  | 'modern-sans'
  | 'humanist-ui'
  | 'developer-mono'
  | 'editorial-serif'
  | 'classic-book'
  | 'geometric-display'
  | 'technical-grotesk';

export type CornerRadiusStyle = 'sharp' | 'rounded' | 'pill';
export type TextureStyle = 'none' | 'grid' | 'dots' | 'orbs' | 'scanlines';
export type SurfaceMode = 'dark' | 'light';
export type HeaderAlign = 'center' | 'left';
export type BorderStyle = 'subtle' | 'gradient' | 'brutalist' | 'none';
export type BannerMediaMode = 'animated-svg' | 'custom-gif';

export interface DesignConfig {
  templateId: TemplateId;
  fontId: FontPresetId;
  radius: CornerRadiusStyle;
  texture: TextureStyle;
  surfaceMode: SurfaceMode;
  headerAlign: HeaderAlign;
  borderStyle: BorderStyle;
  animated: boolean;
  bannerMedia: BannerMediaMode;
  customBannerGifUrl: string;
}

export interface ThemeConfig {
  mode: ColorMode;
  presetId: string;
  primary: string;
  accent: string;
  surface: string;
  bannerBg: string;
}

export interface SectionToggles {
  banner: boolean;
  quickFacts: boolean;
  about: boolean;
  stats: boolean;
  projects: boolean;
  techStack: boolean;
  journey: boolean;
}

export interface ProfileData {
  name: string;
  username: string;
  avatarUrl: string;
  rolePreset: string;
  roleCustom: string;
  statusPreset: string;
  statusCustom: string;
  location: string;
  bio: string;
  educationPreset: string;
  educationCustom: string;
  focusArea: string;
  email: string;
  portfolio: string;
  linkedin: string;
  twitter: string;
  skills: string[];
  projects: ProjectItem[];
  journey: JourneyItem[];
  publicRepos: number;
  followers: number;
  totalStars: number;
  theme: ThemeConfig;
  design: DesignConfig;
  sections: SectionToggles;
}

export interface FontPreset {
  id: FontPresetId;
  name: string;
  tag: string;
  sans: string;
  mono: string;
}

export const FONT_PRESETS: FontPreset[] = [
  {
    id: 'modern-sans',
    name: 'Modern Sans',
    tag: 'Signature',
    sans: "'Segoe UI', -apple-system, BlinkMacSystemFont, Roboto, Helvetica, Arial, sans-serif",
    mono: "'SFMono-Regular', Consolas, 'Liberation Mono', Menlo, monospace",
  },
  {
    id: 'humanist-ui',
    name: 'Humanist Clean',
    tag: 'Crisp',
    sans: "Inter, 'SF Pro Display', 'Segoe UI', system-ui, sans-serif",
    mono: "'JetBrains Mono', 'SFMono-Regular', Consolas, monospace",
  },
  {
    id: 'developer-mono',
    name: 'Developer Mono',
    tag: 'Terminal',
    sans: "'SFMono-Regular', Consolas, 'Liberation Mono', Menlo, monospace",
    mono: "'SFMono-Regular', Consolas, 'Liberation Mono', Menlo, monospace",
  },
  {
    id: 'editorial-serif',
    name: 'Editorial Serif',
    tag: 'Magazine',
    sans: "Georgia, 'Times New Roman', Times, serif",
    mono: "'SFMono-Regular', Consolas, monospace",
  },
  {
    id: 'classic-book',
    name: 'Classic Book',
    tag: 'Elegant',
    sans: "Palatino, 'Palatino Linotype', 'Book Antiqua', Georgia, serif",
    mono: "'SFMono-Regular', Consolas, monospace",
  },
  {
    id: 'geometric-display',
    name: 'Geometric Display',
    tag: 'Bold',
    sans: "'Trebuchet MS', 'Avenir Next', 'Segoe UI', sans-serif",
    mono: "'SFMono-Regular', Consolas, monospace",
  },
  {
    id: 'technical-grotesk',
    name: 'Technical Grotesk',
    tag: 'Wide',
    sans: "Verdana, Geneva, Tahoma, sans-serif",
    mono: "'Courier New', Courier, monospace",
  },
];

export interface TemplatePreset {
  id: TemplateId;
  name: string;
  badge: string;
  tagline: string;
  theme: ThemeConfig;
  design: DesignConfig;
}

export const TEMPLATE_PRESETS: TemplatePreset[] = [
  {
    id: 'signature-prism',
    name: 'Signature Prism',
    badge: 'Default',
    tagline: 'Obsidian glass cards, floating animated 3D prism shards & pulsing status beacon.',
    theme: {
      mode: 'preset',
      presetId: 'obsidian-cyan',
      primary: '#38BDF8',
      accent: '#2DD4BF',
      surface: '#0F172A',
      bannerBg: '#090D16',
    },
    design: {
      templateId: 'signature-prism',
      fontId: 'modern-sans',
      radius: 'rounded',
      texture: 'orbs',
      surfaceMode: 'dark',
      headerAlign: 'left',
      borderStyle: 'gradient',
      animated: true,
      bannerMedia: 'animated-svg',
      customBannerGifUrl: '',
    },
  },
  {
    id: 'prism-indigo',
    name: 'Prism Indigo',
    badge: 'Brand',
    tagline: 'Centered Indigo & Mint refractive glass with sweeping light sheen.',
    theme: {
      mode: 'preset',
      presetId: 'prism-indigo',
      primary: '#818CF8',
      accent: '#34D399',
      surface: '#161B22',
      bannerBg: '#0D1117',
    },
    design: {
      templateId: 'prism-indigo',
      fontId: 'modern-sans',
      radius: 'rounded',
      texture: 'orbs',
      surfaceMode: 'dark',
      headerAlign: 'center',
      borderStyle: 'gradient',
      animated: true,
      bannerMedia: 'animated-svg',
      customBannerGifUrl: '',
    },
  },
  {
    id: 'terminal-hacker',
    name: 'Terminal Hacker',
    badge: 'Animated CLI',
    tagline: 'macOS shell header, blinking block cursor, matrix green & CRT scanlines.',
    theme: {
      mode: 'preset',
      presetId: 'emerald-matrix',
      primary: '#22C55E',
      accent: '#A3E635',
      surface: '#0A120E',
      bannerBg: '#050907',
    },
    design: {
      templateId: 'terminal-hacker',
      fontId: 'developer-mono',
      radius: 'sharp',
      texture: 'scanlines',
      surfaceMode: 'dark',
      headerAlign: 'left',
      borderStyle: 'subtle',
      animated: true,
      bannerMedia: 'animated-svg',
      customBannerGifUrl: '',
    },
  },
  {
    id: 'cyberpunk-neon',
    name: 'Cyberpunk Neon',
    badge: 'HUD',
    tagline: 'Laser HUD corner brackets, electric magenta & cyan over a cyber grid.',
    theme: {
      mode: 'preset',
      presetId: 'sunset-rose',
      primary: '#F472B6',
      accent: '#22D3EE',
      surface: '#141024',
      bannerBg: '#090712',
    },
    design: {
      templateId: 'cyberpunk-neon',
      fontId: 'technical-grotesk',
      radius: 'sharp',
      texture: 'grid',
      surfaceMode: 'dark',
      headerAlign: 'center',
      borderStyle: 'gradient',
      animated: true,
      bannerMedia: 'animated-svg',
      customBannerGifUrl: '',
    },
  },
  {
    id: 'bento-studio',
    name: 'Bento Studio',
    badge: 'Modern',
    tagline: 'Pill-rounded violet & coral tiles with floating ambient light orbs.',
    theme: {
      mode: 'preset',
      presetId: 'bento-studio',
      primary: '#A78BFA',
      accent: '#FB7185',
      surface: '#171522',
      bannerBg: '#0E0D15',
    },
    design: {
      templateId: 'bento-studio',
      fontId: 'humanist-ui',
      radius: 'pill',
      texture: 'orbs',
      surfaceMode: 'dark',
      headerAlign: 'center',
      borderStyle: 'subtle',
      animated: true,
      bannerMedia: 'animated-svg',
      customBannerGifUrl: '',
    },
  },
  {
    id: 'minimal-daylight',
    name: 'Minimal Daylight',
    badge: 'Light',
    tagline: 'Crisp studio white cards with indigo accents for daytime profiles.',
    theme: {
      mode: 'preset',
      presetId: 'minimal-light',
      primary: '#4F46E5',
      accent: '#10B981',
      surface: '#FFFFFF',
      bannerBg: '#F6F8FA',
    },
    design: {
      templateId: 'minimal-daylight',
      fontId: 'humanist-ui',
      radius: 'rounded',
      texture: 'dots',
      surfaceMode: 'light',
      headerAlign: 'left',
      borderStyle: 'subtle',
      animated: true,
      bannerMedia: 'animated-svg',
      customBannerGifUrl: '',
    },
  },
  {
    id: 'neo-brutalist',
    name: 'Neo-Brutalist',
    badge: 'Bold',
    tagline: 'High-contrast hard offset shadows, thick borders & punchy amber/coral.',
    theme: {
      mode: 'preset',
      presetId: 'amber-noir',
      primary: '#F59E0B',
      accent: '#F43F5E',
      surface: '#18181B',
      bannerBg: '#09090B',
    },
    design: {
      templateId: 'neo-brutalist',
      fontId: 'geometric-display',
      radius: 'sharp',
      texture: 'dots',
      surfaceMode: 'dark',
      headerAlign: 'left',
      borderStyle: 'brutalist',
      animated: true,
      bannerMedia: 'animated-svg',
      customBannerGifUrl: '',
    },
  },
  {
    id: 'cad-blueprint',
    name: 'CAD Blueprint',
    badge: 'Systems',
    tagline: 'Architectural engineering navy with drafting crosshairs & technical grid.',
    theme: {
      mode: 'preset',
      presetId: 'cad-blueprint',
      primary: '#60A5FA',
      accent: '#38BDF8',
      surface: '#0F2544',
      bannerBg: '#081529',
    },
    design: {
      templateId: 'cad-blueprint',
      fontId: 'developer-mono',
      radius: 'sharp',
      texture: 'grid',
      surfaceMode: 'dark',
      headerAlign: 'left',
      borderStyle: 'subtle',
      animated: true,
      bannerMedia: 'animated-svg',
      customBannerGifUrl: '',
    },
  },
  {
    id: 'editorial-serif',
    name: 'Editorial Serif',
    badge: 'Classic',
    tagline: 'Refined Georgia serif headings with warm gold & emerald accents.',
    theme: {
      mode: 'preset',
      presetId: 'editorial-serif',
      primary: '#FBBF24',
      accent: '#34D399',
      surface: '#1C1917',
      bannerBg: '#0C0A09',
    },
    design: {
      templateId: 'editorial-serif',
      fontId: 'editorial-serif',
      radius: 'rounded',
      texture: 'none',
      surfaceMode: 'dark',
      headerAlign: 'center',
      borderStyle: 'subtle',
      animated: true,
      bannerMedia: 'animated-svg',
      customBannerGifUrl: '',
    },
  },
  {
    id: 'aurora-daylight',
    name: 'Aurora Daylight',
    badge: 'Fresh',
    tagline: 'Soft sky-mint daylight surface with pill corners & floating prism shards.',
    theme: {
      mode: 'preset',
      presetId: 'aurora-mesh',
      primary: '#0284C7',
      accent: '#059669',
      surface: '#FFFFFF',
      bannerBg: '#F0F9FF',
    },
    design: {
      templateId: 'aurora-daylight',
      fontId: 'classic-book',
      radius: 'pill',
      texture: 'orbs',
      surfaceMode: 'light',
      headerAlign: 'center',
      borderStyle: 'gradient',
      animated: true,
      bannerMedia: 'animated-svg',
      customBannerGifUrl: '',
    },
  },
];

export const ROLE_OPTIONS = [
  'Full-Stack Software Engineer',
  'Frontend Developer & UI Designer',
  'Backend & Systems Engineer',
  'AI / Machine Learning Engineer',
  'Mobile App Developer',
  'DevOps & Cloud Engineer',
  'Computer Science Student',
  'Freelance Web Developer',
  'Open Source Maintainer',
  'Other',
] as const;

export const STATUS_OPTIONS = [
  'Open to Full-Time Roles',
  'Available for Freelance & Remote Work',
  'Open to Internships & Collaborations',
  'Building Cool Open Source Projects',
  'Currently Exploring AI & Web Systems',
  'Other',
] as const;

export const EDUCATION_OPTIONS = [
  'BSc in Computer Science & Engineering',
  'BS in Software Engineering',
  'MSc in Computer Science / AI',
  'Self-Taught Developer',
  'Coding Bootcamp Graduate',
  'Other',
] as const;

export const SKILL_GROUPS: Record<string, string[]> = {
  Languages: [
    'TypeScript',
    'JavaScript',
    'Python',
    'C#',
    'Java',
    'C++',
    'C',
    'Go',
    'Rust',
    'PHP',
    'SQL',
  ],
  Frontend: [
    'React',
    'Next.js',
    'Astro',
    'Tailwind CSS',
    'Vue.js',
    'HTML5',
    'CSS3',
    'Blazor',
    'Flutter',
  ],
  Backend: [
    'Node.js',
    'Express',
    'ASP.NET Core',
    '.NET',
    'Django',
    'FastAPI',
    'Spring Boot',
    'PostgreSQL',
    'MongoDB',
    'SQL Server',
    'WordPress',
  ],
  'AI & Tools': [
    'PyTorch',
    'TensorFlow',
    'OpenCV',
    'Scikit-learn',
    'Docker',
    'Git',
    'GitHub Actions',
    'Linux',
    'Figma',
    'AWS',
  ],
};

export interface ColorPreset {
  id: string;
  name: string;
  primary: string;
  accent: string;
  surface: string;
  bannerBg: string;
  surfaceMode?: SurfaceMode;
}

export const COLOR_PRESETS: ColorPreset[] = [
  {
    id: 'obsidian-cyan',
    name: 'Obsidian Cyan',
    primary: '#38BDF8',
    accent: '#2DD4BF',
    surface: '#0F172A',
    bannerBg: '#090D16',
    surfaceMode: 'dark',
  },
  {
    id: 'prism-indigo',
    name: 'Prism Indigo',
    primary: '#818CF8',
    accent: '#34D399',
    surface: '#161B22',
    bannerBg: '#0D1117',
    surfaceMode: 'dark',
  },
  {
    id: 'emerald-matrix',
    name: 'Emerald Matrix',
    primary: '#22C55E',
    accent: '#A3E635',
    surface: '#0A120E',
    bannerBg: '#050907',
    surfaceMode: 'dark',
  },
  {
    id: 'sunset-rose',
    name: 'Sunset Rose',
    primary: '#F472B6',
    accent: '#22D3EE',
    surface: '#141024',
    bannerBg: '#090712',
    surfaceMode: 'dark',
  },
  {
    id: 'minimal-light',
    name: 'Studio Daylight',
    primary: '#4F46E5',
    accent: '#10B981',
    surface: '#FFFFFF',
    bannerBg: '#F6F8FA',
    surfaceMode: 'light',
  },
  {
    id: 'amber-noir',
    name: 'Amber Noir',
    primary: '#F59E0B',
    accent: '#F43F5E',
    surface: '#18181B',
    bannerBg: '#09090B',
    surfaceMode: 'dark',
  },
];

export const SINGLE_ACCENTS = [
  { name: 'Cyan', hex: '#38BDF8' },
  { name: 'Indigo', hex: '#818CF8' },
  { name: 'Mint', hex: '#34D399' },
  { name: 'Violet', hex: '#A78BFA' },
  { name: 'Rose', hex: '#FB7185' },
  { name: 'Amber', hex: '#FBBF24' },
];

export const DEFAULT_PROFILE: ProfileData = {
  name: '',
  username: '',
  avatarUrl: '',
  rolePreset: 'Full-Stack Software Engineer',
  roleCustom: '',
  statusPreset: 'Open to Full-Time Roles',
  statusCustom: '',
  location: '',
  bio: '',
  educationPreset: 'BSc in Computer Science & Engineering',
  educationCustom: '',
  focusArea: '',
  email: '',
  portfolio: '',
  linkedin: '',
  twitter: '',
  skills: ['TypeScript', 'React', 'Node.js', 'Tailwind CSS', 'Git'],
  projects: [],
  journey: [],
  publicRepos: 0,
  followers: 0,
  totalStars: 0,
  theme: {
    mode: 'preset',
    presetId: 'obsidian-cyan',
    primary: '#38BDF8',
    accent: '#2DD4BF',
    surface: '#0F172A',
    bannerBg: '#090D16',
  },
  design: {
    templateId: 'signature-prism',
    fontId: 'modern-sans',
    radius: 'rounded',
    texture: 'orbs',
    surfaceMode: 'dark',
    headerAlign: 'left',
    borderStyle: 'gradient',
    animated: true,
    bannerMedia: 'animated-svg',
    customBannerGifUrl: '',
  },
  sections: {
    banner: true,
    quickFacts: true,
    about: true,
    stats: true,
    projects: true,
    techStack: true,
    journey: true,
  },
};

export function resolveDropdownValue(preset: string, custom: string): string {
  return preset === 'Other' ? custom.trim() : preset;
}
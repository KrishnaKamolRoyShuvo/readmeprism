import type {
  GitHubContributionStats,
  LanguageBreakdownItem,
} from './layoutTypes';

export interface ProjectItem {
  id: string;
  name: string;
  shortName?: string;
  description: string;
  url: string;
  demoUrl: string;
  stack: string;
  stars?: number;
  category?: string;
}

export interface JourneyItem {
  id: string;
  title: string;
  organization: string;
  period: string;
  detail: string;
}

export interface PublicationItem {
  id: string;
  kind: 'publication' | 'award';
  title: string;
  venue: string;
  year: string;
  url?: string;
}

export interface OpenSourceContributionItem {
  id: string;
  repo: string;
  title: string;
  kind: 'pr' | 'issue';
  state: 'merged' | 'open' | 'closed';
  url?: string;
  date?: string;
}

export interface CertificationItem {
  id: string;
  name: string;
  issuer: string;
  year: string;
  url?: string;
}

export interface ServiceProfile {
  headline: string;
  availability: string;
  offerings: string[];
  ctaLabel: string;
  ctaUrl: string;
}

export interface StatMetricItem {
  value: string;
  label: string;
}

export type ColorMode = 'preset' | 'single' | 'custom';

export type TemplateId =
  | 'krishna-template'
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
  | 'technical-grotesk'
  // 5 Modern Futuristic Fonts
  | 'cyber-orbit'
  | 'quantum-exo'
  | 'neo-chakra'
  | 'hyper-syne'
  | 'aero-rajdhani'
  // 6 Fancy & Expressive Fonts
  | 'luxury-cinzel'
  | 'royal-bodoni'
  | 'signature-script'
  | 'retro-arcade'
  | 'art-deco'
  | 'neon-righteous';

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

export interface LanguageStatItem {
  name: string;
  count: number;
  percent: number;
  bytes?: number;
  color?: string;
}

export type BlueprintSectionKey =
  | 'header'
  | 'socials'
  | 'about'
  | 'skills'
  | 'projects'
  | 'journey'
  | 'stats'
  | 'footer';

export type BlueprintLayoutKind =
  | 'markdown-shields'
  | 'svg-cards'
  | 'hybrid-editorial'
  | 'terminal-minimal';

export type BadgeColorMode =
  | 'monochrome-dark'
  | 'monochrome-light'
  | 'accent-uniform'
  | 'brand-colored';

export interface ClonedBlueprint {
  name: string;
  layoutKind: BlueprintLayoutKind;
  surfaceMode: SurfaceMode;
  alignment: HeaderAlign;
  sectionOrder: BlueprintSectionKey[];
  header: {
    style:
      | 'text-greeting'
      | 'svg-banner'
      | 'minimal-title'
      | 'terminal-box'
      | 'artistic-monochrome'
      | 'artistic-cyber';
    greetingPrefix: string;
    greetingEmoji: string;
    showSubtitle: boolean;
    showWaveDivider: boolean;
  };
  socials: {
    style:
      | 'shields-for-the-badge'
      | 'shields-flat-square'
      | 'svg-pills'
      | 'text-links'
      | 'none';
    placement: 'under-header' | 'bottom' | 'both';
    colorMode: BadgeColorMode;
  };
  headings: {
    style: 'emoji-markdown' | 'svg-bar' | 'clean-markdown' | 'terminal-comment';
    align: HeaderAlign;
    showDivider: boolean;
    emojis: {
      about: string;
      skills: string;
      projects: string;
      journey: string;
      stats: string;
      connect: string;
    };
  };
  about: {
    style:
      | 'bullet-highlights'
      | 'paragraph'
      | 'quote-card'
      | 'terminal-lines'
      | 'split-visual';
    useEmojiBullets: boolean;
    italicizeIntro: boolean;
  };
  skills: {
    style:
      | 'shields-categorized'
      | 'shields-inline'
      | 'shields-centered'
      | 'icon-tiles'
      | 'icon-grid'
      | 'minimal-pills';
    badgeStyle: 'for-the-badge' | 'flat-square' | 'flat' | 'plastic';
    colorMode: BadgeColorMode;
    showCategoryHeaders: boolean;
  };
  projects: {
    style: 'featured-table' | 'cards-2col' | 'markdown-table' | 'compact-list';
    showRepoBadges: boolean;
    maxProjects: number;
  };
  stats: {
    style:
      | 'classic-cards'
      | 'side-by-side-graph'
      | 'radar-and-bars'
      | 'kpi-grid'
      | 'compact-badges'
      | 'none';
    showStreak: boolean;
    showStatsCard: boolean;
    showTopLangs: boolean;
    showContributionGraph: boolean;
    showBottomCounters: boolean;
  };
  footer: {
    style: 'counter-badges' | 'wave-svg' | 'cyber-banner' | 'simple-text' | 'none';
  };
  palette: {
    canvasBg: string;
    cardBg: string;
    border: string;
    text: string;
    muted: string;
    primary: string;
    accent: string;
    badgeLabelBg: string;
  };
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
  cvUrl: string;
  linkedin: string;
  twitter: string;
  skills: string[];
  projects: ProjectItem[];
  journey: JourneyItem[];
  publications?: PublicationItem[];
  openSourceContributions?: OpenSourceContributionItem[];
  certifications?: CertificationItem[];
  services?: ServiceProfile;
  publicRepos: number;
  followers: number;
  totalStars: number;
  customStats: StatMetricItem[];
  languageStats?: LanguageStatItem[];
  languageBreakdown?: LanguageBreakdownItem[];
  contributions?: GitHubContributionStats | null;
  theme: ThemeConfig;
  design: DesignConfig;
  sections: SectionToggles;
  clonedBlueprint?: ClonedBlueprint | null;
}

export interface FontPreset {
  id: FontPresetId;
  name: string;
  tag: string;
  sans: string;
  mono: string;
}

export const FONT_PRESETS: FontPreset[] = [
  // Core Modern & Editorial (7)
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
    sans: "Georgia, 'Playfair Display', 'Times New Roman', serif",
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
    sans: "'Space Grotesk', 'Trebuchet MS', 'Avenir Next', 'Segoe UI', sans-serif",
    mono: "'SFMono-Regular', Consolas, monospace",
  },
  {
    id: 'technical-grotesk',
    name: 'Technical Grotesk',
    tag: 'Wide',
    sans: "Verdana, Geneva, Tahoma, sans-serif",
    mono: "'Courier New', Courier, monospace",
  },

  // 5 Modern Futuristic Fonts
  {
    id: 'cyber-orbit',
    name: 'Orbitron Cyber',
    tag: 'Futuristic',
    sans: "'Orbitron', 'Eurostile', 'Trebuchet MS', sans-serif",
    mono: "'Geist Mono', 'JetBrains Mono', Consolas, monospace",
  },
  {
    id: 'quantum-exo',
    name: 'Exo 2 Quantum',
    tag: 'Futuristic',
    sans: "'Exo 2', 'Avenir Next', 'Segoe UI', sans-serif",
    mono: "'JetBrains Mono', 'SFMono-Regular', Consolas, monospace",
  },
  {
    id: 'neo-chakra',
    name: 'Chakra Petch HUD',
    tag: 'Futuristic',
    sans: "'Chakra Petch', 'Bahnschrift', 'Segoe UI', sans-serif",
    mono: "'Geist Mono', Consolas, monospace",
  },
  {
    id: 'hyper-syne',
    name: 'Syne Hyper',
    tag: 'Futuristic',
    sans: "'Syne', 'Futura', 'Century Gothic', sans-serif",
    mono: "'JetBrains Mono', Consolas, monospace",
  },
  {
    id: 'aero-rajdhani',
    name: 'Rajdhani Aero',
    tag: 'Futuristic',
    sans: "'Rajdhani', 'DIN Alternate', 'Trebuchet MS', sans-serif",
    mono: "'SFMono-Regular', Consolas, monospace",
  },

  // 6 Fancy & Expressive Fonts
  {
    id: 'luxury-cinzel',
    name: 'Cinzel Luxury',
    tag: 'Fancy Serif',
    sans: "'Cinzel', 'Trajan Pro', Georgia, serif",
    mono: "'SFMono-Regular', Consolas, monospace",
  },
  {
    id: 'royal-bodoni',
    name: 'Playfair Royal',
    tag: 'Fancy Editorial',
    sans: "'Playfair Display', Didot, 'Bodoni MT', Georgia, serif",
    mono: "'SFMono-Regular', Consolas, monospace",
  },
  {
    id: 'signature-script',
    name: 'Pacifico Signature',
    tag: 'Fancy Script',
    sans: "'Pacifico', 'Brush Script MT', 'Segoe Script', cursive",
    mono: "'SFMono-Regular', Consolas, monospace",
  },
  {
    id: 'retro-arcade',
    name: 'Silkscreen Pixel',
    tag: 'Fancy Retro',
    sans: "'Silkscreen', 'Courier New', monospace",
    mono: "'Silkscreen', 'Courier New', monospace",
  },
  {
    id: 'art-deco',
    name: 'Poiret Art Deco',
    tag: 'Fancy Deco',
    sans: "'Poiret One', Futura, 'Century Gothic', sans-serif",
    mono: "'SFMono-Regular', Consolas, monospace",
  },
  {
    id: 'neon-righteous',
    name: 'Righteous Neon',
    tag: 'Fancy Display',
    sans: "'Righteous', 'Trebuchet MS', 'Arial Rounded MT Bold', sans-serif",
    mono: "'JetBrains Mono', Consolas, monospace",
  },
];
export interface TemplatePreset {
  id: TemplateId;
  name: string;
  badge: string;
  tagline: string;
  /** Default theme for this template */
  theme: ThemeConfig;
  /** Dedicated Night Mode color set */
  darkTheme: ThemeConfig;
  /** Dedicated Day Mode color set */
  lightTheme: ThemeConfig;
  design: DesignConfig;
}

export const TEMPLATE_PRESETS: TemplatePreset[] = [
  {
    id: 'krishna-template',
    name: "Krishna's Template",
    badge: 'Creator 1:1',
    tagline:
      'Seamless blended lofi banner, 4-card stats, section header bars, icon-tile stack & wavy footer.',
    theme: {
      mode: 'preset',
      presetId: 'obsidian-cyan',
      primary: '#38BDF8',
      accent: '#2DD4BF',
      surface: '#0F172A',
      bannerBg: '#090D16',
    },
    darkTheme: {
      mode: 'preset',
      presetId: 'obsidian-cyan',
      primary: '#38BDF8',
      accent: '#2DD4BF',
      surface: '#0F172A',
      bannerBg: '#090D16',
    },
    lightTheme: {
      mode: 'preset',
      presetId: 'krishna-daylight',
      primary: '#0284C7',
      accent: '#0D9488',
      surface: '#FFFFFF',
      bannerBg: '#F6F8FA',
    },
    design: {
      templateId: 'krishna-template',
      fontId: 'modern-sans',
      radius: 'rounded',
      texture: 'dots',
      surfaceMode: 'dark',
      headerAlign: 'left',
      borderStyle: 'gradient',
      animated: true,
      bannerMedia: 'animated-svg',
      customBannerGifUrl: '',
    },
  },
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
    darkTheme: {
      mode: 'preset',
      presetId: 'obsidian-cyan',
      primary: '#38BDF8',
      accent: '#2DD4BF',
      surface: '#0F172A',
      bannerBg: '#090D16',
    },
    lightTheme: {
      mode: 'preset',
      presetId: 'signature-prism-day',
      primary: '#0284C7',
      accent: '#0D9488',
      surface: '#FFFFFF',
      bannerBg: '#F0F9FF',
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
    darkTheme: {
      mode: 'preset',
      presetId: 'prism-indigo',
      primary: '#818CF8',
      accent: '#34D399',
      surface: '#161B22',
      bannerBg: '#0D1117',
    },
    lightTheme: {
      mode: 'preset',
      presetId: 'prism-indigo-day',
      primary: '#4F46E5',
      accent: '#10B981',
      surface: '#FFFFFF',
      bannerBg: '#EEF2FF',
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
    darkTheme: {
      mode: 'preset',
      presetId: 'emerald-matrix',
      primary: '#22C55E',
      accent: '#A3E635',
      surface: '#0A120E',
      bannerBg: '#050907',
    },
    lightTheme: {
      mode: 'preset',
      presetId: 'terminal-day',
      primary: '#15803D',
      accent: '#059669',
      surface: '#FFFFFF',
      bannerBg: '#F0FDF4',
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
    darkTheme: {
      mode: 'preset',
      presetId: 'sunset-rose',
      primary: '#F472B6',
      accent: '#22D3EE',
      surface: '#141024',
      bannerBg: '#090712',
    },
    lightTheme: {
      mode: 'preset',
      presetId: 'cyberpunk-day',
      primary: '#DB2777',
      accent: '#0891B2',
      surface: '#FFFFFF',
      bannerBg: '#FDF2F8',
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
    darkTheme: {
      mode: 'preset',
      presetId: 'bento-studio',
      primary: '#A78BFA',
      accent: '#FB7185',
      surface: '#171522',
      bannerBg: '#0E0D15',
    },
    lightTheme: {
      mode: 'preset',
      presetId: 'bento-studio-day',
      primary: '#7C3AED',
      accent: '#E11D48',
      surface: '#FFFFFF',
      bannerBg: '#F5F3FF',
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
    darkTheme: {
      mode: 'preset',
      presetId: 'minimal-dark',
      primary: '#818CF8',
      accent: '#34D399',
      surface: '#161B22',
      bannerBg: '#0D1117',
    },
    lightTheme: {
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
    darkTheme: {
      mode: 'preset',
      presetId: 'amber-noir',
      primary: '#F59E0B',
      accent: '#F43F5E',
      surface: '#18181B',
      bannerBg: '#09090B',
    },
    lightTheme: {
      mode: 'preset',
      presetId: 'brutalist-day',
      primary: '#D97706',
      accent: '#E11D48',
      surface: '#FFFFFF',
      bannerBg: '#FFFBEB',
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
    darkTheme: {
      mode: 'preset',
      presetId: 'cad-blueprint',
      primary: '#60A5FA',
      accent: '#38BDF8',
      surface: '#0F2544',
      bannerBg: '#081529',
    },
    lightTheme: {
      mode: 'preset',
      presetId: 'cad-blueprint-day',
      primary: '#1D4ED8',
      accent: '#0284C7',
      surface: '#FFFFFF',
      bannerBg: '#EFF6FF',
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
    darkTheme: {
      mode: 'preset',
      presetId: 'editorial-serif',
      primary: '#FBBF24',
      accent: '#34D399',
      surface: '#1C1917',
      bannerBg: '#0C0A09',
    },
    lightTheme: {
      mode: 'preset',
      presetId: 'editorial-serif-day',
      primary: '#B45309',
      accent: '#047857',
      surface: '#FFFFFF',
      bannerBg: '#FAF8F5',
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
    darkTheme: {
      mode: 'preset',
      presetId: 'aurora-night',
      primary: '#38BDF8',
      accent: '#34D399',
      surface: '#0F1F2E',
      bannerBg: '#08121B',
    },
    lightTheme: {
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

export function getTemplateThemeForMode(
  templateId: TemplateId,
  mode: SurfaceMode
): ThemeConfig {
  const tpl = TEMPLATE_PRESETS.find((t) => t.id === templateId) ?? TEMPLATE_PRESETS[0];
  return mode === 'light' ? { ...tpl.lightTheme } : { ...tpl.darkTheme };
}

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
    primary: '#0284C7',
    accent: '#0D9488',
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
  cvUrl: '',
  linkedin: '',
  twitter: '',
  skills: ['TypeScript', 'React', 'Node.js', 'Tailwind CSS', 'Git'],
  projects: [],
  journey: [],
  publications: [],
  openSourceContributions: [],
  certifications: [],
  publicRepos: 0,
  followers: 0,
  totalStars: 0,
  customStats: [],
  theme: {
    mode: 'preset',
    presetId: 'obsidian-cyan',
    primary: '#38BDF8',
    accent: '#2DD4BF',
    surface: '#0F172A',
    bannerBg: '#090D16',
  },
  design: {
    templateId: 'krishna-template',
    fontId: 'modern-sans',
    radius: 'rounded',
    texture: 'dots',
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

export const KRISHNA_SHOWCASE_PROFILE: ProfileData = {
  ...DEFAULT_PROFILE,
  name: 'Krishna Kamol Roy Shuvo',
  username: 'KrishnaKamolRoyShuvo',
  rolePreset: 'Other',
  roleCustom: 'Software Engineer · ASP.NET Core · MERN · ML Research',
  statusPreset: 'Open to Full-Time Roles',
  location: 'Dhaka, Bangladesh',
  educationPreset: 'Other',
  educationCustom: 'BSc CSE, IUBAT 2026',
  focusArea: '.NET & Node',
  bio: "Hi, I'm Krishna, a software engineer from Dhaka, Bangladesh. I build full-stack web apps with ASP.NET Core and the MERN stack, enjoying real-time features, maps and payments. I co-authored a paper published by Springer (ICACCP 2025) and built my thesis on Bangla Sign Language detection.",
  email: 'kk.roy.shuvo@gmail.com',
  linkedin: 'https://www.linkedin.com/in/krishna-kamol-royshuvo',
  portfolio: 'https://krishnakamolroyshuvo.github.io/Portfolio/',
  cvUrl: 'https://krishnakamolroyshuvo.github.io/Portfolio/Krishna_Kamol_Roy_Shuvo_CV.pdf',
  publicRepos: 21,
  followers: 18,
  totalStars: 14,
  languageBreakdown: [
    { name: 'C#', bytes: 412000, percent: 34.2, color: '#178600' },
    { name: 'TypeScript', bytes: 335000, percent: 27.8, color: '#3178C6' },
    { name: 'Python', bytes: 234000, percent: 19.4, color: '#3572A5' },
    { name: 'JavaScript', bytes: 134000, percent: 11.1, color: '#F1E05A' },
    { name: 'CSS', bytes: 90000, percent: 7.5, color: '#563D7C' },
  ],
  languageStats: [
    { name: 'C#', count: 7, percent: 34.2, bytes: 412000, color: '#178600' },
    { name: 'TypeScript', count: 5, percent: 27.8, bytes: 335000, color: '#3178C6' },
    { name: 'Python', count: 4, percent: 19.4, bytes: 234000, color: '#3572A5' },
    { name: 'JavaScript', count: 3, percent: 11.1, bytes: 134000, color: '#F1E05A' },
    { name: 'CSS', count: 2, percent: 7.5, bytes: 90000, color: '#563D7C' },
  ],
  contributions: {
    totalContributions: 368,
    totalCommits: 349,
    totalPRs: 12,
    totalIssues: 7,
    totalReposCreated: 5,
    restrictedCount: 0,
    currentStreak: 14,
    longestStreak: 29,
    recentDays: Array.from({ length: 30 }, (_, idx) => {
      const dt = new Date(Date.UTC(2026, 11, 19) - (29 - idx) * 86_400_000);
      const pattern = [0, 2, 3, 1, 4, 2, 0, 3, 5, 2, 1, 4, 3, 0, 2, 6, 3, 2, 4, 1, 3, 2, 5, 3, 2, 4, 1, 3, 2, 4];
      return { date: dt.toISOString().slice(0, 10), count: pattern[idx] ?? 1 };
    }),
    heatmapWeeks: Array.from({ length: 52 }, (_, week) =>
      Array.from({ length: 7 }, (_, day) => {
        if (week >= 50) return (week + day) % 3 === 0 ? 3 : 2;
        const seed = (week * 5 + day * 3) % 10;
        if (seed <= 3) return 0;
        if (seed <= 6) return 1;
        if (seed <= 8) return 2;
        return 3;
      })
    ),
  },
  customStats: [
    { value: '21', label: 'Public repositories' },
    { value: '30+', label: 'Client websites' },
    { value: '1', label: 'Springer paper' },
    { value: '6 mo', label: 'Industry internship' },
  ],
  skills: [
    'C',
    'C++',
    'C#',
    'Java',
    'JavaScript',
    'TypeScript',
    'Python',
    'SQL',
    'HTML5',
    'CSS3',
    'React',
    'Tailwind CSS',
    'Blazor',
    'ASP.NET Core',
    'Node.js',
    'Express',
    'WordPress',
    'SQL Server',
    'PostgreSQL',
    'MongoDB',
    'PyTorch',
    'OpenCV',
    'Git',
    'GitHub Actions',
    'Docker',
  ],
  projects: [
    {
      id: 'kr-1',
      name: 'MicroShift',
      category: 'FULL-STACK · ASP.NET CORE',
      description:
        'Full-stack part-time job marketplace featuring Stripe escrow, SignalR chat, Leaflet maps & EXIF verification.',
      url: 'https://github.com/KrishnaKamolRoyShuvo/MicroShift',
      demoUrl: 'https://microshift.onrender.com',
      stack: 'ASP.NET Core · SQL Server · SignalR',
    },
    {
      id: 'kr-2',
      name: 'Fake News Detection Benchmark',
      category: 'PUBLICATION · SPRINGER',
      description:
        'Evaluated machine learning, deep learning and transformer models including BERT, RoBERTa and DeBERTa across datasets.',
      url: 'https://doi.org/10.1007/978-3-032-13555-1_34',
      demoUrl: '',
      stack: 'NLP · Transformers · DeBERTa',
    },
    {
      id: 'kr-3',
      name: 'Bangla Sign Language Detection',
      category: 'UNDERGRADUATE THESIS',
      description:
        'Multimodal Vision Transformer & CNN-LSTM late-fusion pipeline with MediaPipe keypoints for isolated word recognition.',
      url: 'https://krishnakamolroyshuvo.github.io/Portfolio/#research',
      demoUrl: '',
      stack: 'ViT · CNN-LSTM · MediaPipe · PyTorch',
    },
    {
      id: 'kr-4',
      name: 'ReadmePrism',
      category: 'OPEN SOURCE · ASTRO + REACT',
      description:
        'Privacy-first GitHub Profile README & custom SVG generator with local CV parsing and zero visible watermarks.',
      url: 'https://github.com/KrishnaKamolRoyShuvo/readmeprism',
      demoUrl: 'https://krishnakamolroyshuvo.github.io/readmeprism/',
      stack: 'Astro · React · TypeScript · Tailwind CSS',
    },
  ],
  journey: [
    {
      id: 'kr-j1',
      title: 'Software Developer Intern',
      organization: 'FeroTech Ltd.',
      period: 'Dec 2025 – May 2026',
      detail:
        'Built a full-stack job marketplace with ASP.NET Core, Stripe escrow, SignalR, Leaflet and EXIF checks.',
    },
    {
      id: 'kr-j2',
      title: 'Freelance Web Designer & Developer',
      organization: 'Independent Studio',
      period: 'Oct 2024 – Dec 2025',
      detail:
        'Delivered 30+ responsive websites for clients in agency, logistics, medical and restaurant fields.',
    },
    {
      id: 'kr-j3',
      title: 'BSc in Computer Science & Engineering',
      organization: 'IUBAT',
      period: '2026',
      detail:
        'Focus on algorithms, databases, networks, software engineering and machine learning.',
    },
  ],
  publications: [
    {
      id: 'kr-pub-1',
      kind: 'publication',
      title: 'Fake News Detection Using Machine Learning and NLP',
      venue: 'Springer · ICACCP 2025',
      year: '2025',
      url: 'https://doi.org/10.1007/978-3-032-13555-1_34',
    },
    {
      id: 'kr-awd-1',
      kind: 'award',
      title: 'Bangla Sign Language Detection Thesis Distinction',
      venue: 'IUBAT CSE',
      year: '2026',
      url: 'https://krishnakamolroyshuvo.github.io/Portfolio/#research',
    },
  ],
  openSourceContributions: [],
  certifications: [
    {
      id: 'kr-cert-1',
      name: 'Microsoft Certified: Azure Fundamentals',
      issuer: 'Microsoft',
      year: '2025',
      url: '',
    },
    {
      id: 'kr-cert-2',
      name: 'Meta Back-End Developer',
      issuer: 'Meta · Coursera',
      year: '2024',
      url: '',
    },
  ],
  services: {
    headline: 'Available for Full-Stack & API Projects',
    availability: 'Open for Freelance & Full-Time',
    offerings: ['ASP.NET Core APIs', 'MERN Web Apps', 'Real-Time Dashboards', 'ML Integration'],
    ctaLabel: 'Book a Call',
    ctaUrl: 'https://www.linkedin.com/in/krishna-kamol-royshuvo',
  },
};

export function resolveDropdownValue(preset: string, custom: string): string {
  return preset === 'Other' ? custom.trim() : preset;
}
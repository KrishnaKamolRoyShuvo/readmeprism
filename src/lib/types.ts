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
  bannerStyle: 'prism-wave' | 'terminal-grid' | 'minimal-glass' | 'custom-gif';
  customBannerGifUrl: string;
  skills: string[];
  projects: ProjectItem[];
  journey: JourneyItem[];
  publicRepos: number;
  followers: number;
  totalStars: number;
  theme: ThemeConfig;
  sections: SectionToggles;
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
}

export const COLOR_PRESETS: ColorPreset[] = [
  {
    id: 'obsidian-cyan',
    name: 'Obsidian Cyan',
    primary: '#38BDF8',
    accent: '#2DD4BF',
    surface: '#0F172A',
    bannerBg: '#090D16',
  },
  {
    id: 'prism-indigo',
    name: 'Prism Indigo',
    primary: '#818CF8',
    accent: '#34D399',
    surface: '#161B22',
    bannerBg: '#0D1117',
  },
  {
    id: 'emerald-matrix',
    name: 'Emerald Matrix',
    primary: '#10B981',
    accent: '#A3E635',
    surface: '#0D1914',
    bannerBg: '#07110D',
  },
  {
    id: 'sunset-rose',
    name: 'Sunset Rose',
    primary: '#F472B6',
    accent: '#FB923C',
    surface: '#1A1118',
    bannerBg: '#100A0F',
  },
];

export const SINGLE_ACCENTS = [
  { name: 'Indigo', hex: '#818CF8' },
  { name: 'Cyan', hex: '#38BDF8' },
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
  bannerStyle: 'prism-wave',
  customBannerGifUrl: '',
  skills: ['TypeScript', 'React', 'Node.js', 'Tailwind CSS', 'Git'],
  projects: [],
  journey: [],
  publicRepos: 0,
  followers: 0,
  totalStars: 0,
  theme: {
    mode: 'preset',
    presetId: 'prism-indigo',
    primary: '#818CF8',
    accent: '#34D399',
    surface: '#161B22',
    bannerBg: '#0D1117',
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
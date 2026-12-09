import {
  DEFAULT_TYPOGRAPHY,
  type LayoutDocument,
  type StudioTemplateCategory,
  type StudioTemplateDefinition,
} from './layoutTypes';
import { deepClone } from './studioStore';
import { EXTRA_STUDIO_TEMPLATES } from './studioTemplatePack';

export interface TemplateCategoryInfo {
  id: StudioTemplateCategory;
  label: string;
  shortDesc: string;
}

export const TEMPLATE_CATEGORY_META: TemplateCategoryInfo[] = [
  {
    id: 'bento',
    label: 'Bento & Spatial',
    shortDesc: 'Asymmetric 60/40 and glassmorphic modular grids',
  },
  {
    id: 'terminal-ide',
    label: 'Terminal & IDE',
    shortDesc: 'CLI windows, neofetch specs, and git-log timelines',
  },
  {
    id: 'cyber-hud',
    label: 'Cyber & Sci-Fi HUD',
    shortDesc: 'HUD corners, neon traces, radar telemetry, and matrix motion',
  },
  {
    id: 'creative-pixel',
    label: 'Pixel & Creative',
    shortDesc: 'Retro arcade level bars, bold color pops, and starfield motion',
  },
  {
    id: 'editorial-brutalist',
    label: 'Editorial & Brutalist',
    shortDesc: 'Hard-shadow posters, crisp daylight contrast, and clean tables',
  },
  {
    id: 'data-telemetry',
    label: 'Data & Telemetry',
    shortDesc: 'Language radar, byte bars, 30-day curves, and 52-week heatmaps',
  },
  {
    id: 'minimal-luxury',
    label: 'Minimal & Luxury',
    shortDesc: 'Monochrome landscapes, monochrome badges, and calm spacing',
  },
  {
    id: 'role-flagship',
    label: 'Role Flagships',
    shortDesc: 'Tailored architectures for Full-Stack, AI/ML, DevOps, and Mobile',
  },
];

export const STUDIO_TEMPLATES: StudioTemplateDefinition[] = [
  /* ==========================================================================
     1. BENTO & SPATIAL — Obsidian Prism Bento (Default Flagship)
     ========================================================================== */
  {
    id: 'bento-obsidian-prism',
    name: 'Obsidian Prism Bento',
    tagline: 'Asymmetric 60/40 bento grid with glowing aurora orbs and live status beacon',
    category: 'bento',
    tags: ['bento', 'dark', 'animated', 'full-stack', 'modern'],
    animationLevel: 'vivid',
    density: 'balanced',
    featuredInCarousel: true,
    document: {
      id: 'doc-bento-obsidian-prism',
      name: 'Obsidian Prism Bento',
      templateId: 'bento-obsidian-prism',
      surfaceMode: 'dark',
      exportDualTheme: false,
      badgeColorMode: 'brand-colored',
      alignment: 'left',
      palette: {
        canvasBg: '#090D16',
        cardBg: '#111827',
        border: '#263147',
        text: '#F1F5F9',
        muted: '#94A3B8',
        primary: '#38BDF8',
        accent: '#2DD4BF',
        badgeLabelBg: '#1E293B',
      },
      typography: {
        ...DEFAULT_TYPOGRAPHY,
        fontId: 'modern-sans',
        cardRadius: 14,
        sectionGap: 16,
      },
      animation: {
        enabled: true,
        speed: 'normal',
        borderEffect: 'gradient-shimmer',
        textEffect: 'soft-reveal',
        backgroundEffect: 'aurora-orbs',
      },
      rows: [
        {
          id: 'bop-r1',
          layout: 'full',
          slots: [
            {
              id: 'bop-hero',
              type: 'hero',
              variant: 'bento-split',
              align: 'left',
              showHeading: false,
            },
          ],
        },
        {
          id: 'bop-r2',
          layout: 'full',
          slots: [
            {
              id: 'bop-socials',
              type: 'socials',
              variant: 'shields-for-the-badge',
              align: 'center',
              showHeading: false,
            },
          ],
        },
        {
          id: 'bop-r3',
          layout: '60-40',
          slots: [
            {
              id: 'bop-about',
              type: 'about',
              variant: 'editorial-card',
              title: 'About Me',
            },
            {
              id: 'bop-status',
              type: 'status',
              variant: 'beacon-card',
              title: 'Live Status',
            },
          ],
        },
        {
          id: 'bop-r4',
          layout: 'full',
          slots: [
            {
              id: 'bop-skills',
              type: 'skills',
              variant: 'icon-tiles',
              title: 'Core Stack',
              maxItems: 16,
            },
          ],
        },
        {
          id: 'bop-r5',
          layout: '50-50',
          slots: [
            {
              id: 'bop-stats',
              type: 'stats',
              variant: 'telemetry-card',
            },
            {
              id: 'bop-streak',
              type: 'streak',
              variant: 'ring-triple',
            },
          ],
        },
        {
          id: 'bop-r6',
          layout: 'full',
          slots: [
            {
              id: 'bop-projects',
              type: 'projects',
              variant: 'cards-grid',
              title: 'Featured Work',
              maxItems: 4,
            },
          ],
        },
        {
          id: 'bop-r7',
          layout: 'full',
          slots: [
            {
              id: 'bop-footer',
              type: 'media-banner',
              variant: 'wave-cta',
            },
          ],
        },
      ],
    },
  },

  /* ==========================================================================
     2. TERMINAL & IDE — Phosphor Shell Workstation
     ========================================================================== */
  {
    id: 'terminal-phosphor-shell',
    name: 'Phosphor Shell CLI',
    tagline: 'macOS terminal header, neofetch profile, git-log career history, and CRT scanlines',
    category: 'terminal-ide',
    tags: ['terminal', 'cli', 'mono', 'backend', 'devops', 'hacker'],
    animationLevel: 'vivid',
    density: 'portfolio',
    featuredInCarousel: true,
    document: {
      id: 'doc-terminal-phosphor-shell',
      name: 'Phosphor Shell CLI',
      templateId: 'terminal-phosphor-shell',
      surfaceMode: 'dark',
      exportDualTheme: false,
      badgeColorMode: 'accent-uniform',
      alignment: 'left',
      palette: {
        canvasBg: '#060A08',
        cardBg: '#0C1410',
        border: '#1F3A2C',
        text: '#DCFCE7',
        muted: '#86EFAC',
        primary: '#22C55E',
        accent: '#4ADE80',
        badgeLabelBg: '#09150E',
      },
      typography: {
        ...DEFAULT_TYPOGRAPHY,
        fontId: 'developer-mono',
        cardRadius: 8,
        letterSpacing: 0.2,
        sectionGap: 14,
      },
      animation: {
        enabled: true,
        speed: 'normal',
        borderEffect: 'marching-dashes',
        textEffect: 'typewriter',
        backgroundEffect: 'scanlines',
      },
      rows: [
        {
          id: 'tps-r1',
          layout: 'full',
          slots: [
            {
              id: 'tps-hero',
              type: 'hero',
              variant: 'terminal-window',
              align: 'left',
              showHeading: false,
            },
          ],
        },
        {
          id: 'tps-r2',
          layout: '60-40',
          slots: [
            {
              id: 'tps-about',
              type: 'about',
              variant: 'terminal-neofetch',
              title: 'neofetch',
            },
            {
              id: 'tps-langs',
              type: 'top-langs',
              variant: 'progress-bars',
              title: 'Language Bytes',
            },
          ],
        },
        {
          id: 'tps-r3',
          layout: 'full',
          slots: [
            {
              id: 'tps-skills',
              type: 'skills',
              variant: 'matrix-card',
              title: 'Installed Toolchain',
            },
          ],
        },
        {
          id: 'tps-r4',
          layout: 'full',
          slots: [
            {
              id: 'tps-journey',
              type: 'journey',
              variant: 'git-log',
              title: 'Career Log',
            },
          ],
        },
        {
          id: 'tps-r5',
          layout: 'full',
          slots: [
            {
              id: 'tps-graph',
              type: 'contrib-graph',
              variant: 'smooth-wave',
              title: '30-Day Commit Telemetry',
            },
          ],
        },
        {
          id: 'tps-r6',
          layout: 'full',
          slots: [
            {
              id: 'tps-socials',
              type: 'socials',
              variant: 'shields-flat-square',
              align: 'center',
              showHeading: false,
            },
          ],
        },
      ],
    },
  },

  /* ==========================================================================
     3. CYBER & SCI-FI HUD — Neon Telemetry Command
     ========================================================================== */
  {
    id: 'cyber-neon-telemetry',
    name: 'Neon Telemetry HUD',
    tagline: 'Scanning cyber header, HUD corner brackets, language radar, and neon trace frames',
    category: 'cyber-hud',
    tags: ['cyberpunk', 'hud', 'neon', 'radar', 'sci-fi', 'animated'],
    animationLevel: 'vivid',
    density: 'balanced',
    featuredInCarousel: true,
    document: {
      id: 'doc-cyber-neon-telemetry',
      name: 'Neon Telemetry HUD',
      templateId: 'cyber-neon-telemetry',
      surfaceMode: 'dark',
      exportDualTheme: false,
      badgeColorMode: 'accent-uniform',
      alignment: 'center',
      palette: {
        canvasBg: '#050814',
        cardBg: '#0B1120',
        border: '#1E293B',
        text: '#F8FAFC',
        muted: '#94A3B8',
        primary: '#06B6D4',
        accent: '#EC4899',
        badgeLabelBg: '#0F172A',
      },
      typography: {
        ...DEFAULT_TYPOGRAPHY,
        fontId: 'geometric-display',
        cardRadius: 6,
        letterSpacing: 0.35,
        sectionGap: 16,
      },
      animation: {
        enabled: true,
        speed: 'vivid',
        borderEffect: 'hud-corners',
        textEffect: 'glitch',
        backgroundEffect: 'drifting-grid',
      },
      rows: [
        {
          id: 'cnt-r1',
          layout: 'full',
          slots: [
            {
              id: 'cnt-hero',
              type: 'hero',
              variant: 'cyber-hud',
              align: 'center',
              showHeading: false,
            },
          ],
        },
        {
          id: 'cnt-r2',
          layout: '50-50',
          slots: [
            {
              id: 'cnt-radar',
              type: 'lang-radar',
              variant: 'polygon-glow',
              title: 'Language Radar',
            },
            {
              id: 'cnt-bars',
              type: 'top-langs',
              variant: 'progress-bars',
              title: 'Code Distribution',
            },
          ],
        },
        {
          id: 'cnt-r3',
          layout: 'full',
          slots: [
            {
              id: 'cnt-kpi',
              type: 'stats',
              variant: 'kpi-strip',
              title: 'Telemetry KPIs',
            },
          ],
        },
        {
          id: 'cnt-r4',
          layout: 'full',
          slots: [
            {
              id: 'cnt-skills',
              type: 'skills',
              variant: 'shields-centered',
              title: 'Tech Arsenal',
              align: 'center',
            },
          ],
        },
        {
          id: 'cnt-r5',
          layout: 'full',
          slots: [
            {
              id: 'cnt-socials',
              type: 'socials',
              variant: 'shields-for-the-badge',
              align: 'center',
              showHeading: false,
            },
          ],
        },
        {
          id: 'cnt-r6',
          layout: 'full',
          slots: [
            {
              id: 'cnt-footer',
              type: 'media-banner',
              variant: 'cyber-footer',
            },
          ],
        },
      ],
    },
  },

  /* ==========================================================================
     4. PIXEL & CREATIVE — Retro Arcade Starlight
     ========================================================================== */
  {
    id: 'pixel-arcade-starlight',
    name: 'Retro Arcade Starlight',
    tagline: 'XP level bar header, twinkling starfield motion, neon trace borders, and skill tiles',
    category: 'creative-pixel',
    tags: ['pixel', 'arcade', 'gaming', 'creative', 'starfield', 'purple'],
    animationLevel: 'vivid',
    density: 'balanced',
    featuredInCarousel: true,
    document: {
      id: 'doc-pixel-arcade-starlight',
      name: 'Retro Arcade Starlight',
      templateId: 'pixel-arcade-starlight',
      surfaceMode: 'dark',
      exportDualTheme: false,
      badgeColorMode: 'brand-colored',
      alignment: 'center',
      palette: {
        canvasBg: '#120C21',
        cardBg: '#1B1330',
        border: '#3B2B63',
        text: '#FAF5FF',
        muted: '#C4B5FD',
        primary: '#A855F7',
        accent: '#F59E0B',
        badgeLabelBg: '#1E1538',
      },
      typography: {
        ...DEFAULT_TYPOGRAPHY,
        fontId: 'developer-mono',
        cardRadius: 4,
        letterSpacing: 0.3,
        sectionGap: 16,
      },
      animation: {
        enabled: true,
        speed: 'normal',
        borderEffect: 'neon-trace',
        textEffect: 'shimmer',
        backgroundEffect: 'starfield',
      },
      rows: [
        {
          id: 'pas-r1',
          layout: 'full',
          slots: [
            {
              id: 'pas-hero',
              type: 'hero',
              variant: 'pixel-retro',
              align: 'center',
              showHeading: false,
            },
          ],
        },
        {
          id: 'pas-r2',
          layout: 'full',
          slots: [
            {
              id: 'pas-socials',
              type: 'socials',
              variant: 'shields-for-the-badge',
              align: 'center',
              showHeading: false,
            },
          ],
        },
        {
          id: 'pas-r3',
          layout: '40-60',
          slots: [
            {
              id: 'pas-status',
              type: 'status',
              variant: 'beacon-card',
              title: 'Current Quest',
            },
            {
              id: 'pas-about',
              type: 'about',
              variant: 'editorial-card',
              title: 'Player Bio',
            },
          ],
        },
        {
          id: 'pas-r4',
          layout: 'full',
          slots: [
            {
              id: 'pas-skills',
              type: 'skills',
              variant: 'icon-tiles',
              title: 'Inventory & Power-Ups',
              maxItems: 16,
            },
          ],
        },
        {
          id: 'pas-r5',
          layout: 'full',
          slots: [
            {
              id: 'pas-projects',
              type: 'projects',
              variant: 'cards-grid',
              title: 'Completed Builds',
              maxItems: 4,
            },
          ],
        },
        {
          id: 'pas-r6',
          layout: '50-50',
          slots: [
            {
              id: 'pas-streak',
              type: 'streak',
              variant: 'ring-triple',
            },
            {
              id: 'pas-stats',
              type: 'stats',
              variant: 'telemetry-card',
            },
          ],
        },
      ],
    },
  },

  /* ==========================================================================
     5. EDITORIAL & BRUTALIST — Swiss Daylight Brutalist
     ========================================================================== */
  {
    id: 'editorial-swiss-brutalist',
    name: 'Swiss Daylight Poster',
    tagline: 'High-contrast daylight neo-brutalist poster with structured project specs and serif elegance',
    category: 'editorial-brutalist',
    tags: ['light', 'brutalist', 'editorial', 'clean', 'recruiter', 'daylight'],
    animationLevel: 'subtle',
    density: 'balanced',
    featuredInCarousel: true,
    document: {
      id: 'doc-editorial-swiss-brutalist',
      name: 'Swiss Daylight Poster',
      templateId: 'editorial-swiss-brutalist',
      surfaceMode: 'light',
      exportDualTheme: true,
      badgeColorMode: 'monochrome-dark',
      alignment: 'left',
      palette: {
        canvasBg: '#FAFAF8',
        cardBg: '#FFFFFF',
        border: '#18181B',
        text: '#09090B',
        muted: '#52525B',
        primary: '#EA580C',
        accent: '#FACC15',
        badgeLabelBg: '#18181B',
      },
      typography: {
        ...DEFAULT_TYPOGRAPHY,
        fontId: 'technical-grotesk',
        cardRadius: 2,
        sectionGap: 18,
      },
      animation: {
        enabled: true,
        speed: 'calm',
        borderEffect: 'none',
        textEffect: 'soft-reveal',
        backgroundEffect: 'none',
      },
      rows: [
        {
          id: 'esb-r1',
          layout: 'full',
          slots: [
            {
              id: 'esb-hero',
              type: 'hero',
              variant: 'brutalist-poster',
              align: 'left',
              showHeading: false,
            },
          ],
        },
        {
          id: 'esb-r2',
          layout: 'full',
          slots: [
            {
              id: 'esb-socials',
              type: 'socials',
              variant: 'shields-flat-square',
              align: 'left',
              showHeading: false,
            },
          ],
        },
        {
          id: 'esb-r3',
          layout: 'full',
          slots: [
            {
              id: 'esb-about',
              type: 'about',
              variant: 'editorial-card',
              title: 'Profile Brief',
            },
          ],
        },
        {
          id: 'esb-r4',
          layout: 'full',
          slots: [
            {
              id: 'esb-projects',
              type: 'projects',
              variant: 'spotlight-table',
              title: 'Selected Projects',
              maxItems: 4,
            },
          ],
        },
        {
          id: 'esb-r5',
          layout: '60-40',
          slots: [
            {
              id: 'esb-journey',
              type: 'journey',
              variant: 'timeline-card',
              title: 'Experience & Education',
            },
            {
              id: 'esb-skills',
              type: 'skills',
              variant: 'minimal-pills',
              title: 'Capabilities',
            },
          ],
        },
        {
          id: 'esb-r6',
          layout: 'full',
          slots: [
            {
              id: 'esb-quote',
              type: 'media-banner',
              variant: 'quote-card',
            },
          ],
        },
      ],
    },
  },

  /* ==========================================================================
     6. DATA & TELEMETRY — GraphQL Analytics Console
     ========================================================================== */
  {
    id: 'telemetry-analytics-console',
    name: 'GraphQL Analytics Console',
    tagline: 'Data-first dashboard featuring 52-week heatmap, 30-day commit curve, radar, and byte bars',
    category: 'data-telemetry',
    tags: ['analytics', 'dashboard', 'heatmap', 'stats', 'data', 'graphql'],
    animationLevel: 'vivid',
    density: 'portfolio',
    featuredInCarousel: true,
    document: {
      id: 'doc-telemetry-analytics-console',
      name: 'GraphQL Analytics Console',
      templateId: 'telemetry-analytics-console',
      surfaceMode: 'dark',
      exportDualTheme: false,
      badgeColorMode: 'accent-uniform',
      alignment: 'left',
      palette: {
        canvasBg: '#0B101B',
        cardBg: '#121A2B',
        border: '#253352',
        text: '#E2E8F0',
        muted: '#94A3B8',
        primary: '#6366F1',
        accent: '#10B981',
        badgeLabelBg: '#1E293B',
      },
      typography: {
        ...DEFAULT_TYPOGRAPHY,
        fontId: 'humanist-ui',
        cardRadius: 12,
        sectionGap: 14,
      },
      animation: {
        enabled: true,
        speed: 'normal',
        borderEffect: 'pulse-glow',
        textEffect: 'gradient-flow',
        backgroundEffect: 'floating-particles',
      },
      rows: [
        {
          id: 'tac-r1',
          layout: 'full',
          slots: [
            {
              id: 'tac-hero',
              type: 'hero',
              variant: 'aurora-wave',
              align: 'left',
              showHeading: false,
            },
          ],
        },
        {
          id: 'tac-r2',
          layout: 'full',
          slots: [
            {
              id: 'tac-kpi',
              type: 'stats',
              variant: 'kpi-strip',
              title: 'Headline Metrics',
            },
          ],
        },
        {
          id: 'tac-r3',
          layout: 'full',
          slots: [
            {
              id: 'tac-heatmap',
              type: 'contrib-heatmap',
              variant: 'calendar-grid',
              title: '52-Week Contribution Calendar',
            },
          ],
        },
        {
          id: 'tac-r4',
          layout: '50-50',
          slots: [
            {
              id: 'tac-radar',
              type: 'lang-radar',
              variant: 'polygon-glow',
              title: 'Language Radar',
            },
            {
              id: 'tac-bars',
              type: 'top-langs',
              variant: 'progress-bars',
              title: 'Byte-Weighted Languages',
            },
          ],
        },
        {
          id: 'tac-r5',
          layout: '60-40',
          slots: [
            {
              id: 'tac-graph',
              type: 'contrib-graph',
              variant: 'smooth-wave',
              title: '30-Day Activity Curve',
            },
            {
              id: 'tac-streak',
              type: 'streak',
              variant: 'ring-triple',
            },
          ],
        },
        {
          id: 'tac-r6',
          layout: 'full',
          slots: [
            {
              id: 'tac-projects',
              type: 'projects',
              variant: 'compact-list',
              title: 'Key Repositories',
              maxItems: 4,
            },
          ],
        },
      ],
    },
  },

  /* ==========================================================================
     7. MINIMAL & LUXURY — Monochrome Ink Horizon
     ========================================================================== */
  {
    id: 'minimal-monochrome-ink',
    name: 'Monochrome Ink Horizon',
    tagline: 'Artistic grayscale mountain banner, monochrome dark badges, and serene Zen balance',
    category: 'minimal-luxury',
    tags: ['monochrome', 'minimal', 'luxury', 'clean', 'grayscale', 'zen'],
    animationLevel: 'subtle',
    density: 'compact',
    featuredInCarousel: true,
    document: {
      id: 'doc-minimal-monochrome-ink',
      name: 'Monochrome Ink Horizon',
      templateId: 'minimal-monochrome-ink',
      surfaceMode: 'dark',
      exportDualTheme: true,
      badgeColorMode: 'monochrome-dark',
      alignment: 'center',
      palette: {
        canvasBg: '#0A0B0E',
        cardBg: '#12141A',
        border: '#272B36',
        text: '#F3F4F6',
        muted: '#9CA3AF',
        primary: '#E5E7EB',
        accent: '#9CA3AF',
        badgeLabelBg: '#111317',
      },
      typography: {
        ...DEFAULT_TYPOGRAPHY,
        fontId: 'editorial-serif',
        lineHeight: 1.65,
        letterSpacing: 0.25,
        cardRadius: 12,
        sectionGap: 18,
      },
      animation: {
        enabled: true,
        speed: 'calm',
        borderEffect: 'none',
        textEffect: 'soft-reveal',
        backgroundEffect: 'none',
      },
      rows: [
        {
          id: 'mmi-r1',
          layout: 'full',
          slots: [
            {
              id: 'mmi-hero',
              type: 'hero',
              variant: 'monochrome-landscape',
              align: 'center',
              showHeading: false,
            },
          ],
        },
        {
          id: 'mmi-r2',
          layout: 'full',
          slots: [
            {
              id: 'mmi-socials',
              type: 'socials',
              variant: 'shields-for-the-badge',
              align: 'center',
              showHeading: false,
            },
          ],
        },
        {
          id: 'mmi-r3',
          layout: 'full',
          slots: [
            {
              id: 'mmi-about',
              type: 'about',
              variant: 'quote-minimal',
              title: 'About',
            },
          ],
        },
        {
          id: 'mmi-r4',
          layout: 'full',
          slots: [
            {
              id: 'mmi-skills',
              type: 'skills',
              variant: 'icon-tiles',
              title: 'Technologies',
              maxItems: 14,
            },
          ],
        },
        {
          id: 'mmi-r5',
          layout: '50-50',
          slots: [
            {
              id: 'mmi-stats',
              type: 'stats',
              variant: 'telemetry-card',
            },
            {
              id: 'mmi-streak',
              type: 'streak',
              variant: 'ring-triple',
            },
          ],
        },
        {
          id: 'mmi-r6',
          layout: 'full',
          slots: [
            {
              id: 'mmi-graph',
              type: 'contrib-graph',
              variant: 'smooth-wave',
              title: 'Contribution Activity',
            },
          ],
        },
      ],
    },
  },

  /* ==========================================================================
     8. ROLE FLAGSHIP — AI & Systems Architect Portfolio
     ========================================================================== */
  {
    id: 'flagship-ai-systems',
    name: 'AI & Systems Architect',
    tagline: 'Executive editorial header, research-ready project showcase, timeline, and radar analytics',
    category: 'role-flagship',
    tags: ['ai', 'ml', 'research', 'architect', 'recruiter', 'career'],
    animationLevel: 'subtle',
    density: 'portfolio',
    featuredInCarousel: true,
    document: {
      id: 'doc-flagship-ai-systems',
      name: 'AI & Systems Architect',
      templateId: 'flagship-ai-systems',
      surfaceMode: 'dark',
      exportDualTheme: true,
      badgeColorMode: 'brand-colored',
      alignment: 'center',
      palette: {
        canvasBg: '#0C0F1A',
        cardBg: '#14192B',
        border: '#2B3454',
        text: '#F8FAFC',
        muted: '#A5B4FC',
        primary: '#818CF8',
        accent: '#34D399',
        badgeLabelBg: '#1E243B',
      },
      typography: {
        ...DEFAULT_TYPOGRAPHY,
        fontId: 'editorial-serif',
        cardRadius: 16,
        sectionGap: 18,
      },
      animation: {
        enabled: true,
        speed: 'calm',
        borderEffect: 'gradient-shimmer',
        textEffect: 'soft-reveal',
        backgroundEffect: 'aurora-orbs',
      },
      rows: [
        {
          id: 'fas-r1',
          layout: 'full',
          slots: [
            {
              id: 'fas-hero',
              type: 'hero',
              variant: 'minimal-editorial',
              align: 'center',
              showHeading: false,
            },
          ],
        },
        {
          id: 'fas-r2',
          layout: 'full',
          slots: [
            {
              id: 'fas-socials',
              type: 'socials',
              variant: 'minimal-links',
              align: 'center',
              showHeading: false,
            },
          ],
        },
        {
          id: 'fas-r3',
          layout: '60-40',
          slots: [
            {
              id: 'fas-about',
              type: 'about',
              variant: 'editorial-card',
              title: 'Research & Engineering',
            },
            {
              id: 'fas-radar',
              type: 'lang-radar',
              variant: 'polygon-glow',
              title: 'Core Languages',
            },
          ],
        },
        {
          id: 'fas-r4',
          layout: 'full',
          slots: [
            {
              id: 'fas-projects',
              type: 'projects',
              variant: 'cards-grid',
              title: 'Publications & Systems',
              maxItems: 4,
            },
          ],
        },
        {
          id: 'fas-r5',
          layout: '60-40',
          slots: [
            {
              id: 'fas-journey',
              type: 'journey',
              variant: 'timeline-card',
              title: 'Experience & Education',
            },
            {
              id: 'fas-status',
              type: 'status',
              variant: 'beacon-card',
              title: 'Current Focus',
            },
          ],
        },
        {
          id: 'fas-r6',
          layout: 'full',
          slots: [
            {
              id: 'fas-skills',
              type: 'skills',
              variant: 'matrix-card',
              title: 'Technical Stack',
            },
          ],
        },
        {
          id: 'fas-r7',
          layout: 'full',
          slots: [
            {
              id: 'fas-footer',
              type: 'media-banner',
              variant: 'wave-cta',
            },
          ],
        },
      ],
    },
  },
  ...EXTRA_STUDIO_TEMPLATES,
];

export function getStudioTemplateById(id?: string | null): StudioTemplateDefinition {
  if (id) {
    const hit = STUDIO_TEMPLATES.find((t) => t.id === id);
    if (hit) return hit;
  }
  return STUDIO_TEMPLATES[0];
}

export function cloneTemplateDocument(templateId?: string | null): LayoutDocument {
  const tpl = getStudioTemplateById(templateId);
  return deepClone(tpl.document);
}

export function getCarouselTemplates(): StudioTemplateDefinition[] {
  return STUDIO_TEMPLATES.filter((t) => t.featuredInCarousel);
}

export function filterStudioTemplates(options: {
  category?: StudioTemplateCategory | 'all';
  animationLevel?: 'all' | 'vivid' | 'subtle' | 'static';
  density?: 'all' | 'compact' | 'balanced' | 'portfolio';
  query?: string;
}): StudioTemplateDefinition[] {
  const q = (options.query || '').trim().toLowerCase();
  return STUDIO_TEMPLATES.filter((tpl) => {
    if (options.category && options.category !== 'all' && tpl.category !== options.category) {
      return false;
    }
    if (
      options.animationLevel &&
      options.animationLevel !== 'all' &&
      tpl.animationLevel !== options.animationLevel
    ) {
      return false;
    }
    if (options.density && options.density !== 'all' && tpl.density !== options.density) {
      return false;
    }
    if (q) {
      const hay = `${tpl.name} ${tpl.tagline} ${tpl.category} ${tpl.tags.join(' ')}`.toLowerCase();
      return hay.includes(q);
    }
    return true;
  });
}
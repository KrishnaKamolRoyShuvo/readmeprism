import type {
  LayoutDocument,
  StudioTemplateCategory,
  StudioTemplateDefinition,
} from './layoutTypes';
import { deepClone } from './studioStore';
import { BENTO_AND_TERMINAL_TEMPLATES } from './templates/bentoAndTerminalPack';
import { CYBER_AND_PIXEL_TEMPLATES } from './templates/cyberAndPixelPack';
import { EDITORIAL_AND_DATA_TEMPLATES } from './templates/editorialAndDataPack';
import { LUXURY_ROLE_ARTIFACT_TEMPLATES } from './templates/luxuryRoleArtifactPack';

export interface TemplateCategoryInfo {
  id: StudioTemplateCategory;
  label: string;
  shortDesc: string;
}

export const TEMPLATE_CATEGORY_META: TemplateCategoryInfo[] = [
  {
    id: 'bento',
    label: 'Bento & Spatial',
    shortDesc: 'Asymmetric 60/40, liquid-glass, electric aurora, and modular spatial grids',
  },
  {
    id: 'terminal-ide',
    label: 'Terminal & IDE',
    shortDesc: 'macOS & Win95 CLI windows, neofetch specs, and git-log timelines',
  },
  {
    id: 'cyber-hud',
    label: 'Cyber & Sci-Fi HUD',
    shortDesc: 'Electric arcs, conic lasers, chamfered HUDs, and matrix motion',
  },
  {
    id: 'creative-pixel',
    label: 'Pixel & Creative',
    shortDesc: 'Arcade bezels, gooey metaballs, holo prisms, and risograph zines',
  },
  {
    id: 'editorial-brutalist',
    label: 'Editorial & Brutalist',
    shortDesc: 'Hard-shadow posters, double hairlines, and crisp daylight typography',
  },
  {
    id: 'data-telemetry',
    label: 'Data & Telemetry',
    shortDesc: 'Language radar, byte bars, 30-day curves, and 52-week heatmaps',
  },
  {
    id: 'minimal-luxury',
    label: 'Minimal & Luxury',
    shortDesc: 'Monochrome landscapes, gilded tarot filigree, and liquid mercury glints',
  },
  {
    id: 'role-flagship',
    label: 'Role Flagships',
    shortDesc: 'Tailored architectures for AI/ML, Full-Stack, DevOps, Frontend, and Mobile',
  },
  {
    id: 'physical-artifacts',
    label: 'Physical Artifacts',
    shortDesc: 'Receipts, boarding passes, blueprints, vinyl sleeves, polaroids, and tarot frames',
  },
];

export const STUDIO_TEMPLATES: StudioTemplateDefinition[] = [
  ...BENTO_AND_TERMINAL_TEMPLATES,
  ...CYBER_AND_PIXEL_TEMPLATES,
  ...EDITORIAL_AND_DATA_TEMPLATES,
  ...LUXURY_ROLE_ARTIFACT_TEMPLATES,
];

const LEGACY_TEMPLATE_ALIASES: Record<string, string> = {
  'aurora-developer': 'bento-electric-aurora',
  'bento-frosted-daylight': 'bento-solar-editorial',
  'bento-amethyst-spatial': 'bento-liquid-glass',
  'terminal-dracula-zsh': 'terminal-macos-sequoia',
  'terminal-solarized-paper': 'terminal-win95-command',
  'cyber-neon-telemetry': 'cyber-electric-arc',
  'cyber-orbitron-deck': 'cyber-conic-laser',
  'pixel-arcade-starlight': 'pixel-arcade-bezel',
  'pixel-mint-cartridge': 'pixel-gameboy-mint',
  'swiss-brutalist-poster': 'editorial-swiss-brutalist',
  'editorial-swiss-daylight': 'editorial-swiss-brutalist',
  'data-analytics-deck': 'data-analytics-console',
  'minimal-monochrome-landscape': 'minimal-monochrome-ink',
  'minimal-cinzel-gold': 'minimal-tarot-gold',
  'role-ai-ml-engineer': 'role-ai-systems',
};

export function getStudioTemplateById(id?: string | null): StudioTemplateDefinition {
  if (id) {
    const resolvedId = LEGACY_TEMPLATE_ALIASES[id] ?? id;
    const hit = STUDIO_TEMPLATES.find((t) => t.id === resolvedId);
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
      const hay = `${tpl.name} ${tpl.tagline} ${tpl.category} ${tpl.document.cardChrome ?? ''} ${tpl.document.animation.borderEffect} ${tpl.tags.join(' ')}`.toLowerCase();
      return hay.includes(q);
    }
    return true;
  });
}

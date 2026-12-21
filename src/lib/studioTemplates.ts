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
  // Older v1 aliases
  'aurora-developer': 'bento-electric-aurora',
  'bento-frosted-daylight': 'bento-solar-editorial',
  'bento-amethyst-spatial': 'bento-liquid-glass',
  'terminal-dracula-zsh': 'terminal-macos-sequoia',
  'terminal-solarized-paper': 'terminal-win95-command',
  'cyber-neon-telemetry': 'cyber-space-invaders',
  'cyber-orbitron-deck': 'cyber-ai-prompt',
  'pixel-arcade-starlight': 'pixel-arcade-bezel',
  'pixel-mint-cartridge': 'pixel-gameboy-mint',
  'swiss-brutalist-poster': 'editorial-front-page',
  'editorial-swiss-daylight': 'editorial-front-page',
  'data-analytics-deck': 'data-stock-ticker',
  'minimal-monochrome-landscape': 'minimal-monochrome-ink',
  'minimal-cinzel-gold': 'minimal-streaming-noir',
  'role-ai-ml-engineer': 'cyber-ai-prompt',
  // Replaced pack IDs mapped to redesigned counterparts
  'bento-obsidian-prism': 'creator-midnight-signature',
  'bento-emerald-modular': 'bento-isometric-city',
  'bento-arctic-dual': 'bento-solar-orbits',
  'terminal-phosphor-shell': 'data-stock-ticker',
  'terminal-amber-crt': 'terminal-retro-tv',
  'terminal-tokyo-neovim': 'terminal-snake-matrix',
  'cyber-electric-arc': 'cyber-space-invaders',
  'cyber-conic-laser': 'cyber-ai-prompt',
  'cyber-matrix-sentinel': 'cyber-transit-metro',
  'cyber-plasma-nexus': 'cyber-stealth-radar',
  'cyber-ghost-stealth': 'cyber-stealth-radar',
  'pixel-synthwave-84': 'creative-code-pet',
  'creative-gooey-studio': 'creative-aquarium-reef',
  'creative-holo-prism': 'creative-holo-foil',
  'creative-riso-zine': 'creative-comic-issue',
  'editorial-swiss-brutalist': 'editorial-front-page',
  'editorial-monograph-serif': 'editorial-agency-ticker',
  'data-analytics-console': 'data-stock-ticker',
  'data-pulse-observatory': 'bento-solar-orbits',
  'data-sre-command': 'bento-isometric-city',
  'data-daylight-deck': 'cyber-transit-metro',
  'data-quant-amber': 'data-oscilloscope-quant',
  'data-velocity-violet': 'terminal-snake-matrix',
  'minimal-tarot-gold': 'artifact-tarot-arcana',
  'minimal-ivory-zen': 'minimal-streaming-noir',
  'minimal-alpine-mist': 'minimal-monochrome-ink',
  'minimal-silver-vinyl': 'minimal-case-study',
  'role-ai-systems': 'cyber-ai-prompt',
  'role-fullstack-architect': 'role-fullstack-creator',
  'role-devops-sre': 'terminal-nordic-tmux',
  'role-design-engineer': 'minimal-case-study',
  'role-mobile-craft': 'role-indie-rpg',
  'role-distributed-backend': 'data-stock-ticker',
  'artifact-paper-receipt': 'artifact-cassette-mixtape',
  'artifact-boarding-pass': 'artifact-tarot-arcana',
  'artifact-blueprint-draft': 'artifact-cassette-mixtape',
  'artifact-vinyl-record': 'artifact-vinyl-lp',
  // Wave 3B removed/replaced IDs mapped cleanly to kept equivalents
  'terminal-ascii-wordmark': 'data-stock-ticker',
  'cyber-neon-skyline': 'cyber-ai-prompt',
  'cyber-oscilloscope-ops': 'cyber-stealth-radar',
  'data-isometric-skyline': 'bento-isometric-city',
  'data-constellation-lab': 'bento-solar-orbits',
  'data-metro-telemetry': 'cyber-transit-metro',
  'data-snake-velocity': 'terminal-snake-matrix',
  'minimal-cinema-gold': 'minimal-streaming-noir',
  'minimal-alpine-topo': 'minimal-monochrome-ink',
  'minimal-art-deco': 'minimal-case-study',
  'role-ai-constellation': 'cyber-ai-prompt',
  'role-devops-htop': 'terminal-nordic-tmux',
  'role-design-streaming': 'minimal-streaming-noir',
  'role-quant-systems': 'data-stock-ticker',
  'artifact-boarding-flight': 'artifact-tarot-arcana',
  'artifact-blueprint-cad': 'artifact-cassette-mixtape',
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
      const widgetVariants = tpl.document.rows
        .flatMap((r) => r.slots)
        .map((w) => `${w.type} ${w.variant ?? ''}`)
        .join(' ');
      const hay = `${tpl.name} ${tpl.tagline} ${tpl.category} ${tpl.document.cardChrome ?? ''} ${tpl.document.animation.borderEffect} ${widgetVariants} ${tpl.tags.join(' ')}`.toLowerCase();
      return hay.includes(q);
    }
    return true;
  });
}

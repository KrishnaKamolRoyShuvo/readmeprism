import { memo, useEffect, useMemo, useState, type SyntheticEvent } from 'react';

import {
  STUDIO_TEMPLATES,
  TEMPLATE_CATEGORY_META,
  cloneTemplateDocument,
  filterStudioTemplates,
} from '../lib/studioTemplates';
import type {
  StudioTemplateCategory,
  StudioTemplateDefinition,
} from '../lib/layoutTypes';
import { compileLayoutDocument } from '../lib/layoutCompiler';
import {
  hasUserImportedData,
  loadStudioState,
  resolveStudioProfile,
  studioUrl,
  updateStudioState,
  type StudioSessionState,
} from '../lib/studioStore';
import { fetchGitHubProfile } from '../lib/github';
import LayoutCanvasPreview from './LayoutCanvasPreview';

type BentoCardVariant = 'featured-split' | 'compact-top-meta' | 'visual-top-tile';

interface GalleryCardProps {
  template: StudioTemplateDefinition;
  profile: ReturnType<typeof resolveStudioProfile>;
  variant: BentoCardVariant;
  spanClass?: string;
  onOpenPreview: (template: StudioTemplateDefinition) => void;
  onOpenCustomize: (template: StudioTemplateDefinition) => void;
}

interface BentoBlockItem {
  template: StudioTemplateDefinition;
  variant: BentoCardVariant;
  spanClass?: string;
}

interface BentoBlock {
  key: string;
  gridClass: string;
  items: BentoBlockItem[];
}

function buildBentoBlocks(templates: StudioTemplateDefinition[]): BentoBlock[] {
  const blocks: BentoBlock[] = [];
  let i = 0;

  while (i < templates.length) {
    const remaining = templates.length - i;

    if (remaining >= 10) {
      // Module A (6 cards: 2+1+1 / 1+1+2 mirrored)
      const a = templates.slice(i, i + 6);
      blocks.push({
        key: `bento-a-${i}`,
        gridClass: 'grid grid-cols-1 md:grid-cols-4 gap-3.5',
        items: [
          { template: a[0], variant: 'featured-split', spanClass: 'md:col-span-2' },
          { template: a[1], variant: 'compact-top-meta', spanClass: 'md:col-span-1' },
          { template: a[2], variant: 'compact-top-meta', spanClass: 'md:col-span-1' },
          { template: a[3], variant: 'compact-top-meta', spanClass: 'md:col-span-1' },
          { template: a[4], variant: 'compact-top-meta', spanClass: 'md:col-span-1' },
          { template: a[5], variant: 'featured-split', spanClass: 'md:col-span-2' },
        ],
      });
      // Module B (4 cards: 4-col visual-top strip)
      const b = templates.slice(i + 6, i + 10);
      blocks.push({
        key: `bento-b-${i + 6}`,
        gridClass: 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5',
        items: b.map((tpl) => ({ template: tpl, variant: 'visual-top-tile' })),
      });
      i += 10;
      continue;
    }

    if (remaining >= 7) {
      // Module A (6) + balanced Module B strip (1..3)
      const a = templates.slice(i, i + 6);
      blocks.push({
        key: `bento-a-${i}`,
        gridClass: 'grid grid-cols-1 md:grid-cols-4 gap-3.5',
        items: [
          { template: a[0], variant: 'featured-split', spanClass: 'md:col-span-2' },
          { template: a[1], variant: 'compact-top-meta', spanClass: 'md:col-span-1' },
          { template: a[2], variant: 'compact-top-meta', spanClass: 'md:col-span-1' },
          { template: a[3], variant: 'compact-top-meta', spanClass: 'md:col-span-1' },
          { template: a[4], variant: 'compact-top-meta', spanClass: 'md:col-span-1' },
          { template: a[5], variant: 'featured-split', spanClass: 'md:col-span-2' },
        ],
      });
      const tail = templates.slice(i + 6);
      const tailGrid =
        tail.length === 3
          ? 'grid grid-cols-1 md:grid-cols-3 gap-3.5'
          : tail.length === 2
            ? 'grid grid-cols-1 sm:grid-cols-2 gap-3.5'
            : 'grid grid-cols-1 gap-3.5';
      blocks.push({
        key: `bento-tail-${i + 6}`,
        gridClass: tailGrid,
        items: tail.map((tpl) => ({ template: tpl, variant: 'visual-top-tile' })),
      });
      break;
    }

    if (remaining === 6) {
      const a = templates.slice(i, i + 6);
      blocks.push({
        key: `bento-a-${i}`,
        gridClass: 'grid grid-cols-1 md:grid-cols-4 gap-3.5',
        items: [
          { template: a[0], variant: 'featured-split', spanClass: 'md:col-span-2' },
          { template: a[1], variant: 'compact-top-meta', spanClass: 'md:col-span-1' },
          { template: a[2], variant: 'compact-top-meta', spanClass: 'md:col-span-1' },
          { template: a[3], variant: 'compact-top-meta', spanClass: 'md:col-span-1' },
          { template: a[4], variant: 'compact-top-meta', spanClass: 'md:col-span-1' },
          { template: a[5], variant: 'featured-split', spanClass: 'md:col-span-2' },
        ],
      });
      break;
    }

    if (remaining === 5) {
      const a = templates.slice(i, i + 5);
      blocks.push({
        key: `bento-5-${i}`,
        gridClass: 'grid grid-cols-1 md:grid-cols-4 gap-3.5',
        items: [
          { template: a[0], variant: 'featured-split', spanClass: 'md:col-span-2' },
          { template: a[1], variant: 'compact-top-meta', spanClass: 'md:col-span-1' },
          { template: a[2], variant: 'compact-top-meta', spanClass: 'md:col-span-1' },
          { template: a[3], variant: 'featured-split', spanClass: 'md:col-span-2' },
          { template: a[4], variant: 'featured-split', spanClass: 'md:col-span-2' },
        ],
      });
      break;
    }

    if (remaining === 4) {
      const b = templates.slice(i, i + 4);
      blocks.push({
        key: `bento-b-${i}`,
        gridClass: 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5',
        items: b.map((tpl) => ({ template: tpl, variant: 'visual-top-tile' })),
      });
      break;
    }

    if (remaining === 3) {
      const a = templates.slice(i, i + 3);
      blocks.push({
        key: `bento-3-${i}`,
        gridClass: 'grid grid-cols-1 md:grid-cols-4 gap-3.5',
        items: [
          { template: a[0], variant: 'featured-split', spanClass: 'md:col-span-2' },
          { template: a[1], variant: 'compact-top-meta', spanClass: 'md:col-span-1' },
          { template: a[2], variant: 'compact-top-meta', spanClass: 'md:col-span-1' },
        ],
      });
      break;
    }

    if (remaining === 2) {
      const a = templates.slice(i, i + 2);
      blocks.push({
        key: `bento-2-${i}`,
        gridClass: 'grid grid-cols-1 md:grid-cols-2 gap-3.5',
        items: a.map((tpl) => ({ template: tpl, variant: 'featured-split' })),
      });
      break;
    }

    // remaining === 1
    blocks.push({
      key: `bento-1-${i}`,
      gridClass: 'grid grid-cols-1 gap-3.5',
      items: [{ template: templates[i], variant: 'featured-split' }],
    });
    break;
  }

  return blocks;
}

function CategoryGlyph({ category }: { category: StudioTemplateCategory }) {
  const common = 'w-4 h-4';
  switch (category) {
    case 'bento':
      return (
        <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" className={common}>
          <rect x="2.5" y="2.5" width="6.5" height="6.5" rx="1.5" />
          <rect x="11" y="2.5" width="6.5" height="10" rx="1.5" />
          <rect x="2.5" y="11" width="6.5" height="6.5" rx="1.5" />
          <rect x="11" y="14.5" width="6.5" height="3" rx="1" />
        </svg>
      );
    case 'terminal-ide':
      return (
        <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" className={common}>
          <rect x="2.5" y="3.5" width="15" height="13" rx="2" />
          <path d="M5.5 8l3 2.5-3 2.5M10.5 13h4" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'cyber-hud':
      return (
        <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" className={common}>
          <polygon points="10,2 17,6 17,14 10,18 3,14 3,6" />
          <circle cx="10" cy="10" r="2.5" />
        </svg>
      );
    case 'creative-pixel':
      return (
        <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" className={common}>
          <path d="M6 12h8M7 9v4M13 10.5h.01M14.5 9.5h.01" strokeLinecap="round" />
          <rect x="2.5" y="5.5" width="15" height="9" rx="3" />
        </svg>
      );
    case 'editorial-brutalist':
      return (
        <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" className={common}>
          <path d="M4 4.5h12M4 9h8M4 13.5h12M4 16.5h6" strokeLinecap="round" />
        </svg>
      );
    case 'data-telemetry':
      return (
        <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" className={common}>
          <path d="M3 14.5l4-4 3.5 2.5L17 5.5" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M13.5 5.5H17V9" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'minimal-luxury':
      return (
        <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" className={common}>
          <path d="M10 2.5l2.4 5.1 5.1 2.4-5.1 2.4L10 17.5l-2.4-5.1L2.5 10l5.1-2.4L10 2.5z" strokeLinejoin="round" />
        </svg>
      );
    case 'role-flagship':
      return (
        <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" className={common}>
          <circle cx="10" cy="6.5" r="3" />
          <path d="M4 16.5c0-3 2.7-5 6-5s6 2 6 5" strokeLinecap="round" />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" className={common}>
          <rect x="3.5" y="2.5" width="13" height="15" rx="2" />
          <path d="M7 7h6M7 10.5h6M7 14h3.5" strokeLinecap="round" />
        </svg>
      );
  }
}

function formatTokenTitle(token: string): string {
  return token
    .split('-')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

const TemplateGalleryCard = memo(function TemplateGalleryCard({
  template,
  profile,
  variant,
  spanClass = '',
  onOpenPreview,
  onOpenCustomize,
}: GalleryCardProps) {
  const compiled = useMemo(
    () => compileLayoutDocument(profile, template.document),
    [profile, template.document]
  );

  const categoryLabel =
    TEMPLATE_CATEGORY_META.find((c) => c.id === template.category)?.label ?? template.category;
  const accentHex = template.document.palette.primary;
  const chromeLabel =
    template.document.cardChrome && template.document.cardChrome !== 'default'
      ? formatTokenTitle(template.document.cardChrome)
      : template.document.surfaceMode === 'dark'
        ? 'Midnight Surface'
        : 'Daylight Surface';
  const motionLabel =
    template.document.animation.borderEffect !== 'none'
      ? formatTokenTitle(template.document.animation.borderEffect)
      : template.animationLevel === 'vivid'
        ? 'Animated SVG'
        : 'Clean Hairline';

  const cardShell = `group relative flex flex-col rounded-2xl border border-[#D0D7DE]/90 dark:border-[#242933] bg-white/90 dark:bg-[#13161B] overflow-hidden transition-all duration-200 hover:border-[#6366F1]/60 hover:shadow-[0_14px_36px_-18px_rgba(99,102,241,0.45)] ${spanClass}`;

  /* --- Layout 1: Featured Split (md:col-span-2 horizontal 5/7 split) --- */
  if (variant === 'featured-split') {
    return (
      <article className={`${cardShell} md:h-[348px]`}>
        <div className="grid grid-cols-1 sm:grid-cols-12 h-full">
          {/* Left Specs & Actions */}
          <div className="sm:col-span-5 flex flex-col justify-between p-5 gap-3">
            <div className="space-y-2.5">
              <div className="flex items-center gap-2">
                <span
                  className="w-7 h-7 rounded-lg border flex items-center justify-center shrink-0"
                  style={{
                    borderColor: `${accentHex}44`,
                    backgroundColor: `${accentHex}14`,
                    color: accentHex,
                  }}
                >
                  <CategoryGlyph category={template.category} />
                </span>
                <span className="text-[10.5px] font-semibold uppercase tracking-wider text-[#57606A] dark:text-[#8B949E] truncate">
                  {categoryLabel}
                </span>
              </div>

              <div className="space-y-1">
                <h3 className="text-[15.5px] font-bold tracking-tight text-[#1F2328] dark:text-[#F0F6FC] leading-snug">
                  {template.name}
                </h3>
                <p className="text-[11.5px] leading-relaxed text-[#656D76] dark:text-[#8B949E] line-clamp-2">
                  {template.tagline}
                </p>
              </div>
            </div>

            <ul className="space-y-1 text-[11px] text-[#57606A] dark:text-[#8B949E]">
              <li className="flex items-center gap-1.5">
                <span style={{ color: accentHex }}>✓</span>
                <span>{template.document.surfaceMode === 'dark' ? 'Dark Mode Canvas' : 'Light Mode Canvas'}</span>
              </li>
              <li className="flex items-center gap-1.5">
                <span style={{ color: accentHex }}>✓</span>
                <span>{chromeLabel}</span>
              </li>
              <li className="flex items-center gap-1.5">
                <span style={{ color: accentHex }}>✓</span>
                <span>{motionLabel}</span>
              </li>
            </ul>

            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => onOpenPreview(template)}
                className="flex-1 px-3 py-1.5 rounded-lg text-[11.5px] font-semibold bg-[#6366F1] hover:bg-[#4F46E5] text-white transition cursor-pointer whitespace-nowrap"
              >
                Preview
              </button>
              <button
                type="button"
                onClick={() => onOpenCustomize(template)}
                className="px-3 py-1.5 rounded-lg text-[11.5px] font-semibold border border-[#D0D7DE] dark:border-[#2C333F] text-[#1F2328] dark:text-[#E6EDF3] hover:border-[#6366F1]/60 hover:bg-[#6366F1]/10 transition cursor-pointer whitespace-nowrap"
              >
                Customize
              </button>
            </div>
          </div>

          {/* Right Live SVG Stage */}
          <button
            type="button"
            onClick={() => onOpenPreview(template)}
            aria-label={`Preview ${template.name}`}
            className="sm:col-span-7 relative h-[220px] sm:h-full overflow-hidden p-3 bg-[#F6F8FA] dark:bg-[#0C0F14] border-t sm:border-t-0 sm:border-l border-[#D0D7DE]/70 dark:border-[#222730] text-left cursor-pointer focus:outline-none"
          >
            <div
              className="pointer-events-none absolute inset-0 opacity-75"
              style={{
                background: `radial-gradient(circle at 55% 42%, ${accentHex}24, transparent 72%)`,
              }}
            />
            <div className="relative origin-top scale-[0.98] transition-transform duration-300 group-hover:scale-[1.0]">
              <LayoutCanvasPreview
                bundle={compiled}
                doc={template.document}
                compact
              />
            </div>
            <div className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-[#F6F8FA] dark:from-[#0C0F14] to-transparent" />
            <span className="pointer-events-none absolute top-3 right-3 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[#0D1117]/80 text-white backdrop-blur-md opacity-0 group-hover:opacity-100 transition-opacity">
              Preview →
            </span>
          </button>
        </div>
      </article>
    );
  }

  /* --- Layout 2: Compact Top Meta (md:col-span-1 centered header + middle stage + compact actions) --- */
  if (variant === 'compact-top-meta') {
    return (
      <article className={`${cardShell} md:h-[348px]`}>
        <div className="px-4 pt-4 pb-2.5 text-center flex flex-col items-center gap-1.5">
          <span
            className="w-7 h-7 rounded-lg border flex items-center justify-center"
            style={{
              borderColor: `${accentHex}44`,
              backgroundColor: `${accentHex}14`,
              color: accentHex,
            }}
          >
            <CategoryGlyph category={template.category} />
          </span>
          <h3 className="text-[14px] font-bold tracking-tight text-[#1F2328] dark:text-[#F0F6FC] truncate w-full">
            {template.name}
          </h3>
          <p className="text-[11px] leading-snug text-[#656D76] dark:text-[#8B949E] line-clamp-2">
            {template.tagline}
          </p>
        </div>

        <button
          type="button"
          onClick={() => onOpenPreview(template)}
          aria-label={`Preview ${template.name}`}
          className="relative h-[210px] md:h-auto md:flex-1 md:min-h-[160px] mx-3 rounded-xl overflow-hidden p-2 bg-[#F6F8FA] dark:bg-[#0C0F14] border border-[#D0D7DE]/70 dark:border-[#20252E] text-left cursor-pointer focus:outline-none"
        >
          <div
            className="pointer-events-none absolute inset-0 opacity-70"
            style={{
              background: `radial-gradient(circle at 50% 40%, ${accentHex}22, transparent 74%)`,
            }}
          />
          <div className="relative origin-top scale-[0.98] transition-transform duration-300 group-hover:scale-[1.0]">
            <LayoutCanvasPreview
              bundle={compiled}
              doc={template.document}
              compact
            />
          </div>
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-[#F6F8FA] dark:from-[#0C0F14] to-transparent" />
        </button>

        <div className="flex items-center gap-1.5 px-3 py-2.5">
          <button
            type="button"
            onClick={() => onOpenPreview(template)}
            className="flex-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold bg-[#6366F1] hover:bg-[#4F46E5] text-white transition cursor-pointer whitespace-nowrap"
          >
            Preview
          </button>
          <button
            type="button"
            onClick={() => onOpenCustomize(template)}
            className="px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border border-[#D0D7DE] dark:border-[#2C333F] text-[#1F2328] dark:text-[#E6EDF3] hover:border-[#6366F1]/60 hover:bg-[#6366F1]/10 transition cursor-pointer whitespace-nowrap"
          >
            Customize
          </button>
        </div>
      </article>
    );
  }

  /* --- Layout 3: Visual Top Tile (4-col bottom strip) --- */
  return (
    <article className={`${cardShell} md:h-[324px]`}>
      <button
        type="button"
        onClick={() => onOpenPreview(template)}
        aria-label={`Preview ${template.name}`}
        className="relative h-[168px] w-full overflow-hidden p-2.5 bg-[#F6F8FA] dark:bg-[#0C0F14] border-b border-[#D0D7DE]/60 dark:border-[#20252E] text-left cursor-pointer focus:outline-none"
      >
        <div
          className="pointer-events-none absolute inset-0 opacity-75"
          style={{
            background: `radial-gradient(circle at 50% 42%, ${accentHex}24, transparent 74%)`,
          }}
        />
        <div className="relative origin-top scale-[0.98] transition-transform duration-300 group-hover:scale-[1.0]">
          <LayoutCanvasPreview
            bundle={compiled}
            doc={template.document}
            compact
          />
        </div>
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-[#F6F8FA] dark:from-[#0C0F14] to-transparent" />
      </button>

      <div className="flex flex-1 flex-col justify-between p-4 pt-3">
        <div className="space-y-1">
          <h3 className="text-[14px] font-bold tracking-tight text-[#1F2328] dark:text-[#F0F6FC] truncate">
            {template.name}
          </h3>
          <p className="text-[11px] leading-snug text-[#656D76] dark:text-[#8B949E] line-clamp-2">
            {template.tagline}
          </p>
        </div>

        <div className="flex items-center gap-1.5 pt-2">
          <button
            type="button"
            onClick={() => onOpenPreview(template)}
            className="flex-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold bg-[#6366F1] hover:bg-[#4F46E5] text-white transition cursor-pointer whitespace-nowrap"
          >
            Preview
          </button>
          <button
            type="button"
            onClick={() => onOpenCustomize(template)}
            className="px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border border-[#D0D7DE] dark:border-[#2C333F] text-[#1F2328] dark:text-[#E6EDF3] hover:border-[#6366F1]/60 hover:bg-[#6366F1]/10 transition cursor-pointer whitespace-nowrap"
          >
            Customize
          </button>
        </div>
      </div>
    </article>
  );
});

export default function TemplateGalleryView() {
  const [studio, setStudio] = useState<StudioSessionState | null>(null);
  const [category, setCategory] = useState<StudioTemplateCategory | 'all'>('all');
  const [animationFilter, setAnimationFilter] = useState<'all' | 'vivid' | 'subtle'>('all');
  const [surfaceFilter, setSurfaceFilter] = useState<'all' | 'dark' | 'light'>('all');
  const [query, setQuery] = useState('');
  const [visibleCount, setVisibleCount] = useState(10);

  useEffect(() => {
    setVisibleCount(10);
  }, [category, animationFilter, surfaceFilter, query]);

  const [ghInput, setGhInput] = useState('');
  const [ghLoading, setGhLoading] = useState(false);
  const [ghError, setGhError] = useState('');

  useEffect(() => {
    const loaded = loadStudioState();
    setStudio(loaded);
    if (loaded.githubPatch?.username) {
      setGhInput(loaded.githubPatch.username);
    }
  }, []);

  const profile = useMemo(
    () => (studio ? resolveStudioProfile(studio, 'combined', true) : resolveStudioProfile(loadStudioState(), 'combined', true)),
    [studio]
  );

  const isPersonalized = studio ? hasUserImportedData(studio) : false;

  const filteredTemplates = useMemo(() => {
    return filterStudioTemplates({
      category,
      animationLevel: animationFilter,
      query,
    }).filter((tpl) =>
      surfaceFilter === 'all' ? true : tpl.document.surfaceMode === surfaceFilter
    );
  }, [category, animationFilter, surfaceFilter, query]);

  const visibleTemplates = useMemo(
    () => filteredTemplates.slice(0, visibleCount),
    [filteredTemplates, visibleCount]
  );

  const bentoBlocks = useMemo(
    () => buildBentoBlocks(visibleTemplates),
    [visibleTemplates]
  );

  const handleQuickGitHubFetch = async (e: SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!ghInput.trim()) return;
    setGhLoading(true);
    setGhError('');
    try {
      const result = await fetchGitHubProfile(ghInput);
      const next = updateStudioState((prev) => ({
        ...prev,
        githubPatch: result.patch,
        githubImportedAt: Date.now(),
      }));
      setStudio(next);
    } catch (err) {
      setGhError(err instanceof Error ? err.message : 'Could not fetch GitHub profile.');
    } finally {
      setGhLoading(false);
    }
  };

  const commitTemplateAndNavigate = (
    template: StudioTemplateDefinition,
    targetRoute: 'preview' | 'customize'
  ) => {
    const freshBase = cloneTemplateDocument(template.id);
    const freshActive = cloneTemplateDocument(template.id);
    updateStudioState((prev) => ({
      ...prev,
      selectedTemplateId: template.id,
      baseDocument: freshBase,
      activeDocument: freshActive,
    }));
    window.location.href = studioUrl(targetRoute, { template: template.id });
  };

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      {/* Header & Personalization Banner */}
      <section className="rounded-3xl border border-[#D0D7DE] dark:border-[#30363D] bg-white/75 dark:bg-[#161B22]/80 backdrop-blur-md p-6 sm:p-8 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5">
          <div className="space-y-2 max-w-2xl">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-semibold bg-[#6366F1]/12 text-[#4F46E5] dark:text-[#A5B4FC]">
              {STUDIO_TEMPLATES.length} Animated Flagship Designs · 100% Free
            </span>
            <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight text-[#1F2328] dark:text-[#E6EDF3]">
              Choose Your GitHub README Design
            </h1>
            <p className="text-sm text-[#656D76] dark:text-[#8B949E]">
              Every template uses a unique layout architecture and pure-SVG motion. Preview with
              your real GitHub data, then export in one click or open the full Customization Studio.
            </p>
          </div>

          {/* Quick Live GitHub Personalizer */}
          <form
            onSubmit={handleQuickGitHubFetch}
            className="w-full lg:w-[390px] space-y-2"
          >
            <label
              htmlFor="gallery-gh-input"
              className="block text-[11px] font-semibold uppercase tracking-wider text-[#656D76] dark:text-[#8B949E]"
            >
              {isPersonalized
                ? `Live Previewing @${profile.username || profile.name}`
                : 'Personalize Gallery With Your GitHub'}
            </label>
            <div className="flex items-center gap-2">
              <input
                id="gallery-gh-input"
                type="text"
                value={ghInput}
                onChange={(e) => setGhInput(e.target.value)}
                placeholder="GitHub username (e.g. torvalds)"
                className="flex-1 min-w-0 px-3.5 py-2 rounded-xl text-xs bg-[#F6F8FA] dark:bg-[#0D1117] border border-[#D0D7DE] dark:border-[#30363D] text-[#1F2328] dark:text-[#E6EDF3] placeholder:text-[#8B949E] focus:outline-none focus:border-[#6366F1]"
              />
              <button
                type="submit"
                disabled={ghLoading}
                className="px-4 py-2 rounded-xl text-xs font-semibold bg-[#1F2328] dark:bg-[#E6EDF3] text-white dark:text-[#0D1117] hover:opacity-90 disabled:opacity-50 transition cursor-pointer shrink-0"
              >
                {ghLoading ? 'Loading...' : isPersonalized ? 'Refresh' : 'Load Data'}
              </button>
            </div>
            {ghError && (
              <p className="text-[11px] font-medium text-rose-600 dark:text-rose-400">
                {ghError}
              </p>
            )}
            {isPersonalized && !ghError && (
              <p className="text-[11px] text-emerald-700 dark:text-emerald-400">
                Showing real repos, languages, and GraphQL activity for{' '}
                <strong>{profile.name || profile.username}</strong>
                {studio?.cvPatch ? ' + CV data' : ''}.
              </p>
            )}
          </form>
        </div>

        {/* Category & Attribute Filter Controls */}
        <div className="pt-2 border-t border-[#D0D7DE]/70 dark:border-[#30363D]/70 space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setCategory('all')}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold transition cursor-pointer ${
                category === 'all'
                  ? 'bg-[#6366F1] text-white'
                  : 'bg-[#F6F8FA] dark:bg-[#0D1117] text-[#57606A] dark:text-[#8B949E] border border-[#D0D7DE] dark:border-[#30363D] hover:border-[#6366F1]/50'
              }`}
            >
              All ({STUDIO_TEMPLATES.length})
            </button>
            {TEMPLATE_CATEGORY_META.map((cat) => {
              const count = STUDIO_TEMPLATES.filter((t) => t.category === cat.id).length;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setCategory(cat.id)}
                  className={`px-3 py-1.5 rounded-full text-xs font-semibold transition cursor-pointer ${
                    category === cat.id
                      ? 'bg-[#6366F1] text-white'
                      : 'bg-[#F6F8FA] dark:bg-[#0D1117] text-[#57606A] dark:text-[#8B949E] border border-[#D0D7DE] dark:border-[#30363D] hover:border-[#6366F1]/50'
                  }`}
                >
                  {cat.label} ({count})
                </button>
              );
            })}
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search styles, roles, or widgets (e.g. radar, terminal, brutalist, monochrome)..."
              className="w-full sm:max-w-md px-3.5 py-2 rounded-xl text-xs bg-[#F6F8FA] dark:bg-[#0D1117] border border-[#D0D7DE] dark:border-[#30363D] text-[#1F2328] dark:text-[#E6EDF3] placeholder:text-[#8B949E] focus:outline-none focus:border-[#6366F1]"
            />

            <div className="flex flex-wrap items-center gap-2 text-xs">
              <div className="inline-flex rounded-xl border border-[#D0D7DE] dark:border-[#30363D] overflow-hidden">
                {(['all', 'dark', 'light'] as const).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setSurfaceFilter(mode)}
                    className={`px-2.5 py-1.5 text-[11px] font-semibold capitalize cursor-pointer transition ${
                      surfaceFilter === mode
                        ? 'bg-[#6366F1] text-white'
                        : 'bg-transparent text-[#57606A] dark:text-[#8B949E] hover:bg-[#F6F8FA] dark:hover:bg-[#0D1117]'
                    }`}
                  >
                    {mode}
                  </button>
                ))}
              </div>

              <div className="inline-flex rounded-xl border border-[#D0D7DE] dark:border-[#30363D] overflow-hidden">
                {(['all', 'vivid', 'subtle'] as const).map((lvl) => (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => setAnimationFilter(lvl)}
                    className={`px-2.5 py-1.5 text-[11px] font-semibold capitalize cursor-pointer transition ${
                      animationFilter === lvl
                        ? 'bg-[#6366F1] text-white'
                        : 'bg-transparent text-[#57606A] dark:text-[#8B949E] hover:bg-[#F6F8FA] dark:hover:bg-[#0D1117]'
                    }`}
                  >
                    {lvl === 'all' ? 'All Motion' : lvl}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Live Personalized Template Grid */}
      {filteredTemplates.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#D0D7DE] dark:border-[#30363D] p-12 text-center space-y-3">
          <p className="text-sm font-semibold text-[#1F2328] dark:text-[#E6EDF3]">
            No templates match your current filters.
          </p>
          <button
            type="button"
            onClick={() => {
              setCategory('all');
              setAnimationFilter('all');
              setSurfaceFilter('all');
              setQuery('');
            }}
            className="px-4 py-2 rounded-xl text-xs font-semibold bg-[#6366F1] text-white hover:bg-[#4F46E5] cursor-pointer"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="space-y-5">
          <div className="space-y-5" data-bento-gallery="true">
            {bentoBlocks.map((block) => (
              <section
                key={block.key}
                className="rounded-[22px] border border-[#D0D7DE]/80 dark:border-[#242933] bg-[#F6F8FA]/65 dark:bg-[#0B0E13]/85 p-3.5 sm:p-4"
              >
                <div className={block.gridClass}>
                  {block.items.map((item) => (
                    <TemplateGalleryCard
                      key={item.template.id}
                      template={item.template}
                      profile={profile}
                      variant={item.variant}
                      spanClass={item.spanClass}
                      onOpenPreview={(tpl) => commitTemplateAndNavigate(tpl, 'preview')}
                      onOpenCustomize={(tpl) => commitTemplateAndNavigate(tpl, 'customize')}
                    />
                  ))}
                </div>
              </section>
            ))}
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-between gap-4 rounded-2xl border border-[#D0D7DE] dark:border-[#242933] bg-white/80 dark:bg-[#13161B]/90 backdrop-blur-md px-5 py-4">
            <p className="text-xs font-medium text-[#57606A] dark:text-[#8B949E]">
              Showing{' '}
              <strong className="text-[#1F2328] dark:text-[#E6EDF3]">
                {visibleTemplates.length}
              </strong>{' '}
              of{' '}
              <strong className="text-[#1F2328] dark:text-[#E6EDF3]">
                {filteredTemplates.length}
              </strong>{' '}
              unique designs
            </p>
            {visibleCount < filteredTemplates.length ? (
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() =>
                    setVisibleCount((prev) => Math.min(filteredTemplates.length, prev + 10))
                  }
                  className="px-4 py-2 rounded-xl text-xs font-semibold bg-[#6366F1] text-white hover:bg-[#4F46E5] transition cursor-pointer"
                >
                  See More Designs (+
                  {Math.min(10, filteredTemplates.length - visibleCount)})
                </button>
                <button
                  type="button"
                  onClick={() => setVisibleCount(filteredTemplates.length)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold border border-[#D0D7DE] dark:border-[#2C333F] text-[#1F2328] dark:text-[#E6EDF3] hover:border-[#6366F1]/60 transition cursor-pointer"
                >
                  Show All ({filteredTemplates.length})
                </button>
              </div>
            ) : (
              <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                All {filteredTemplates.length} matching designs displayed
              </span>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
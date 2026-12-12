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

interface GalleryCardProps {
  template: StudioTemplateDefinition;
  profile: ReturnType<typeof resolveStudioProfile>;
  bentoSpanClass?: string;
  onOpenPreview: (template: StudioTemplateDefinition) => void;
  onOpenCustomize: (template: StudioTemplateDefinition) => void;
}

const BENTO_SPAN_ROWS: ReadonlyArray<readonly [string, string, string]> = [
  ['md:col-span-5', 'md:col-span-4', 'md:col-span-3'],
  ['md:col-span-4', 'md:col-span-5', 'md:col-span-3'],
  ['md:col-span-6', 'md:col-span-3', 'md:col-span-3'],
  ['md:col-span-3', 'md:col-span-6', 'md:col-span-3'],
];

function getBentoSpanClass(index: number, totalVisible: number): string {
  const rowIndex = Math.floor(index / 3);
  const lastRowIndex = Math.floor(Math.max(0, totalVisible - 1) / 3);
  const remainder = totalVisible % 3;
  if (rowIndex === lastRowIndex && remainder === 1) {
    return 'md:col-span-12';
  }
  if (rowIndex === lastRowIndex && remainder === 2) {
    return 'md:col-span-6';
  }
  const rowPattern = BENTO_SPAN_ROWS[rowIndex % BENTO_SPAN_ROWS.length];
  return rowPattern[index % 3];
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
  bentoSpanClass = 'md:col-span-4',
  onOpenPreview,
  onOpenCustomize,
}: GalleryCardProps) {
  const compiled = useMemo(
    () => compileLayoutDocument(profile, template.document),
    [profile, template.document]
  );

  const categoryLabel =
    TEMPLATE_CATEGORY_META.find((c) => c.id === template.category)?.label ?? template.category;

  return (
    <article className={`glow-card group flex flex-col rounded-2xl border border-[#D0D7DE] dark:border-[#30363D] bg-white/80 dark:bg-[#161B22]/85 backdrop-blur-md overflow-hidden transition-all hover:border-[#6366F1]/60 hover:shadow-xl ${bentoSpanClass}`}>
      {/* Live Animated Mini-Canvas Preview */}
      <button
        type="button"
        onClick={() => onOpenPreview(template)}
        className="relative block w-full text-left overflow-hidden cursor-pointer focus:outline-none"
        aria-label={`Preview ${template.name}`}
      >
        <div className="h-[340px] sm:h-[380px] overflow-hidden p-3 bg-[#F6F8FA] dark:bg-[#0D1117]">
          <div className="origin-top scale-[0.98] transition-transform duration-300 group-hover:scale-[1.0]">
            <LayoutCanvasPreview
              bundle={compiled}
              doc={template.document}
              compact
            />
          </div>
        </div>

        {/* Soft bottom fade + hover prompt */}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-white dark:from-[#161B22] via-white/75 dark:via-[#161B22]/75 to-transparent" />
        <span className="pointer-events-none absolute top-5 right-5 px-2.5 py-1 rounded-full text-[10.5px] font-semibold bg-[#0D1117]/80 text-white backdrop-blur-md opacity-0 group-hover:opacity-100 transition-opacity">
          Open Full Preview →
        </span>
      </button>

      {/* Card Metadata & Actions */}
      <div className="flex flex-1 flex-col justify-between gap-4 p-5 pt-2">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="px-2 py-0.5 rounded-full text-[10.5px] font-semibold bg-[#6366F1]/12 text-[#4F46E5] dark:text-[#A5B4FC]">
              {categoryLabel}
            </span>
            <span className="px-2 py-0.5 rounded-full text-[10.5px] font-medium bg-[#F3F4F6] dark:bg-[#21262D] text-[#57606A] dark:text-[#8B949E]">
              {template.document.surfaceMode === 'dark' ? 'Dark' : 'Light'}
            </span>
            <span className="px-2 py-0.5 rounded-full text-[10.5px] font-medium bg-emerald-500/12 text-emerald-700 dark:text-emerald-300">
              {template.animationLevel === 'vivid' ? 'Animated SVG' : 'Subtle Motion'}
            </span>
            {template.document.exportDualTheme && (
              <span className="px-2 py-0.5 rounded-full text-[10.5px] font-medium bg-sky-500/12 text-sky-700 dark:text-sky-300">
                Dual-Theme
              </span>
            )}
            {template.document.cardChrome && template.document.cardChrome !== 'default' && (
              <span className="px-2 py-0.5 rounded-full text-[10.5px] font-medium bg-amber-500/12 text-amber-700 dark:text-amber-300">
                {formatTokenTitle(template.document.cardChrome)}
              </span>
            )}
            {template.document.animation.borderEffect !== 'none' && (
              <span className="px-2 py-0.5 rounded-full text-[10.5px] font-medium bg-violet-500/12 text-violet-700 dark:text-violet-300">
                {formatTokenTitle(template.document.animation.borderEffect)}
              </span>
            )}
          </div>

          <h3 className="text-base font-bold text-[#1F2328] dark:text-[#E6EDF3]">
            {template.name}
          </h3>
          <p className="text-xs leading-relaxed text-[#656D76] dark:text-[#8B949E]">
            {template.tagline}
          </p>
        </div>

        <div className="flex items-center gap-2 pt-1">
          <button
            type="button"
            onClick={() => onOpenPreview(template)}
            className="flex-1 px-3.5 py-2 rounded-xl text-xs font-semibold bg-[#6366F1] hover:bg-[#4F46E5] text-white transition cursor-pointer"
          >
            Preview Design
          </button>
          <button
            type="button"
            onClick={() => onOpenCustomize(template)}
            className="px-3.5 py-2 rounded-xl text-xs font-semibold border border-[#D0D7DE] dark:border-[#30363D] text-[#1F2328] dark:text-[#E6EDF3] hover:border-[#6366F1]/60 hover:bg-[#6366F1]/8 transition cursor-pointer"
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
  const [visibleCount, setVisibleCount] = useState(12);

  useEffect(() => {
    setVisibleCount(12);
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
    <div className="max-w-6xl mx-auto space-y-8">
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
        <div className="space-y-6">
          <section className="grid grid-cols-1 md:grid-cols-12 gap-5" data-bento-gallery="true">
            {filteredTemplates.slice(0, visibleCount).map((template, idx, sliceArr) => (
              <TemplateGalleryCard
                key={template.id}
                template={template}
                profile={profile}
                bentoSpanClass={getBentoSpanClass(idx, sliceArr.length)}
                onOpenPreview={(tpl) => commitTemplateAndNavigate(tpl, 'preview')}
                onOpenCustomize={(tpl) => commitTemplateAndNavigate(tpl, 'customize')}
              />
            ))}
          </section>

          <div className="flex flex-col sm:flex-row items-center justify-between gap-4 rounded-2xl border border-[#D0D7DE] dark:border-[#30363D] bg-white/75 dark:bg-[#161B22]/80 backdrop-blur-md px-5 py-4">
            <p className="text-xs font-medium text-[#57606A] dark:text-[#8B949E]">
              Showing{' '}
              <strong className="text-[#1F2328] dark:text-[#E6EDF3]">
                {Math.min(visibleCount, filteredTemplates.length)}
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
                    setVisibleCount((prev) => Math.min(filteredTemplates.length, prev + 12))
                  }
                  className="px-4 py-2 rounded-xl text-xs font-semibold bg-[#6366F1] text-white hover:bg-[#4F46E5] transition cursor-pointer"
                >
                  See More Designs (+
                  {Math.min(12, filteredTemplates.length - visibleCount)})
                </button>
                <button
                  type="button"
                  onClick={() => setVisibleCount(filteredTemplates.length)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold border border-[#D0D7DE] dark:border-[#30363D] text-[#1F2328] dark:text-[#E6EDF3] hover:border-[#6366F1]/60 transition cursor-pointer"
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
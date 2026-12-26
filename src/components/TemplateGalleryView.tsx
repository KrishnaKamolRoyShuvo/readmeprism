import { useEffect, useMemo, useState, type SyntheticEvent } from 'react';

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
import {
  createEmptyStudioState,
  hasUserImportedData,
  loadStudioState,
  resolveStudioProfile,
  studioUrl,
  toggleFavoriteTemplate,
  updateStudioState,
  type StudioSessionState,
} from '../lib/studioStore';
import { fetchGitHubProfile } from '../lib/github';
import { BentoGalleryGrid } from './bento/BentoGalleryGrid';
import { buildBentoBlocks } from './bento/bentoLayout';
import { TemplateCompareModal } from './TemplateCompareModal';

export default function TemplateGalleryView() {
  const [studio, setStudio] = useState<StudioSessionState | null>(null);
  const [category, setCategory] = useState<StudioTemplateCategory | 'all'>('all');
  const [animationFilter, setAnimationFilter] = useState<'all' | 'vivid' | 'subtle'>('all');
  const [densityFilter, setDensityFilter] = useState<'all' | 'compact' | 'balanced' | 'portfolio'>('all');
  const [surfaceFilter, setSurfaceFilter] = useState<'all' | 'dark' | 'light'>('all');
  const [query, setQuery] = useState('');
  const [visibleCount, setVisibleCount] = useState(12);
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [compareOpen, setCompareOpen] = useState(false);

  useEffect(() => {
    setVisibleCount(12);
  }, [category, animationFilter, densityFilter, surfaceFilter, query, favoritesOnly]);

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
    () =>
      resolveStudioProfile(studio ?? createEmptyStudioState(), 'combined', true),
    [studio]
  );

  const isPersonalized = studio ? hasUserImportedData(studio) : false;
  const favoriteIds = useMemo(
    () => new Set(studio?.favoriteTemplateIds ?? []),
    [studio?.favoriteTemplateIds]
  );

  const filteredTemplates = useMemo(() => {
    return filterStudioTemplates({
      category,
      animationLevel: animationFilter,
      density: densityFilter,
      query,
    }).filter((tpl) => {
      if (surfaceFilter !== 'all' && tpl.document.surfaceMode !== surfaceFilter) return false;
      if (favoritesOnly && !favoriteIds.has(tpl.id)) return false;
      return true;
    });
  }, [category, animationFilter, densityFilter, surfaceFilter, query, favoritesOnly, favoriteIds]);

  const comparePair = useMemo<[StudioTemplateDefinition, StudioTemplateDefinition] | null>(() => {
    if (compareIds.length !== 2) return null;
    const a = STUDIO_TEMPLATES.find((t) => t.id === compareIds[0]);
    const b = STUDIO_TEMPLATES.find((t) => t.id === compareIds[1]);
    return a && b ? [a, b] : null;
  }, [compareIds]);

  const handleToggleFavorite = (tpl: StudioTemplateDefinition) => {
    const next = toggleFavoriteTemplate(tpl.id);
    setStudio(next);
  };

  const handleToggleCompare = (tpl: StudioTemplateDefinition) => {
    setCompareIds((prev) => {
      if (prev.includes(tpl.id)) return prev.filter((id) => id !== tpl.id);
      if (prev.length >= 2) return [prev[1], tpl.id];
      return [...prev, tpl.id];
    });
  };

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
    <div className="rp-workspace-stack">
      {/* Header & Personalization Banner */}
      <section className="rounded-3xl liquid-glass liquid-glass-refract rp-panel-pad space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5">
          <div className="space-y-2 max-w-2xl">
            <span className="liquid-glass-pill inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-semibold text-[#059669] dark:text-[#00D492]">
              {STUDIO_TEMPLATES.length} Free README Designs · Dark &amp; Light
            </span>
            <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight text-[#1F2328] dark:text-[#E6EDF3]">
              Choose Your GitHub README Design
            </h1>
            <p className="text-sm text-[#656D76] dark:text-[#8B949E]">
              Pick a style, preview it with your real GitHub data, and download a ready-to-upload
              README folder or customize colors, sections, and media in the studio.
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
                placeholder="GitHub username (e.g. octocat)"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                className="flex-1 min-w-0 px-3.5 py-2 rounded-xl text-xs liquid-glass-input text-[#1F2328] dark:text-[#E6EDF3] placeholder:text-[#656D76] dark:placeholder:text-[#8B949E] focus:outline-none focus:border-[#6366F1]"
              />
              <button
                type="submit"
                disabled={ghLoading}
                className="px-4 py-2 rounded-xl text-xs font-semibold bg-[#6366F1] hover:bg-[#4F46E5] text-white disabled:opacity-50 transition-colors cursor-pointer shrink-0"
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
              <p className="text-[11px] text-[#059669] dark:text-[#00D492]">
                Showing real repos, languages, and GraphQL activity for{' '}
                <strong>{profile.name || profile.username}</strong>
                {studio?.cvPatch ? ' + CV data' : ''}.
              </p>
            )}
          </form>
        </div>

        {/* Category & Attribute Filter Controls */}
        <div className="pt-2 border-t border-[#D0D7DE]/70 dark:border-[#30363D]/70 space-y-3">
          <div className="rp-pill-wrap items-center">
            <button
              type="button"
              onClick={() => {
                setCategory('all');
                setFavoritesOnly(false);
              }}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold transition cursor-pointer ${
                category === 'all' && !favoritesOnly
                  ? 'bg-[#6366F1] text-white'
                  : 'bg-[#F6F8FA] dark:bg-[#0D1117] text-[#656D76] dark:text-[#8B949E] border border-[#D0D7DE] dark:border-[#30363D] hover:border-[#6366F1]/50'
              }`}
            >
              All ({STUDIO_TEMPLATES.length})
            </button>
            <button
              type="button"
              aria-pressed={favoritesOnly}
              onClick={() => setFavoritesOnly((v) => !v)}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold transition cursor-pointer ${
                favoritesOnly
                  ? 'bg-amber-500 text-white'
                  : 'bg-[#F6F8FA] dark:bg-[#0D1117] text-[#656D76] dark:text-[#8B949E] border border-[#D0D7DE] dark:border-[#30363D] hover:border-amber-400/60'
              }`}
            >
              ★ Favorites ({favoriteIds.size})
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
                      : 'bg-[#F6F8FA] dark:bg-[#0D1117] text-[#656D76] dark:text-[#8B949E] border border-[#D0D7DE] dark:border-[#30363D] hover:border-[#6366F1]/50'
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
              aria-label="Search templates by style, role, or widget"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search styles, roles, or widgets (e.g. radar, terminal, brutalist, monochrome)..."
              className="w-full sm:max-w-md px-3.5 py-2 rounded-xl text-xs liquid-glass-input text-[#1F2328] dark:text-[#E6EDF3] placeholder:text-[#656D76] dark:placeholder:text-[#8B949E] focus:outline-none focus:border-[#6366F1]"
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
                        : 'bg-transparent text-[#656D76] dark:text-[#8B949E] hover:bg-[#F6F8FA] dark:hover:bg-[#0D1117]'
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
                        : 'bg-transparent text-[#656D76] dark:text-[#8B949E] hover:bg-[#F6F8FA] dark:hover:bg-[#0D1117]'
                    }`}
                  >
                    {lvl === 'all' ? 'All Motion' : lvl}
                  </button>
                ))}
              </div>
              <div
                role="group"
                aria-label="Filter by layout density"
                className="inline-flex rounded-xl border border-[#D0D7DE] dark:border-[#30363D] overflow-hidden"
              >
                {(['all', 'compact', 'balanced', 'portfolio'] as const).map((d) => (
                  <button
                    key={d}
                    type="button"
                    aria-pressed={densityFilter === d}
                    onClick={() => setDensityFilter(d)}
                    className={`px-2.5 py-1.5 text-[11px] font-semibold capitalize cursor-pointer transition ${
                      densityFilter === d
                        ? 'bg-[#6366F1] text-white'
                        : 'bg-transparent text-[#656D76] dark:text-[#8B949E] hover:bg-[#F6F8FA] dark:hover:bg-[#0D1117]'
                    }`}
                  >
                    {d === 'all' ? 'All Density' : d}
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
              setDensityFilter('all');
              setSurfaceFilter('all');
              setFavoritesOnly(false);
              setQuery('');
            }}
            className="px-4 py-2 rounded-xl text-xs font-semibold bg-[#6366F1] text-white hover:bg-[#4F46E5] cursor-pointer"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <BentoGalleryGrid
          blocks={bentoBlocks}
          visibleCount={visibleTemplates.length}
          totalCount={filteredTemplates.length}
          profile={profile}
          favoriteIds={favoriteIds}
          compareIds={compareIds}
          onToggleFavorite={handleToggleFavorite}
          onToggleCompare={handleToggleCompare}
          onOpenPreview={(tpl) => commitTemplateAndNavigate(tpl, 'preview')}
          onOpenCustomize={(tpl) => commitTemplateAndNavigate(tpl, 'customize')}
          onSeeMore={() =>
            setVisibleCount((prev) => Math.min(filteredTemplates.length, prev + 12))
          }
          onShowAll={() => setVisibleCount(filteredTemplates.length)}
        />
      )}

      {/* Sticky 2-Template Compare Tray */}
      {compareIds.length > 0 && (
        <div
          role="region"
          aria-label="Template comparison tray"
          className="fixed bottom-4 left-1/2 -translate-x-1/2 z-40 w-[calc(100%-24px)] max-w-2xl rounded-2xl liquid-glass-elevated px-4 py-3 shadow-2xl border border-[#6366F1]/40 flex flex-wrap items-center justify-between gap-3"
        >
          <div className="text-xs font-medium text-[#1F2328] dark:text-[#E6EDF3]">
            <strong className="text-[#059669] dark:text-[#00D492]">
              {compareIds.length}/2 selected:
            </strong>{' '}
            {compareIds
              .map((id) => STUDIO_TEMPLATES.find((t) => t.id === id)?.name || id)
              .join(' vs. ')}
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setCompareIds([])}
              className="px-2.5 py-1.5 rounded-lg text-xs font-semibold text-[#656D76] dark:text-[#8B949E] hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
            >
              Clear
            </button>
            <button
              type="button"
              disabled={!comparePair}
              onClick={() => setCompareOpen(true)}
              className="px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-[#6366F1] hover:bg-[#4F46E5] text-white disabled:opacity-45 transition cursor-pointer"
            >
              Compare Side-by-Side
            </button>
          </div>
        </div>
      )}

      <TemplateCompareModal
        open={compareOpen}
        templates={comparePair}
        profile={profile}
        onClose={() => setCompareOpen(false)}
        onSwap={() => setCompareIds((prev) => (prev.length === 2 ? [prev[1], prev[0]] : prev))}
        onOpenPreview={(tpl) => commitTemplateAndNavigate(tpl, 'preview')}
        onOpenCustomize={(tpl) => commitTemplateAndNavigate(tpl, 'customize')}
      />
    </div>
  );
}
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
  hasUserImportedData,
  loadStudioState,
  resolveStudioProfile,
  studioUrl,
  updateStudioState,
  type StudioSessionState,
} from '../lib/studioStore';
import { fetchGitHubProfile } from '../lib/github';
import { BentoGalleryGrid } from './bento/BentoGalleryGrid';
import { buildBentoBlocks } from './bento/bentoLayout';

export default function TemplateGalleryView() {
  const [studio, setStudio] = useState<StudioSessionState | null>(null);
  const [category, setCategory] = useState<StudioTemplateCategory | 'all'>('all');
  const [animationFilter, setAnimationFilter] = useState<'all' | 'vivid' | 'subtle'>('all');
  const [densityFilter, setDensityFilter] = useState<'all' | 'compact' | 'balanced' | 'portfolio'>('all');
  const [surfaceFilter, setSurfaceFilter] = useState<'all' | 'dark' | 'light'>('all');
  const [query, setQuery] = useState('');
  const [visibleCount, setVisibleCount] = useState(16);

  useEffect(() => {
    setVisibleCount(16);
  }, [category, animationFilter, densityFilter, surfaceFilter, query]);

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
      density: densityFilter,
      query,
    }).filter((tpl) =>
      surfaceFilter === 'all' ? true : tpl.document.surfaceMode === surfaceFilter
    );
  }, [category, animationFilter, densityFilter, surfaceFilter, query]);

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
              aria-label="Search templates by style, role, or widget"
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
                        : 'bg-transparent text-[#57606A] dark:text-[#8B949E] hover:bg-[#F6F8FA] dark:hover:bg-[#0D1117]'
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
          onOpenPreview={(tpl) => commitTemplateAndNavigate(tpl, 'preview')}
          onOpenCustomize={(tpl) => commitTemplateAndNavigate(tpl, 'customize')}
          onSeeMore={() =>
            setVisibleCount((prev) => Math.min(filteredTemplates.length, prev + 10))
          }
          onShowAll={() => setVisibleCount(filteredTemplates.length)}
        />
      )}
    </div>
  );
}
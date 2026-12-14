import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type SyntheticEvent,
} from 'react';
import {
  ArrowRight,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Eye,
  RotateCcw,
  Sliders,
  Sparkles,
  Upload,
} from 'lucide-react';
import {
  STUDIO_TEMPLATES,
  TEMPLATE_CATEGORY_META,
  cloneTemplateDocument,
  getCarouselTemplates,
} from '../lib/studioTemplates';
import type { StudioTemplateDefinition } from '../lib/layoutTypes';
import { compileLayoutDocument } from '../lib/layoutCompiler';
import {
  fetchGitHubProfile,
  searchGitHubSuggestions,
  type GitHubUserSuggestion,
} from '../lib/github';
import { parseCVFile } from '../lib/cvParser';
import { formatFriendlyError } from '../lib/errorMessages';
import {
  createEmptyStudioState,
  hasUserImportedData,
  loadStudioState,
  resolveStudioProfile,
  studioUrl,
  summarizeCvAdditions,
  updateStudioState,
  type StudioSessionState,
} from '../lib/studioStore';
import LayoutCanvasPreview from './LayoutCanvasPreview';

export default function LandingStudioHub() {
  const carouselTemplates = useMemo(() => getCarouselTemplates(), []);
  const [studio, setStudio] = useState<StudioSessionState>(() => createEmptyStudioState());
  const [activeIndex, setActiveIndex] = useState(0);

  // GitHub search + autocomplete state
  const [ghInput, setGhInput] = useState('');
  const [suggestions, setSuggestions] = useState<GitHubUserSuggestion[]>([]);
  const [searchErrorKind, setSearchErrorKind] = useState<'offline' | 'rate-limit' | null>(null);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [ghLoading, setGhLoading] = useState(false);
  const [ghFeedback, setGhFeedback] = useState<{
    type: 'ok' | 'err';
    title?: string;
    text: string;
    canRetry?: boolean;
  } | null>(null);

  // CV upload state
  const [cvLoading, setCvLoading] = useState(false);
  const [cvFeedback, setCvFeedback] = useState<{
    type: 'ok' | 'err';
    title?: string;
    text: string;
  } | null>(null);
  const cvInputRef = useRef<HTMLInputElement | null>(null);
  const blurTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (blurTimerRef.current !== null) {
        window.clearTimeout(blurTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    const loaded = loadStudioState();
    setStudio(loaded);
    if (loaded.githubPatch?.username) {
      setGhInput(loaded.githubPatch.username);
    }
    const existingIdx = carouselTemplates.findIndex((t) => t.id === loaded.selectedTemplateId);
    if (existingIdx >= 0) {
      setActiveIndex(existingIdx);
    }
  }, [carouselTemplates]);

  // Debounced GitHub user autocomplete
  useEffect(() => {
    const trimmed = ghInput.trim();
    if (trimmed.length < 3 || trimmed.includes(' ')) {
      setSuggestions([]);
      setSearchErrorKind(null);
      return;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      searchGitHubSuggestions(trimmed, controller.signal)
        .then((res) => {
          setSuggestions(res.users.slice(0, 4));
          setSearchErrorKind(res.errorKind ?? null);
        })
        .catch(() => {
          // Ignore abort errors during typing
        });
    }, 280);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [ghInput]);

  const activeTemplate: StudioTemplateDefinition =
    carouselTemplates[activeIndex] ?? STUDIO_TEMPLATES[0];

  const activeCategoryLabel =
    TEMPLATE_CATEGORY_META.find((c) => c.id === activeTemplate.category)?.label ??
    activeTemplate.category;

  const isPersonalized = hasUserImportedData(studio);
  const profile = useMemo(
    () => resolveStudioProfile(studio, 'combined', true),
    [studio]
  );
  const cvSummary = useMemo(
    () => summarizeCvAdditions(studio.githubPatch, studio.cvPatch),
    [studio.githubPatch, studio.cvPatch]
  );

  const activeCompiled = useMemo(
    () => compileLayoutDocument(profile, activeTemplate.document),
    [profile, activeTemplate.document]
  );

  const runGitHubImport = async (rawUsername: string) => {
    const target = rawUsername.trim();
    if (!target) return;
    setShowSuggestions(false);
    setGhLoading(true);
    setGhFeedback(null);
    try {
      const res = await fetchGitHubProfile(target);
      const next = updateStudioState((prev) => ({
        ...prev,
        githubPatch: res.patch,
        githubImportedAt: Date.now(),
      }));
      setStudio(next);
      setGhInput(res.patch.username || target);
      setGhFeedback({
        type: 'ok',
        text: `Loaded @${res.patch.username || target} (${res.repoCount} repos · ${res.languageCount} tech signals). Every template below is now live with your data.`,
      });
    } catch (err) {
      const friendly = formatFriendlyError(err, 'github');
      setGhFeedback({
        type: 'err',
        title: friendly.title,
        text: friendly.message,
        canRetry: friendly.canRetry,
      });
    } finally {
      setGhLoading(false);
    }
  };

  const handleGitHubSubmit = async (e: SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault();
    await runGitHubImport(ghInput);
  };

  const handleToggleAiCv = (enabled: boolean) => {
    const next = updateStudioState((prev) => ({
      ...prev,
      aiCvEnhancementEnabled: enabled,
    }));
    setStudio(next);
  };

  const handleCvUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setCvLoading(true);
    setCvFeedback(null);
    try {
      const parsed = await parseCVFile(file, {
        useAI: Boolean(studio.aiCvEnhancementEnabled),
      });
      const next = updateStudioState((prev) => ({
        ...prev,
        cvPatch: parsed.patch,
        cvFilename: file.name,
        cvImportedAt: Date.now(),
      }));
      setStudio(next);
      const summaryText =
        parsed.extractedSummary.slice(0, 4).join(', ') || file.name;
      setCvFeedback({
        type: 'ok',
        text: parsed.fallbackReason
          ? `CV parsed locally (${summaryText}). ${parsed.fallbackReason}`
          : `CV parsed (${parsed.source === 'ai' ? 'AI-enhanced' : 'Local browser'}): ${summaryText}`,
      });
    } catch (err) {
      const friendly = formatFriendlyError(err, 'cv');
      setCvFeedback({
        type: 'err',
        title: friendly.title,
        text: friendly.message,
      });
    } finally {
      setCvLoading(false);
      if (cvInputRef.current) cvInputRef.current.value = '';
    }
  };

  const openTemplateRoute = (
    template: StudioTemplateDefinition,
    route: 'preview' | 'customize'
  ) => {
    updateStudioState((prev) => ({
      ...prev,
      selectedTemplateId: template.id,
      baseDocument: cloneTemplateDocument(template.id),
      activeDocument: cloneTemplateDocument(template.id),
    }));
    window.location.href = studioUrl(route, { template: template.id });
  };

  const handleStepCarousel = (delta: number) => {
    setActiveIndex((prev) => (prev + delta + carouselTemplates.length) % carouselTemplates.length);
  };

  return (
    <div className="max-w-7xl mx-auto space-y-12">
      {/* ==================== STAGE 1: HERO + ZERO-FRICTION DATA ENTRY ==================== */}
      <section id="builder" className="text-center space-y-6 pt-2 scroll-mt-24">
        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-semibold bg-[#6366F1]/12 text-[#4F46E5] dark:text-[#A5B4FC] border border-[#6366F1]/25">
          <Sparkles className="w-3.5 h-3.5" />
          <span>100% Free · Live GitHub GraphQL Telemetry · Pure-SVG Motion · Zero Watermarks</span>
        </div>

        <div className="space-y-3 max-w-3xl mx-auto">
          <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-[#1F2328] dark:text-[#E6EDF3] leading-[1.12]">
            Craft an Animated GitHub Profile README in Seconds
          </h1>
          <p className="text-sm sm:text-base text-[#656D76] dark:text-[#8B949E] leading-relaxed">
            Enter your GitHub username, upload your PDF/DOCX CV, or combine both. Preview unique
            animated designs with your real commits and languages — export instantly or fine-tune
            every layout row, font, and animation.
          </p>
        </div>

        {/* Unified Entry Card */}
        <div className="max-w-3xl mx-auto rounded-3xl border border-[#D0D7DE] dark:border-[#30363D] bg-white/85 dark:bg-[#161B22]/90 backdrop-blur-md p-4 sm:p-5 shadow-lg space-y-3 text-left">
          <form onSubmit={handleGitHubSubmit} className="flex flex-col sm:flex-row gap-2.5">
            <div className="relative flex-1">
              <input
                type="text"
                value={ghInput}
                onFocus={() => setShowSuggestions(true)}
                onBlur={() => {
                  if (blurTimerRef.current !== null) window.clearTimeout(blurTimerRef.current);
                  blurTimerRef.current = window.setTimeout(() => setShowSuggestions(false), 180);
                }}
                onChange={(e) => {
                  setGhInput(e.target.value);
                  setShowSuggestions(true);
                }}
                placeholder="Enter GitHub username (e.g. KrishnaKamolRoyShuvo)"
                aria-label="GitHub username"
                className="w-full px-4 py-3 rounded-2xl text-sm bg-[#F6F8FA] dark:bg-[#0D1117] border border-[#D0D7DE] dark:border-[#30363D] text-[#1F2328] dark:text-[#E6EDF3] placeholder:text-[#8B949E] focus:outline-none focus:border-[#6366F1]"
              />

              {showSuggestions && (suggestions.length > 0 || searchErrorKind) && (
                <ul className="absolute left-0 right-0 top-full mt-1.5 z-30 rounded-2xl border border-[#D0D7DE] dark:border-[#30363D] bg-white dark:bg-[#161B22] shadow-xl overflow-hidden divide-y divide-[#D0D7DE]/60 dark:divide-[#30363D]/60">
                  {searchErrorKind && suggestions.length === 0 ? (
                    <li className="px-3.5 py-2.5 text-xs text-[#656D76] dark:text-[#8B949E]">
                      {searchErrorKind === 'rate-limit'
                        ? 'GitHub search limit reached — type your exact username and click Load GitHub.'
                        : 'Connection unavailable for suggestions — check your internet or upload a CV.'}
                    </li>
                  ) : (
                    suggestions.map((user) => (
                      <li key={user.login}>
                        <button
                          type="button"
                          onMouseDown={(e) => {
                            e.preventDefault();
                            runGitHubImport(user.login);
                          }}
                          className="w-full flex items-center gap-3 px-3.5 py-2.5 text-left hover:bg-[#F6F8FA] dark:hover:bg-[#0D1117] transition cursor-pointer"
                        >
                          <img
                            src={user.avatarUrl}
                            alt={user.login}
                            className="w-6 h-6 rounded-full"
                          />
                          <span className="text-xs font-semibold text-[#1F2328] dark:text-[#E6EDF3]">
                            @{user.login}
                          </span>
                          <span className="ml-auto text-[10.5px] text-[#8B949E]">{user.type}</span>
                        </button>
                      </li>
                    ))
                  )}
                </ul>
              )}
            </div>

            <button
              type="submit"
              disabled={ghLoading}
              className="px-5 py-3 rounded-2xl text-sm font-semibold bg-[#6366F1] hover:bg-[#4F46E5] text-white disabled:opacity-50 transition cursor-pointer shrink-0 inline-flex items-center justify-center gap-2"
            >
              <span>{ghLoading ? 'Loading GitHub...' : 'Load GitHub'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>

            <input
              ref={cvInputRef}
              type="file"
              accept=".pdf,.docx,.txt,.md,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain,text/markdown"
              onChange={handleCvUpload}
              className="hidden"
            />
            <button
              type="button"
              disabled={cvLoading}
              onClick={() => cvInputRef.current?.click()}
              className="px-4 py-3 rounded-2xl text-sm font-semibold border border-[#D0D7DE] dark:border-[#30363D] bg-[#F6F8FA] dark:bg-[#0D1117] text-[#1F2328] dark:text-[#E6EDF3] hover:border-[#6366F1]/60 transition cursor-pointer shrink-0 inline-flex items-center justify-center gap-2"
            >
              <Upload className="w-4 h-4 text-[#6366F1]" />
              <span>{cvLoading ? 'Parsing...' : studio.cvPatch ? 'Update CV' : 'Upload CV'}</span>
            </button>
          </form>

          {/* Opt-in AI CV toggle + Status & Enrichment Feedback */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs px-1">
            <label className="inline-flex items-center gap-2 cursor-pointer text-[11.5px] text-[#656D76] dark:text-[#8B949E]">
              <input
                type="checkbox"
                checked={Boolean(studio.aiCvEnhancementEnabled)}
                onChange={(e) => handleToggleAiCv(e.target.checked)}
                className="rounded border-[#D0D7DE] dark:border-[#30363D] accent-[#6366F1]"
              />
              <span>
                Enhance CV with Free AI{' '}
                <span className="text-[10.5px] opacity-80">(local-only by default; AI never stores text)</span>
              </span>
            </label>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs px-1">
            <div className="flex flex-wrap items-center gap-2">
              {isPersonalized ? (
                <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-700 dark:text-emerald-400">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>
                    Active profile: {profile.name || profile.username}
                    {studio.githubPatch ? ` (@${studio.githubPatch.username})` : ''}
                  </span>
                </span>
              ) : (
                <span className="text-[#656D76] dark:text-[#8B949E]">
                  Start with GitHub, upload a PDF/DOCX/TXT/MD CV, or browse the live designs below first.
                </span>
              )}

              {cvSummary.hasCv &&
                cvSummary.badges.slice(0, 4).map((b) => (
                  <span
                    key={b}
                    className="px-2 py-0.5 rounded-full text-[10.5px] font-semibold bg-emerald-500/12 text-emerald-700 dark:text-emerald-300"
                  >
                    CV: {b}
                  </span>
                ))}
            </div>

            <a
              href={studioUrl('templates')}
              className="font-semibold text-[#6366F1] dark:text-[#818CF8] hover:underline"
            >
              Browse All {STUDIO_TEMPLATES.length} Designs →
            </a>
          </div>

          {ghFeedback && (
            ghFeedback.type === 'ok' ? (
              <p className="text-xs font-medium px-1 text-emerald-700 dark:text-emerald-400">
                {ghFeedback.text}
              </p>
            ) : (
              <div
                role="alert"
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-700 dark:text-rose-300"
              >
                <div>
                  {ghFeedback.title && <span className="font-bold mr-1.5">{ghFeedback.title}:</span>}
                  <span>{ghFeedback.text}</span>
                </div>
                {ghFeedback.canRetry && (
                  <button
                    type="button"
                    disabled={ghLoading}
                    onClick={() => runGitHubImport(ghInput)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg font-semibold bg-rose-600 text-white hover:bg-rose-700 transition cursor-pointer shrink-0"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>Retry</span>
                  </button>
                )}
              </div>
            )
          )}
          {cvFeedback && (
            cvFeedback.type === 'ok' ? (
              <p className="text-xs font-medium px-1 text-emerald-700 dark:text-emerald-400">
                {cvFeedback.text}
              </p>
            ) : (
              <div
                role="alert"
                className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-700 dark:text-rose-300"
              >
                {cvFeedback.title && <span className="font-bold mr-1.5">{cvFeedback.title}:</span>}
                <span>{cvFeedback.text}</span>
              </div>
            )
          )}
        </div>
      </section>

      {/* ==================== STAGE 2: LIVE ANIMATED TEMPLATE CAROUSEL ==================== */}
      <section className="space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div className="space-y-1 min-w-0">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#6366F1] dark:text-[#A5B4FC]">
              Live Showcase Carousel · {activeIndex + 1} / {carouselTemplates.length}
            </span>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-[#1F2328] dark:text-[#E6EDF3]">
              {activeTemplate.name}
            </h2>
            <p className="text-xs sm:text-sm text-[#656D76] dark:text-[#8B949E]">
              {activeTemplate.tagline}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => handleStepCarousel(-1)}
              aria-label="Previous template"
              className="p-2.5 rounded-xl border border-[#D0D7DE] dark:border-[#30363D] bg-white/80 dark:bg-[#161B22]/85 text-[#1F2328] dark:text-[#E6EDF3] hover:border-[#6366F1] transition cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => handleStepCarousel(1)}
              aria-label="Next template"
              className="p-2.5 rounded-xl border border-[#D0D7DE] dark:border-[#30363D] bg-white/80 dark:bg-[#161B22]/85 text-[#1F2328] dark:text-[#E6EDF3] hover:border-[#6366F1] transition cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => openTemplateRoute(activeTemplate, 'preview')}
              className="px-4 py-2.5 rounded-xl text-xs font-semibold bg-[#1F2328] dark:bg-[#E6EDF3] text-white dark:text-[#0D1117] hover:opacity-90 transition cursor-pointer inline-flex items-center gap-1.5"
            >
              <Eye className="w-3.5 h-3.5" />
              <span>Preview & Export</span>
            </button>
            <button
              type="button"
              onClick={() => openTemplateRoute(activeTemplate, 'customize')}
              className="px-4 py-2.5 rounded-xl text-xs font-semibold bg-[#6366F1] hover:bg-[#4F46E5] text-white transition cursor-pointer inline-flex items-center gap-1.5"
            >
              <Sliders className="w-3.5 h-3.5" />
              <span>Customize</span>
            </button>
          </div>
        </div>

        {/* All Template Pills Visible Without Any Scrollbar */}
        <div className="flex flex-wrap items-center gap-2">
          {carouselTemplates.map((tpl, idx) => {
            const isSelected = idx === activeIndex;
            return (
              <button
                key={tpl.id}
                type="button"
                onClick={() => setActiveIndex(idx)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition cursor-pointer ${
                  isSelected
                    ? 'bg-[#6366F1] text-white shadow-sm'
                    : 'bg-white/75 dark:bg-[#161B22]/80 text-[#57606A] dark:text-[#8B949E] border border-[#D0D7DE] dark:border-[#30363D] hover:border-[#6366F1]/50'
                }`}
              >
                {tpl.name}
              </button>
            );
          })}
        </div>

        {/* Spacious Full-View Live Animated Preview Stage (No Inner Scrollbar) */}
        <div className="rounded-3xl border border-[#D0D7DE] dark:border-[#30363D] bg-white/75 dark:bg-[#161B22]/80 backdrop-blur-md p-4 sm:p-6 space-y-4 shadow-xl">
          <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-[#6366F1]/12 text-[#4F46E5] dark:text-[#A5B4FC]">
                {activeCategoryLabel}
              </span>
              <span className="px-2.5 py-1 rounded-full text-[11px] font-medium bg-[#F3F4F6] dark:bg-[#21262D] text-[#57606A] dark:text-[#8B949E]">
                {activeTemplate.document.surfaceMode === 'dark' ? 'Dark Theme' : 'Light Theme'}
              </span>
              <span className="px-2.5 py-1 rounded-full text-[11px] font-medium bg-emerald-500/12 text-emerald-700 dark:text-emerald-300">
                {activeCompiled.stats.svgCount} Self-Hosted Animated SVGs
              </span>
            </div>
            <span className="text-[11px] text-[#656D76] dark:text-[#8B949E]">
              {isPersonalized
                ? `Live data for ${profile.name || profile.username}`
                : 'Live interactive showcase — enter your username above to personalize'}
            </span>
          </div>

          <div className="w-full rounded-2xl">
            <LayoutCanvasPreview
              bundle={activeCompiled}
              doc={activeTemplate.document}
              chromeLabel={`${profile.username || 'username'}/README.md`}
            />
          </div>
        </div>
      </section>

      {/* ==================== STAGE 3: SUPABASE-STYLE 6-CARD BENTO FEATURE MODULE ==================== */}
      <section className="rounded-[20px] border border-[#D0D7DE]/80 dark:border-white/[0.08] bg-[#F6F8FA]/80 dark:bg-[#101113]/92 p-3.5 sm:p-4">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3.5">
          {/* Row 1, Card 1 (col-span-2): Live GitHub GraphQL Telemetry */}
          <a
            href={studioUrl('preview', { template: activeTemplate.id })}
            className="group md:col-span-2 md:h-[310px] relative rounded-[14px] border border-[#D0D7DE]/85 dark:border-white/[0.07] bg-white/95 dark:bg-[#161719] dark:bg-[radial-gradient(ellipse_at_top,rgba(255,255,255,0.03),transparent_65%)] overflow-hidden hover:border-[#6366F1]/50 dark:hover:border-white/[0.18] transition-all duration-200"
          >
            <div className="grid grid-cols-1 sm:grid-cols-12 h-full">
              <div className="sm:col-span-6 flex flex-col justify-between p-6 z-10 gap-4">
                <div className="space-y-3">
                  <span className="w-8 h-8 rounded-lg border border-emerald-500/30 bg-emerald-500/10 text-emerald-400 flex items-center justify-center">
                    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" className="w-4 h-4">
                      <path d="M3 14.5l4-4 3.5 2.5L17 5.5" strokeLinecap="round" strokeLinejoin="round" />
                      <path d="M13.5 5.5H17V9" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </span>
                  <div className="space-y-1.5">
                    <h3 className="text-[16px] font-semibold tracking-tight text-[#1F2328] dark:text-[#F4F4F5]">
                      Live GitHub GraphQL
                    </h3>
                    <p className="text-[12px] leading-relaxed text-[#656D76] dark:text-[#8E9299]">
                      Pull real commits, streaks, 52-week heatmaps, and byte-weighted language stats in seconds.
                    </p>
                  </div>
                </div>
                <ul className="space-y-1.5 text-[11.5px] text-[#57606A] dark:text-[#A1A1AA]">
                  <li className="flex items-center gap-2"><span className="text-emerald-400">✓</span><span>Real GraphQL telemetry</span></li>
                  <li className="flex items-center gap-2"><span className="text-emerald-400">✓</span><span>52-week heatmap &amp; streaks</span></li>
                  <li className="flex items-center gap-2"><span className="text-emerald-400">✓</span><span>Zero third-party downtime</span></li>
                </ul>
              </div>
              <div className="sm:col-span-6 relative h-[180px] sm:h-full flex items-center justify-center overflow-hidden p-4">
                <div
                  className="pointer-events-none absolute inset-0"
                  style={{ background: 'radial-gradient(circle at 55% 50%, rgba(16,185,129,0.16), transparent 68%)' }}
                />
                <svg viewBox="0 0 220 180" fill="none" className="relative w-full max-w-[210px] opacity-85 group-hover:scale-105 transition-transform duration-300">
                  <rect x="16" y="24" width="188" height="132" rx="12" stroke="currentColor" className="text-[#CBD5E1] dark:text-white/10" />
                  <path d="M32 126 L68 96 L104 110 L144 62 L186 76" stroke="#10B981" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
                  <circle cx="144" cy="62" r="4" fill="#10B981" />
                  <circle cx="186" cy="76" r="3.5" fill="#34D399" />
                  <rect x="34" y="42" width="52" height="10" rx="3" fill="currentColor" className="text-black/10 dark:text-white/10" />
                </svg>
              </div>
            </div>
          </a>

          {/* Row 1, Card 2 (col-span-1): Local & AI CV Parser */}
          <a
            href={studioUrl('cv-to-github-readme')}
            className="group md:col-span-1 md:h-[310px] relative rounded-[14px] border border-[#D0D7DE]/85 dark:border-white/[0.07] bg-white/95 dark:bg-[#161719] dark:bg-[radial-gradient(ellipse_at_top,rgba(255,255,255,0.03),transparent_65%)] overflow-hidden flex flex-col hover:border-[#6366F1]/50 dark:hover:border-white/[0.18] transition-all duration-200"
          >
            <div className="px-5 pt-5 pb-2 text-center flex flex-col items-center gap-1.5 z-10">
              <span className="w-7 h-7 rounded-lg border border-sky-500/30 bg-sky-500/10 text-sky-400 flex items-center justify-center">
                <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" className="w-4 h-4">
                  <rect x="4" y="2.5" width="12" height="15" rx="2" />
                  <path d="M7 7h6M7 10.5h6M7 14h3.5" strokeLinecap="round" />
                </svg>
              </span>
              <h3 className="text-[14.5px] font-semibold tracking-tight text-[#1F2328] dark:text-[#F4F4F5] mt-0.5">
                PDF &amp; DOCX CV Parser
              </h3>
              <p className="text-[11.5px] leading-snug text-[#656D76] dark:text-[#8E9299] line-clamp-2">
                Parse resumes locally in your browser with field-level merge toggles.
              </p>
            </div>
            <div className="relative flex-1 flex items-end justify-center px-4 pb-4 overflow-hidden">
              <div
                className="pointer-events-none absolute inset-0"
                style={{ background: 'radial-gradient(circle at 50% 60%, rgba(56,189,248,0.16), transparent 72%)' }}
              />
              <div className="relative w-full space-y-2 [mask-image:linear-gradient(to_bottom,black_55%,transparent_100%)]">
                <div className="grid grid-cols-2 gap-1.5">
                  {['Experience', 'Education', 'Core Skills', 'Projects'].map((pill) => (
                    <div key={pill} className="rounded-md border border-[#D0D7DE] dark:border-white/10 bg-black/[0.03] dark:bg-white/[0.03] px-2.5 py-2 text-[10px] font-mono text-[#57606A] dark:text-[#A1A1AA]">
                      {pill}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </a>

          {/* Row 1, Card 3 (col-span-1): 54 Animated SVG Designs */}
          <a
            href={studioUrl('templates')}
            className="group md:col-span-1 md:h-[310px] relative rounded-[14px] border border-[#D0D7DE]/85 dark:border-white/[0.07] bg-white/95 dark:bg-[#161719] dark:bg-[radial-gradient(ellipse_at_top,rgba(255,255,255,0.03),transparent_65%)] overflow-hidden flex flex-col hover:border-[#6366F1]/50 dark:hover:border-white/[0.18] transition-all duration-200"
          >
            <div className="px-5 pt-5 pb-2 text-center flex flex-col items-center gap-1.5 z-10">
              <span className="w-7 h-7 rounded-lg border border-violet-500/30 bg-violet-500/10 text-violet-400 flex items-center justify-center">
                <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" className="w-4 h-4">
                  <rect x="2.5" y="2.5" width="6.5" height="6.5" rx="1.5" />
                  <rect x="11" y="2.5" width="6.5" height="10" rx="1.5" />
                  <rect x="2.5" y="11" width="6.5" height="6.5" rx="1.5" />
                </svg>
              </span>
              <h3 className="text-[14.5px] font-semibold tracking-tight text-[#1F2328] dark:text-[#F4F4F5] mt-0.5">
                54 Unique Templates
              </h3>
              <p className="text-[11.5px] leading-snug text-[#656D76] dark:text-[#8E9299] line-clamp-2">
                Bento, Terminal, Cyber HUD, Editorial, and Artifact suites — 100% free.
              </p>
            </div>
            <div className="relative flex-1 flex items-center justify-center px-3 overflow-hidden">
              <div
                className="pointer-events-none absolute inset-0"
                style={{ background: 'radial-gradient(circle at 50% 60%, rgba(139,92,246,0.18), transparent 72%)' }}
              />
              <svg viewBox="0 0 180 120" fill="none" className="relative w-full opacity-80 group-hover:scale-105 transition-transform duration-300">
                <ellipse cx="90" cy="70" rx="72" ry="34" stroke="currentColor" className="text-black/10 dark:text-white/10" />
                <ellipse cx="90" cy="70" rx="46" ry="22" stroke="#8B5CF6" strokeOpacity="0.55" />
                <circle cx="132" cy="58" r="4" fill="#A78BFA" />
                <circle cx="52" cy="78" r="3" fill="#38BDF8" />
              </svg>
            </div>
          </a>

          {/* Row 2, Card 4 (col-span-1): IndexedDB Media Vault */}
          <a
            href={studioUrl('customize', { template: activeTemplate.id })}
            className="group md:col-span-1 md:h-[310px] relative rounded-[14px] border border-[#D0D7DE]/85 dark:border-white/[0.07] bg-white/95 dark:bg-[#161719] dark:bg-[radial-gradient(ellipse_at_top,rgba(255,255,255,0.03),transparent_65%)] overflow-hidden flex flex-col hover:border-[#6366F1]/50 dark:hover:border-white/[0.18] transition-all duration-200"
          >
            <div className="px-5 pt-5 pb-2 text-center flex flex-col items-center gap-1.5 z-10">
              <span className="w-7 h-7 rounded-lg border border-amber-500/30 bg-amber-500/10 text-amber-400 flex items-center justify-center">
                <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" className="w-4 h-4">
                  <rect x="3" y="4" width="14" height="12" rx="2" />
                  <circle cx="7.5" cy="8.5" r="1.2" />
                  <path d="M4.5 14l4-3.5 3 2.5 2-2 2.5 3" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </span>
              <h3 className="text-[14.5px] font-semibold tracking-tight text-[#1F2328] dark:text-[#F4F4F5] mt-0.5">
                Local Media Vault
              </h3>
              <p className="text-[11.5px] leading-snug text-[#656D76] dark:text-[#8E9299] line-clamp-2">
                Bundle custom avatars, banners, and GIFs directly in browser IndexedDB.
              </p>
            </div>
            <div className="relative flex-1 flex items-end justify-center px-4 pb-3 overflow-hidden">
              <div className="grid grid-cols-4 gap-1.5 w-full [mask-image:linear-gradient(to_bottom,black_55%,transparent_100%)]">
                {Array.from({ length: 8 }).map((_, idx) => (
                  <div
                    key={idx}
                    className={`aspect-square rounded-md border flex items-center justify-center ${
                      idx === 2
                        ? 'border-amber-400/50 bg-amber-500/10 text-amber-400'
                        : 'border-[#D0D7DE]/70 dark:border-white/10 bg-black/[0.02] dark:bg-white/[0.02] text-[#8E9299]/50'
                    }`}
                  >
                    <span className="text-[9px] font-mono">{idx === 2 ? 'GIF' : 'SVG'}</span>
                  </div>
                ))}
              </div>
            </div>
          </a>

          {/* Row 2, Card 5 (col-span-1): Split-Row Studio */}
          <a
            href={studioUrl('customize', { template: activeTemplate.id })}
            className="group md:col-span-1 md:h-[310px] relative rounded-[14px] border border-[#D0D7DE]/85 dark:border-white/[0.07] bg-white/95 dark:bg-[#161719] dark:bg-[radial-gradient(ellipse_at_top,rgba(255,255,255,0.03),transparent_65%)] overflow-hidden flex flex-col hover:border-[#6366F1]/50 dark:hover:border-white/[0.18] transition-all duration-200"
          >
            <div className="px-5 pt-5 pb-2 text-center flex flex-col items-center gap-1.5 z-10">
              <span className="w-7 h-7 rounded-lg border border-pink-500/30 bg-pink-500/10 text-pink-400 flex items-center justify-center">
                <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" className="w-4 h-4">
                  <path d="M4 6h12M4 10h7M4 14h10" strokeLinecap="round" />
                </svg>
              </span>
              <h3 className="text-[14.5px] font-semibold tracking-tight text-[#1F2328] dark:text-[#F4F4F5] mt-0.5">
                Split-Row Studio
              </h3>
              <p className="text-[11.5px] leading-snug text-[#656D76] dark:text-[#8E9299] line-clamp-2">
                Swap 50/50, 60/40, and 40/60 rows with 80+ section variants.
              </p>
            </div>
            <div className="relative flex-1 flex items-center justify-center px-4 overflow-hidden">
              <div
                className="pointer-events-none absolute inset-0"
                style={{ background: 'radial-gradient(circle at 50% 60%, rgba(236,72,153,0.16), transparent 72%)' }}
              />
              <div className="relative w-full space-y-2 [mask-image:linear-gradient(to_bottom,black_65%,transparent_100%)]">
                <div className="grid grid-cols-12 gap-1.5">
                  <div className="col-span-7 h-9 rounded-md border border-pink-400/40 bg-pink-500/10" />
                  <div className="col-span-5 h-9 rounded-md border border-[#D0D7DE] dark:border-white/10 bg-white/[0.03]" />
                </div>
                <div className="grid grid-cols-12 gap-1.5">
                  <div className="col-span-5 h-9 rounded-md border border-[#D0D7DE] dark:border-white/10 bg-white/[0.03]" />
                  <div className="col-span-7 h-9 rounded-md border border-emerald-400/40 bg-emerald-500/10" />
                </div>
              </div>
            </div>
          </a>

          {/* Row 2, Card 6 (col-span-2): Zero-Watermark ZIP Export */}
          <a
            href={studioUrl('preview', { template: activeTemplate.id })}
            className="group md:col-span-2 md:h-[310px] relative rounded-[14px] border border-[#D0D7DE]/85 dark:border-white/[0.07] bg-white/95 dark:bg-[#161719] dark:bg-[radial-gradient(ellipse_at_top,rgba(255,255,255,0.03),transparent_65%)] overflow-hidden hover:border-[#6366F1]/50 dark:hover:border-white/[0.18] transition-all duration-200"
          >
            <div className="grid grid-cols-1 sm:grid-cols-12 h-full">
              <div className="sm:col-span-6 flex flex-col justify-between p-6 z-10 gap-4">
                <div className="space-y-3">
                  <span className="w-8 h-8 rounded-lg border border-indigo-500/30 bg-indigo-500/10 text-indigo-400 flex items-center justify-center">
                    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" className="w-4 h-4">
                      <path d="M10 3v9m0 0l-3.5-3.5M10 12l3.5-3.5M4 15.5h12" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </span>
                  <div className="space-y-1.5">
                    <h3 className="text-[16px] font-semibold tracking-tight text-[#1F2328] dark:text-[#F4F4F5]">
                      One-Click ZIP Export
                    </h3>
                    <p className="text-[12px] leading-relaxed text-[#656D76] dark:text-[#8E9299]">
                      Download clean README.md, Dark/Light &lt;picture&gt; SVGs inside assets/, and an upload guide.
                    </p>
                  </div>
                </div>
                <div className="space-y-1.5 text-[11.5px] text-[#57606A] dark:text-[#A1A1AA]">
                  <div className="flex items-center gap-2"><span className="text-indigo-400">✓</span><span>README.md + assets/</span></div>
                  <div className="flex items-center gap-2"><span className="text-indigo-400">✓</span><span>GitHub Camo safe</span></div>
                </div>
              </div>
              <div className="sm:col-span-6 relative h-[180px] sm:h-full flex items-center justify-center overflow-hidden p-4">
                <div
                  className="pointer-events-none absolute inset-0"
                  style={{ background: 'radial-gradient(circle at 55% 50%, rgba(99,102,241,0.20), transparent 68%)' }}
                />
                <svg viewBox="0 0 180 160" fill="none" className="relative w-full max-w-[165px] opacity-90 group-hover:scale-105 transition-transform duration-300">
                  <polygon points="90,22 146,54 146,114 90,146 34,114 34,54" stroke="#6366F1" strokeOpacity="0.65" strokeWidth="1.5" fill="#6366F1" fillOpacity="0.08" />
                  <path d="M90 22 V84 M90 84 L146 54 M90 84 L34 54 M90 84 V146" stroke="#818CF8" strokeOpacity="0.45" strokeWidth="1.2" />
                  <circle cx="90" cy="84" r="4" fill="#A5B4FC" />
                  <circle cx="62" cy="68" r="2.5" fill="#34D399" />
                  <circle cx="118" cy="98" r="2.5" fill="#38BDF8" />
                </svg>
              </div>
            </div>
          </a>
        </div>
      </section>
    </div>
  );
}
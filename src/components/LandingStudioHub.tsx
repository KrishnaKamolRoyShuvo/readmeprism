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

      {/* ==================== STAGE 3: 3-STEP WORKFLOW HIGHLIGHTS ==================== */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {[
          {
            step: '01',
            title: 'Connect GitHub or CV',
            desc: 'Pull real GraphQL commits, streaks, 52-week heatmaps, and byte-weighted languages — or parse any PDF/DOCX resume locally.',
            href: studioUrl('preview', { template: activeTemplate.id }),
            cta: 'Open Preview →',
          },
          {
            step: '02',
            title: 'Compare & Customize',
            desc: 'Compare GitHub Only vs. GitHub + CV side-by-side, tune typography, swap split-row ratios, add pure-SVG motion, and upload GIFs.',
            href: studioUrl('customize', { template: activeTemplate.id }),
            cta: 'Launch Studio →',
          },
          {
            step: '03',
            title: 'One-Click ZIP Export',
            desc: 'Download README.md, every dark/light SVG and uploaded media asset inside assets/, plus a personalized upload guide.',
            href: studioUrl('templates'),
            cta: 'Explore All Templates →',
          },
        ].map((card) => (
          <div
            key={card.step}
            className="glow-card rounded-2xl border border-[#D0D7DE] dark:border-[#30363D] bg-white/75 dark:bg-[#161B22]/80 backdrop-blur-md p-5 flex flex-col justify-between gap-4"
          >
            <div className="space-y-2">
              <span className="inline-block font-mono text-xs font-extrabold text-[#6366F1] dark:text-[#A5B4FC]">
                STEP {card.step}
              </span>
              <h3 className="text-base font-bold text-[#1F2328] dark:text-[#E6EDF3]">
                {card.title}
              </h3>
              <p className="text-xs leading-relaxed text-[#656D76] dark:text-[#8B949E]">
                {card.desc}
              </p>
            </div>
            <a
              href={card.href}
              className="text-xs font-semibold text-[#6366F1] dark:text-[#818CF8] hover:underline"
            >
              {card.cta}
            </a>
          </div>
        ))}
      </section>
    </div>
  );
}
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type SyntheticEvent,
} from 'react';
import {
  ArrowRight,
  CheckCircle2,
  FileText,
  RefreshCw,
  RotateCcw,
  ScanLine,
  ShieldCheck,
} from 'lucide-react';
import {
  STUDIO_TEMPLATES,
  cloneTemplateDocument,
  getStudioTemplateById,
} from '../lib/studioTemplates';
import type { StudioTemplateDefinition } from '../lib/layoutTypes';
import {
  fetchGitHubProfile,
  searchGitHubSuggestions,
  validateGitHubUsernameInput,
  type GitHubUserSuggestion,
} from '../lib/github';
import { formatFriendlyError } from '../lib/errorMessages';
import {
  clearStudioSessionData,
  createEmptyStudioState,
  hasLayoutCustomizations,
  hasUserImportedData,
  loadStudioState,
  resolveStudioProfile,
  studioUrl,
  summarizeCvAdditions,
  updateStudioState,
  type StudioSessionState,
} from '../lib/studioStore';
import TemplateCoverflowCarousel from './TemplateCoverflowCarousel';
import { PrivacyPanel } from './PrivacyPanel';

export default function LandingStudioHub() {
  const [studio, setStudio] = useState<StudioSessionState>(() => createEmptyStudioState());
  const [activeTemplate, setActiveTemplate] = useState<StudioTemplateDefinition>(
    () => STUDIO_TEMPLATES[0]
  );

  // GitHub search + autocomplete state
  const [ghInput, setGhInput] = useState('');
  const [suggestions, setSuggestions] = useState<GitHubUserSuggestion[]>([]);
  const [searchErrorKind, setSearchErrorKind] = useState<'offline' | 'rate-limit' | null>(null);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [ghLoading, setGhLoading] = useState(false);
  const [ghStep, setGhStep] = useState<string | null>(null);
  const [ghFeedback, setGhFeedback] = useState<{
    type: 'ok' | 'err';
    title?: string;
    text: string;
    canRetry?: boolean;
  } | null>(null);

  const blurTimerRef = useRef<number | null>(null);
  const stepTimersRef = useRef<number[]>([]);

  const clearStepTimers = () => {
    for (const tid of stepTimersRef.current) window.clearTimeout(tid);
    stepTimersRef.current = [];
  };

  useEffect(() => {
    return () => {
      if (blurTimerRef.current !== null) {
        window.clearTimeout(blurTimerRef.current);
      }
      clearStepTimers();
    };
  }, []);

  useEffect(() => {
    const loaded = loadStudioState();
    setStudio(loaded);
    if (loaded.githubPatch?.username) {
      setGhInput(loaded.githubPatch.username);
    }
  }, []);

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

  const isPersonalized = hasUserImportedData(studio);
  const hasSavedDraft = isPersonalized || hasLayoutCustomizations(studio);
  const savedTemplateId = studio.selectedTemplateId || activeTemplate.id;
  const savedTemplateName = useMemo(
    () => getStudioTemplateById(savedTemplateId).name,
    [savedTemplateId]
  );
  const profile = useMemo(
    () => resolveStudioProfile(studio, 'combined', true),
    [studio]
  );
  const cvSummary = useMemo(
    () => summarizeCvAdditions(studio.githubPatch, studio.cvPatch),
    [studio.githubPatch, studio.cvPatch]
  );

  const runGitHubImport = async (rawUsername: string) => {
    const check = validateGitHubUsernameInput(rawUsername);
    if (!check.ok) {
      setShowSuggestions(false);
      setGhFeedback({
        type: 'err',
        title: check.title,
        text: check.message,
        canRetry: false,
      });
      return;
    }

    const target = check.username;
    setShowSuggestions(false);
    setGhLoading(true);
    setGhFeedback(null);
    clearStepTimers();
    setGhStep('Reading your GitHub profile...');
    stepTimersRef.current.push(
      window.setTimeout(() => setGhStep('Counting languages & repositories...'), 900),
      window.setTimeout(() => setGhStep('Building your live preview...'), 2200)
    );
    try {
      const res = await fetchGitHubProfile(target);
      const selectedId = activeTemplate.id;
      const next = updateStudioState((prev) => ({
        ...prev,
        githubPatch: res.patch,
        githubImportedAt: Date.now(),
        selectedTemplateId: selectedId,
        baseDocument: cloneTemplateDocument(selectedId),
        activeDocument: cloneTemplateDocument(selectedId),
      }));
      setStudio(next);
      setGhInput(res.patch.username || target);
      clearStepTimers();
      setGhStep('Building your live preview...');
      window.location.href = studioUrl('preview', { template: selectedId });
    } catch (err) {
      clearStepTimers();
      setGhStep(null);
      const friendly = formatFriendlyError(err, 'github');
      setGhFeedback({
        type: 'err',
        title: friendly.title,
        text: friendly.message,
        canRetry: friendly.canRetry,
      });
      setGhLoading(false);
    }
  };

  const handleStartOver = () => {
    clearStudioSessionData();
    setStudio(createEmptyStudioState());
    setGhInput('');
    setGhFeedback(null);
    setGhStep(null);
  };

  const handleGitHubSubmit = async (e: SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault();
    await runGitHubImport(ghInput);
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

  return (
    <div className="rp-page-stack w-full">
      {/* ==================== STAGE 1: CLEAN MINIMAL HERO ==================== */}
      <section id="builder" className="text-center pt-4 sm:pt-8 scroll-mt-28">
        <div className="liquid-glass-pill inline-flex items-center gap-2 px-4 py-1.5 rounded-full text-xs font-semibold text-[#059669] dark:text-[#00D492]">
          <span>Free · Local-First · No Sign-Up · Self-Hosted SVGs</span>
        </div>

        <h1 className="mt-6 max-w-2xl mx-auto text-3xl sm:text-5xl font-extrabold tracking-tight text-[#1F2328] dark:text-[#E6EDF3] leading-[1.12]">
          Make your GitHub profile <span className="text-[#6366F1] dark:text-[#818CF8]">README</span> in minutes.
        </h1>

        {/* Clean Liquid Glass Entry Dock */}
        <div className="mt-10 sm:mt-11 max-w-2xl mx-auto rounded-2xl liquid-glass liquid-glass-refract p-3 sm:p-3.5 space-y-3 text-left">
          <form onSubmit={handleGitHubSubmit} className="flex flex-col sm:flex-row gap-2.5 sm:gap-3">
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
                placeholder="GitHub username (e.g. octocat)"
                aria-label="GitHub username"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                className="w-full px-4 py-2.5 sm:py-3 rounded-xl text-sm liquid-glass-input text-[#1F2328] dark:text-[#E6EDF3] placeholder:text-[#656D76] dark:placeholder:text-[#8B949E] focus:outline-none focus:border-[#6366F1]"
              />

              {showSuggestions && (suggestions.length > 0 || searchErrorKind) && (
                <ul className="absolute left-0 right-0 top-full mt-2 z-30 rounded-2xl liquid-glass-elevated overflow-hidden divide-y divide-black/10 dark:divide-white/10">
                  {searchErrorKind && suggestions.length === 0 ? (
                    <li className="px-3.5 py-2.5 text-xs text-[#656D76] dark:text-[#8B949E]">
                      {searchErrorKind === 'rate-limit'
                        ? 'GitHub search limit reached — type your exact username and click Load GitHub.'
                        : 'Connection unavailable for suggestions — check your internet connection.'}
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
                          className="w-full flex items-center gap-3 px-3.5 py-2.5 text-left hover:bg-black/5 dark:hover:bg-white/10 transition cursor-pointer"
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
              className="px-5 py-2.5 sm:py-3 rounded-xl text-sm font-semibold bg-[#6366F1] hover:bg-[#4F46E5] text-white disabled:opacity-50 transition cursor-pointer shrink-0 inline-flex items-center justify-center gap-2 shadow-md shadow-[#6366F1]/25"
            >
              <span>{ghLoading ? 'Loading...' : 'Load GitHub'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          {ghLoading && ghStep && (
            <div
              role="status"
              aria-live="polite"
              className="flex items-center gap-2 px-1 text-xs font-medium text-[#6366F1] dark:text-[#818CF8]"
            >
              <RefreshCw className="w-3.5 h-3.5 animate-spin shrink-0" />
              <span>{ghStep}</span>
            </div>
          )}

          {isPersonalized && (
            <div className="flex flex-wrap items-center justify-between gap-2 px-1 pt-2 text-xs border-t border-[#D0D7DE]/60 dark:border-[#30363D]/60">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 font-semibold text-[#059669] dark:text-[#00D492]">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>
                    Active profile: {profile.name || profile.username}
                    {studio.githubPatch ? ` (@${studio.githubPatch.username})` : ''}
                  </span>
                </span>
                {cvSummary.hasCv &&
                  cvSummary.badges.slice(0, 3).map((b) => (
                    <span
                      key={b}
                      className="px-2 py-0.5 rounded-full text-[10.5px] font-semibold bg-[#059669]/12 dark:bg-[#00D492]/12 text-[#059669] dark:text-[#00D492]"
                    >
                      CV: {b}
                    </span>
                  ))}
              </div>
              <a
                href={studioUrl('preview', { template: activeTemplate.id })}
                className="font-semibold text-[#6366F1] dark:text-[#818CF8] hover:underline"
              >
                Preview your profile →
              </a>
            </div>
          )}

          {ghFeedback && ghFeedback.type === 'err' && (
            <div
              role="alert"
              className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-700 dark:text-rose-300"
            >
              <div>
                {ghFeedback.title && <span className="font-bold mr-1.5">{ghFeedback.title}:{' '}</span>}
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
          )}
        </div>

        {/* Minimal Helper Actions Below Dock (keeps dock strictly 672×76 when idle) */}
        <div className="mt-3 mb-6 sm:mb-8 flex flex-wrap items-center justify-center gap-x-3 gap-y-1.5 text-xs text-[#656D76] dark:text-[#8B949E]">
          <button
            type="button"
            onClick={() => openTemplateRoute(activeTemplate, 'preview')}
            className="font-semibold text-[#1F2328] dark:text-[#E6EDF3] hover:text-[#6366F1] dark:hover:text-[#818CF8] transition cursor-pointer"
          >
            Try a demo profile
          </button>
          <span aria-hidden="true">·</span>
          <a
            href={studioUrl('cv-to-github-readme')}
            className="font-semibold text-[#6366F1] dark:text-[#818CF8] hover:underline"
          >
            or start from your CV
          </a>
        </div>

        {/* Continue Your Draft Bar (N32) */}
        {hasSavedDraft && (
          <div className="-mt-3 mb-6 sm:mb-8 max-w-2xl mx-auto flex flex-wrap items-center justify-between gap-2.5 rounded-2xl liquid-glass px-4 py-2.5 text-xs">
            <a
              href={studioUrl('customize', { template: savedTemplateId })}
              className="font-semibold text-[#1F2328] dark:text-[#E6EDF3] hover:text-[#6366F1] dark:hover:text-[#818CF8] transition"
            >
              Continue your draft ({savedTemplateName}) →
            </a>
            <div className="flex items-center gap-3 shrink-0">
              <a
                href={studioUrl('preview', { template: savedTemplateId })}
                className="font-medium text-[#656D76] dark:text-[#8B949E] hover:text-[#6366F1] dark:hover:text-[#818CF8] transition"
              >
                Preview
              </a>
              <button
                type="button"
                onClick={handleStartOver}
                className="font-medium text-rose-600 dark:text-rose-400 hover:underline cursor-pointer"
              >
                Start over
              </button>
            </div>
          </div>
        )}
      </section>

      {/* ==================== STAGE 2: 3D COVERFLOW CAROUSEL ==================== */}
      <section className="space-y-6 sm:space-y-8">
        <div className="text-center space-y-2">
          <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#1F2328] dark:text-[#E6EDF3]">
            Explore Designs
          </h2>
          <p className="text-xs sm:text-sm font-medium text-[#1F2328]/85 dark:text-[#8B949E]">
            Browse curated designs — click or drag any card, or load your GitHub above to preview with real stats.
          </p>
        </div>

        <TemplateCoverflowCarousel
          templates={STUDIO_TEMPLATES}
          profile={profile}
          onActiveTemplateChange={setActiveTemplate}
          onPreview={(tpl) => openTemplateRoute(tpl, 'preview')}
          onCustomize={(tpl) => openTemplateRoute(tpl, 'customize')}
        />

        <div className="text-center pt-2">
          <a
            href={studioUrl('templates')}
            className="liquid-glass-pill inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl text-xs font-semibold text-[#1F2328] dark:text-[#E6EDF3] hover:border-[#6366F1]/60 transition"
          >
            <span>Explore all {STUDIO_TEMPLATES.length} designs</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </a>
        </div>
      </section>

      {/* ==================== STAGE 3: FOUR PLAIN HIGHLIGHTS ==================== */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 rp-grid-gap">
        <article className="liquid-glass liquid-glass-refract glow-card rounded-2xl rp-card-pad space-y-3 flex flex-col">
          <ShieldCheck className="w-5 h-5 text-[#059669] dark:text-[#00D492]" />
          <h3 className="text-sm font-bold text-[#1F2328] dark:text-[#E6EDF3]">
            Self-Hosted SVGs
          </h3>
          <p className="text-xs leading-relaxed text-[#656D76] dark:text-[#8B949E]">
            Every stat card lives inside your repository&apos;s <code className="font-mono text-[11px]">assets/</code> folder — no third-party servers going down or hitting rate limits.
          </p>
        </article>

        <article className="liquid-glass liquid-glass-refract glow-card rounded-2xl rp-card-pad space-y-3 flex flex-col">
          <FileText className="w-5 h-5 text-[#6366F1] dark:text-[#818CF8]" />
          <h3 className="text-sm font-bold text-[#1F2328] dark:text-[#E6EDF3]">
            Local CV Merge
          </h3>
          <p className="text-xs leading-relaxed text-[#656D76] dark:text-[#8B949E]">
            Drop a PDF, DOCX, TXT, or MD resume on the <a href={studioUrl('cv-to-github-readme')} className="text-[#6366F1] dark:text-[#818CF8] hover:underline">CV to README</a> page to fill bio, education, and experience locally.
          </p>
        </article>

        <article className="liquid-glass liquid-glass-refract glow-card rounded-2xl rp-card-pad space-y-3 flex flex-col">
          <ScanLine className="w-5 h-5 text-[#059669] dark:text-[#00D492]" />
          <h3 className="text-sm font-bold text-[#1F2328] dark:text-[#E6EDF3]">
            Screenshot to README
          </h3>
          <p className="text-xs leading-relaxed text-[#656D76] dark:text-[#8B949E]">
            Upload a screenshot of a profile layout you like on the{' '}
            <a
              href={studioUrl('screenshot-to-github-readme')}
              className="text-[#6366F1] dark:text-[#818CF8] hover:underline"
            >
              Screenshot to README
            </a>{' '}
            page to recreate its row structure with optional AI vision.
          </p>
        </article>

        <article className="liquid-glass liquid-glass-refract glow-card rounded-2xl rp-card-pad space-y-3 flex flex-col">
          <RefreshCw className="w-5 h-5 text-[#6366F1] dark:text-[#818CF8]" />
          <h3 className="text-sm font-bold text-[#1F2328] dark:text-[#E6EDF3]">
            Auto-Refresh Action
          </h3>
          <p className="text-xs leading-relaxed text-[#656D76] dark:text-[#8B949E]">
            Optionally bundle a GitHub Action that updates your stats on a schedule using your repository&apos;s built-in <code className="font-mono text-[11px]">GITHUB_TOKEN</code>.
          </p>
        </article>
      </section>

      {/* ==================== STAGE 4: SHARED PRIVACY PANEL ==================== */}
      <PrivacyPanel id="privacy" />
    </div>
  );
}

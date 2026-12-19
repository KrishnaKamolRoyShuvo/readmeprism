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
  FileText,
  RefreshCw,
  RotateCcw,
  ScanLine,
  ShieldCheck,
  Upload,
} from 'lucide-react';
import {
  STUDIO_TEMPLATES,
  cloneTemplateDocument,
  getCarouselTemplates,
} from '../lib/studioTemplates';
import type { StudioTemplateDefinition } from '../lib/layoutTypes';
import {
  fetchGitHubProfile,
  searchGitHubSuggestions,
  type GitHubUserSuggestion,
} from '../lib/github';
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
import TemplateCoverflowCarousel from './TemplateCoverflowCarousel';
import { PrivacyPanel } from './PrivacyPanel';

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

  const isPersonalized = hasUserImportedData(studio);
  const profile = useMemo(
    () => resolveStudioProfile(studio, 'combined', true),
    [studio]
  );
  const cvSummary = useMemo(
    () => summarizeCvAdditions(studio.githubPatch, studio.cvPatch),
    [studio.githubPatch, studio.cvPatch]
  );

  const runGitHubImport = async (rawUsername: string) => {
    const target = rawUsername.trim();
    if (!target) return;
    setShowSuggestions(false);
    setGhLoading(true);
    setGhFeedback(null);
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
      window.location.href = studioUrl('preview', { template: selectedId });
    } catch (err) {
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
      const { parseCVFile } = await import('../lib/cvParser');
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
          : `CV parsed (${parsed.source === 'ai' ? 'AI-refined' : 'Local browser'}): ${summaryText}`,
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

  return (
    <div className="max-w-7xl mx-auto space-y-14">
      {/* ==================== STAGE 1: CLEAN MINIMAL HERO ==================== */}
      <section id="builder" className="text-center space-y-6 pt-3 sm:pt-6 scroll-mt-24">
        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-medium bg-white/75 dark:bg-[#161B22]/80 text-[#57606A] dark:text-[#A5B4FC] border border-[#D0D7DE] dark:border-[#30363D]">
          <span>Free · Local-First · No Sign-Up · Self-Hosted SVGs</span>
        </div>

        <div className="space-y-3 max-w-2xl mx-auto">
          <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-[#1F2328] dark:text-[#E6EDF3] leading-[1.12]">
            Make your GitHub profile README in minutes.
          </h1>
          <p className="text-sm sm:text-base text-[#656D76] dark:text-[#8B949E] leading-relaxed">
            Load your GitHub stats or upload a resume, pick a design, and download a
            ready-to-upload folder with self-hosted SVGs.
          </p>
        </div>

        {/* Unified Entry Card */}
        <div className="max-w-2xl mx-auto rounded-3xl border border-[#D0D7DE] dark:border-[#30363D] bg-white/85 dark:bg-[#161B22]/90 backdrop-blur-md p-4 sm:p-5 shadow-lg space-y-3 text-left">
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
                placeholder="GitHub username (e.g. torvalds)"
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
              <span>{ghLoading ? 'Loading...' : 'Load GitHub'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>

            <input
              ref={cvInputRef}
              type="file"
              aria-label="Upload CV file (PDF, DOCX, TXT, or Markdown)"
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

          {/* Clear Opt-In AI Disclosure */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs px-1">
            <label className="inline-flex items-center gap-2 cursor-pointer text-[11.5px] text-[#656D76] dark:text-[#8B949E]">
              <input
                type="checkbox"
                checked={Boolean(studio.aiCvEnhancementEnabled)}
                onChange={(e) => handleToggleAiCv(e.target.checked)}
                className="rounded border-[#D0D7DE] dark:border-[#30363D] accent-[#6366F1]"
              />
              <span>Optional: refine CV extraction with AI (text is not stored)</span>
            </label>
            <a
              href="#privacy"
              className="text-[11px] font-medium text-[#6366F1] dark:text-[#A5B4FC] hover:underline"
            >
              Privacy details
            </a>
          </div>

          {isPersonalized && (
            <div className="flex flex-wrap items-center justify-between gap-2 px-1 pt-1 text-xs border-t border-[#D0D7DE]/60 dark:border-[#30363D]/60">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-700 dark:text-emerald-400">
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
                      className="px-2 py-0.5 rounded-full text-[10.5px] font-semibold bg-emerald-500/12 text-emerald-700 dark:text-emerald-300"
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
          )}

          {cvFeedback &&
            (cvFeedback.type === 'ok' ? (
              <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs text-emerald-700 dark:text-emerald-400">
                <span className="font-medium">{cvFeedback.text}</span>
                <a
                  href={studioUrl('preview', { template: activeTemplate.id })}
                  className="font-semibold underline shrink-0"
                >
                  Preview your profile →
                </a>
              </div>
            ) : (
              <div
                role="alert"
                className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-700 dark:text-rose-300"
              >
                {cvFeedback.title && <span className="font-bold mr-1.5">{cvFeedback.title}:</span>}
                <span>{cvFeedback.text}</span>
              </div>
            ))}
        </div>

        {/* Subtle Screenshot-to-Design Highlight */}
        <div className="flex justify-center">
          <a
            href={studioUrl('customize', { labs: 'screenshot' })}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs font-medium bg-white/70 dark:bg-[#161B22]/75 border border-[#D0D7DE] dark:border-[#30363D] text-[#57606A] dark:text-[#C9D1D9] hover:border-[#6366F1]/60 hover:text-[#6366F1] dark:hover:text-[#A5B4FC] transition"
          >
            <ScanLine className="w-3.5 h-3.5 text-[#6366F1]" />
            <span>Have a layout screenshot? Clone its structure in Studio Labs</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </a>
        </div>
      </section>

      {/* ==================== STAGE 2: 3D COVERFLOW CAROUSEL ==================== */}
      <section className="space-y-6">
        <div className="text-center space-y-1.5">
          <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#1F2328] dark:text-[#E6EDF3]">
            Explore Designs
          </h2>
          <p className="text-xs sm:text-sm text-[#656D76] dark:text-[#8B949E]">
            Browse featured layouts — click any card to bring it forward, or load your GitHub above to preview with real stats.
          </p>
        </div>

        <TemplateCoverflowCarousel
          templates={carouselTemplates}
          profile={profile}
          activeIndex={activeIndex}
          onChangeIndex={setActiveIndex}
          onPreview={(tpl) => openTemplateRoute(tpl, 'preview')}
          onCustomize={(tpl) => openTemplateRoute(tpl, 'customize')}
        />

        <div className="text-center pt-1">
          <a
            href={studioUrl('templates')}
            className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl text-xs font-semibold border border-[#D0D7DE] dark:border-[#30363D] bg-white/80 dark:bg-[#161B22]/85 text-[#1F2328] dark:text-[#E6EDF3] hover:border-[#6366F1]/60 transition"
          >
            <span>Explore all {STUDIO_TEMPLATES.length} designs</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </a>
        </div>
      </section>

      {/* ==================== STAGE 3: FOUR PLAIN HIGHLIGHTS ==================== */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <article className="rounded-2xl border border-[#D0D7DE] dark:border-[#30363D] bg-white/75 dark:bg-[#161B22]/80 backdrop-blur-md p-5 space-y-2">
          <ShieldCheck className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
          <h3 className="text-sm font-bold text-[#1F2328] dark:text-[#E6EDF3]">
            Self-Hosted SVGs
          </h3>
          <p className="text-xs leading-relaxed text-[#656D76] dark:text-[#8B949E]">
            Every stat card lives inside your repository&apos;s <code className="font-mono text-[11px]">assets/</code> folder — no third-party servers going down or hitting rate limits.
          </p>
        </article>

        <article className="rounded-2xl border border-[#D0D7DE] dark:border-[#30363D] bg-white/75 dark:bg-[#161B22]/80 backdrop-blur-md p-5 space-y-2">
          <FileText className="w-5 h-5 text-[#6366F1] dark:text-[#A5B4FC]" />
          <h3 className="text-sm font-bold text-[#1F2328] dark:text-[#E6EDF3]">
            Local CV Merge
          </h3>
          <p className="text-xs leading-relaxed text-[#656D76] dark:text-[#8B949E]">
            Drop a PDF, DOCX, TXT, or MD resume to fill bio, education, and experience locally. Toggle each section before exporting.
          </p>
        </article>

        <article className="rounded-2xl border border-[#D0D7DE] dark:border-[#30363D] bg-white/75 dark:bg-[#161B22]/80 backdrop-blur-md p-5 space-y-2">
          <ScanLine className="w-5 h-5 text-sky-600 dark:text-sky-400" />
          <h3 className="text-sm font-bold text-[#1F2328] dark:text-[#E6EDF3]">
            Screenshot-to-Layout Labs
          </h3>
          <p className="text-xs leading-relaxed text-[#656D76] dark:text-[#8B949E]">
            Upload a screenshot of a profile layout you like to recreate its row structure inside the editor using optional AI vision.
          </p>
        </article>

        <article className="rounded-2xl border border-[#D0D7DE] dark:border-[#30363D] bg-white/75 dark:bg-[#161B22]/80 backdrop-blur-md p-5 space-y-2">
          <RefreshCw className="w-5 h-5 text-amber-600 dark:text-amber-400" />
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

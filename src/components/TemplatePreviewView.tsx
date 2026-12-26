import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type SyntheticEvent,
} from 'react';
import {
  STUDIO_TEMPLATES,
  cloneTemplateDocument,
  getCarouselTemplates,
  getStudioTemplateById,
} from '../lib/studioTemplates';
import type { LayoutDocument } from '../lib/layoutTypes';
import {
  collectDocumentMediaIds,
  compileLayoutDocument,
} from '../lib/layoutCompiler';
import { loadMediaMap, type StoredMediaRecord } from '../lib/mediaStore';
import { fetchGitHubProfile } from '../lib/github';
import { formatFriendlyError } from '../lib/errorMessages';
import {
  createEmptyStudioState,
  hasLayoutCustomizations,
  hasUserImportedData,
  loadStudioState,
  resolveStudioProfile,
  studioUrl,
  subscribeStudioState,
  summarizeCvAdditions,
  updateStudioState,
  type StudioSessionState,
} from '../lib/studioStore';
import LayoutCanvasPreview, { getCamoSafetyStatus } from './LayoutCanvasPreview';
import { BundleInspectorModal } from './BundleInspectorModal';
import { copyTextToClipboard } from '../lib/clipboard';
import { DEFAULT_AUTO_REFRESH } from '../lib/autoRefresh';
import {
  runProfileHealthLint,
  type ProfileHealthFixAction,
} from '../lib/profileHealthLint';
import { dedupeSkills } from '../lib/skillBadges';

type PreviewCompareMode = 'single' | 'compare-cv' | 'compare-design';

export default function TemplatePreviewView() {
  const [studio, setStudio] = useState<StudioSessionState>(() => createEmptyStudioState());
  const [hydrated, setHydrated] = useState(false);
  const [mediaMap, setMediaMap] = useState<Record<string, StoredMediaRecord>>({});

  const [ghInput, setGhInput] = useState('');
  const [ghLoading, setGhLoading] = useState(false);
  const [ghMessage, setGhMessage] = useState<{
    type: 'ok' | 'err';
    text: string;
    canRetry?: boolean;
  } | null>(null);

  const [cvLoading, setCvLoading] = useState(false);
  const [cvMessage, setCvMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);
  const cvInputRef = useRef<HTMLInputElement | null>(null);

  const [compareMode, setCompareMode] = useState<PreviewCompareMode>('single');
  const [showMarkdown, setShowMarkdown] = useState(false);
  const [sandboxImgPreview, setSandboxImgPreview] = useState(false);
  const [previewViewport, setPreviewViewport] = useState<'desktop' | 'mobile'>('desktop');
  const [copyFeedback, setCopyFeedback] = useState(false);
  const [copyNoticeVisible, setCopyNoticeVisible] = useState(false);
  const [exportingZip, setExportingZip] = useState(false);
  const [exportingAssets, setExportingAssets] = useState(false);
  const [inspectorOpen, setInspectorOpen] = useState(false);

  // Sync URL ?template= param with persistent studioStore on mount
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const paramTemplate = params.get('template');
    const current = loadStudioState();

    const targetTemplate = getStudioTemplateById(
      paramTemplate || current.selectedTemplateId
    );

    const needsFreshDoc =
      !current.activeDocument ||
      !current.baseDocument ||
      (paramTemplate !== null && current.selectedTemplateId !== targetTemplate.id);

    const synced = needsFreshDoc
      ? updateStudioState((prev) => ({
          ...prev,
          selectedTemplateId: targetTemplate.id,
          baseDocument: cloneTemplateDocument(targetTemplate.id),
          activeDocument: cloneTemplateDocument(targetTemplate.id),
        }))
      : current;

    setStudio(synced);
    if (synced.githubPatch?.username) {
      setGhInput(synced.githubPatch.username);
    }
    setHydrated(true);

    return subscribeStudioState((next) => {
      setStudio(next);
    });
  }, []);

  const templateDef = useMemo(
    () => getStudioTemplateById(studio.selectedTemplateId),
    [studio.selectedTemplateId]
  );

  const activeDoc: LayoutDocument = useMemo(
    () => studio.activeDocument ?? templateDef.document,
    [studio.activeDocument, templateDef.document]
  );

  const baseDoc: LayoutDocument = useMemo(
    () => studio.baseDocument ?? templateDef.document,
    [studio.baseDocument, templateDef.document]
  );

  // Load any uploaded media referenced by the active document from IndexedDB
  useEffect(() => {
    if (!hydrated) return;
    const ids = collectDocumentMediaIds(activeDoc);
    if (ids.length === 0) {
      setMediaMap({});
      return;
    }
    let cancelled = false;
    loadMediaMap(ids)
      .then((loaded) => {
        if (!cancelled) setMediaMap(loaded);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [activeDoc, hydrated]);

  const hasImported = hasUserImportedData(studio);
  const hasGitHub = Boolean(studio.githubPatch);
  const hasCv = Boolean(studio.cvPatch);
  const canCompareCv = hasGitHub && hasCv;
  const canCompareDesign = hasLayoutCustomizations(studio);

  const cvSummary = useMemo(
    () => summarizeCvAdditions(studio.githubPatch, studio.cvPatch),
    [studio.githubPatch, studio.cvPatch]
  );

  const combinedProfile = useMemo(
    () => resolveStudioProfile(studio, 'combined', true),
    [studio]
  );

  const githubOnlyProfile = useMemo(
    () => resolveStudioProfile(studio, 'github-only', true),
    [studio]
  );

  const activeBundle = useMemo(
    () => compileLayoutDocument(combinedProfile, activeDoc, mediaMap),
    [combinedProfile, activeDoc, mediaMap]
  );

  const curatedPicks = useMemo(() => getCarouselTemplates().slice(0, 6), []);

  const healthReport = useMemo(
    () => runProfileHealthLint(combinedProfile, activeDoc, activeBundle),
    [combinedProfile, activeDoc, activeBundle]
  );

  const selectCuratedTemplate = (templateId: string) => {
    const next = updateStudioState((prev) => ({
      ...prev,
      selectedTemplateId: templateId,
      baseDocument: cloneTemplateDocument(templateId),
      activeDocument: cloneTemplateDocument(templateId),
    }));
    setStudio(next);
    setCompareMode('single');
  };

  const applyHealthFix = (action: ProfileHealthFixAction) => {
    if (action === 'hide-email' || action === 'contact-link-email') {
      const mode = action === 'hide-email' ? 'hide' : 'contact-link';
      const next = updateStudioState((prev) => {
        const doc = prev.activeDocument ?? cloneTemplateDocument(prev.selectedTemplateId);
        return { ...prev, activeDocument: { ...doc, emailVisibility: mode } };
      });
      setStudio(next);
      return;
    }
    if (action === 'dedupe-skills') {
      const next = updateStudioState((prev) => ({
        ...prev,
        githubPatch: prev.githubPatch
          ? { ...prev.githubPatch, skills: dedupeSkills(prev.githubPatch.skills ?? []) }
          : prev.githubPatch,
        cvPatch: prev.cvPatch
          ? { ...prev.cvPatch, skills: dedupeSkills(prev.cvPatch.skills ?? []) }
          : prev.cvPatch,
        manualPatch: prev.manualPatch.skills
          ? { ...prev.manualPatch, skills: dedupeSkills(prev.manualPatch.skills) }
          : prev.manualPatch,
      }));
      setStudio(next);
      return;
    }
    if (action === 'focus-data-tab') {
      window.location.href = studioUrl('customize', { template: studio.selectedTemplateId });
    }
  };

  const githubOnlyBundle = useMemo(() => {
    if (compareMode !== 'compare-cv' || !canCompareCv) return null;
    return compileLayoutDocument(githubOnlyProfile, activeDoc, mediaMap);
  }, [compareMode, canCompareCv, githubOnlyProfile, activeDoc, mediaMap]);

  const baseTemplateBundle = useMemo(() => {
    if (compareMode !== 'compare-design' || !canCompareDesign) return null;
    return compileLayoutDocument(combinedProfile, baseDoc, mediaMap);
  }, [compareMode, canCompareDesign, combinedProfile, baseDoc, mediaMap]);

  const runGitHubImport = async () => {
    if (!ghInput.trim()) return;
    setGhLoading(true);
    setGhMessage(null);
    try {
      const result = await fetchGitHubProfile(ghInput);
      const next = updateStudioState((prev) => ({
        ...prev,
        githubPatch: result.patch,
        githubImportedAt: Date.now(),
      }));
      setStudio(next);
      setGhMessage({
        type: 'ok',
        text: `Loaded @${result.patch.username || ghInput.trim()} (${result.repoCount} repos, ${result.languageCount} tech signals).`,
      });
    } catch (err) {
      const friendly = formatFriendlyError(err, 'github');
      setGhMessage({
        type: 'err',
        text: friendly.message,
        canRetry: friendly.canRetry,
      });
    } finally {
      setGhLoading(false);
    }
  };

  const handleGitHubImport = async (e: SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault();
    await runGitHubImport();
  };

  const handleCvUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setCvLoading(true);
    setCvMessage(null);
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
      setCvMessage({
        type: 'ok',
        text: parsed.fallbackReason
          ? `CV parsed locally (${summaryText}). ${parsed.fallbackReason}`
          : `CV added via ${parsed.source === 'ai' ? 'AI parser' : 'local parser'}: ${summaryText}.`,
      });
    } catch (err) {
      const friendly = formatFriendlyError(err, 'cv');
      setCvMessage({
        type: 'err',
        text: friendly.message,
      });
    } finally {
      setCvLoading(false);
      if (cvInputRef.current) cvInputRef.current.value = '';
    }
  };

  const handleRemoveCv = () => {
    const next = updateStudioState((prev) => ({
      ...prev,
      cvPatch: null,
      cvFilename: null,
      cvImportedAt: null,
    }));
    setStudio(next);
    if (compareMode === 'compare-cv') setCompareMode('single');
    setCvMessage(null);
  };

  const handleSwitchTemplate = (templateId: string) => {
    const tpl = getStudioTemplateById(templateId);
    const next = updateStudioState((prev) => ({
      ...prev,
      selectedTemplateId: tpl.id,
      baseDocument: cloneTemplateDocument(tpl.id),
      activeDocument: cloneTemplateDocument(tpl.id),
    }));
    setStudio(next);
    if (compareMode === 'compare-design') setCompareMode('single');
    const nextUrl = studioUrl('preview', { template: tpl.id });
    window.history.replaceState(null, '', nextUrl);
  };

  const handleCopyMarkdown = async () => {
    setExportError(null);
    const ok = await copyTextToClipboard(activeBundle.readmeMarkdown);
    if (ok) {
      setCopyFeedback(true);
      setCopyNoticeVisible(true);
      window.setTimeout(() => setCopyFeedback(false), 1800);
    } else {
      setExportError('Clipboard access was blocked. Use "Inspect README.md" to copy manually.');
    }
  };

  const handleDownloadAssetsOnly = async () => {
    setExportingAssets(true);
    setExportError(null);
    try {
      const { downloadAssetsOnlyZip } = await import('../lib/zipExport');
      await downloadAssetsOnlyZip(
        activeBundle,
        combinedProfile.username || 'developer',
        studio
      );
    } catch (err) {
      const friendly = formatFriendlyError(err, 'export');
      setExportError(friendly.message);
    } finally {
      setExportingAssets(false);
    }
  };

  const handleDownloadZip = async () => {
    setExportingZip(true);
    setExportError(null);
    try {
      const { downloadReadmeZip } = await import('../lib/zipExport');
      await downloadReadmeZip(
        activeBundle,
        combinedProfile.username || 'developer',
        combinedProfile.name,
        studio
      );
    } catch (err) {
      const friendly = formatFriendlyError(err, 'export');
      setExportError(friendly.message);
    } finally {
      setExportingZip(false);
    }
  };

  const chromeLabel = `${combinedProfile.username || 'username'}/README.md`;

  return (
    <div className="rp-workspace-stack">
      {/* Top Breadcrumb & Primary Action Header */}
      <section className="rounded-3xl liquid-glass liquid-glass-refract rp-panel-pad space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <a
                href={studioUrl('templates')}
                className="font-semibold text-[#6366F1] dark:text-[#818CF8] hover:underline"
              >
                ← All Templates
              </a>
              <span className="text-[#8B949E]">/</span>
              <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-[#6366F1]/12 text-[#6366F1] dark:text-[#818CF8]">
                {templateDef.name}
              </span>
              {!hasImported && (
                <span className="px-2 py-0.5 rounded-full text-[11px] font-medium bg-amber-500/15 text-amber-700 dark:text-amber-300">
                  Demo Profile — Load Yours Below
                </span>
              )}
              {hasCv && (
                <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-[#059669]/12 dark:bg-[#00D492]/12 text-[#059669] dark:text-[#00D492]">
                  CV Data Added
                </span>
              )}
            </div>

            <h1 className="text-xl sm:text-3xl font-extrabold tracking-tight text-[#1F2328] dark:text-[#E6EDF3]">
              {hasImported
                ? `${combinedProfile.name || combinedProfile.username}'s README Preview`
                : `Previewing ${templateDef.name}`}
            </h1>
            <p className="text-xs sm:text-sm text-[#656D76] dark:text-[#8B949E]">
              {templateDef.tagline}
            </p>
          </div>

          {/* Primary Decision Actions: Export As-Is OR Customize */}
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={handleCopyMarkdown}
              className="px-3.5 py-2.5 rounded-xl text-xs font-semibold border border-[#D0D7DE] dark:border-[#30363D] bg-[#F6F8FA] dark:bg-[#0D1117] text-[#1F2328] dark:text-[#E6EDF3] hover:border-[#6366F1]/60 transition cursor-pointer"
            >
              {copyFeedback ? '✓ Copied MD' : 'Copy README.md'}
            </button>
            <button
              type="button"
              onClick={handleDownloadZip}
              disabled={exportingZip}
              className="px-4 py-2.5 rounded-xl text-xs font-semibold bg-[#1F2328] dark:bg-[#E6EDF3] text-white dark:text-[#0D1117] hover:opacity-90 disabled:opacity-50 transition cursor-pointer"
            >
              {exportingZip ? 'Packaging ZIP...' : 'Download ZIP'}
            </button>
            <a
              href={studioUrl('guide')}
              className="px-3 py-2.5 rounded-xl text-xs font-semibold text-[#656D76] dark:text-[#8B949E] hover:text-[#6366F1] dark:hover:text-[#818CF8] transition"
            >
              Upload steps →
            </a>
            <a
              href={studioUrl('customize', { template: templateDef.id })}
              className="px-4 py-2.5 rounded-xl text-xs font-semibold bg-[#6366F1] hover:bg-[#4F46E5] text-white shadow-sm transition"
            >
              Customize This Design →
            </a>
          </div>
        </div>

        {copyNoticeVisible && (
          <div
            role="status"
            aria-live="polite"
            className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-[#059669]/35 dark:border-[#00D492]/35 bg-[#059669]/10 dark:bg-[#00D492]/10 px-4 py-3 text-xs text-[#1F2328] dark:text-[#E6EDF3]"
          >
            <div className="space-y-0.5">
              <div className="font-bold text-[#059669] dark:text-[#00D492]">
                README.md copied — don&apos;t forget the assets/ folder.
              </div>
              <p className="text-[11.5px] text-[#656D76] dark:text-[#8B949E]">
                Your stat cards are self-hosted inside <code className="font-mono">./assets/</code>. Paste <code className="font-mono">README.md</code> into your <code className="font-mono">username/username</code> repo and upload the <code className="font-mono">assets/</code> folder so every card renders.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleDownloadAssetsOnly}
                disabled={exportingAssets}
                className="px-3 py-1.5 rounded-lg text-[11px] font-semibold bg-[#059669] hover:opacity-90 text-white disabled:opacity-50 transition cursor-pointer whitespace-nowrap"
              >
                {exportingAssets ? 'Packaging...' : 'Download assets only'}
              </button>
              <a
                href={studioUrl('guide')}
                className="px-3 py-1.5 rounded-lg text-[11px] font-semibold border border-[#059669]/40 dark:border-[#00D492]/40 text-[#059669] dark:text-[#00D492] hover:bg-[#059669]/10 transition whitespace-nowrap"
              >
                Open upload steps →
              </a>
              <button
                type="button"
                aria-label="Dismiss copy notice"
                onClick={() => setCopyNoticeVisible(false)}
                className="px-2 py-1 rounded-lg text-xs font-bold text-[#656D76] dark:text-[#8B949E] hover:text-[#1F2328] dark:hover:text-[#E6EDF3] cursor-pointer"
              >
                ×
              </button>
            </div>
          </div>
        )}

        {/* Unified Data Import Bar: GitHub + Optional CV */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 pt-4 border-t border-[#D0D7DE]/70 dark:border-[#30363D]/70">
          {/* GitHub Import */}
          <form
            onSubmit={handleGitHubImport}
            className="lg:col-span-6 rounded-2xl p-3.5 bg-[#F6F8FA] dark:bg-[#0D1117] border border-[#D0D7DE] dark:border-[#30363D] space-y-2"
          >
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="preview-gh-input"
                className="text-[11px] font-bold uppercase tracking-wider text-[#656D76] dark:text-[#8B949E]"
              >
                1. GitHub Data {hasGitHub ? '· Connected' : '· Recommended'}
              </label>
              {hasGitHub && (
                <span className="text-[11px] font-semibold text-[#059669] dark:text-[#00D492]">
                  @{studio.githubPatch?.username}
                </span>
              )}
            </div>
            <div className="flex items-center gap-2">
              <input
                id="preview-gh-input"
                type="text"
                value={ghInput}
                onChange={(e) => setGhInput(e.target.value)}
                placeholder="Enter GitHub username or profile URL"
                className="flex-1 min-w-0 px-3 py-2 rounded-xl text-xs liquid-glass-input text-[#1F2328] dark:text-[#E6EDF3] placeholder:text-[#656D76] dark:placeholder:text-[#8B949E] focus:outline-none focus:border-[#6366F1]"
              />
              <button
                type="submit"
                disabled={ghLoading}
                className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-[#6366F1] hover:bg-[#4F46E5] text-white disabled:opacity-50 transition cursor-pointer shrink-0"
              >
                {ghLoading ? 'Fetching...' : hasGitHub ? 'Re-sync' : 'Import GitHub'}
              </button>
            </div>
            {ghMessage && (
              ghMessage.type === 'ok' ? (
                <p className="text-[11px] font-medium text-[#059669] dark:text-[#00D492]">
                  {ghMessage.text}
                </p>
              ) : (
                <div
                  role="alert"
                  className="flex items-center justify-between gap-2 text-[11px] font-medium text-rose-600 dark:text-rose-400"
                >
                  <span>{ghMessage.text}</span>
                  {ghMessage.canRetry && (
                    <button
                      type="button"
                      disabled={ghLoading}
                      onClick={runGitHubImport}
                      className="px-2 py-0.5 rounded bg-rose-600 text-white hover:bg-rose-700 cursor-pointer shrink-0"
                    >
                      Retry
                    </button>
                  )}
                </div>
              )
            )}
          </form>

          {/* Optional CV Enrichment */}
          <div className="lg:col-span-6 rounded-2xl p-3.5 bg-[#F6F8FA] dark:bg-[#0D1117] border border-[#D0D7DE] dark:border-[#30363D] space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#656D76] dark:text-[#8B949E]">
                2. Enrich With CV / Resume · Optional
              </span>
              {hasCv && (
                <button
                  type="button"
                  onClick={handleRemoveCv}
                  className="text-[11px] font-semibold text-rose-600 dark:text-rose-400 hover:underline cursor-pointer"
                >
                  Remove CV
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-[11.5px] text-[#656D76] dark:text-[#8B949E] flex-1 min-w-[180px]">
                {hasCv
                  ? `Active: ${studio.cvFilename || 'Uploaded CV'} — toggle individual CV fields inside Customize.`
                  : hasGitHub
                    ? 'Want richer experience, education & skills? Upload your PDF/DOCX CV to compare both versions.'
                    : 'No GitHub needed — upload a PDF, DOCX, or TXT resume to populate this template directly.'}
              </p>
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
                className="liquid-glass-pill px-3.5 py-2 rounded-xl text-xs font-semibold text-[#1F2328] dark:text-[#E6EDF3] hover:border-[#6366F1]/60 transition cursor-pointer shrink-0"
              >
                {cvLoading ? 'Parsing CV...' : hasCv ? 'Replace CV' : 'Upload CV (PDF/DOCX)'}
              </button>
            </div>

            {cvSummary.hasCv && cvSummary.badges.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                {cvSummary.badges.map((badge) => (
                  <span
                    key={badge}
                    className="px-2 py-0.5 rounded-full text-[10.5px] font-semibold bg-[#059669]/12 dark:bg-[#00D492]/12 text-[#059669] dark:text-[#00D492]"
                  >
                    {badge}
                  </span>
                ))}
              </div>
            )}

            <label className="inline-flex items-center gap-1.5 cursor-pointer text-[11px] text-[#656D76] dark:text-[#8B949E]">
              <input
                type="checkbox"
                checked={Boolean(studio.aiCvEnhancementEnabled)}
                onChange={(e) => {
                  const next = updateStudioState((prev) => ({
                    ...prev,
                    aiCvEnhancementEnabled: e.target.checked,
                  }));
                  setStudio(next);
                }}
                className="accent-[#6366F1]"
              />
              <span>Optional: refine CV extraction with AI (not stored)</span>
            </label>

            {cvMessage && (
              <p
                role={cvMessage.type === 'err' ? 'alert' : undefined}
                className={`text-[11px] font-medium ${
                  cvMessage.type === 'ok'
                    ? 'text-[#059669] dark:text-[#00D492]'
                    : 'text-rose-600 dark:text-rose-400'
                }`}
              >
                {cvMessage.text}
              </p>
            )}
            {exportError && (
              <p role="alert" className="text-[11px] font-medium text-rose-600 dark:text-rose-400">
                {exportError}
              </p>
            )}
          </div>
        </div>

        {/* Comparison & View Controls */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setCompareMode('single')}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition cursor-pointer ${
                compareMode === 'single'
                  ? 'bg-[#6366F1] text-white'
                  : 'bg-[#F6F8FA] dark:bg-[#0D1117] text-[#656D76] dark:text-[#8B949E] border border-[#D0D7DE] dark:border-[#30363D]'
              }`}
            >
              Single Preview
            </button>

            {canCompareCv && (
              <button
                type="button"
                onClick={() => setCompareMode('compare-cv')}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition cursor-pointer ${
                  compareMode === 'compare-cv'
                    ? 'bg-[#059669] text-white'
                    : 'bg-[#059669]/10 dark:bg-[#00D492]/10 text-[#059669] dark:text-[#00D492] border border-[#059669]/30 dark:border-[#00D492]/30'
                }`}
              >
                Compare: GitHub Only vs. GitHub + CV
              </button>
            )}

            {canCompareDesign && (
              <button
                type="button"
                onClick={() => setCompareMode('compare-design')}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition cursor-pointer ${
                  compareMode === 'compare-design'
                    ? 'bg-sky-600 text-white'
                    : 'bg-sky-500/10 text-sky-700 dark:text-sky-300 border border-sky-500/30'
                }`}
              >
                Compare: Premade vs. Your Customized
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3 text-[11px] text-[#656D76] dark:text-[#8B949E]">
            {(() => {
              const camo = getCamoSafetyStatus(
                activeBundle.stats.largestSvgBytes,
                activeBundle.stats.totalBytes
              );
              return (
                <button
                  type="button"
                  onClick={() => setInspectorOpen(true)}
                  data-camo-pill={camo.level}
                  title="Inspect bundled ZIP files & Camo checks"
                  className={`px-2 py-0.5 rounded-full font-mono font-semibold border cursor-pointer transition hover:opacity-85 ${
                    camo.level === 'risk'
                      ? 'bg-rose-500/15 text-rose-600 dark:text-rose-300 border-rose-500/40'
                      : camo.level === 'advisory'
                        ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/40'
                        : 'bg-[#059669]/12 dark:bg-[#00D492]/12 text-[#059669] dark:text-[#00D492] border-[#059669]/35 dark:border-[#00D492]/35'
                  }`}
                >
                  {camo.label} · Inspect
                </button>
              );
            })()}
            <div
              role="group"
              aria-label="Preview viewport"
              className="inline-flex rounded-lg border border-[#D0D7DE] dark:border-[#30363D] overflow-hidden"
            >
              <button
                type="button"
                aria-pressed={previewViewport === 'desktop'}
                onClick={() => setPreviewViewport('desktop')}
                className={`px-2 py-1 text-[11px] font-semibold cursor-pointer transition ${
                  previewViewport === 'desktop'
                    ? 'bg-[#6366F1] text-white'
                    : 'text-[#656D76] dark:text-[#8B949E] hover:bg-black/5 dark:hover:bg-white/10'
                }`}
              >
                Desktop
              </button>
              <button
                type="button"
                aria-pressed={previewViewport === 'mobile'}
                onClick={() => setPreviewViewport('mobile')}
                className={`px-2 py-1 text-[11px] font-semibold cursor-pointer transition ${
                  previewViewport === 'mobile'
                    ? 'bg-[#6366F1] text-white'
                    : 'text-[#656D76] dark:text-[#8B949E] hover:bg-black/5 dark:hover:bg-white/10'
                }`}
              >
                Phone
              </button>
            </div>
            <button
              type="button"
              onClick={() => setSandboxImgPreview((v) => !v)}
              aria-pressed={sandboxImgPreview}
              className={`px-2.5 py-1 rounded-lg font-semibold border cursor-pointer transition ${
                sandboxImgPreview
                  ? 'bg-[#059669] text-white border-[#059669]'
                  : 'border-[#D0D7DE] dark:border-[#30363D] hover:border-[#059669]/60 dark:hover:border-[#00D492]/60'
              }`}
            >
              GitHub &lt;img&gt; Check
            </button>
            <button
              type="button"
              aria-pressed={studio.autoRefresh?.enabled ?? DEFAULT_AUTO_REFRESH.enabled}
              onClick={() => {
                const current = studio.autoRefresh ?? DEFAULT_AUTO_REFRESH;
                const next = updateStudioState((prev) => ({
                  ...prev,
                  autoRefresh: {
                    ...(prev.autoRefresh ?? DEFAULT_AUTO_REFRESH),
                    enabled: !current.enabled,
                  },
                }));
                setStudio(next);
              }}
              title="Include scheduled GitHub Actions workflow in ZIP export"
              className={`px-2.5 py-1 rounded-lg font-semibold border cursor-pointer transition ${
                (studio.autoRefresh?.enabled ?? DEFAULT_AUTO_REFRESH.enabled)
                  ? 'bg-[#6366F1]/12 text-[#6366F1] dark:text-[#818CF8] border-[#6366F1]/40'
                  : 'border-[#D0D7DE] dark:border-[#30363D] text-[#656D76] dark:text-[#8B949E]'
              }`}
            >
              {(studio.autoRefresh?.enabled ?? DEFAULT_AUTO_REFRESH.enabled)
                ? `Auto-Refresh: ${(studio.autoRefresh?.schedule ?? DEFAULT_AUTO_REFRESH.schedule) === 'twice-daily' ? '12h' : (studio.autoRefresh?.schedule ?? DEFAULT_AUTO_REFRESH.schedule) === 'weekly' ? 'Weekly' : 'Daily'}`
                : 'Auto-Refresh: Off'}
            </button>
            <span>
              {activeBundle.stats.rowCount} rows · {activeBundle.stats.svgCount} animated SVGs
              {activeBundle.stats.mediaCount > 0
                ? ` · ${activeBundle.stats.mediaCount} uploaded media`
                : ''}
            </span>
            <button
              type="button"
              onClick={() => setShowMarkdown((v) => !v)}
              className="font-semibold text-[#6366F1] dark:text-[#818CF8] hover:underline cursor-pointer"
            >
              {showMarkdown ? 'Hide README.md' : 'Inspect README.md'}
            </button>
          </div>
        </div>
      </section>

      {/* Curated Design Picks + Explore More Designs CTA */}
      <section
        aria-label="Curated design picks"
        className="rounded-2xl liquid-glass liquid-glass-refract rp-bar-pad flex flex-col lg:flex-row lg:items-center justify-between gap-3"
      >
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[11px] font-bold uppercase tracking-wider text-[#656D76] dark:text-[#8B949E] mr-1">
            Quick Picks
          </span>
          {curatedPicks.map((tpl) => {
            const isSelected = tpl.id === templateDef.id;
            return (
              <button
                key={tpl.id}
                type="button"
                aria-pressed={isSelected}
                onClick={() => selectCuratedTemplate(tpl.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition cursor-pointer ${
                  isSelected
                    ? 'bg-[#6366F1] text-white shadow-sm'
                    : 'bg-[#F6F8FA] dark:bg-[#0D1117] text-[#1F2328] dark:text-[#C9D1D9] border border-[#D0D7DE] dark:border-[#30363D] hover:border-[#6366F1]/60'
                }`}
              >
                {tpl.name}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <span
            data-health-status={healthReport.status}
            className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border ${
              healthReport.status === 'healthy'
                ? 'bg-[#059669]/12 dark:bg-[#00D492]/12 text-[#059669] dark:text-[#00D492] border-[#059669]/35 dark:border-[#00D492]/35'
                : healthReport.status === 'issues'
                  ? 'bg-rose-500/12 text-rose-700 dark:text-rose-300 border-rose-500/35'
                  : 'bg-amber-500/12 text-amber-700 dark:text-amber-300 border-amber-500/35'
            }`}
          >
            {healthReport.status === 'healthy'
              ? 'Health: All checks passed'
              : `Health: ${healthReport.summary}`}
          </span>
          <a
            href={studioUrl('templates')}
            className="px-3.5 py-1.5 rounded-xl text-xs font-semibold bg-[#1F2328] dark:bg-[#E6EDF3] text-white dark:text-[#0D1117] hover:opacity-90 transition shrink-0"
          >
            Explore more designs →
          </a>
        </div>
      </section>

      {healthReport.issues.length > 0 && (
        <div className="rounded-2xl border border-amber-500/35 bg-amber-500/10 px-4 py-3 text-xs text-amber-900 dark:text-amber-100 space-y-2">
          <div className="font-bold">Profile Health Checks ({healthReport.summary})</div>
          <ul className="space-y-1.5">
            {healthReport.issues.map((issue) => (
              <li key={issue.id} className="flex flex-wrap items-center justify-between gap-2">
                <span className="flex flex-wrap items-center gap-1.5">
                  <span
                    className={`px-1.5 py-0.5 rounded text-[9.5px] font-bold uppercase tracking-wide ${
                      issue.severity === 'error'
                        ? 'bg-rose-600 text-white'
                        : issue.severity === 'warning'
                          ? 'bg-amber-600 text-white'
                          : 'bg-sky-600 text-white'
                    }`}
                  >
                    {issue.severity}
                  </span>
                  <strong>{issue.title}:</strong>
                  <span className="opacity-85">{issue.detail}</span>
                </span>
                {issue.fixAction && issue.fixLabel && (
                  <button
                    type="button"
                    onClick={() => applyHealthFix(issue.fixAction!)}
                    className="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-amber-600 text-white hover:bg-amber-700 cursor-pointer shrink-0"
                  >
                    {issue.fixLabel}
                  </button>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Pre-Export Compatibility Warnings (if any) */}
      {activeBundle.warnings.length > 0 && (
        <div className="rounded-2xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-xs text-amber-800 dark:text-amber-200 space-y-1">
          <div className="font-bold">Pre-Export Compatibility Notes</div>
          <ul className="list-disc pl-4 space-y-0.5">
            {activeBundle.warnings.map((w, idx) => (
              <li key={idx}>{w}</li>
            ))}
          </ul>
        </div>
      )}

      {/* Main Live Canvas (Single OR Side-by-Side Comparison) */}
      {compareMode === 'compare-cv' && githubOnlyBundle ? (
        <section className="grid grid-cols-1 xl:grid-cols-2 gap-5 items-start">
          <div className="space-y-2">
            <div className="flex items-center justify-between px-1">
              <span className="text-xs font-bold uppercase tracking-wider text-[#656D76] dark:text-[#8B949E]">
                GitHub Only
              </span>
              <span className="text-[11px] text-[#8B949E]">
                {githubOnlyProfile.skills.length} skills · {githubOnlyProfile.journey.length} milestones
              </span>
            </div>
            <LayoutCanvasPreview
              bundle={githubOnlyBundle}
              doc={activeDoc}
              mediaMap={mediaMap}
              chromeLabel={`${chromeLabel} (GitHub Only)`}
              sandboxImgPreview={sandboxImgPreview}
              previewViewport={previewViewport}
            />
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between px-1">
              <span className="text-xs font-bold uppercase tracking-wider text-[#059669] dark:text-[#00D492]">
                GitHub + CV Enhanced
              </span>
              <span className="text-[11px] text-[#059669] dark:text-[#00D492]">
                {combinedProfile.skills.length} skills · {combinedProfile.journey.length} milestones
              </span>
            </div>
            <LayoutCanvasPreview
              bundle={activeBundle}
              doc={activeDoc}
              mediaMap={mediaMap}
              chromeLabel={`${chromeLabel} (GitHub + CV)`}
              sandboxImgPreview={sandboxImgPreview}
              previewViewport={previewViewport}
            />
          </div>
        </section>
      ) : compareMode === 'compare-design' && baseTemplateBundle ? (
        <section className="grid grid-cols-1 xl:grid-cols-2 gap-5 items-start">
          <div className="space-y-2">
            <div className="px-1 text-xs font-bold uppercase tracking-wider text-[#656D76] dark:text-[#8B949E]">
              Original Premade Template ({templateDef.name})
            </div>
            <LayoutCanvasPreview
              bundle={baseTemplateBundle}
              doc={baseDoc}
              mediaMap={mediaMap}
              chromeLabel={`${chromeLabel} (Premade)`}
              sandboxImgPreview={sandboxImgPreview}
              previewViewport={previewViewport}
            />
          </div>

          <div className="space-y-2">
            <div className="px-1 text-xs font-bold uppercase tracking-wider text-[#6366F1] dark:text-[#818CF8]">
              Your Customized Design
            </div>
            <LayoutCanvasPreview
              bundle={activeBundle}
              doc={activeDoc}
              mediaMap={mediaMap}
              chromeLabel={`${chromeLabel} (Customized)`}
              sandboxImgPreview={sandboxImgPreview}
              previewViewport={previewViewport}
            />
          </div>
        </section>
      ) : (
        <section className="max-w-[920px] mx-auto">
          <LayoutCanvasPreview
            bundle={activeBundle}
            doc={activeDoc}
            mediaMap={mediaMap}
            chromeLabel={chromeLabel}
            sandboxImgPreview={sandboxImgPreview}
            previewViewport={previewViewport}
          />
        </section>
      )}

      {/* Optional Raw README.md Code Drawer */}
      {showMarkdown && (
        <section className="max-w-[920px] mx-auto rounded-2xl border border-[#D0D7DE] dark:border-[#30363D] bg-[#0D1117] text-[#E6EDF3] overflow-hidden">
          <div className="flex items-center justify-between px-4 py-2.5 border-b border-[#30363D] text-xs font-mono">
            <span>Generated README.md</span>
            <button
              type="button"
              onClick={handleCopyMarkdown}
              className="px-2.5 py-1 rounded-lg bg-[#21262D] hover:bg-[#30363D] text-[#E6EDF3] cursor-pointer"
            >
              {copyFeedback ? 'Copied!' : 'Copy'}
            </button>
          </div>
          <pre className="p-4 text-[11.5px] leading-relaxed font-mono overflow-x-auto max-h-96">
            {activeBundle.readmeMarkdown}
          </pre>
        </section>
      )}

      {/* Quick Template Switcher Strip */}
      <section className="rounded-3xl liquid-glass rp-panel-pad space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-xs font-bold uppercase tracking-wider text-[#656D76] dark:text-[#8B949E]">
            Try Another Design With Your Data
          </h2>
          <a
            href={studioUrl('templates')}
            className="text-xs font-semibold text-[#6366F1] dark:text-[#818CF8] hover:underline"
          >
            Open Full Gallery →
          </a>
        </div>
        <div className="flex flex-wrap gap-2">
          {STUDIO_TEMPLATES.map((tpl) => {
            const isActive = tpl.id === templateDef.id;
            return (
              <button
                key={tpl.id}
                type="button"
                onClick={() => handleSwitchTemplate(tpl.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition cursor-pointer ${
                  isActive
                    ? 'bg-[#6366F1] text-white'
                    : 'bg-[#F6F8FA] dark:bg-[#0D1117] text-[#1F2328] dark:text-[#E6EDF3] border border-[#D0D7DE] dark:border-[#30363D] hover:border-[#6366F1]/60'
                }`}
              >
                {tpl.name}
              </button>
            );
          })}
        </div>
      </section>

      <BundleInspectorModal
        open={inspectorOpen}
        onClose={() => setInspectorOpen(false)}
        bundle={activeBundle}
        mediaMap={mediaMap}
        expectDualTheme={activeDoc.exportDualTheme}
        autoRefresh={studio.autoRefresh}
        exportingZip={exportingZip}
        onDownloadZip={handleDownloadZip}
      />
    </div>
  );
}
import { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Code2,
  Copy,
  Download,
  ExternalLink,
  Eye,
  Loader2,
  Moon,
  Sparkles,
  Star,
  Sun,
  X,
} from 'lucide-react';
import { resolveDropdownValue, type ProfileData, type SurfaceMode } from '../lib/types';
import { generateReadmeBundle } from '../lib/svgEngine';
import { generateClonedReadmeBundle } from '../lib/blueprintEngine';
import { downloadReadmeZip } from '../lib/zipExport';
import { getGreetingFirstName } from '../lib/brandIcons';
import ClonedBlueprintPreview from './ClonedBlueprintPreview';

interface ReadmePreviewProps {
  profile: ProfileData;
  onToggleSurfaceMode: (mode: SurfaceMode) => void;
}

function svgToDataUri(svg: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

export default function ReadmePreview({
  profile,
  onToggleSurfaceMode,
}: ReadmePreviewProps) {
  const [viewMode, setViewMode] = useState<'preview' | 'markdown'>('preview');
  const [copied, setCopied] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [showShareModal, setShowShareModal] = useState(false);
  const [downloadedFile, setDownloadedFile] = useState('');
  const [lofiGifDataUri, setLofiGifDataUri] = useState<string | undefined>(undefined);

  const clonedBlueprint = profile.clonedBlueprint ?? null;
  // Synced directly with the active blueprint or template's Day/Night palette
  const ghCanvas: SurfaceMode =
    clonedBlueprint?.surfaceMode ?? profile.design.surfaceMode;

  useEffect(() => {
    let active = true;
    const base = import.meta.env.BASE_URL.endsWith('/')
      ? import.meta.env.BASE_URL
      : `${import.meta.env.BASE_URL}/`;

    fetch(`${base}assets/krishna-lofi.gif`)
      .then((res) => (res.ok ? res.blob() : null))
      .then((blob) => {
        if (!blob || !active) return;
        const reader = new FileReader();
        reader.onloadend = () => {
          if (active && typeof reader.result === 'string') {
            setLofiGifDataUri(reader.result);
          }
        };
        reader.readAsDataURL(blob);
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, []);

  const bundle = useMemo(
    () =>
      clonedBlueprint
        ? generateClonedReadmeBundle(profile, clonedBlueprint)
        : generateReadmeBundle(profile, { lofiGifDataUri }),
    [profile, clonedBlueprint, lofiGifDataUri]
  );
  const assetCount = Object.keys(bundle.assets).length;
  const isKrishnaTemplate = profile.design.templateId === 'krishna-template';

  const useCustomGif =
    profile.sections.banner &&
    profile.design.bannerMedia === 'custom-gif' &&
    /^https?:\/\/.+/i.test(profile.design.customBannerGifUrl.trim());

  const pillEntries = useMemo(
    () => Object.entries(bundle.assets).filter(([path]) => path.startsWith('assets/btn-')),
    [bundle.assets]
  );

  const projectEntries = useMemo(
    () =>
      Object.entries(bundle.assets).filter(
        ([path]) => path.startsWith('assets/project-') || path.startsWith('assets/card-project-')
      ),
    [bundle.assets]
  );

  const validProjects = useMemo(
    () => profile.projects.filter((p) => p.name.trim() || p.description.trim()).slice(0, 4),
    [profile.projects]
  );

  const validJourney = useMemo(
    () => profile.journey.filter((j) => j.title.trim() || j.organization.trim()),
    [profile.journey]
  );

  const handleCopyMarkdown = async () => {
    try {
      await navigator.clipboard.writeText(bundle.readmeMarkdown);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  const handleDownloadZip = async () => {
    setDownloading(true);
    try {
      const filename = await downloadReadmeZip(bundle, profile.username || profile.name);
      setDownloadedFile(filename);
      setShowShareModal(true);
    } finally {
      setDownloading(false);
    }
  };

  const firstName = getGreetingFirstName(profile.name, profile.username);
  const roleLabel =
    resolveDropdownValue(profile.rolePreset, profile.roleCustom) || 'software engineer';
  const statusLabel = resolveDropdownValue(profile.statusPreset, profile.statusCustom);
  const linkColorClass =
    ghCanvas === 'dark' ? 'text-[#38BDF8]' : 'text-[#0284C7]';

  return (
    <>
      <div className="lg:col-span-6 lg:sticky lg:top-24 prism-card rounded-2xl p-4 sm:p-5 space-y-4">
        {/* Top Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#D0D7DE] dark:border-[#30363D]">
          <div className="inline-flex p-0.5 rounded-lg bg-[#F6F8FA] dark:bg-[#0D1117] border border-[#D0D7DE] dark:border-[#30363D]">
            <button
              type="button"
              onClick={() => setViewMode('preview')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md font-mono text-xs font-semibold transition-colors ${
                viewMode === 'preview'
                  ? 'bg-[#6366F1] dark:bg-[#818CF8] text-white dark:text-[#0D1117]'
                  : 'text-[#656D76] dark:text-[#8B949E]'
              }`}
            >
              <Eye className="w-3.5 h-3.5" />
              <span>Preview</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('markdown')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md font-mono text-xs font-semibold transition-colors ${
                viewMode === 'markdown'
                  ? 'bg-[#6366F1] dark:bg-[#818CF8] text-white dark:text-[#0D1117]'
                  : 'text-[#656D76] dark:text-[#8B949E]'
              }`}
            >
              <Code2 className="w-3.5 h-3.5" />
              <span>README.md</span>
            </button>
          </div>

          {viewMode === 'preview' ? (
            <div className="flex items-center gap-1.5">
              <span className="font-mono text-[10.5px] text-[#656D76] dark:text-[#8B949E]">
                GitHub:
              </span>
              <button
                type="button"
                onClick={() => onToggleSurfaceMode(ghCanvas === 'dark' ? 'light' : 'dark')}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg font-mono text-[11px] font-semibold bg-[#F6F8FA] dark:bg-[#0D1117] border border-[#D0D7DE] dark:border-[#30363D] hover:border-[#6366F1] dark:hover:border-[#818CF8] text-[#1F2328] dark:text-[#E6EDF3] transition-colors"
              >
                {ghCanvas === 'dark' ? (
                  <>
                    <Moon className="w-3 h-3 text-[#818CF8]" />
                    <span>Dark</span>
                  </>
                ) : (
                  <>
                    <Sun className="w-3 h-3 text-[#0284C7]" />
                    <span>Light</span>
                  </>
                )}
              </button>
            </div>
          ) : (
            <span className="font-mono text-[11px] text-[#656D76] dark:text-[#8B949E]">
              {assetCount} SVGs bundled
            </span>
          )}
        </div>

        {/* Rendered Preview OR Raw Markdown Code */}
        {viewMode === 'preview' ? (
          <div
            className={`rounded-xl border p-3.5 sm:p-4 space-y-3 max-h-[580px] overflow-y-auto transition-colors ${
              ghCanvas === 'dark'
                ? 'bg-[#0D1117] border-[#30363D] text-[#E6EDF3]'
                : 'bg-[#FFFFFF] border-[#D0D7DE] text-[#1F2328]'
            }`}
            style={
              clonedBlueprint
                ? {
                    backgroundColor: clonedBlueprint.palette.canvasBg,
                    borderColor: clonedBlueprint.palette.border,
                    color: clonedBlueprint.palette.text,
                  }
                : undefined
            }
          >
            <div
              className={`flex items-center justify-between pb-2 border-b font-mono text-[11px] ${
                ghCanvas === 'dark'
                  ? 'border-[#30363D] text-[#8B949E]'
                  : 'border-[#D0D7DE] text-[#656D76]'
              }`}
              style={
                clonedBlueprint
                  ? {
                      borderColor: clonedBlueprint.palette.border,
                      color: clonedBlueprint.palette.muted,
                    }
                  : undefined
              }
            >
              <span>
                {profile.username.trim() || 'username'} /{' '}
                <strong
                  className={ghCanvas === 'dark' ? 'text-[#E6EDF3]' : 'text-[#1F2328]'}
                  style={clonedBlueprint ? { color: clonedBlueprint.palette.text } : undefined}
                >
                  README.md
                </strong>
              </span>
              <span className="text-[#10B981] dark:text-[#34D399]">
                ●{' '}
                {clonedBlueprint
                  ? `Cloned: ${clonedBlueprint.name} (${ghCanvas})`
                  : isKrishnaTemplate
                    ? `Krishna's 1:1 (${ghCanvas})`
                    : `${ghCanvas} ${profile.design.animated ? 'animated' : 'static'} SVG`}
              </span>
            </div>

            {clonedBlueprint ? (
              <ClonedBlueprintPreview
                profile={profile}
                blueprint={clonedBlueprint}
                bundle={bundle}
              />
            ) : (
              <>
                {useCustomGif ? (
                  <img
                    src={profile.design.customBannerGifUrl.trim()}
                    alt="Custom GIF Banner Preview"
                    className="w-full h-auto rounded-lg"
                  />
                ) : (
                  bundle.assets['assets/banner.svg'] && (
                    <img
                      src={svgToDataUri(bundle.assets['assets/banner.svg'])}
                      alt="Hero Banner Preview"
                      className="w-full h-auto rounded-lg"
                    />
                  )
                )}

                {isKrishnaTemplate ? (
                  <>
                    {bundle.assets['assets/facts.svg'] && (
                      <img
                        src={svgToDataUri(bundle.assets['assets/facts.svg'])}
                        alt="Quick Facts"
                        className="w-full h-auto"
                      />
                    )}
                    {bundle.assets['assets/stats.svg'] && (
                      <img
                        src={svgToDataUri(bundle.assets['assets/stats.svg'])}
                        alt="Profile Snapshot"
                        className="w-full h-auto"
                      />
                    )}
                    {pillEntries.length > 0 && (
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-0.5">
                        {pillEntries.map(([path, svg]) => (
                          <img
                            key={path}
                            src={svgToDataUri(svg)}
                            alt={path}
                            className="w-full h-auto"
                          />
                        ))}
                      </div>
                    )}

                    {bundle.assets['assets/h-about.svg'] && (
                      <div className="space-y-2.5 pt-2">
                        <img
                          src={svgToDataUri(bundle.assets['assets/h-about.svg'])}
                          alt="About Me Header"
                          className="w-full h-auto"
                        />
                        <div
                          className={`text-xs leading-relaxed space-y-2 px-1 ${
                            ghCanvas === 'dark' ? 'text-[#C9D1D9]' : 'text-[#334155]'
                          }`}
                        >
                          <p className="text-sm">
                            Hi, I&apos;m <strong>{firstName}</strong>, a {roleLabel.toLowerCase()}
                            {profile.location.trim()
                              ? ` from ${profile.location.trim().replace(/\.+$/, '')}`
                              : ''}
                            .
                          </p>
                          <p>
                            {profile.bio.trim() ||
                              'I build full-stack web applications and enjoy solving complex engineering problems with clean architecture.'}
                          </p>
                          {statusLabel && (
                            <p>
                              <strong>Current Focus:</strong> {statusLabel}
                            </p>
                          )}
                        </div>
                      </div>
                    )}

                    {bundle.assets['assets/h-projects.svg'] && projectEntries.length > 0 && (
                      <div className="space-y-2.5 pt-2">
                        <img
                          src={svgToDataUri(bundle.assets['assets/h-projects.svg'])}
                          alt="Featured Projects Header"
                          className="w-full h-auto"
                        />
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          {projectEntries.map(([path, svg], idx) => {
                            const proj = validProjects[idx];
                            return (
                              <div key={path} className="space-y-1 text-center">
                                <img
                                  src={svgToDataUri(svg)}
                                  alt={path}
                                  className="w-full h-auto rounded-lg"
                                />
                                <div className={`font-mono text-[10.5px] font-semibold ${linkColorClass}`}>
                                  {proj?.demoUrl ? 'Code  ·  Live demo' : 'View Details'}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {bundle.assets['assets/h-stack.svg'] && bundle.assets['assets/tech-stack.svg'] && (
                      <div className="space-y-2 pt-2">
                        <img
                          src={svgToDataUri(bundle.assets['assets/h-stack.svg'])}
                          alt="Tech Stack Header"
                          className="w-full h-auto"
                        />
                        <img
                          src={svgToDataUri(bundle.assets['assets/tech-stack.svg'])}
                          alt="Tech Stack Matrix"
                          className="w-full h-auto"
                        />
                      </div>
                    )}

                    {bundle.assets['assets/h-journey.svg'] && validJourney.length > 0 && (
                      <div className="space-y-2 pt-2">
                        <img
                          src={svgToDataUri(bundle.assets['assets/h-journey.svg'])}
                          alt="Journey Header"
                          className="w-full h-auto"
                        />
                        <div
                          className={`rounded-lg border overflow-hidden text-[11px] ${
                            ghCanvas === 'dark' ? 'border-[#30363D]' : 'border-[#D0D7DE]'
                          }`}
                        >
                          <table className="w-full text-left border-collapse">
                            <thead>
                              <tr
                                className={`border-b font-mono ${
                                  ghCanvas === 'dark'
                                    ? 'bg-[#161B22] border-[#30363D] text-[#8B949E]'
                                    : 'bg-[#F6F8FA] border-[#D0D7DE] text-[#656D76]'
                                }`}
                              >
                                <th className="py-1.5 px-2.5 w-28">When</th>
                                <th className="py-1.5 px-2.5">What I did</th>
                              </tr>
                            </thead>
                            <tbody
                              className={`divide-y ${
                                ghCanvas === 'dark' ? 'divide-[#30363D]' : 'divide-[#D0D7DE]'
                              }`}
                            >
                              {validJourney.map((j) => (
                                <tr key={j.id}>
                                  <td className="py-2 px-2.5 align-top font-semibold whitespace-nowrap">
                                    {j.period || 'Present'}
                                  </td>
                                  <td className="py-2 px-2.5">
                                    <div className="font-bold">
                                      {[j.title, j.organization].filter(Boolean).join(', ')}
                                    </div>
                                    {j.detail && (
                                      <div
                                        className={`mt-0.5 ${
                                          ghCanvas === 'dark' ? 'text-[#8B949E]' : 'text-[#656D76]'
                                        }`}
                                      >
                                        {j.detail}
                                      </div>
                                    )}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    )}

                    {bundle.assets['assets/h-connect.svg'] && (
                      <div className="space-y-2 pt-2 text-center">
                        <img
                          src={svgToDataUri(bundle.assets['assets/h-connect.svg'])}
                          alt="Let's Connect"
                          className="w-full h-auto"
                        />
                        {statusLabel && <p className="text-xs font-semibold pt-1">{statusLabel}</p>}
                        <p className={`font-mono text-[11px] ${linkColorClass}`}>
                          {[profile.email.trim(), profile.linkedin ? 'LinkedIn ↗' : '', 'Back to top ↑']
                            .filter(Boolean)
                            .join('  ·  ')}
                        </p>
                      </div>
                    )}

                    {bundle.assets['assets/footer.svg'] && (
                      <img
                        src={svgToDataUri(bundle.assets['assets/footer.svg'])}
                        alt="Footer"
                        className="w-full h-auto pt-1"
                      />
                    )}
                  </>
                ) : (
                  <>
                    {pillEntries.length > 0 && (
                      <div
                        className={`flex flex-wrap items-center gap-2 py-0.5 ${
                          profile.design.headerAlign === 'left' ? 'justify-start' : 'justify-center'
                        }`}
                      >
                        {pillEntries.map(([path, svg]) => (
                          <img
                            key={path}
                            src={svgToDataUri(svg)}
                            alt={path}
                            className="h-[30px] w-auto"
                          />
                        ))}
                      </div>
                    )}

                    {bundle.assets['assets/facts.svg'] && (
                      <img
                        src={svgToDataUri(bundle.assets['assets/facts.svg'])}
                        alt="Quick Facts Preview"
                        className="w-full h-auto"
                      />
                    )}

                    {bundle.assets['assets/about.svg'] && (
                      <img
                        src={svgToDataUri(bundle.assets['assets/about.svg'])}
                        alt="About Preview"
                        className="w-full h-auto"
                      />
                    )}

                    {bundle.assets['assets/stats.svg'] && (
                      <img
                        src={svgToDataUri(bundle.assets['assets/stats.svg'])}
                        alt="Stats Preview"
                        className="w-full h-auto"
                      />
                    )}

                    {projectEntries.length > 0 && (
                      <div className="space-y-2 pt-1">
                        <div
                          className={`text-xs font-bold ${
                            ghCanvas === 'dark' ? 'text-[#E6EDF3]' : 'text-[#1F2328]'
                          }`}
                        >
                          Featured Projects
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {projectEntries.map(([path, svg]) => (
                            <img
                              key={path}
                              src={svgToDataUri(svg)}
                              alt={path}
                              className="w-full h-auto rounded-lg"
                            />
                          ))}
                        </div>
                      </div>
                    )}

                    {bundle.assets['assets/tech-stack.svg'] && (
                      <img
                        src={svgToDataUri(bundle.assets['assets/tech-stack.svg'])}
                        alt="Tech Stack Preview"
                        className="w-full h-auto"
                      />
                    )}

                    {bundle.assets['assets/journey.svg'] && (
                      <img
                        src={svgToDataUri(bundle.assets['assets/journey.svg'])}
                        alt="Experience and Journey Preview"
                        className="w-full h-auto"
                      />
                    )}
                  </>
                )}
              </>
            )}
          </div>
        ) : (
          <pre className="rounded-xl bg-[#0D1117] border border-[#30363D] p-3.5 font-mono text-[11.5px] leading-relaxed text-[#E6EDF3] max-h-[580px] overflow-auto whitespace-pre-wrap break-all">
            {bundle.readmeMarkdown}
          </pre>
        )}

        {/* Export Action Bar */}
        <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
          <button
            type="button"
            onClick={handleCopyMarkdown}
            className="flex-1 whitespace-nowrap inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold text-[#1F2328] dark:text-[#E6EDF3] bg-[#F6F8FA] dark:bg-[#0D1117] border border-[#D0D7DE] dark:border-[#30363D] hover:border-[#10B981] dark:hover:border-[#34D399] transition-colors"
          >
            {copied ? (
              <>
                <Check className="w-4 h-4 text-[#10B981] dark:text-[#34D399]" />
                <span className="text-[#10B981] dark:text-[#34D399]">Copied!</span>
              </>
            ) : (
              <>
                <Copy className="w-4 h-4" />
                <span>Copy README.md</span>
              </>
            )}
          </button>

          <button
            type="button"
            disabled={downloading}
            onClick={handleDownloadZip}
            className="flex-1 whitespace-nowrap inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold text-white dark:text-[#0D1117] bg-[#6366F1] dark:bg-[#818CF8] hover:opacity-90 transition-opacity shadow-sm disabled:opacity-60"
          >
            {downloading ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Download className="w-4 h-4" />
            )}
            <span>{downloading ? 'Bundling...' : `Download ZIP (${assetCount + 1})`}</span>
          </button>
        </div>

        <p className="text-center font-mono text-[10.5px] text-[#656D76] dark:text-[#8B949E]">
          Includes README.md + {assetCount} custom SVGs ({ghCanvas} theme) · Zero watermarks
        </p>
      </div>

      {/* Voluntary Post-Download Star / Share Modal */}
      {showShareModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="download-complete-title"
          className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-[#F6F8FA]/70 dark:bg-[#0D1117]/75 backdrop-blur-md"
        >
          <div className="w-full max-w-md p-[1.5px] rounded-3xl bg-gradient-to-br from-[#6366F1] via-[#818CF8]/70 to-[#10B981] shadow-2xl">
            <div className="relative rounded-[22.5px] bg-white dark:bg-[#161B22] p-6 sm:p-7 text-center">
              <button
                type="button"
                onClick={() => setShowShareModal(false)}
                aria-label="Close download modal"
                className="absolute top-4 right-4 p-1.5 rounded-lg text-[#656D76] dark:text-[#8B949E] hover:text-[#1F2328] dark:hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>

              <div className="mx-auto mb-4 w-12 h-12 rounded-2xl bg-[#10B981]/15 dark:bg-[#34D399]/15 text-[#10B981] dark:text-[#34D399] flex items-center justify-center">
                <Sparkles className="w-6 h-6" />
              </div>

              <h3
                id="download-complete-title"
                className="text-xl font-extrabold text-[#1F2328] dark:text-[#E6EDF3] mb-2"
              >
                Your README pack is ready!
              </h3>

              <p className="text-sm text-[#656D76] dark:text-[#8B949E] leading-relaxed mb-4">
                Downloaded{' '}
                <code className="font-mono text-xs px-1.5 py-0.5 rounded bg-[#F6F8FA] dark:bg-[#0D1117] border border-[#D0D7DE] dark:border-[#30363D] text-[#1F2328] dark:text-[#E6EDF3]">
                  {downloadedFile}
                </code>
                . Unzip it and push <code className="font-mono text-xs">README.md</code> +{' '}
                <code className="font-mono text-xs">assets/</code> to your{' '}
                <code className="font-mono text-xs">username/username</code> repo.
              </p>

              <div className="rounded-xl p-3.5 mb-5 bg-[#F6F8FA] dark:bg-[#0D1117] border border-[#D0D7DE] dark:border-[#30363D] text-xs text-[#656D76] dark:text-[#8B949E]">
                ReadmePrism keeps your profile 100% watermark-free. If it saved you time, a GitHub star helps other developers find it!
              </div>

              <div className="flex flex-col sm:flex-row gap-2.5">
                <a
                  href="https://github.com/KrishnaKamolRoyShuvo/readmeprism"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl text-sm font-semibold text-white dark:text-[#0D1117] bg-[#6366F1] dark:bg-[#818CF8] hover:opacity-90 transition-opacity"
                >
                  <Star className="w-4 h-4" />
                  <span>Star on GitHub</span>
                </a>
                <a
                  href={`https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(
                    'https://krishnakamolroyshuvo.github.io/readmeprism/'
                  )}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl text-sm font-semibold text-[#1F2328] dark:text-[#E6EDF3] bg-[#F6F8FA] dark:bg-[#0D1117] border border-[#D0D7DE] dark:border-[#30363D] hover:border-[#10B981] dark:hover:border-[#34D399] transition-colors"
                >
                  <span>Share on LinkedIn</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
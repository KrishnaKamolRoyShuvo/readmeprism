import { useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import {
  inspectCompiledBundle,
  validateBundleIntegrity,
  type BundleFileEntry,
} from '../lib/bundleInspector';
import type { CompiledLayoutBundle } from '../lib/layoutCompiler';
import type { StoredMediaRecord } from '../lib/mediaStore';
import { AUTO_REFRESH_LABELS, type AutoRefreshConfig } from '../lib/autoRefresh';

export interface BundleInspectorModalProps {
  open: boolean;
  onClose: () => void;
  bundle: CompiledLayoutBundle;
  mediaMap?: Record<string, StoredMediaRecord>;
  expectDualTheme?: boolean;
  autoRefresh?: AutoRefreshConfig;
  exportingZip?: boolean;
  onDownloadZip: () => void;
}

const KIND_BADGES: Record<BundleFileEntry['kind'], { label: string; cls: string }> = {
  markdown: {
    label: 'MD',
    cls: 'bg-[#6366F1]/15 text-[#6366F1] dark:text-[#818CF8]',
  },
  svg: {
    label: 'SVG',
    cls: 'bg-[#059669]/12 dark:bg-[#00D492]/12 text-[#059669] dark:text-[#00D492]',
  },
  media: {
    label: 'MEDIA',
    cls: 'bg-amber-500/15 text-amber-700 dark:text-amber-300',
  },
  config: {
    label: 'JSON',
    cls: 'bg-sky-500/15 text-sky-700 dark:text-sky-300',
  },
  guide: {
    label: 'GUIDE',
    cls: 'bg-neutral-500/15 text-[#656D76] dark:text-[#8B949E]',
  },
  workflow: {
    label: 'YML',
    cls: 'bg-violet-500/15 text-violet-700 dark:text-violet-300',
  },
  script: {
    label: 'MJS',
    cls: 'bg-cyan-500/15 text-cyan-700 dark:text-cyan-300',
  },
};

export function BundleInspectorModal({
  open,
  onClose,
  bundle,
  mediaMap = {},
  expectDualTheme = false,
  autoRefresh,
  exportingZip = false,
  onDownloadZip,
}: BundleInspectorModalProps) {
  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [open, onClose]);

  const inspection = useMemo(
    () => inspectCompiledBundle(bundle, mediaMap, true, autoRefresh),
    [bundle, mediaMap, autoRefresh]
  );

  const validation = useMemo(
    () => validateBundleIntegrity(bundle, expectDualTheme),
    [bundle, expectDualTheme]
  );

  if (!open || typeof document === 'undefined') return null;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="bundle-inspector-title"
      onClick={onClose}
      className="fixed inset-0 z-[120] flex items-center justify-center bg-black/55 backdrop-blur-sm p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl rounded-2xl border border-[#D0D7DE] dark:border-[#30363D] bg-white/95 dark:bg-[#161B22]/95 backdrop-blur-md shadow-2xl overflow-hidden flex flex-col max-h-[86vh]"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 px-5 py-4 border-b border-[#D0D7DE] dark:border-[#30363D]">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2
                id="bundle-inspector-title"
                className="text-base font-bold text-[#1F2328] dark:text-[#E6EDF3]"
              >
                Export Bundle Inspector
              </h2>
              <span
                className={`px-2 py-0.5 rounded-full text-[10.5px] font-mono font-semibold border ${
                  inspection.overallCamo === 'risk'
                    ? 'bg-rose-500/15 text-rose-600 dark:text-rose-300 border-rose-500/40'
                    : inspection.overallCamo === 'advisory'
                      ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/40'
                      : 'bg-[#059669]/12 dark:bg-[#00D492]/12 text-[#059669] dark:text-[#00D492] border-[#059669]/35 dark:border-[#00D492]/35'
                }`}
              >
                {inspection.overallCamo === 'risk'
                  ? 'Camo Risk'
                  : inspection.overallCamo === 'advisory'
                    ? 'Heavy SVG'
                    : 'Camo Safe'}
              </span>
              {inspection.isDualTheme && (
                <span className="px-2 py-0.5 rounded-full text-[10.5px] font-semibold bg-sky-500/12 text-sky-700 dark:text-sky-300 border border-sky-500/30">
                  Dual-Theme &lt;picture&gt;
                </span>
              )}
              {inspection.hasAutoRefresh && inspection.autoRefreshSchedule && (
                <span className="px-2 py-0.5 rounded-full text-[10.5px] font-semibold bg-[#6366F1]/12 text-[#6366F1] dark:text-[#818CF8] border border-[#6366F1]/30">
                  Auto-Refresh · {AUTO_REFRESH_LABELS[inspection.autoRefreshSchedule]}
                </span>
              )}
            </div>
            <p className="text-[11.5px] text-[#656D76] dark:text-[#8B949E]">
              Every file that will be packaged inside your GitHub-ready ZIP archive.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close bundle inspector"
            className="px-2.5 py-1 rounded-lg text-xs font-semibold text-[#656D76] dark:text-[#8B949E] hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
          >
            ✕
          </button>
        </div>

        {/* Integrity Checks Strip */}
        <div className="px-5 py-3 bg-[#F6F8FA] dark:bg-[#0D1117] border-b border-[#D0D7DE] dark:border-[#30363D] space-y-1.5">
          {validation.ok ? (
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] font-medium text-[#059669] dark:text-[#00D492]">
              <span>✓ {validation.checkedSvgCount} pure-SVG files valid</span>
              <span>✓ {validation.referencedAssetCount} ./assets/ links verified</span>
              <span>✓ Zero visible watermarks</span>
            </div>
          ) : (
            <div className="space-y-1 text-[11px] font-medium text-rose-600 dark:text-rose-400">
              {validation.errors.map((err) => (
                <div key={err}>✕ {err}</div>
              ))}
            </div>
          )}
          {validation.warnings.length > 0 && (
            <div className="text-[11px] text-amber-700 dark:text-amber-300">
              {validation.warnings.map((w) => (
                <div key={w}>⚠ {w}</div>
              ))}
            </div>
          )}
        </div>

        {/* File Tree List */}
        <div className="flex-1 overflow-y-auto px-5 py-3 divide-y divide-[#D0D7DE]/60 dark:divide-[#30363D]/60">
          {inspection.files.map((file) => {
            const badge = KIND_BADGES[file.kind];
            return (
              <div
                key={file.path}
                className="py-2 flex items-center justify-between gap-3 text-xs"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className={`px-1.5 py-0.5 rounded text-[9.5px] font-mono font-bold shrink-0 ${badge.cls}`}
                  >
                    {badge.label}
                  </span>
                  <span className="font-mono text-[11.5px] text-[#1F2328] dark:text-[#E6EDF3] truncate">
                    {file.path}
                  </span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="font-mono text-[11px] text-[#656D76] dark:text-[#8B949E]">
                    {file.sizeLabel}
                  </span>
                  <span
                    title={`Camo: ${file.camoStatus}`}
                    className={`w-2 h-2 rounded-full ${
                      file.camoStatus === 'risk'
                        ? 'bg-rose-500'
                        : file.camoStatus === 'advisory'
                          ? 'bg-amber-500'
                          : 'bg-[#059669] dark:bg-[#00D492]'
                    }`}
                  />
                </div>
              </div>
            );
          })}
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 border-t border-[#D0D7DE] dark:border-[#30363D] bg-[#F6F8FA]/80 dark:bg-[#0D1117]/80">
          <div className="text-xs text-[#656D76] dark:text-[#8B949E]">
            Total bundle:{' '}
            <strong className="font-mono text-[#1F2328] dark:text-[#E6EDF3]">
              {inspection.totalSizeLabel}
            </strong>{' '}
            ({inspection.files.length} files)
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1.5 rounded-xl text-xs font-semibold border border-[#D0D7DE] dark:border-[#30363D] text-[#1F2328] dark:text-[#E6EDF3] hover:border-[#6366F1]/50 cursor-pointer"
            >
              Close
            </button>
            <button
              type="button"
              disabled={exportingZip}
              onClick={onDownloadZip}
              className="px-4 py-1.5 rounded-xl text-xs font-semibold bg-[#6366F1] hover:bg-[#4F46E5] text-white disabled:opacity-50 transition cursor-pointer"
            >
              {exportingZip ? 'Packaging ZIP...' : 'Download ZIP'}
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}

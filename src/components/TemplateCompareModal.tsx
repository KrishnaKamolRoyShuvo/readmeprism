import { useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import type { StudioTemplateDefinition } from '../lib/layoutTypes';
import { compileLayoutDocument } from '../lib/layoutCompiler';
import type { resolveStudioProfile } from '../lib/studioStore';
import LayoutCanvasPreview from './LayoutCanvasPreview';

export interface TemplateCompareModalProps {
  open: boolean;
  templates: [StudioTemplateDefinition, StudioTemplateDefinition] | null;
  profile: ReturnType<typeof resolveStudioProfile>;
  onClose: () => void;
  onSwap: () => void;
  onOpenPreview: (tpl: StudioTemplateDefinition) => void;
  onOpenCustomize: (tpl: StudioTemplateDefinition) => void;
}

export function TemplateCompareModal({
  open,
  templates,
  profile,
  onClose,
  onSwap,
  onOpenPreview,
  onOpenCustomize,
}: TemplateCompareModalProps) {
  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, onClose]);

  const compiledPair = useMemo(() => {
    if (!open || !templates) return null;
    return [
      {
        tpl: templates[0],
        bundle: compileLayoutDocument(profile, templates[0].document),
      },
      {
        tpl: templates[1],
        bundle: compileLayoutDocument(profile, templates[1].document),
      },
    ];
  }, [open, templates, profile]);

  if (!open || !compiledPair || typeof document === 'undefined') return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[120] flex items-center justify-center p-3 sm:p-6 bg-black/65 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Compare two templates"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[1320px] max-h-[90vh] flex flex-col rounded-3xl liquid-glass-elevated border border-white/15 overflow-hidden shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 border-b border-black/10 dark:border-white/10">
          <div>
            <h2 className="text-base sm:text-lg font-extrabold text-[#1F2328] dark:text-[#E6EDF3]">
              Compare Designs Side-by-Side
            </h2>
            <p className="text-xs text-[#656D76] dark:text-[#8B949E]">
              Live preview with {profile.name || profile.username || 'demo'} data
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onSwap}
              className="px-3 py-1.5 rounded-xl text-xs font-semibold liquid-glass-pill text-[#1F2328] dark:text-[#E6EDF3] hover:border-[#6366F1]/60 transition cursor-pointer"
            >
              ⇄ Swap Left / Right
            </button>
            <button
              type="button"
              aria-label="Close template comparison"
              onClick={onClose}
              className="w-8 h-8 rounded-full flex items-center justify-center text-base font-bold text-[#656D76] dark:text-[#8B949E] hover:bg-black/10 dark:hover:bg-white/10 transition cursor-pointer"
            >
              ×
            </button>
          </div>
        </div>

        <div className="overflow-y-auto p-4 sm:p-5">
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-5 items-start">
            {compiledPair.map(({ tpl, bundle }) => (
              <section
                key={tpl.id}
                className="rounded-2xl liquid-glass p-4 space-y-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="space-y-0.5 min-w-0">
                    <div className="flex items-center gap-2">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: tpl.document.palette.primary }}
                      />
                      <h3 className="text-sm font-bold text-[#1F2328] dark:text-[#E6EDF3] truncate">
                        {tpl.name}
                      </h3>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold capitalize bg-black/5 dark:bg-white/10 text-[#656D76] dark:text-[#8B949E]">
                        {tpl.document.surfaceMode} · {tpl.density}
                      </span>
                    </div>
                    <p className="text-[11.5px] text-[#656D76] dark:text-[#8B949E] line-clamp-2">
                      {tpl.tagline}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => onOpenPreview(tpl)}
                      className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#6366F1] hover:bg-[#4F46E5] text-white transition cursor-pointer"
                    >
                      Preview
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenCustomize(tpl)}
                      className="px-3 py-1.5 rounded-lg text-xs font-semibold border border-[#D0D7DE] dark:border-[#30363D] text-[#1F2328] dark:text-[#E6EDF3] hover:border-[#6366F1]/60 transition cursor-pointer"
                    >
                      Customize
                    </button>
                  </div>
                </div>

                <div className="overflow-hidden rounded-xl border border-black/10 dark:border-white/10">
                  <LayoutCanvasPreview
                    bundle={bundle}
                    doc={tpl.document}
                    compact
                  />
                </div>
              </section>
            ))}
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}

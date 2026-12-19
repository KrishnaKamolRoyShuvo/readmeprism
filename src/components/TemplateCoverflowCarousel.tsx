import { useEffect, useId, useMemo, useRef, useState, type TouchEvent } from 'react';
import { ChevronLeft, ChevronRight, Eye, Sliders } from 'lucide-react';
import type { ProfileData } from '../lib/types';
import type { StudioTemplateDefinition } from '../lib/layoutTypes';
import { TEMPLATE_CATEGORY_META } from '../lib/studioTemplates';
import { compileLayoutDocument } from '../lib/layoutCompiler';

interface TemplateCoverflowCarouselProps {
  templates: StudioTemplateDefinition[];
  profile: ProfileData;
  activeIndex: number;
  onChangeIndex: (idx: number) => void;
  onPreview: (tpl: StudioTemplateDefinition) => void;
  onCustomize: (tpl: StudioTemplateDefinition) => void;
}

function scopeInlineSvg(svg: string, scope: string): string {
  let out = svg;
  const clipMatch = out.match(/id="([a-zA-Z0-9_-]+)-clip"/);
  if (clipMatch && clipMatch[1]) {
    const uid = clipMatch[1];
    out = out.split(`${uid}-`).join(`${scope}-${uid}-`);
  }
  return out.replace(
    /<svg\b([^>]*)>/i,
    '<svg$1 style="width:100%;height:auto;display:block;">'
  );
}

function wrapIndex(index: number, total: number): number {
  if (total === 0) return 0;
  return ((index % total) + total) % total;
}

function getCardTransform(offset: number, reducedMotion: boolean): {
  transform: string;
  opacity: number;
  zIndex: number;
  brightness: string;
} {
  const abs = Math.abs(offset);
  if (abs === 0) {
    return {
      transform: 'translate(-50%, -50%) translateX(0%) scale(1) rotateY(0deg)',
      opacity: 1,
      zIndex: 30,
      brightness: 'brightness(1)',
    };
  }
  if (abs === 1) {
    const sign = offset < 0 ? -1 : 1;
    const tilt = reducedMotion ? 0 : sign * -22;
    return {
      transform: `translate(-50%, -50%) translateX(${sign * 66}%) scale(0.84) rotateY(${tilt}deg)`,
      opacity: 0.9,
      zIndex: 20,
      brightness: 'brightness(0.76)',
    };
  }
  const sign = offset < 0 ? -1 : 1;
  const tilt = reducedMotion ? 0 : sign * -30;
  return {
    transform: `translate(-50%, -50%) translateX(${sign * 116}%) scale(0.69) rotateY(${tilt}deg)`,
    opacity: 0.62,
    zIndex: 10,
    brightness: 'brightness(0.58)',
  };
}

export default function TemplateCoverflowCarousel({
  templates,
  profile,
  activeIndex,
  onChangeIndex,
  onPreview,
  onCustomize,
}: TemplateCoverflowCarouselProps) {
  const reactId = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const touchStartXRef = useRef<number | null>(null);
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => setReducedMotion(mq.matches);
    sync();
    mq.addEventListener?.('change', sync);
    return () => mq.removeEventListener?.('change', sync);
  }, []);

  const total = templates.length;
  const safeActive = wrapIndex(activeIndex, total);

  // Compile only the 5 visible cards around activeIndex to keep transitions at 60fps
  const visibleCards = useMemo(() => {
    if (total === 0) return [];
    const offsets = total >= 5 ? [-2, -1, 0, 1, 2] : total >= 3 ? [-1, 0, 1] : [0];
    return offsets.map((offset) => {
      const idx = wrapIndex(safeActive + offset, total);
      const tpl = templates[idx];
      const bundle = compileLayoutDocument(profile, tpl.document);
      const previewSvgs = bundle.renderedRows
        .flatMap((row) =>
          row.slots.map((slot) => ({
            id: `${row.row.id}-${slot.widget.id}`,
            svg: slot.svg || '',
          }))
        )
        .filter((item) => Boolean(item.svg))
        .slice(0, 4);

      const categoryLabel =
        TEMPLATE_CATEGORY_META.find((c) => c.id === tpl.category)?.label ?? tpl.category;

      return { offset, idx, tpl, previewSvgs, categoryLabel };
    });
  }, [templates, profile, safeActive, total]);

  if (total === 0) return null;

  const step = (delta: number) => {
    onChangeIndex(wrapIndex(safeActive + delta, total));
  };

  const handleTouchStart = (e: TouchEvent<HTMLDivElement>) => {
    touchStartXRef.current = e.touches[0]?.clientX ?? null;
  };

  const handleTouchEnd = (e: TouchEvent<HTMLDivElement>) => {
    const startX = touchStartXRef.current;
    touchStartXRef.current = null;
    if (startX === null) return;
    const endX = e.changedTouches[0]?.clientX ?? startX;
    const delta = endX - startX;
    if (Math.abs(delta) > 42) {
      step(delta < 0 ? 1 : -1);
    }
  };

  return (
    <div
      className="relative w-full select-none focus:outline-none"
      tabIndex={0}
      role="region"
      aria-roledescription="carousel"
      aria-label="Featured README template designs"
      onKeyDown={(e) => {
        if (e.key === 'ArrowLeft') {
          e.preventDefault();
          step(-1);
        } else if (e.key === 'ArrowRight') {
          e.preventDefault();
          step(1);
        }
      }}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >
      {/* 3D Perspective Stage */}
      <div
        className="relative mx-auto w-full h-[400px] sm:h-[450px] md:h-[480px] overflow-x-clip overflow-y-visible"
        style={{ perspective: '1200px' }}
      >
        {visibleCards.map(({ offset, idx, tpl, previewSvgs, categoryLabel }) => {
          const isCenter = offset === 0;
          const styleDef = getCardTransform(offset, reducedMotion);
          const isDarkCanvas = tpl.document.surfaceMode === 'dark';
          const shortTagline = tpl.tagline.split(/Good for:/i)[0].trim();

          return (
            <div
              key={`${tpl.id}-${offset}`}
              data-coverflow-offset={offset}
              data-coverflow-active={isCenter ? 'true' : 'false'}
              role={isCenter ? 'group' : 'button'}
              aria-roledescription={isCenter ? 'slide' : undefined}
              aria-label={
                isCenter
                  ? `${tpl.name} (${idx + 1} of ${total})`
                  : `View ${tpl.name}`
              }
              tabIndex={isCenter ? 0 : -1}
              onClick={() => {
                if (!isCenter) onChangeIndex(idx);
              }}
              className={`absolute left-1/2 top-1/2 w-[278px] sm:w-[330px] md:w-[368px] h-[366px] sm:h-[416px] md:h-[444px] rounded-[24px] overflow-hidden border ${
                isCenter
                  ? 'border-white/35 dark:border-white/25 shadow-[0_28px_70px_-15px_rgba(15,23,42,0.75)]'
                  : 'border-white/15 cursor-pointer shadow-[0_20px_48px_-18px_rgba(15,23,42,0.65)]'
              }`}
              style={{
                backgroundColor: tpl.document.palette.canvasBg,
                transform: styleDef.transform,
                opacity: styleDef.opacity,
                zIndex: styleDef.zIndex,
                filter: styleDef.brightness,
                transformStyle: 'preserve-3d',
                transition: reducedMotion
                  ? 'none'
                  : 'transform 420ms cubic-bezier(0.22, 1, 0.36, 1), opacity 320ms ease, filter 320ms ease',
              }}
            >
              {/* Miniature Compiled SVG Preview */}
              <div
                className="w-full h-full p-3 flex flex-col gap-2 overflow-hidden pointer-events-none"
                data-cursor-surface={isDarkCanvas ? 'dark' : 'light'}
              >
                {previewSvgs.map((item, sIdx) => (
                  <div
                    key={item.id}
                    className="w-full rounded-xl overflow-hidden shrink-0 shadow-sm"
                    dangerouslySetInnerHTML={{
                      __html: scopeInlineSvg(
                        item.svg,
                        `cf-${reactId}-${idx}-${offset + 2}-${sIdx}`
                      ),
                    }}
                  />
                ))}
              </div>

              {/* Gradient Bottom Scrim for Crisp Typography (Reference-Matched) */}
              <div
                className="absolute inset-x-0 bottom-0 h-[62%] pointer-events-none"
                style={{
                  background: isDarkCanvas
                    ? 'linear-gradient(to top, rgba(9, 13, 22, 0.99) 0%, rgba(9, 13, 22, 0.94) 50%, rgba(9, 13, 22, 0.55) 74%, rgba(9, 13, 22, 0) 100%)'
                    : 'linear-gradient(to top, rgba(15, 23, 42, 0.97) 0%, rgba(15, 23, 42, 0.90) 50%, rgba(15, 23, 42, 0.48) 74%, rgba(15, 23, 42, 0) 100%)',
                }}
              />

              {/* Bottom-Left Overlay Copy + Active Card CTAs */}
              <div className="absolute inset-x-0 bottom-0 p-5 text-left space-y-1.5">
                <div className="text-[10px] font-bold uppercase tracking-[0.14em] text-sky-300">
                  {categoryLabel}
                </div>
                <h3 className="text-xl sm:text-2xl font-extrabold tracking-tight text-white leading-tight">
                  {tpl.name}
                </h3>
                <p className="text-xs text-slate-200/90 leading-snug line-clamp-2">
                  {shortTagline}
                </p>

                {isCenter && (
                  <div className="pt-2.5 flex items-center gap-2">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onPreview(tpl);
                      }}
                      className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-white text-[#0D1117] hover:bg-slate-100 transition cursor-pointer inline-flex items-center gap-1.5"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>Preview</span>
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onCustomize(tpl);
                      }}
                      className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-[#6366F1] hover:bg-[#4F46E5] text-white transition cursor-pointer inline-flex items-center gap-1.5"
                    >
                      <Sliders className="w-3.5 h-3.5" />
                      <span>Customize</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          );
        })}

        {/* Left / Right Circular Glass Navigation Arrows */}
        <button
          type="button"
          onClick={() => step(-1)}
          aria-label="Previous design"
          className="absolute left-2 sm:left-4 md:left-6 top-1/2 -translate-y-1/2 z-40 w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-white/80 dark:bg-white/15 hover:bg-white dark:hover:bg-white/25 backdrop-blur-md border border-black/10 dark:border-white/25 text-[#1F2328] dark:text-white flex items-center justify-center shadow-lg transition cursor-pointer"
        >
          <ChevronLeft className="w-5 h-5" />
        </button>

        <button
          type="button"
          onClick={() => step(1)}
          aria-label="Next design"
          className="absolute right-2 sm:right-4 md:right-6 top-1/2 -translate-y-1/2 z-40 w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-white/80 dark:bg-white/15 hover:bg-white dark:hover:bg-white/25 backdrop-blur-md border border-black/10 dark:border-white/25 text-[#1F2328] dark:text-white flex items-center justify-center shadow-lg transition cursor-pointer"
        >
          <ChevronRight className="w-5 h-5" />
        </button>
      </div>

      {/* Bottom Pill Pagination Dots (Reference-Matched) */}
      <div
        className="mt-2 flex items-center justify-center gap-2"
        role="tablist"
        aria-label="Carousel slides"
      >
        {templates.map((tpl, idx) => {
          const isCurrent = idx === safeActive;
          return (
            <button
              key={tpl.id}
              type="button"
              role="tab"
              aria-selected={isCurrent}
              aria-label={`Show ${tpl.name}`}
              onClick={() => onChangeIndex(idx)}
              className={`h-2 rounded-full transition-all cursor-pointer ${
                isCurrent
                  ? 'w-7 bg-[#6366F1] dark:bg-white shadow-sm'
                  : 'w-2 bg-[#8B949E]/45 dark:bg-white/35 hover:bg-[#6366F1]/60 dark:hover:bg-white/60'
              }`}
            />
          );
        })}
      </div>
    </div>
  );
}

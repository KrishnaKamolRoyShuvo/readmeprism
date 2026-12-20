import { useEffect, useId, useMemo, useRef } from 'react';
import { Eye, Sliders } from 'lucide-react';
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

const PAUSE_MS = 1800;
const GLIDE_MS = 750;

function clamp(v: number, a: number, b: number): number {
  return Math.max(a, Math.min(b, v));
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

const COVERFLOW_CSS = `
  .rp-cf-stage {
    position: relative;
    width: 100%;
    height: 470px;
    perspective: 1400px;
    overflow: hidden;
    cursor: grab;
    touch-action: pan-y;
    user-select: none;
    -webkit-user-select: none;
  }
  .rp-cf-stage.rp-cf-dragging {
    cursor: grabbing;
  }
  .rp-cf-card {
    position: absolute;
    left: 50%;
    top: 50%;
    width: 300px;
    height: 400px;
    margin: -200px 0 0 -150px;
    transition:
      transform 0.75s cubic-bezier(0.22, 1, 0.36, 1),
      opacity 0.75s cubic-bezier(0.22, 1, 0.36, 1),
      filter 0.75s cubic-bezier(0.22, 1, 0.36, 1);
    will-change: transform, opacity, filter;
  }
  .rp-cf-stage.rp-cf-dragging .rp-cf-card {
    transition: none;
  }
  .rp-cf-inner {
    position: absolute;
    inset: 0;
    border-radius: 18px;
    overflow: hidden;
    border: 1px solid rgba(255, 255, 255, 0.22);
    box-shadow: 0 22px 50px rgba(0, 0, 0, 0.42);
    transition: transform 0.45s cubic-bezier(0.22, 1, 0.36, 1);
  }
  .rp-cf-card.rp-cf-zoom .rp-cf-inner {
    transform: scale(1.08);
  }
  .rp-cf-scrim {
    position: absolute;
    inset: 0;
    pointer-events: none;
    background: linear-gradient(
      to top,
      rgba(5, 10, 20, 0.96) 0%,
      rgba(5, 10, 20, 0.86) 34%,
      rgba(5, 10, 20, 0.36) 54%,
      transparent 72%
    );
  }
  .rp-cf-nav {
    position: absolute;
    top: 50%;
    margin-top: -22px;
    z-index: 300;
    width: 44px;
    height: 44px;
    border-radius: 50%;
    padding: 0;
    display: grid;
    place-items: center;
    cursor: pointer;
    -webkit-backdrop-filter: blur(10px);
    backdrop-filter: blur(10px);
    transition: background 0.25s, transform 0.25s;
  }
  .rp-cf-nav:hover {
    transform: scale(1.08);
  }
  .rp-cf-nav:focus-visible {
    outline: 2px solid #6366F1;
    outline-offset: 3px;
  }
  .rp-cf-nav svg {
    width: 20px;
    height: 20px;
  }
  .rp-cf-nav-prev { left: max(12px, 5vw); }
  .rp-cf-nav-next { right: max(12px, 5vw); }
  .rp-cf-dot {
    width: 8px;
    height: 8px;
    border-radius: 4px;
    padding: 0;
    border: 0;
    cursor: pointer;
    transition: width 0.4s cubic-bezier(0.22, 1, 0.36, 1), background 0.3s;
  }
  .rp-cf-dot.rp-cf-on {
    width: 28px;
  }
  .rp-cf-dot:focus-visible {
    outline: 2px solid #6366F1;
    outline-offset: 3px;
  }
  @media (max-width: 600px) {
    .rp-cf-stage { height: 390px; }
  }
  @media (prefers-reduced-motion: reduce) {
    .rp-cf-card, .rp-cf-inner, .rp-cf-dot {
      transition-duration: 0.01s !important;
    }
  }
`;

export default function TemplateCoverflowCarousel({
  templates,
  profile,
  activeIndex,
  onChangeIndex,
  onPreview,
  onCustomize,
}: TemplateCoverflowCarouselProps) {
  const reactId = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const stageRef = useRef<HTMLElement | null>(null);
  const cardRefs = useRef<Array<HTMLDivElement | null>>([]);
  const dotRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const onChangeIndexRef = useRef(onChangeIndex);
  onChangeIndexRef.current = onChangeIndex;

  // Imperative continuous animation state matching the smooth coverflow engine
  const stateRef = useRef({
    p: activeIndex,
    timer: null as number | null,
    hoverTimer: null as number | null,
    dragging: false,
    didDrag: false,
    hover: false,
    startX: 0,
    startP: 0,
    lastX: null as number | null,
    lastY: null as number | null,
    lastType: 'mouse',
    step: 235,
    xk: 1,
    sk: 1,
    lastReportedActive: activeIndex,
    reducedMotion: false,
  });

  // Pre-compile all featured carousel templates once so DOM nodes stay stably mounted
  const compiledCards = useMemo(() => {
    return templates.map((tpl, idx) => {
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
      const shortTagline = tpl.tagline.split(/Good for:/i)[0].trim();

      return { idx, tpl, previewSvgs, categoryLabel, shortTagline };
    });
  }, [templates, profile]);

  const count = compiledCards.length;

  useEffect(() => {
    if (count === 0) return;
    const stage = stageRef.current;
    if (!stage) return;

    const st = stateRef.current;
    st.p = activeIndex;
    st.lastReportedActive = ((Math.round(activeIndex) % count) + count) % count;

    if (typeof window !== 'undefined' && window.matchMedia) {
      st.reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    }

    const act = () => ((Math.round(st.p) % count) + count) % count;

    const measure = () => {
      const w = window.innerWidth;
      st.sk = clamp(w / 760, 0.62, 1.0);
      st.xk = clamp(w / 1100, 0.55, 1.0);
      st.step = 235 * st.xk;
    };

    const render = () => {
      const a0 = act();
      for (let i = 0; i < count; i += 1) {
        const c = cardRefs.current[i];
        if (!c) continue;
        let d = i - st.p;
        d -= count * Math.round(d / count);
        const a = Math.abs(d);
        const s = d < 0 ? -1 : 1;
        const x = s * (a <= 1 ? a * 235 : 235 + (a - 1) * 150) * st.xk;
        const z = -Math.min(a, 3) * 120;
        const ry = -s * Math.min(a, 1) * 38;
        const sc = (1 - Math.min(a, 3) * 0.075) * st.sk;
        const op = clamp(3 - a, 0, 1);
        const br = 1 - Math.min(a, 3) * 0.26;
        const isCenter = i === a0;

        c.style.transform = `translate3d(${x.toFixed(2)}px,0,${z.toFixed(2)}px) rotateY(${ry.toFixed(2)}deg) scale(${sc.toFixed(4)})`;
        c.style.opacity = op.toFixed(3);
        c.style.filter = `brightness(${br.toFixed(3)})`;
        c.style.zIndex = String(Math.round(100 - a * 10));
        c.style.pointerEvents = op > 0.3 ? 'auto' : 'none';
        c.setAttribute('data-coverflow-active', isCenter ? 'true' : 'false');
        c.setAttribute('aria-current', isCenter ? 'true' : 'false');
        c.classList.toggle('rp-cf-zoom', st.hover && !st.dragging && isCenter);
      }

      for (let i = 0; i < count; i += 1) {
        const dot = dotRefs.current[i];
        if (!dot) continue;
        const on = i === a0;
        dot.classList.toggle('rp-cf-on', on);
        dot.setAttribute('aria-selected', on ? 'true' : 'false');
      }

      if (a0 !== st.lastReportedActive) {
        st.lastReportedActive = a0;
        onChangeIndexRef.current(a0);
      }
    };

    const stop = () => {
      if (st.timer !== null) {
        window.clearTimeout(st.timer);
        st.timer = null;
      }
      if (st.hoverTimer !== null) {
        window.clearTimeout(st.hoverTimer);
        st.hoverTimer = null;
      }
    };

    const checkHover = (x: number, y: number) => {
      if (st.dragging || st.lastType !== 'mouse') return;
      const el = document.elementFromPoint(x, y);
      const on = Boolean(el && el.closest('[data-coverflow-card]') === cardRefs.current[act()]);
      if (on !== st.hover) {
        st.hover = on;
        render();
        if (on) stop();
        else schedule(PAUSE_MS);
      }
    };

    const tick = () => {
      st.p = Math.round(st.p) + 1;
      render();
      st.hoverTimer = window.setTimeout(() => {
        if (st.lastX !== null && st.lastY !== null) checkHover(st.lastX, st.lastY);
      }, GLIDE_MS + 60);
      st.timer = window.setTimeout(tick, GLIDE_MS + PAUSE_MS);
    };

    const schedule = (delay?: number) => {
      if (st.timer !== null) {
        window.clearTimeout(st.timer);
        st.timer = null;
      }
      if (st.reducedMotion || document.hidden || st.hover || st.dragging || count <= 1) return;
      st.timer = window.setTimeout(tick, delay == null ? PAUSE_MS : delay);
    };

    const goTo = (target: number) => {
      st.p = target;
      render();
      schedule(PAUSE_MS + GLIDE_MS);
    };

    const onPointerMove = (e: globalThis.PointerEvent) => {
      st.lastX = e.clientX;
      st.lastY = e.clientY;
      st.lastType = e.pointerType;
      if (st.dragging) {
        if (Math.abs(e.clientX - st.startX) > 6) {
          st.didDrag = true;
        }
        st.p = st.startP - (e.clientX - st.startX) / Math.max(80, st.step);
        render();
      } else {
        checkHover(e.clientX, e.clientY);
      }
    };

    const onPointerLeave = () => {
      if (st.dragging) return;
      st.lastX = null;
      if (st.hover) {
        st.hover = false;
        render();
        schedule(PAUSE_MS);
      }
    };

    const onPointerDown = (e: globalThis.PointerEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest('.rp-cf-nav, button, a')) return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      st.dragging = true;
      st.didDrag = false;
      st.hover = false;
      st.startX = e.clientX;
      st.startP = st.p;
      st.lastX = e.clientX;
      st.lastY = e.clientY;
      st.lastType = e.pointerType;
      stage.classList.add('rp-cf-dragging');
      try {
        stage.setPointerCapture(e.pointerId);
      } catch {
        // Ignore in synthetic environments
      }
      stop();
      render();
    };

    const endDrag = (e: globalThis.PointerEvent) => {
      if (!st.dragging) return;
      st.dragging = false;
      stage.classList.remove('rp-cf-dragging');
      try {
        stage.releasePointerCapture(e.pointerId);
      } catch {
        // Ignore if not captured
      }
      void stage.offsetWidth; // Force reflow so snap glides smoothly from dragged position
      st.p = Math.round(st.p);
      render();
      if (e.type === 'pointerup' && e.pointerType === 'mouse') {
        checkHover(e.clientX, e.clientY);
      }
      if (!st.hover) schedule(PAUSE_MS + GLIDE_MS);
    };

    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || target?.isContentEditable) {
        return;
      }
      if (e.key === 'ArrowLeft') goTo(Math.round(st.p) - 1);
      else if (e.key === 'ArrowRight') goTo(Math.round(st.p) + 1);
    };

    const onVisibility = () => {
      if (document.hidden) stop();
      else schedule(PAUSE_MS);
    };

    const onResize = () => {
      measure();
      render();
    };

    // Expose imperative controls to buttons/dots via stage element dataset/handlers
    const api = {
      prev: () => goTo(Math.round(st.p) - 1),
      next: () => goTo(Math.round(st.p) + 1),
      goToIndex: (i: number) => {
        let delta = i - act();
        delta -= count * Math.round(delta / count);
        goTo(Math.round(st.p) + delta);
      },
      didDrag: () => st.didDrag,
      clearDidDrag: () => {
        st.didDrag = false;
      },
      isCenter: (i: number) => i === act(),
    };
    (stage as HTMLElement & { __rpCfApi?: typeof api }).__rpCfApi = api;

    stage.addEventListener('pointermove', onPointerMove);
    stage.addEventListener('pointerleave', onPointerLeave);
    stage.addEventListener('pointerdown', onPointerDown);
    stage.addEventListener('pointerup', endDrag);
    stage.addEventListener('pointercancel', endDrag);
    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('resize', onResize);

    measure();
    render();
    schedule(PAUSE_MS);

    return () => {
      stop();
      stage.removeEventListener('pointermove', onPointerMove);
      stage.removeEventListener('pointerleave', onPointerLeave);
      stage.removeEventListener('pointerdown', onPointerDown);
      stage.removeEventListener('pointerup', endDrag);
      stage.removeEventListener('pointercancel', endDrag);
      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('resize', onResize);
    };
    // Only re-bind engine when template count changes; activeIndex is tracked imperatively
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [count]);

  const getApi = () =>
    (stageRef.current as (HTMLElement & {
      __rpCfApi?: {
        prev: () => void;
        next: () => void;
        goToIndex: (i: number) => void;
        didDrag: () => boolean;
        clearDidDrag: () => void;
        isCenter: (i: number) => boolean;
      };
    }) | null)?.__rpCfApi;

  if (count === 0) return null;

  return (
    <div className="relative w-full">
      <style>{COVERFLOW_CSS}</style>

      <section
        ref={stageRef}
        className="rp-cf-stage"
        aria-roledescription="carousel"
        aria-label="Featured README template designs"
      >
        {compiledCards.map(({ idx, tpl, previewSvgs, categoryLabel, shortTagline }) => {
          const isDarkCanvas = tpl.document.surfaceMode === 'dark';
          return (
            <div
              key={tpl.id}
              ref={(el) => {
                cardRefs.current[idx] = el;
              }}
              data-coverflow-card={tpl.id}
              data-coverflow-active={idx === activeIndex ? 'true' : 'false'}
              className="rp-cf-card"
              onClick={() => {
                const api = getApi();
                if (!api) return;
                if (api.didDrag()) {
                  api.clearDidDrag();
                  return;
                }
                if (!api.isCenter(idx)) {
                  api.goToIndex(idx);
                }
              }}
            >
              <div
                className="rp-cf-inner"
                style={{ backgroundColor: tpl.document.palette.canvasBg }}
                data-cursor-surface={isDarkCanvas ? 'dark' : 'light'}
              >
                {/* Live Compiled Template Preview */}
                <div className="w-full h-full p-2.5 flex flex-col gap-2 overflow-hidden pointer-events-none">
                  {previewSvgs.map((item, sIdx) => (
                    <div
                      key={item.id}
                      className="w-full rounded-lg overflow-hidden shrink-0 shadow-sm"
                      dangerouslySetInnerHTML={{
                        __html: scopeInlineSvg(
                          item.svg,
                          `cf-${reactId}-${idx}-${sIdx}`
                        ),
                      }}
                    />
                  ))}
                </div>

                {/* Reference-matched bottom scrim */}
                <div className="rp-cf-scrim" />

                {/* Bottom Overlay Copy + Actions */}
                <div className="absolute inset-x-0 bottom-0 p-4 sm:p-5 text-left z-10 space-y-1">
                  <span className="block text-[10px] font-bold uppercase tracking-[0.1em] text-[#7FD3FF]">
                    {categoryLabel}
                  </span>
                  <h3 className="text-lg sm:text-[21px] font-extrabold leading-[1.15] text-white">
                    {tpl.name}
                  </h3>
                  <p className="text-xs leading-[1.4] text-white/85 line-clamp-2">
                    {shortTagline}
                  </p>
                  <div className="pt-2 flex items-center gap-2">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onPreview(tpl);
                      }}
                      className="px-3 py-1.5 rounded-lg text-[11px] font-semibold bg-white text-[#0D1117] hover:bg-slate-100 transition cursor-pointer inline-flex items-center gap-1"
                    >
                      <Eye className="w-3 h-3" />
                      <span>Preview</span>
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onCustomize(tpl);
                      }}
                      className="px-3 py-1.5 rounded-lg text-[11px] font-semibold bg-[#6366F1] hover:bg-[#4F46E5] text-white transition cursor-pointer inline-flex items-center gap-1"
                    >
                      <Sliders className="w-3 h-3" />
                      <span>Customize</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          );
        })}

        {/* Circular Glass Prev / Next Buttons */}
        <button
          type="button"
          onClick={() => getApi()?.prev()}
          aria-label="Previous design"
          className="rp-cf-nav rp-cf-nav-prev bg-white/85 dark:bg-white/15 hover:bg-white dark:hover:bg-white/30 border border-black/10 dark:border-white/30 text-[#1F2328] dark:text-white shadow-lg"
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
            <path d="M15 5l-7 7 7 7" />
          </svg>
        </button>

        <button
          type="button"
          onClick={() => getApi()?.next()}
          aria-label="Next design"
          className="rp-cf-nav rp-cf-nav-next bg-white/85 dark:bg-white/15 hover:bg-white dark:hover:bg-white/30 border border-black/10 dark:border-white/30 text-[#1F2328] dark:text-white shadow-lg"
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
            <path d="M9 5l7 7-7 7" />
          </svg>
        </button>
      </section>

      {/* Bottom Pill Pagination Dots */}
      <div
        className="mt-2 flex items-center justify-center gap-2 h-2.5"
        role="tablist"
        aria-label="Carousel slides"
      >
        {compiledCards.map(({ idx, tpl }) => (
          <button
            key={tpl.id}
            ref={(el) => {
              dotRefs.current[idx] = el;
            }}
            type="button"
            role="tab"
            aria-selected={idx === activeIndex}
            aria-label={`Show ${tpl.name}`}
            onClick={() => getApi()?.goToIndex(idx)}
            className={`rp-cf-dot ${
              idx === activeIndex ? 'rp-cf-on bg-[#6366F1] dark:bg-white' : 'bg-[#8B949E]/45 dark:bg-white/45'
            } [&.rp-cf-on]:bg-[#6366F1] dark:[&.rp-cf-on]:bg-white`}
          />
        ))}
      </div>
    </div>
  );
}

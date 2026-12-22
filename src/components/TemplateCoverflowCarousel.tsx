import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Eye, Sliders } from 'lucide-react';
import type { ProfileData } from '../lib/types';
import type { StudioTemplateDefinition } from '../lib/layoutTypes';
import { TEMPLATE_CATEGORY_META } from '../lib/studioTemplates';
import { compileLayoutDocument } from '../lib/layoutCompiler';

export interface TemplateCoverflowCarouselProps {
  templates: StudioTemplateDefinition[];
  profile: ProfileData;
  onActiveTemplateChange?: (tpl: StudioTemplateDefinition) => void;
  onPreview: (tpl: StudioTemplateDefinition) => void;
  onCustomize: (tpl: StudioTemplateDefinition) => void;
}

export interface WindowSlot {
  offset: number;
  slotPos: number;
  deckIndex: number;
}

interface CompiledCardData {
  tpl: StudioTemplateDefinition;
  previewSvgs: Array<{ id: string; svg: string }>;
  categoryLabel: string;
  shortTagline: string;
}

const PAUSE_MS = 1800;
const GLIDE_MS = 750;
const WINDOW_RADIUS = 2; // Strictly 5 cards rendered (offsets -2, -1, 0, +1, +2)
const STEP_INNER = 265;
const STEP_OUTER = 205;

function clamp(v: number, a: number, b: number): number {
  return Math.max(a, Math.min(b, v));
}

function wrapIndex(index: number, total: number): number {
  if (total <= 0) return 0;
  return ((index % total) + total) % total;
}

/**
 * Pure Fisher-Yates shuffle returning a new array without mutating input.
 */
export function shuffleTemplates<T>(
  items: readonly T[],
  rng: () => number = Math.random
): T[] {
  const out = items.slice();
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = out[i];
    out[i] = out[j];
    out[j] = tmp;
  }
  return out;
}

/**
 * Returns strictly `2 * radius + 1` unique window slots centered on `center`,
 * wrapping cleanly modulo `total` (including negative centers from dragging left).
 */
export function getWindowIndices(
  center: number,
  total: number,
  radius = WINDOW_RADIUS
): WindowSlot[] {
  if (total <= 0) return [];
  const effectiveRadius = Math.min(radius, Math.floor((total - 1) / 2));
  const slots: WindowSlot[] = [];
  const seen = new Set<number>();

  for (let offset = -effectiveRadius; offset <= effectiveRadius; offset += 1) {
    const slotPos = center + offset;
    const deckIndex = wrapIndex(slotPos, total);
    if (seen.has(deckIndex)) continue;
    seen.add(deckIndex);
    slots.push({ offset, slotPos, deckIndex });
  }

  return slots;
}

const CURATED_LEAD_IDS = [
  'creator-midnight-signature',
  'bento-solar-editorial',
  'terminal-nordic-tmux',
  'editorial-front-page',
  'data-stock-ticker',
  'minimal-case-study',
  'cyber-ai-prompt',
  'artifact-vinyl-lp',
] as const;

/**
 * Leads with a curated cross-category mix (including light daylight themes)
 * and keeps all remaining templates right behind so every design is reachable.
 */
export function buildCuratedStarterDeck(
  templates: readonly StudioTemplateDefinition[]
): StudioTemplateDefinition[] {
  const byId = new Map(templates.map((t) => [t.id, t]));
  const seen = new Set<string>();
  const lead: StudioTemplateDefinition[] = [];

  for (const id of CURATED_LEAD_IDS) {
    const match = byId.get(id);
    if (match && !seen.has(match.id)) {
      seen.add(match.id);
      lead.push(match);
    }
  }

  const tail = templates.filter((t) => !seen.has(t.id));
  return [...lead, ...tail];
}

function lightenCarouselSvg(svg: string): string {
  return svg
    .replace(/<filter\b[\s\S]*?<\/filter>/gi, '')
    .replace(/\sfilter="url\([^"]*\)"/gi, '');
}

function scopeInlineSvg(svg: string, scope: string): string {
  let out = lightenCarouselSvg(svg);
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
    height: 500px;
    perspective: 1600px;
    overflow: hidden;
    cursor: grab;
    touch-action: pan-y;
    user-select: none;
    -webkit-user-select: none;
    -webkit-mask-image: linear-gradient(to right, transparent 0%, #000 3.5%, #000 96.5%, transparent 100%);
    mask-image: linear-gradient(to right, transparent 0%, #000 3.5%, #000 96.5%, transparent 100%);
  }
  .rp-cf-stage.rp-cf-dragging {
    cursor: grabbing;
  }
  .rp-cf-card {
    position: absolute;
    left: 50%;
    top: 50%;
    width: 340px;
    height: 430px;
    margin: -215px 0 0 -170px;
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
    border-radius: 20px;
    overflow: hidden;
    border: 1px solid rgba(255, 255, 255, 0.22);
    box-shadow: 0 24px 56px rgba(0, 0, 0, 0.42);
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
  @media (max-width: 600px) {
    .rp-cf-stage {
      height: 430px;
    }
    .rp-cf-card {
      width: 290px;
      height: 374px;
      margin: -187px 0 0 -145px;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .rp-cf-card, .rp-cf-inner {
      transition-duration: 0.01s !important;
    }
  }
`;

export default function TemplateCoverflowCarousel({
  templates,
  profile,
  onActiveTemplateChange,
  onPreview,
  onCustomize,
}: TemplateCoverflowCarouselProps) {
  const reactId = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const stageRef = useRef<HTMLElement | null>(null);
  const cardRefs = useRef<Map<string, HTMLDivElement>>(new Map());
  const onActiveChangeRef = useRef(onActiveTemplateChange);
  onActiveChangeRef.current = onActiveTemplateChange;

  // Curated cross-category starter order (stable SSR + client, zero hydration flash)
  const [deck, setDeck] = useState<StudioTemplateDefinition[]>(() =>
    buildCuratedStarterDeck(templates)
  );
  const [windowCenter, setWindowCenter] = useState(0);

  const deckRef = useRef(deck);
  deckRef.current = deck;

  const stateRef = useRef({
    p: 0,
    windowCenter: 0,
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
    step: STEP_INNER,
    xk: 1,
    sk: 1,
    lastReportedId: '' as string,
    reducedMotion: false,
  });

  // Sync deck when template catalog changes; shuffle only tail after the curated lead cards
  const hasInitializedRef = useRef(false);
  useEffect(() => {
    if (templates.length === 0) return;
    if (hasInitializedRef.current && deckRef.current.length === templates.length) return;
    hasInitializedRef.current = true;
    const curated = buildCuratedStarterDeck(templates);
    const leadCount = Math.min(CURATED_LEAD_IDS.length, curated.length);
    const nextDeck = [
      ...curated.slice(0, leadCount),
      ...shuffleTemplates(curated.slice(leadCount)),
    ];
    const st = stateRef.current;
    st.p = 0;
    st.windowCenter = 0;
    st.lastReportedId = '';
    setDeck(nextDeck);
    setWindowCenter(0);
    onActiveChangeRef.current?.(nextDeck[0]);
  }, [templates]);

  // Keep visible window indices strictly capped at 5 cards
  const visibleSlots = useMemo(
    () => getWindowIndices(windowCenter, deck.length, WINDOW_RADIUS),
    [windowCenter, deck.length]
  );

  const visibleSlotsRef = useRef(visibleSlots);
  visibleSlotsRef.current = visibleSlots;

  // Lazy per-template compile cache so only the 5 visible cards compile on demand
  const cacheRef = useRef<{ profileKey: string; map: Map<string, CompiledCardData> }>({
    profileKey: '',
    map: new Map(),
  });

  const profileKey = useMemo(
    () =>
      [
        profile.username,
        profile.name,
        profile.roleCustom || profile.rolePreset,
        profile.skills.length,
        profile.projects.length,
        profile.publicRepos,
        profile.contributions?.totalCommits ?? 0,
        profile.contributions?.totalContributions ?? 0,
      ].join('|'),
    [profile]
  );

  const compileMiniCard = (tpl: StudioTemplateDefinition): CompiledCardData => {
    const lightDoc = {
      ...tpl.document,
      rows: tpl.document.rows.slice(0, 3),
      animation: { ...tpl.document.animation, enabled: false },
    };
    const bundle = compileLayoutDocument(profile, lightDoc);
    const previewSvgs = bundle.renderedRows
      .flatMap((row) =>
        row.slots.map((s) => ({
          id: `${row.row.id}-${s.widget.id}`,
          svg: s.svg || '',
        }))
      )
      .filter((item) => Boolean(item.svg))
      .slice(0, 3);

    const categoryLabel =
      TEMPLATE_CATEGORY_META.find((c) => c.id === tpl.category)?.label ?? tpl.category;
    const shortTagline = tpl.tagline.split(/Good for:/i)[0].trim();

    return { tpl, previewSvgs, categoryLabel, shortTagline };
  };

  const visibleCards = useMemo(() => {
    if (cacheRef.current.profileKey !== profileKey) {
      cacheRef.current = { profileKey, map: new Map() };
    }
    const cache = cacheRef.current.map;

    return visibleSlots.map((slot) => {
      const tpl = deck[slot.deckIndex];
      let cached = cache.get(tpl.id);
      if (!cached) {
        cached = compileMiniCard(tpl);
        cache.set(tpl.id, cached);
      }
      return { ...slot, data: cached };
    });
  }, [visibleSlots, deck, profile, profileKey]);

  const mobileCards = useMemo(() => {
    if (cacheRef.current.profileKey !== profileKey) {
      cacheRef.current = { profileKey, map: new Map() };
    }
    const cache = cacheRef.current.map;
    return deck.slice(0, 6).map((tpl) => {
      let cached = cache.get(tpl.id);
      if (!cached) {
        cached = compileMiniCard(tpl);
        cache.set(tpl.id, cached);
      }
      return cached;
    });
  }, [deck, profile, profileKey]);

  const positionCardsRef = useRef<() => void>(() => {});

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage || deck.length === 0) return;

    const st = stateRef.current;
    const total = deck.length;

    if (typeof window !== 'undefined' && window.matchMedia) {
      st.reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    }

    const measure = () => {
      const sw = stage.clientWidth || window.innerWidth;
      st.sk = clamp(sw / 920, 0.62, 1.0);
      st.xk = clamp(sw / 1240, 0.48, 1.12);
      st.step = STEP_INNER * st.xk;
    };

    const syncWindowCenter = () => {
      const nextCenter = Math.round(st.p);
      if (nextCenter !== st.windowCenter) {
        st.windowCenter = nextCenter;
        setWindowCenter(nextCenter);
      }
    };

    const getActiveTemplate = () => {
      const currentDeck = deckRef.current;
      return currentDeck[wrapIndex(Math.round(st.p), currentDeck.length)];
    };

    const positionCards = () => {
      const currentDeck = deckRef.current;
      const slots = visibleSlotsRef.current;
      const activePos = Math.round(st.p);
      const activeTpl = currentDeck[wrapIndex(activePos, currentDeck.length)];

      for (let i = 0; i < slots.length; i += 1) {
        const slot = slots[i];
        const tpl = currentDeck[slot.deckIndex];
        if (!tpl) continue;
        const el = cardRefs.current.get(tpl.id);
        if (!el) continue;

        const d = slot.slotPos - st.p;
        const a = Math.abs(d);
        const s = d < 0 ? -1 : 1;
        const x = s * (a <= 1 ? a * STEP_INNER : STEP_INNER + (a - 1) * STEP_OUTER) * st.xk;
        const z = -Math.min(a, 3) * 115;
        const ry = -s * Math.min(a, 1) * 34;
        const sc = (1 - Math.min(a, 3) * 0.08) * st.sk;
        const op = clamp(2.85 - a, 0, 1);
        const br = 1 - Math.min(a, 2) * 0.22;
        const isCenter = slot.slotPos === activePos;

        el.style.transform = `translate3d(${x.toFixed(2)}px,0,${z.toFixed(2)}px) rotateY(${ry.toFixed(2)}deg) scale(${sc.toFixed(4)})`;
        el.style.opacity = op.toFixed(3);
        el.style.filter = `brightness(${br.toFixed(3)})`;
        el.style.zIndex = String(Math.round(100 - a * 10));
        el.style.pointerEvents = op > 0.25 ? 'auto' : 'none';
        el.setAttribute('data-coverflow-active', isCenter ? 'true' : 'false');
        el.setAttribute('aria-current', isCenter ? 'true' : 'false');
        el.classList.toggle('rp-cf-zoom', st.hover && !st.dragging && isCenter);
      }

      if (activeTpl && activeTpl.id !== st.lastReportedId) {
        st.lastReportedId = activeTpl.id;
        onActiveChangeRef.current?.(activeTpl);
      }
    };

    positionCardsRef.current = positionCards;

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
      const activeTpl = getActiveTemplate();
      const activeEl = activeTpl ? cardRefs.current.get(activeTpl.id) : null;
      const el = document.elementFromPoint(x, y);
      const on = Boolean(el && activeEl && el.closest('[data-coverflow-card]') === activeEl);
      if (on !== st.hover) {
        st.hover = on;
        positionCards();
        if (on) stop();
        else schedule(PAUSE_MS);
      }
    };

    const tick = () => {
      st.p = Math.round(st.p) + 1;
      syncWindowCenter();
      positionCards();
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
      if (st.reducedMotion || document.hidden || st.hover || st.dragging || total <= 1) return;
      st.timer = window.setTimeout(tick, delay == null ? PAUSE_MS : delay);
    };

    const goTo = (target: number) => {
      st.p = target;
      syncWindowCenter();
      positionCards();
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
        syncWindowCenter();
        positionCards();
      } else {
        checkHover(e.clientX, e.clientY);
      }
    };

    const onPointerLeave = () => {
      if (st.dragging) return;
      st.lastX = null;
      if (st.hover) {
        st.hover = false;
        positionCards();
        schedule(PAUSE_MS);
      }
    };

    const onPointerDown = (e: globalThis.PointerEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest('button, a')) return;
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
      positionCards();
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
      void stage.offsetWidth;
      st.p = Math.round(st.p);
      syncWindowCenter();
      positionCards();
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
      positionCards();
    };

    const api = {
      goToSlot: (slotPos: number) => goTo(slotPos),
      didDrag: () => st.didDrag,
      clearDidDrag: () => {
        st.didDrag = false;
      },
      isCenterSlot: (slotPos: number) => slotPos === Math.round(st.p),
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
    positionCards();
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
  }, [deck.length]);

  // Apply transforms synchronously before paint whenever the 5-card window shifts or shuffles
  useLayoutEffect(() => {
    positionCardsRef.current();
  }, [windowCenter, deck]);

  const getApi = () =>
    (stageRef.current as (HTMLElement & {
      __rpCfApi?: {
        goToSlot: (slotPos: number) => void;
        didDrag: () => boolean;
        clearDidDrag: () => void;
        isCenterSlot: (slotPos: number) => boolean;
      };
    }) | null)?.__rpCfApi;

  if (deck.length === 0) return null;

  return (
    <div className="relative w-full">
      <style>{COVERFLOW_CSS}</style>

      {/* Mobile: clean horizontal snap-swipe grid (zero 3D overhead) */}
      <div
        className="sm:hidden flex overflow-x-auto snap-x snap-mandatory gap-4 pb-2 -mx-1 px-1"
        aria-label="Featured README template designs"
      >
        {mobileCards.map(({ tpl, previewSvgs, categoryLabel, shortTagline }, idx) => {
          const isDarkCanvas = tpl.document.surfaceMode === 'dark';
          return (
            <article
              key={`mob-${tpl.id}`}
              className="snap-center shrink-0 w-[86vw] max-w-[340px] h-[390px] rounded-2xl overflow-hidden relative liquid-glass"
              style={{ backgroundColor: tpl.document.palette.canvasBg }}
              data-cursor-surface={isDarkCanvas ? 'dark' : 'light'}
            >
              <div className="w-full h-full p-2.5 flex flex-col gap-2 overflow-hidden pointer-events-none">
                {previewSvgs.map((item, sIdx) => (
                  <div
                    key={item.id}
                    className="w-full rounded-lg overflow-hidden shrink-0 shadow-sm"
                    dangerouslySetInnerHTML={{
                      __html: scopeInlineSvg(
                        item.svg,
                        `cfm-${reactId}-${idx}-${sIdx}`
                      ),
                    }}
                  />
                ))}
              </div>
              <div className="rp-cf-scrim" />
              <div className="absolute inset-x-0 bottom-0 p-4 text-left z-10 space-y-1.5">
                <span className="block text-[10px] font-bold uppercase tracking-[0.1em] text-[#818CF8]">
                  {categoryLabel}
                </span>
                <h3 className="text-lg font-extrabold leading-[1.15] text-white">
                  {tpl.name}
                </h3>
                <p className="text-xs leading-[1.4] text-white/85 line-clamp-2">
                  {shortTagline}
                </p>
                <div className="pt-2 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onPreview(tpl)}
                    className="min-h-[40px] px-4 py-2 rounded-xl text-[13px] font-semibold bg-white text-[#0D1117] hover:bg-slate-100 transition cursor-pointer inline-flex items-center gap-1.5"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>Preview</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onCustomize(tpl)}
                    className="min-h-[40px] px-4 py-2 rounded-xl text-[13px] font-semibold bg-[#6366F1] hover:bg-[#4F46E5] text-white transition cursor-pointer inline-flex items-center gap-1.5"
                  >
                    <Sliders className="w-3.5 h-3.5" />
                    <span>Customize</span>
                  </button>
                </div>
              </div>
            </article>
          );
        })}
      </div>

      {/* Desktop: 3D coverflow stage (hover pauses, no pause button clutter) */}
      <section
        ref={stageRef}
        className="hidden sm:block rp-cf-stage"
        aria-roledescription="carousel"
        aria-label="Featured README template designs"
      >
        {visibleCards.map(({ slotPos, deckIndex, data }) => {
          const { tpl, previewSvgs, categoryLabel, shortTagline } = data;
          const isDarkCanvas = tpl.document.surfaceMode === 'dark';
          const isActive = slotPos === windowCenter;

          return (
            <div
              key={tpl.id}
              ref={(el) => {
                if (el) cardRefs.current.set(tpl.id, el);
                else cardRefs.current.delete(tpl.id);
              }}
              data-coverflow-card={tpl.id}
              data-coverflow-active={isActive ? 'true' : 'false'}
              aria-hidden={!isActive}
              className="rp-cf-card"
              onClick={() => {
                const api = getApi();
                if (!api) return;
                if (api.didDrag()) {
                  api.clearDidDrag();
                  return;
                }
                if (!api.isCenterSlot(slotPos)) {
                  api.goToSlot(slotPos);
                }
              }}
            >
              <div
                className="rp-cf-inner"
                style={{ backgroundColor: tpl.document.palette.canvasBg }}
                data-cursor-surface={isDarkCanvas ? 'dark' : 'light'}
              >
                {/* Lightweight Compiled Template Preview */}
                <div className="w-full h-full p-2.5 flex flex-col gap-2 overflow-hidden pointer-events-none">
                  {previewSvgs.map((item, sIdx) => (
                    <div
                      key={item.id}
                      className="w-full rounded-lg overflow-hidden shrink-0 shadow-sm"
                      dangerouslySetInnerHTML={{
                        __html: scopeInlineSvg(
                          item.svg,
                          `cf-${reactId}-${deckIndex}-${sIdx}`
                        ),
                      }}
                    />
                  ))}
                </div>

                {/* Bottom readability scrim */}
                <div className="rp-cf-scrim" />

                {/* Bottom Overlay Copy + Actions */}
                <div className="absolute inset-x-0 bottom-0 p-4 sm:p-5 text-left z-10 space-y-1">
                  <span className="block text-[10px] font-bold uppercase tracking-[0.1em] text-[#818CF8]">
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
                      tabIndex={isActive ? 0 : -1}
                      onClick={(e) => {
                        e.stopPropagation();
                        onPreview(tpl);
                      }}
                      className="min-h-[40px] px-4 py-2 rounded-xl text-[13px] font-semibold bg-white/95 text-[#0D1117] hover:bg-white shadow-sm transition cursor-pointer inline-flex items-center gap-1.5"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>Preview</span>
                    </button>
                    <button
                      type="button"
                      tabIndex={isActive ? 0 : -1}
                      onClick={(e) => {
                        e.stopPropagation();
                        onCustomize(tpl);
                      }}
                      className="min-h-[40px] px-4 py-2 rounded-xl text-[13px] font-semibold bg-[#6366F1] hover:bg-[#4F46E5] text-white shadow-sm transition cursor-pointer inline-flex items-center gap-1.5"
                    >
                      <Sliders className="w-3.5 h-3.5" />
                      <span>Customize</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </section>
    </div>
  );
}

import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import type { DotLottie } from '@lottiefiles/dotlottie-react';

const LazyDotLottie = lazy(() =>
  import('@lottiefiles/dotlottie-react').then((m) => ({ default: m.DotLottieReact }))
);

const CURSOR_PREF_KEY = 'readmeprism-custom-cursor';

interface CustomCursorProps {
  base: string;
}

// Independent native artwork facing directions (shared by black & white versions)
const WALK_FACES_RIGHT = true;
const RUN_FACES_RIGHT = false;

function parseAlpha(raw?: string): number {
  if (!raw) return 1;
  const trimmed = raw.trim();
  if (trimmed.endsWith('%')) return parseFloat(trimmed) / 100;
  const val = parseFloat(trimmed);
  return Number.isNaN(val) ? 1 : val;
}

interface ParsedBgColor {
  isNearBlack: boolean;
  alpha: number;
}

function parseBgNearBlack(cssColor: string): ParsedBgColor | null {
  if (!cssColor || cssColor === 'transparent' || cssColor === 'none') return null;

  // Standard rgb() / rgba()
  const rgb = cssColor.match(
    /^rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:\s*[,/]\s*([\d.]+%?))?\s*\)/i
  );
  if (rgb) {
    const r = parseFloat(rgb[1]) / 255;
    const g = parseFloat(rgb[2]) / 255;
    const b = parseFloat(rgb[3]) / 255;
    const alpha = parseAlpha(rgb[4]);
    const lum = 0.299 * r + 0.587 * g + 0.114 * b;
    const maxChannel = Math.max(r, g, b);
    // True only for black / dark charcoal / midnight surfaces (ignores #7375F4, #6366F1, etc.)
    return { isNearBlack: lum < 0.22 && maxChannel < 0.32, alpha };
  }

  // Tailwind v4 oklch(L C H / A)
  const oklch = cssColor.match(
    /^oklch\(\s*([\d.]+%?)\s+([\d.]+)\s+[\d.]+(?:\s*\/\s*([\d.]+%?))?\s*\)/i
  );
  if (oklch) {
    const rawL = oklch[1];
    const lum = rawL.endsWith('%') ? parseFloat(rawL) / 100 : parseFloat(rawL);
    const chroma = parseFloat(oklch[2]);
    const alpha = parseAlpha(oklch[3]);
    return { isNearBlack: lum < 0.28 && chroma < 0.06, alpha };
  }

  // Modern color(srgb r g b / a)
  const srgb = cssColor.match(
    /^color\(\s*srgb\s+([\d.]+)\s+([\d.]+)\s+([\d.]+)(?:\s*\/\s*([\d.]+%?))?\s*\)/i
  );
  if (srgb) {
    const r = parseFloat(srgb[1]);
    const g = parseFloat(srgb[2]);
    const b = parseFloat(srgb[3]);
    const alpha = parseAlpha(srgb[4]);
    const lum = 0.299 * r + 0.587 * g + 0.114 * b;
    const maxChannel = Math.max(r, g, b);
    return { isNearBlack: lum < 0.22 && maxChannel < 0.32, alpha };
  }

  return null;
}

/**
 * Switches the Day-mode horse to white ONLY when hovering over:
 * 1) A dark-mode README template canvas (data-cursor-surface="dark"), or
 * 2) A genuinely black / near-black UI background (like #0D1117, #161B22, #1F2328).
 * Keeps the black horse on colorful buttons like #7375F4 / #6366F1.
 */
function isOverDarkBackground(startEl: Element | null): boolean {
  let node: Element | null = startEl;

  while (node && node !== document.documentElement) {
    const explicitSurface = node.getAttribute('data-cursor-surface');
    if (explicitSurface === 'dark') return true;
    if (explicitSurface === 'light') return false;

    const style = window.getComputedStyle(node);
    const bg = parseBgNearBlack(style.backgroundColor);

    if (bg && bg.alpha >= 0.45) {
      return bg.isNearBlack;
    }

    node = node.parentElement;
  }

  return false;
}

export default function CustomCursor({ base }: CustomCursorProps) {
  const wrapRef = useRef<HTMLDivElement | null>(null);

  // Black Day-Mode cursor refs
  const walkWrapRef = useRef<HTMLDivElement | null>(null);
  const runWrapRef = useRef<HTMLDivElement | null>(null);
  const walkAnimRef = useRef<DotLottie | null>(null);
  const runAnimRef = useRef<DotLottie | null>(null);
  const runReadyRef = useRef(false);

  // White Day-Mode cursor refs (shown automatically over dark backgrounds)
  const walkWhiteWrapRef = useRef<HTMLDivElement | null>(null);
  const runWhiteWrapRef = useRef<HTMLDivElement | null>(null);
  const walkWhiteAnimRef = useRef<DotLottie | null>(null);
  const runWhiteAnimRef = useRef<DotLottie | null>(null);
  const walkWhiteReadyRef = useRef(false);
  const runWhiteReadyRef = useRef(false);

  // Cached hover-background detection (avoids recalculating while on the same element)
  const lastTargetRef = useRef<Element | null>(null);
  const lastCheckPosRef = useRef({ x: -999, y: -999 });
  const overDarkRef = useRef(false);

  const [enabled, setEnabled] = useState(false);
  const [visible, setVisible] = useState(false);
  const [isDark, setIsDark] = useState(true);
  const [isPressed, setIsPressed] = useState(false);
  const [movingRight, setMovingRight] = useState(true);
  const [onInput, setOnInput] = useState(false);

  const motionRef = useRef({
    lastX: 0,
    lastY: 0,
    lastMoveAt: 0,
    targetPace: 0,
    pace: 0,
    isRunning: false,
    lastRunSpeed: -1,
  });

  const isDarkRef = useRef(true);
  const activeDaySlotRef = useRef<'walk' | 'run' | 'walkWhite' | 'runWhite' | null>(null);

  useEffect(() => {
    isDarkRef.current = isDark;
    if (isDark) {
      walkAnimRef.current?.pause();
      runAnimRef.current?.pause();
      walkWhiteAnimRef.current?.pause();
      runWhiteAnimRef.current?.pause();
      activeDaySlotRef.current = null;
      motionRef.current.isRunning = false;
      motionRef.current.pace = 0;
      motionRef.current.targetPace = 0;
      motionRef.current.lastRunSpeed = -1;
    } else {
      lastTargetRef.current = null;
    }
  }, [isDark]);

  useEffect(() => {
    const finePointer = window.matchMedia('(pointer: fine)').matches;
    const hasHover = window.matchMedia('(hover: hover)').matches;
    const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (!finePointer || !hasHover || reducedMotionQuery.matches) return;

    const readPrefEnabled = (): boolean => {
      try {
        return window.localStorage.getItem(CURSOR_PREF_KEY) === 'on';
      } catch {
        return false;
      }
    };

    let prefEnabled = readPrefEnabled();
    setEnabled(prefEnabled);
    setIsDark(document.documentElement.classList.contains('dark'));
    if (prefEnabled) {
      document.documentElement.classList.add('rp-custom-cursor');
    }

    const m = motionRef.current;
    m.lastX = window.innerWidth / 2;
    m.lastY = window.innerHeight / 2;

    let rafId = 0;
    const stopDayRaf = () => {
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
    };

    const syncDayRaf = () => {
      if (prefEnabled && !isDarkRef.current && !reducedMotionQuery.matches) {
        if (!rafId) rafId = requestAnimationFrame(tick);
      } else {
        stopDayRaf();
      }
    };

    const onMove = (e: PointerEvent) => {
      if (e.pointerType === 'touch' || e.pointerType === 'pen') {
        setVisible(false);
        setIsPressed(false);
        document.documentElement.classList.remove('rp-custom-cursor');
        stopDayRaf();
        return;
      }
      if (!prefEnabled || reducedMotionQuery.matches) return;
      if (!document.documentElement.classList.contains('rp-custom-cursor')) {
        document.documentElement.classList.add('rp-custom-cursor');
        syncDayRaf();
      }
      if (wrapRef.current) {
        wrapRef.current.style.transform = `translate3d(${e.clientX}px, ${e.clientY}px, 0)`;
      }
      setVisible(true);

      const now = performance.now();
      const dx = e.clientX - m.lastX;
      const dy = e.clientY - m.lastY;
      const dist = Math.hypot(dx, dy);
      const dt = Math.max(8, now - m.lastMoveAt);

      if (Math.abs(dx) > 1.8) {
        setMovingRight(dx > 0);
      }

      if (dist > 0.6) {
        const velocity = dist / dt;
        m.targetPace = Math.min(1.4, Math.max(0.22, velocity * 1.15));
        m.lastMoveAt = now;
      }

      m.lastX = e.clientX;
      m.lastY = e.clientY;

      const target = e.target as Element | null;
      const isTextField = Boolean(
        target && target.closest('input, textarea, select, [contenteditable="true"]')
      );
      setOnInput(isTextField);

      // Skip expensive getComputedStyle traversal in Night Mode or tiny pointer jitters
      if (
        !isDarkRef.current &&
        target !== lastTargetRef.current &&
        Math.hypot(
          e.clientX - lastCheckPosRef.current.x,
          e.clientY - lastCheckPosRef.current.y
        ) > 6
      ) {
        lastTargetRef.current = target;
        lastCheckPosRef.current = { x: e.clientX, y: e.clientY };
        overDarkRef.current = isOverDarkBackground(target);
      }
    };

    const onDown = (e: PointerEvent) => {
      if (e.pointerType === 'touch' || e.pointerType === 'pen') {
        setVisible(false);
        setIsPressed(false);
        document.documentElement.classList.remove('rp-custom-cursor');
        stopDayRaf();
        return;
      }
      setIsPressed(true);
    };
    const onUp = () => setIsPressed(false);
    const onLeave = () => {
      setVisible(false);
      setIsPressed(false);
      m.targetPace = 0;
    };

    const tick = (now: number) => {
      if (!prefEnabled || isDarkRef.current) {
        rafId = 0;
        return;
      }

      const idleMs = now - m.lastMoveAt;

      if (idleMs > 90) {
        m.targetPace = Math.max(0, m.targetPace * 0.85 - 0.015);
      }

      const lerpRate = m.targetPace > m.pace ? 0.18 : 0.09;
      m.pace += (m.targetPace - m.pace) * lerpRate;
      if (m.pace < 0.01) m.pace = 0;

      const hasRunAsset = runReadyRef.current || runWhiteReadyRef.current;
      const shouldRun = hasRunAsset && (idleMs < 150 || m.pace > 0.16);
      m.isRunning = shouldRun;

      const onDarkBg = overDarkRef.current;
      const useWhiteRun = onDarkBg && runWhiteReadyRef.current;
      const useWhiteWalk = onDarkBg && walkWhiteReadyRef.current;

      const nextSlot: 'walk' | 'run' | 'walkWhite' | 'runWhite' = shouldRun
        ? useWhiteRun
          ? 'runWhite'
          : 'run'
        : useWhiteWalk
          ? 'walkWhite'
          : 'walk';

      if (activeDaySlotRef.current !== nextSlot) {
        activeDaySlotRef.current = nextSlot;
        const slots = {
          walk: walkAnimRef.current,
          run: runAnimRef.current,
          walkWhite: walkWhiteAnimRef.current,
          runWhite: runWhiteAnimRef.current,
        };
        for (const [key, inst] of Object.entries(slots)) {
          if (!inst) continue;
          if (key === nextSlot) inst.play();
          else inst.pause();
        }
      }

      if (walkWrapRef.current) {
        walkWrapRef.current.style.visibility =
          nextSlot === 'walk' ? 'visible' : 'hidden';
        walkWrapRef.current.style.filter =
          nextSlot === 'walk' && onDarkBg && !useWhiteWalk
            ? 'invert(1) brightness(1.15)'
            : 'none';
      }

      if (runWrapRef.current) {
        runWrapRef.current.style.visibility =
          nextSlot === 'run' ? 'visible' : 'hidden';
        runWrapRef.current.style.filter =
          nextSlot === 'run' && onDarkBg && !useWhiteRun
            ? 'invert(1) brightness(1.15)'
            : 'none';
      }

      if (walkWhiteWrapRef.current) {
        walkWhiteWrapRef.current.style.visibility =
          nextSlot === 'walkWhite' ? 'visible' : 'hidden';
      }

      if (runWhiteWrapRef.current) {
        runWhiteWrapRef.current.style.visibility =
          nextSlot === 'runWhite' ? 'visible' : 'hidden';
      }

      if (shouldRun) {
        const runSpeed = Number(
          Math.min(1.5, Math.max(0.5, 0.42 + m.pace * 0.78)).toFixed(2)
        );
        if (Math.abs(runSpeed - m.lastRunSpeed) >= 0.04) {
          runAnimRef.current?.setSpeed(runSpeed);
          runWhiteAnimRef.current?.setSpeed(runSpeed);
          m.lastRunSpeed = runSpeed;
        }
      }

      rafId = requestAnimationFrame(tick);
    };

    const themeObserver = new MutationObserver(() => {
      const nextDark = document.documentElement.classList.contains('dark');
      isDarkRef.current = nextDark;
      setIsDark(nextDark);
      syncDayRaf();
    });
    themeObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['class'],
    });

    const onCursorToggle = () => {
      prefEnabled = readPrefEnabled();
      const allow = prefEnabled && !reducedMotionQuery.matches;
      setEnabled(allow);
      document.documentElement.classList.toggle('rp-custom-cursor', allow);
      if (!allow) {
        setVisible(false);
        stopDayRaf();
      } else {
        syncDayRaf();
      }
    };

    const onReducedMotionChange = (e: MediaQueryListEvent) => {
      if (e.matches) {
        setEnabled(false);
        setVisible(false);
        document.documentElement.classList.remove('rp-custom-cursor');
        stopDayRaf();
      } else {
        onCursorToggle();
      }
    };

    isDarkRef.current = document.documentElement.classList.contains('dark');
    syncDayRaf();

    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('pointerdown', onDown, { passive: true });
    window.addEventListener('pointerup', onUp, { passive: true });
    window.addEventListener('pointercancel', onUp, { passive: true });
    window.addEventListener('blur', onUp);
    window.addEventListener('rp-cursor-toggle', onCursorToggle);
    document.addEventListener('pointerleave', onLeave, { passive: true });
    reducedMotionQuery.addEventListener('change', onReducedMotionChange);

    return () => {
      stopDayRaf();
      document.documentElement.classList.remove('rp-custom-cursor');
      themeObserver.disconnect();
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      window.removeEventListener('blur', onUp);
      window.removeEventListener('rp-cursor-toggle', onCursorToggle);
      document.removeEventListener('pointerleave', onLeave);
      reducedMotionQuery.removeEventListener('change', onReducedMotionChange);
    };
  }, []);

  const attachWalkInstance = useCallback((instance: DotLottie | null) => {
    walkAnimRef.current = instance;
    if (!instance) return;
    const startLoop = () => {
      instance.setLoop(true);
      instance.setSpeed(1);
      if (activeDaySlotRef.current === 'walk' || activeDaySlotRef.current === null) {
        instance.play();
      } else {
        instance.pause();
      }
    };
    instance.addEventListener('load', startLoop);
    if (instance.isLoaded) startLoop();
  }, []);

  const attachRunInstance = useCallback((instance: DotLottie | null) => {
    runAnimRef.current = instance;
    if (!instance) return;
    const startLoop = () => {
      instance.setLoop(true);
      runReadyRef.current = true;
      if (activeDaySlotRef.current === 'run') instance.play();
      else instance.pause();
    };
    instance.addEventListener('load', startLoop);
    instance.addEventListener('loadError', () => {
      runReadyRef.current = false;
    });
    if (instance.isLoaded) startLoop();
  }, []);

  const attachWalkWhiteInstance = useCallback((instance: DotLottie | null) => {
    walkWhiteAnimRef.current = instance;
    if (!instance) return;
    const startLoop = () => {
      instance.setLoop(true);
      instance.setSpeed(1);
      walkWhiteReadyRef.current = true;
      if (activeDaySlotRef.current === 'walkWhite') instance.play();
      else instance.pause();
    };
    instance.addEventListener('load', startLoop);
    instance.addEventListener('loadError', () => {
      walkWhiteReadyRef.current = false;
    });
    if (instance.isLoaded) startLoop();
  }, []);

  const attachRunWhiteInstance = useCallback((instance: DotLottie | null) => {
    runWhiteAnimRef.current = instance;
    if (!instance) return;
    const startLoop = () => {
      instance.setLoop(true);
      runWhiteReadyRef.current = true;
      if (activeDaySlotRef.current === 'runWhite') instance.play();
      else instance.pause();
    };
    instance.addEventListener('load', startLoop);
    instance.addEventListener('loadError', () => {
      runWhiteReadyRef.current = false;
    });
    if (instance.isLoaded) startLoop();
  }, []);

  if (!enabled) return null;

  const flipWalk = WALK_FACES_RIGHT ? !movingRight : movingRight;
  const flipRun = RUN_FACES_RIGHT ? !movingRight : movingRight;

  return (
    <div
      ref={wrapRef}
      aria-hidden="true"
      className="fixed top-0 left-0 z-[9999] pointer-events-none [&_*]:!pointer-events-none will-change-transform transition-opacity duration-150"
      style={{ opacity: visible && !onInput ? 1 : 0 }}
    >
      {isDark ? (
        /* NIGHT MODE: -15% smaller (37x37) + exact (0,0) beam-tip click alignment */
        <div className="relative w-0 h-0">
          <span
            className="absolute top-0 left-0 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#FDE047] shadow-[0_0_8px_#FDE047] transition-all duration-100"
            style={{
              width: isPressed ? '7px' : '4.5px',
              height: isPressed ? '7px' : '4.5px',
            }}
          />

          <div
            className="relative transition-transform duration-150"
            style={{
              transform: isPressed
                ? 'translate(-3px, -3px) scale(0.92)'
                : 'translate(-3px, -3px) scale(1)',
            }}
          >
            <svg
              width="106"
              height="106"
              viewBox="0 0 106 106"
              className="absolute -top-[42px] -left-[42px] pointer-events-none"
            >
              <defs>
                <radialGradient id="vivid-flash-beam" cx="44%" cy="44%" r="54%">
                  <stop offset="0%" stopColor="#FDE047" stopOpacity={isPressed ? '0.42' : '0.24'} />
                  <stop offset="35%" stopColor="#818CF8" stopOpacity={isPressed ? '0.26' : '0.15'} />
                  <stop offset="100%" stopColor="#0D1117" stopOpacity="0" />
                </radialGradient>
              </defs>
              <circle cx="46" cy="46" r="44" fill="url(#vivid-flash-beam)" />
            </svg>

            <svg
              width="37"
              height="37"
              viewBox="0 0 100 100"
              className="relative drop-shadow-[0_4px_10px_rgba(0,0,0,0.55)]"
            >
              <g className="flash-ray-1">
                <line x1="8" y1="30" x2="21" y2="34" stroke="#E5E7EB" strokeWidth="9.5" strokeLinecap="round" />
                <line x1="8" y1="30" x2="21" y2="34" stroke="#FCD34D" strokeWidth="4.6" strokeLinecap="round" />
              </g>
              <g className="flash-ray-2">
                <line x1="16" y1="16" x2="27" y2="27" stroke="#E5E7EB" strokeWidth="9.5" strokeLinecap="round" />
                <line x1="16" y1="16" x2="27" y2="27" stroke="#FCD34D" strokeWidth="4.6" strokeLinecap="round" />
              </g>
              <g className="flash-ray-3">
                <line x1="30" y1="8" x2="34" y2="21" stroke="#E5E7EB" strokeWidth="9.5" strokeLinecap="round" />
                <line x1="30" y1="8" x2="34" y2="21" stroke="#FCD34D" strokeWidth="4.6" strokeLinecap="round" />
              </g>

              <g transform="translate(57 57) rotate(-45)">
                <path
                  d="M-21 -33 L21 -33 C23 -33 25 -31 25 -29 L25 -18 L15 -6 L15 24 C15 31 9 36 0 36 C-9 36 -15 31 -15 24 L-15 11 L-21 11 C-23.5 11 -25 9 -25 6.5 L-25 0 C-25 -2.5 -23.5 -4.5 -21 -4.5 L-15 -4.5 L-15 -6 L-25 -18 L-25 -29 C-25 -31 -23 -33 -21 -33 Z"
                  fill="#E5E7EB"
                />
                <rect x="-21" y="-1" width="9" height="10" rx="2.5" fill="#355C7D" />
                <rect x="-20" y="-28" width="40" height="12" rx="2.5" fill="#355C7D" />
                <polygon points="-19,-16 19,-16 11,-4 -11,-4" fill="#F59E36" />
                <path d="M-11 -4 L11 -4 L11 22 C11 27.5 6.5 31.5 0 31.5 C-6.5 31.5 -11 27.5 -11 22 Z" fill="#FCD34D" />
                <rect x="-11" y="16" width="22" height="5.5" fill="#F59E36" />
                <rect x="-5.5" y="1" width="11" height="12" rx="2.5" fill="#EF4444" />
                <rect x="-5.5" y="1" width="11" height="6" rx="2" fill="#B91C1C" />
              </g>
            </svg>
          </div>
        </div>
      ) : (
        /* DAY MODE: Automatically swaps between Black & White horses depending on background */
        <div
          className="relative w-0 h-0 transition-transform duration-150"
          style={{
            transform: `scale(${isPressed ? 0.9 : 1})`,
          }}
        >
          <span
            className="absolute top-0 left-0 -translate-x-1/2 -translate-y-1/2 w-5 h-5 rounded-full border-2 border-[#6366F1]/70 transition-all duration-150"
            style={{
              opacity: isPressed ? 1 : 0,
              transform: `translate(-50%, -50%) scale(${isPressed ? 1.65 : 0.6})`,
            }}
          />

          <Suspense fallback={null}>
            {/* Black Walk (Light backgrounds) */}
            <div
              ref={walkWrapRef}
              className="absolute top-0 left-0 -translate-x-1/2 -translate-y-1/2 w-[53px] h-[53px]"
              style={{ visibility: 'visible' }}
            >
              <div
                className="w-full h-full transition-transform duration-150"
                style={{ transform: flipWalk ? 'scaleX(-1)' : 'scaleX(1)' }}
              >
                <LazyDotLottie
                  src={`${base}lottie/horse-walk.lottie`}
                  loop
                  autoplay
                  className="w-full h-full"
                  dotLottieRefCallback={attachWalkInstance}
                />
              </div>
            </div>

            {/* Black Run (Light backgrounds) */}
            <div
              ref={runWrapRef}
              className="absolute top-0 left-0 -translate-x-1/2 -translate-y-1/2 w-[76px] h-[76px]"
              style={{ visibility: 'hidden' }}
            >
              <div
                className="w-full h-full transition-transform duration-150"
                style={{ transform: flipRun ? 'scaleX(-1)' : 'scaleX(1)' }}
              >
                <LazyDotLottie
                  src={`${base}lottie/horse-run.lottie`}
                  loop
                  autoplay
                  className="w-full h-full"
                  dotLottieRefCallback={attachRunInstance}
                />
              </div>
            </div>

            {/* White Walk (Dark backgrounds) */}
            <div
              ref={walkWhiteWrapRef}
              className="absolute top-0 left-0 -translate-x-1/2 -translate-y-1/2 w-[53px] h-[53px]"
              style={{ visibility: 'hidden' }}
            >
              <div
                className="w-full h-full transition-transform duration-150"
                style={{ transform: flipWalk ? 'scaleX(-1)' : 'scaleX(1)' }}
              >
                <LazyDotLottie
                  src={`${base}lottie/horse-walk-white.lottie`}
                  loop
                  autoplay
                  className="w-full h-full"
                  dotLottieRefCallback={attachWalkWhiteInstance}
                />
              </div>
            </div>

            {/* White Run (Dark backgrounds) */}
            <div
              ref={runWhiteWrapRef}
              className="absolute top-0 left-0 -translate-x-1/2 -translate-y-1/2 w-[76px] h-[76px]"
              style={{ visibility: 'hidden' }}
            >
              <div
                className="w-full h-full transition-transform duration-150"
                style={{ transform: flipRun ? 'scaleX(-1)' : 'scaleX(1)' }}
              >
                <LazyDotLottie
                  src={`${base}lottie/horse-run-white.lottie`}
                  loop
                  autoplay
                  className="w-full h-full"
                  dotLottieRefCallback={attachRunWhiteInstance}
                />
              </div>
            </div>
          </Suspense>
        </div>
      )}
    </div>
  );
}
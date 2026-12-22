import { useEffect, useRef, useState } from 'react';

interface VantaEffect {
  destroy?: () => void;
  uniforms?: {
    iMouse?: { value: { x: number; y: number } };
  };
  scale?: number;
}

declare global {
  interface Window {
    THREE?: unknown;
    VANTA?: {
      CLOUDS?: (options: Record<string, unknown>) => VantaEffect;
    };
  }
}

const THREE_URL = 'https://cdnjs.cloudflare.com/ajax/libs/three.js/r134/three.min.js';
const VANTA_CLOUDS_URL = 'https://cdn.jsdelivr.net/npm/vanta@latest/dist/vanta.clouds.min.js';

let depsPromise: Promise<boolean> | null = null;

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function loadScript(src: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(`script[src="${src}"]`);
    if (existing) {
      if (existing.dataset.loaded === 'true') {
        resolve();
        return;
      }
      existing.addEventListener('load', () => resolve(), { once: true });
      existing.addEventListener('error', () => reject(new Error(`Failed to load ${src}`)), {
        once: true,
      });
      return;
    }

    const script = document.createElement('script');
    script.src = src;
    script.async = true;
    script.crossOrigin = 'anonymous';
    script.addEventListener(
      'load',
      () => {
        script.dataset.loaded = 'true';
        resolve();
      },
      { once: true }
    );
    script.addEventListener('error', () => reject(new Error(`Failed to load ${src}`)), {
      once: true,
    });
    document.head.appendChild(script);
  });
}

function loadVantaCloudsDeps(): Promise<boolean> {
  if (typeof window === 'undefined') return Promise.resolve(false);
  if (window.THREE && window.VANTA?.CLOUDS) return Promise.resolve(true);
  if (depsPromise) return depsPromise;

  depsPromise = (async () => {
    try {
      if (!window.THREE) {
        await loadScript(THREE_URL);
      }
      if (!window.VANTA?.CLOUDS) {
        await loadScript(VANTA_CLOUDS_URL);
      }
      return Boolean(window.THREE && window.VANTA?.CLOUDS);
    } catch {
      depsPromise = null;
      return false;
    }
  })();

  return depsPromise;
}

/**
 * Day Mode interactive sky/clouds WebGL background (VANTA.CLOUDS with Three.js r134).
 * - Sculpted clouds with a lighter 20% daylight veil for crisp texture.
 * - 3-stage vertical scroll descent: Top sky -> Mid rising clouds -> Bottom open lower sky.
 * - Live mouse movement smoothly blends with scroll camera pitch.
 */
export default function VantaClouds() {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const parallaxRef = useRef<HTMLDivElement | null>(null);
  const lowerSkyRef = useRef<HTMLDivElement | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof window === 'undefined') return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    let cancelled = false;
    let effect: VantaEffect | null = null;
    let rafId = 0;

    const getScrollProgress = () => {
      const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      return clamp(window.scrollY / maxScroll, 0, 1);
    };

    let targetScroll = getScrollProgress();
    let currentScroll = targetScroll;
    let mouseNormY = 0.5;
    let currentMouseY = 0.5;

    const applyVisuals = () => {
      const p = currentScroll;

      // 1. Gently lift the cloud canvas upward as user scrolls down beneath the cloud deck
      if (parallaxRef.current) {
        const yPct = (-p * 11).toFixed(2);
        parallaxRef.current.style.transform = `translate3d(0, ${yPct}%, 0) scale(1.16)`;
      }

      // 2. Smoothly blend camera pitch from scroll descent + live mouse Y (clamped safely)
      const iMouse = effect?.uniforms?.iMouse?.value;
      if (iMouse) {
        const scale = effect?.scale || 1;
        const h = window.innerHeight / scale;
        const normY = clamp(currentMouseY * 0.45 + p * 1.15, 0, 1.45);
        iMouse.y = normY * h;
      }

      // 3. Open lower-sky emergence fades in softly beneath the rising clouds (0.58 -> 1.0)
      if (lowerSkyRef.current) {
        const lowerOpacity = clamp((p - 0.58) / 0.42, 0, 1);
        lowerSkyRef.current.style.opacity = lowerOpacity.toFixed(3);
      }
    };

    const tick = () => {
      rafId = 0;
      const ds = targetScroll - currentScroll;
      const dm = mouseNormY - currentMouseY;
      currentScroll += ds * 0.14;
      currentMouseY += dm * 0.12;
      applyVisuals();

      if (Math.abs(ds) > 0.0008 || Math.abs(dm) > 0.001) {
        rafId = window.requestAnimationFrame(tick);
      } else {
        currentScroll = targetScroll;
        currentMouseY = mouseNormY;
        applyVisuals();
      }
    };

    const queueTick = () => {
      if (!rafId) rafId = window.requestAnimationFrame(tick);
    };

    const onScroll = () => {
      targetScroll = getScrollProgress();
      queueTick();
    };

    const onPointerMove = (e: PointerEvent) => {
      if (window.innerHeight <= 0) return;
      mouseNormY = clamp(e.clientY / window.innerHeight, 0, 1);
      queueTick();
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });

    applyVisuals();

    loadVantaCloudsDeps().then((ok) => {
      if (cancelled || !ok || !containerRef.current || !window.VANTA?.CLOUDS) return;
      try {
        effect = window.VANTA.CLOUDS({
          el: containerRef.current,
          THREE: window.THREE,
          mouseControls: true,
          touchControls: true,
          gyroControls: false,
          minHeight: 200.0,
          minWidth: 200.0,
          skyColor: 0x473dde,
          cloudColor: 0xdbe6ff,
          cloudShadowColor: 0x26396b,
          sunColor: 0xffa657,
          sunGlareColor: 0xff7a4d,
          sunlightColor: 0xffd7b0,
          speed: 0.9,
        });
        if (!cancelled) {
          applyVisuals();
          setReady(true);
        }
      } catch {
        // Fallback gracefully to the static .rp-ambient-mesh backdrop
      }
    });

    return () => {
      cancelled = true;
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('resize', onScroll);
      effect?.destroy?.();
      effect = null;
    };
  }, []);

  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 w-full h-full pointer-events-none overflow-hidden"
    >
      <div
        ref={parallaxRef}
        style={{
          transformOrigin: 'center top',
          transform: 'translate3d(0, 0%, 0) scale(1.16)',
          willChange: 'transform',
        }}
        className="absolute inset-0 w-full h-full"
      >
        <div
          ref={containerRef}
          data-vanta-clouds="true"
          className={`absolute inset-0 w-full h-full transition-opacity duration-700 ${
            ready ? 'opacity-100' : 'opacity-0'
          }`}
        />
      </div>

      {/* Stage 3 lower-sky emergence beneath the rising cloud deck */}
      <div
        ref={lowerSkyRef}
        data-vanta-lower-sky="true"
        style={{
          opacity: 0,
          background:
            'linear-gradient(to top, rgba(162, 192, 255, 0.58) 0%, rgba(214, 229, 255, 0.32) 44%, transparent 78%)',
        }}
        className="absolute inset-0 w-full h-full"
      />

      {/* Lighter 20% daylight veil so sculpted clouds stay vivid and textured */}
      <div
        className={`absolute inset-0 bg-white/20 transition-opacity duration-700 ${
          ready ? 'opacity-100' : 'opacity-0'
        }`}
      />
    </div>
  );
}

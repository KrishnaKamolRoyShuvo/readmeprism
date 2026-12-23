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
 * Uses Vanta's clean default clouds with skyColor 0x473dde, soft 38% veil,
 * and subtle scroll-up parallax blended with live mouse tracking.
 */
export default function VantaClouds() {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const parallaxRef = useRef<HTMLDivElement | null>(null);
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

      // Gently lift the cloud canvas upward as the user scrolls down
      if (parallaxRef.current) {
        const yPct = (-p * 9).toFixed(2);
        parallaxRef.current.style.transform = `translate3d(0, ${yPct}%, 0) scale(1.12)`;
      }

      // Blend subtle scroll pitch with live mouse Y (clamped safely)
      const iMouse = effect?.uniforms?.iMouse?.value;
      if (iMouse) {
        const scale = effect?.scale || 1;
        const h = window.innerHeight / scale;
        const normY = clamp(currentMouseY * 0.55 + p * 0.85, 0, 1.25);
        iMouse.y = normY * h;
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
          transform: 'translate3d(0, 0%, 0) scale(1.12)',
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

      {/* Gentle daylight veil so dark text stays readable while blue sky/clouds shine through */}
      <div
        className={`absolute inset-0 bg-white/38 transition-opacity duration-700 ${
          ready ? 'opacity-100' : 'opacity-0'
        }`}
      />
    </div>
  );
}

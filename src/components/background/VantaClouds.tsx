import { useEffect, useRef, useState } from 'react';

interface VantaEffect {
  destroy?: () => void;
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
 * Loaded on demand only when Day Mode is active and reduced motion is off.
 */
export default function VantaClouds() {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof window === 'undefined') return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    let cancelled = false;
    let effect: VantaEffect | null = null;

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
        if (!cancelled) setReady(true);
      } catch {
        // Fallback gracefully to the static .rp-ambient-mesh backdrop
      }
    });

    return () => {
      cancelled = true;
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
        ref={containerRef}
        data-vanta-clouds="true"
        className={`absolute inset-0 w-full h-full transition-opacity duration-700 ${
          ready ? 'opacity-100' : 'opacity-0'
        }`}
      />
      {/* Gentle daylight veil so dark text stays readable while blue sky/clouds shine through */}
      <div
        className={`absolute inset-0 bg-white/38 transition-opacity duration-700 ${
          ready ? 'opacity-100' : 'opacity-0'
        }`}
      />
    </div>
  );
}

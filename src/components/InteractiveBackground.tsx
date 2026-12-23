import { lazy, Suspense, useEffect, useState } from 'react';

const LazyAntigravity = lazy(() => import('./background/Antigravity'));
const LazyVantaClouds = lazy(() => import('./background/VantaClouds'));

const ANTIGRAVITY_COLORS = ['#2979FF', '#00E5A3', '#FFD600', '#FF3D5A', '#9D4EDD'];

interface InteractiveBackgroundProps {
  base: string;
}

/**
 * Adaptive dual-mode background:
 * - Instant static .rp-ambient-mesh base layer (zero blank flash on first paint).
 * - Night Mode: lazy-loaded React Bits Antigravity WebGL2 particle field.
 * - Day Mode: lazy-loaded VANTA.CLOUDS sky/clouds (skyColor 0x473dde).
 * - Respects prefers-reduced-motion and renders strictly one WebGL layer at a time.
 */
export default function InteractiveBackground(_props: InteractiveBackgroundProps) {
  const [mounted, setMounted] = useState(false);
  const [isDark, setIsDark] = useState(true);
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReducedMotion(motionQuery.matches);
    setIsDark(document.documentElement.classList.contains('dark'));
    setMounted(true);

    const onMotionChange = (e: MediaQueryListEvent) => {
      setReducedMotion(e.matches);
    };

    const themeObserver = new MutationObserver(() => {
      setIsDark(document.documentElement.classList.contains('dark'));
    });
    themeObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['class'],
    });

    motionQuery.addEventListener('change', onMotionChange);
    return () => {
      themeObserver.disconnect();
      motionQuery.removeEventListener('change', onMotionChange);
    };
  }, []);

  return (
    <div
      aria-hidden="true"
      className="rp-ambient-mesh fixed inset-0 pointer-events-none z-0 overflow-hidden"
    >
      <div
        className="absolute -top-36 left-[8%] w-[36rem] h-[24rem] rounded-full opacity-45 dark:opacity-35"
        style={{
          background:
            'radial-gradient(closest-side, rgba(99, 102, 241, 0.24), transparent)',
        }}
      />
      <div
        className="absolute top-[12%] right-[6%] w-[30rem] h-[22rem] rounded-full opacity-40 dark:opacity-30"
        style={{
          background:
            'radial-gradient(closest-side, rgba(5, 150, 105, 0.20), transparent)',
        }}
      />
      <div
        className="absolute bottom-[-8rem] left-[32%] w-[42rem] h-[26rem] rounded-full opacity-35 dark:opacity-25"
        style={{
          background:
            'radial-gradient(closest-side, rgba(129, 140, 248, 0.20), transparent)',
        }}
      />

      {mounted && !reducedMotion && (
        <Suspense fallback={null}>
          {isDark ? (
            <div className="fixed inset-0 w-full h-full pointer-events-none">
              <LazyAntigravity
                colors={ANTIGRAVITY_COLORS}
                colorMode="flow"
                count={1600}
                edgeCount={1000}
                magnetRadius={18}
                ringRadius={16}
                particleSize={1}
                autoAnimate
                clickRipple
                colorSpeed={0.05}
                particleShape="capsule"
                particleVariance={0.3}
                fieldMode="repel"
                fieldStrength={10}
                waveAmplitude={1}
                waveCount={3}
                waveSpeed={0.4}
                rotationSpeed={0}
                pulseSpeed={3}
                depthFactor={0.25}
                ambient={0.22}
                lerpSpeed={0.05}
                clickBurst={false}
                interactive
                intro
                lightMode={false}
                opacity={0.88}
                maxDevicePixelRatio={1.5}
              />
            </div>
          ) : (
            <LazyVantaClouds />
          )}
        </Suspense>
      )}
    </div>
  );
}

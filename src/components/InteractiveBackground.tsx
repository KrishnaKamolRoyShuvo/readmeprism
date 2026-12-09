import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { ArrowRight, Flame, Gamepad2, Sparkles, X } from 'lucide-react';

const LazyDotLottie = lazy(() =>
  import('@lottiefiles/dotlottie-react').then((m) => ({ default: m.DotLottieReact }))
);

const DISMISSED_KEY = 'readmeprism-spark-dismissed';

interface InteractiveBackgroundProps {
  base: string;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  isMint: boolean;
  alpha: number;
  fadeIn: number;
}

interface Ripple {
  x: number;
  y: number;
  radius: number;
  alpha: number;
  isMint: boolean;
}

const GAME_UNLOCK_SCORE = 8;
const FOCUS_NUDGE_MS = 15000;

function getRank(score: number) {
  if (score >= 80) return { label: 'FOCUS REBEL', next: 120 };
  if (score >= 45) return { label: 'STAR HUNTER', next: 80 };
  if (score >= 20) return { label: 'PRISM CHASER', next: 45 };
  return { label: 'SPARK SEEKER', next: 20 };
}

function getFriendlyNudge(round: number, score: number) {
  if (round === 1) {
    return {
      badge: 'FRIENDLY CHECK-IN',
      title: 'Hey, caught you chasing sparks!',
      body: `This little spark catcher was placed here on purpose — and you already snagged ${score}! Don't lose track of time though, your awesome GitHub README is waiting.`,
    };
  }
  if (round === 2) {
    return {
      badge: 'STILL IN THE ZONE?',
      title: `${score} sparks already — impressive!`,
      body: `The frog respects your dedication, honestly. Just a friendly nudge: recruiters will probably love a clean GitHub profile even more than spark-catching reflexes.`,
    };
  }
  return {
    badge: 'OFFICIAL SPARK CHAMPION',
    title: `Okay, ${score} sparks is legendary.`,
    body: `You've officially mastered the hidden mini-game. Ready to trade spark hunting for a standout GitHub README whenever you're done flexing?`,
  };
}

export default function InteractiveBackground({ base }: InteractiveBackgroundProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [score, setScore] = useState(0);
  const [scorePop, setScorePop] = useState(false);
  const [gameActive, setGameActive] = useState(false);
  const [showNudge, setShowNudge] = useState(false);
  const [nudgeRound, setNudgeRound] = useState(1);
  const [dismissed, setDismissed] = useState(false);

  const stateRef = useRef({
    score: 0,
    activePlayMs: 0,
    lastMoveAt: 0,
    lastCatchAt: 0,
    gameUnlocked: false,
    nudgeOpen: false,
    nudgeRound: 0,
    dismissed: false,
  });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);
    let isDark = document.documentElement.classList.contains('dark');
    let rafId = 0;
    let popTimer = 0;
    let lastFrameTime = performance.now();

    const mouse = { x: width * 0.5, y: height * 0.35, active: false };
    const smoothMouse = { x: width * 0.5, y: height * 0.35 };
    const particles: Particle[] = [];
    const ripples: Ripple[] = [];

    const spawnParticle = (
      avoidCursor: boolean,
      indexSeed = Math.floor(Math.random() * 100)
    ): Particle => {
      let x = Math.random() * width;
      let y = Math.random() * height;

      if (avoidCursor && mouse.active) {
        for (let attempt = 0; attempt < 6; attempt++) {
          const cx = Math.random() * width;
          const cy = Math.random() * height;
          if (Math.hypot(cx - mouse.x, cy - mouse.y) > 220) {
            x = cx;
            y = cy;
            break;
          }
        }
      }

      return {
        x,
        y,
        vx: (Math.random() - 0.5) * 0.5,
        vy: (Math.random() - 0.5) * 0.5,
        radius: Math.random() * 1.9 + 1.0,
        isMint: indexSeed % 4 === 0,
        alpha: Math.random() * 0.45 + 0.3,
        fadeIn: avoidCursor ? 0 : 1,
      };
    };

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const targetCount = Math.min(42, Math.max(24, Math.floor((width * height) / 32000)));
      particles.length = 0;
      for (let i = 0; i < targetCount; i++) {
        particles.push(spawnParticle(false, i));
      }
    };

    try {
      if (window.sessionStorage.getItem(DISMISSED_KEY) === '1') {
        stateRef.current.dismissed = true;
        setDismissed(true);
      }
    } catch {
      // Ignore storage errors
    }

    const isWorkspacePage = /\/(customize|preview)\//.test(window.location.pathname);

    const onPointerMove = (e: PointerEvent) => {
      mouse.x = e.clientX;
      mouse.y = e.clientY;
      const target = e.target as Element | null;
      const overInteractiveUi = Boolean(
        target &&
          target.closest(
            'button, a, input, textarea, select, [role="button"], .prism-card, header, nav, svg'
          )
      );
      mouse.active = !overInteractiveUi;
      if (!overInteractiveUi) {
        stateRef.current.lastMoveAt = performance.now();
      }
    };

    const onPointerLeave = () => {
      mouse.active = false;
    };

    const themeObserver = new MutationObserver(() => {
      isDark = document.documentElement.classList.contains('dark');
    });
    themeObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['class'],
    });

    const drawFlashlightDotGrid = () => {
      if (!isDark || !mouse.active) return;
      const spacing = 34;
      const beamRadius = 260;
      const startX = Math.max(0, Math.floor((smoothMouse.x - beamRadius) / spacing) * spacing);
      const endX = Math.min(width, smoothMouse.x + beamRadius);
      const startY = Math.max(0, Math.floor((smoothMouse.y - beamRadius) / spacing) * spacing);
      const endY = Math.min(height, smoothMouse.y + beamRadius);

      for (let gx = startX; gx <= endX; gx += spacing) {
        for (let gy = startY; gy <= endY; gy += spacing) {
          const dist = Math.hypot(gx - smoothMouse.x, gy - smoothMouse.y);
          if (dist < beamRadius) {
            const intensity = Math.pow(1 - dist / beamRadius, 1.8);
            ctx.beginPath();
            ctx.arc(gx, gy, 1.15, 0, Math.PI * 2);
            ctx.fillStyle = `rgba(129, 140, 248, ${intensity * 0.42})`;
            ctx.fill();
          }
        }
      }
    };

    const render = (now: number) => {
      const dt = Math.min(50, now - lastFrameTime);
      lastFrameTime = now;

      if (document.hidden) {
        rafId = 0;
        return;
      }

      smoothMouse.x += (mouse.x - smoothMouse.x) * 0.24;
      smoothMouse.y += (mouse.y - smoothMouse.y) * 0.24;

      const st = stateRef.current;

      // Track 15 seconds of continuous catching (never interrupt /customize/ or /preview/ editing)
      if (!st.dismissed && !isWorkspacePage && st.gameUnlocked && !st.nudgeOpen) {
        const recentlyMoved = now - st.lastMoveAt < 1200;
        const recentlyCaught = now - st.lastCatchAt < 3500;
        if (recentlyMoved && recentlyCaught) {
          st.activePlayMs += dt;
          if (st.activePlayMs >= FOCUS_NUDGE_MS) {
            st.nudgeOpen = true;
            st.nudgeRound += 1;
            setNudgeRound(st.nudgeRound);
            setShowNudge(true);
          }
        } else if (now - st.lastMoveAt > 4000) {
          st.activePlayMs = Math.max(0, st.activePlayMs - dt * 1.5);
        }
      }

      ctx.clearRect(0, 0, width, height);

      // Flashlight glow in Night Mode / soft aura in Day Mode
      if (mouse.active) {
        if (isDark) {
          const outer = ctx.createRadialGradient(
            smoothMouse.x,
            smoothMouse.y,
            0,
            smoothMouse.x,
            smoothMouse.y,
            340
          );
          outer.addColorStop(0, 'rgba(253, 224, 71, 0.10)');
          outer.addColorStop(0.24, 'rgba(129, 140, 248, 0.18)');
          outer.addColorStop(0.55, 'rgba(52, 211, 153, 0.06)');
          outer.addColorStop(1, 'rgba(13, 17, 23, 0)');
          ctx.fillStyle = outer;
          ctx.fillRect(0, 0, width, height);
        } else {
          const dayAura = ctx.createRadialGradient(
            smoothMouse.x,
            smoothMouse.y,
            0,
            smoothMouse.x,
            smoothMouse.y,
            230
          );
          dayAura.addColorStop(0, 'rgba(99, 102, 241, 0.11)');
          dayAura.addColorStop(0.55, 'rgba(16, 185, 129, 0.05)');
          dayAura.addColorStop(1, 'rgba(246, 248, 250, 0)');
          ctx.fillStyle = dayAura;
          ctx.fillRect(0, 0, width, height);
        }
      }

      drawFlashlightDotGrid();

      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        if (p.fadeIn < 1) {
          p.fadeIn = Math.min(1, p.fadeIn + dt * 0.0022);
        }

        if (!prefersReduced) {
          if (mouse.active && !st.nudgeOpen) {
            const dx = smoothMouse.x - p.x;
            const dy = smoothMouse.y - p.y;
            const dist = Math.hypot(dx, dy);

            if (dist < 26 && p.fadeIn > 0.45) {
              ripples.push({
                x: p.x,
                y: p.y,
                radius: 4,
                alpha: 0.78,
                isMint: p.isMint,
              });
              particles[i] = spawnParticle(true, i);

              if (now - st.lastMoveAt < 650 && !st.dismissed) {
                st.score += 1;
                st.lastCatchAt = now;
                if (st.score >= GAME_UNLOCK_SCORE) {
                  if (!st.gameUnlocked) {
                    st.gameUnlocked = true;
                    setGameActive(true);
                  }
                  setScore(st.score);
                  setScorePop(true);
                  window.clearTimeout(popTimer);
                  popTimer = window.setTimeout(() => setScorePop(false), 180);
                }
              }
              continue;
            }

            if (dist < 210) {
              const pull = ((210 - dist) / 210) * 0.058;
              p.vx += (dx / dist) * pull;
              p.vy += (dy / dist) * pull;
            }
          }

          p.vx *= 0.985;
          p.vy *= 0.985;

          const speed = Math.hypot(p.vx, p.vy);
          if (speed < 0.2) {
            p.vx += (Math.random() - 0.5) * 0.05;
            p.vy += (Math.random() - 0.5) * 0.05;
          } else if (speed > 2.6) {
            p.vx = (p.vx / speed) * 2.6;
            p.vy = (p.vy / speed) * 2.6;
          }

          p.x += p.vx;
          p.y += p.vy;

          if (p.x < -12) p.x = width + 12;
          if (p.x > width + 12) p.x = -12;
          if (p.y < -12) p.y = height + 12;
          if (p.y > height + 12) p.y = -12;
        }

        const distToMouse = mouse.active ? Math.hypot(p.x - smoothMouse.x, p.y - smoothMouse.y) : 999;
        const litBoost = distToMouse < 210 ? (1 - distToMouse / 210) * 0.55 : 0;
        const finalAlpha = Math.min(1, (p.alpha + litBoost) * p.fadeIn);

        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius + litBoost * 0.85, 0, Math.PI * 2);
        if (p.isMint) {
          ctx.fillStyle = isDark
            ? `rgba(52, 211, 153, ${finalAlpha})`
            : `rgba(16, 185, 129, ${finalAlpha * 0.85})`;
        } else {
          ctx.fillStyle = isDark
            ? `rgba(129, 140, 248, ${finalAlpha})`
            : `rgba(99, 102, 241, ${finalAlpha * 0.82})`;
        }
        ctx.fill();

        if (mouse.active && !st.nudgeOpen && distToMouse < 155) {
          const tetherAlpha = (1 - distToMouse / 155) * (isDark ? 0.34 : 0.22) * p.fadeIn;
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(smoothMouse.x, smoothMouse.y);
          ctx.strokeStyle = p.isMint
            ? isDark
              ? `rgba(52, 211, 153, ${tetherAlpha})`
              : `rgba(16, 185, 129, ${tetherAlpha})`
            : isDark
              ? `rgba(129, 140, 248, ${tetherAlpha})`
              : `rgba(99, 102, 241, ${tetherAlpha})`;
          ctx.lineWidth = 0.85;
          ctx.stroke();
        }

        for (let j = i + 1; j < particles.length; j++) {
          const q = particles[j];
          const dx = p.x - q.x;
          const dy = p.y - q.y;
          const dSq = dx * dx + dy * dy;
          if (dSq < 12100) {
            const d = Math.sqrt(dSq);
            const lineAlpha = (1 - d / 110) * (isDark ? 0.13 : 0.1) * Math.min(p.fadeIn, q.fadeIn);
            ctx.beginPath();
            ctx.moveTo(p.x, p.y);
            ctx.lineTo(q.x, q.y);
            ctx.strokeStyle = isDark
              ? `rgba(129, 140, 248, ${lineAlpha})`
              : `rgba(99, 102, 241, ${lineAlpha})`;
            ctx.lineWidth = 0.75;
            ctx.stroke();
          }
        }
      }

      for (let r = ripples.length - 1; r >= 0; r--) {
        const rip = ripples[r];
        rip.radius += dt * 0.055;
        rip.alpha -= dt * 0.0022;
        if (rip.alpha <= 0) {
          ripples.splice(r, 1);
          continue;
        }
        ctx.beginPath();
        ctx.arc(rip.x, rip.y, rip.radius, 0, Math.PI * 2);
        ctx.strokeStyle = rip.isMint
          ? `rgba(52, 211, 153, ${rip.alpha})`
          : `rgba(129, 140, 248, ${rip.alpha})`;
        ctx.lineWidth = 1.4;
        ctx.stroke();
      }

      if (!prefersReduced) {
        rafId = requestAnimationFrame(render);
      }
    };

    resize();
    rafId = requestAnimationFrame(render);

    const onVisibilityChange = () => {
      if (!document.hidden && !prefersReduced && !rafId) {
        lastFrameTime = performance.now();
        rafId = requestAnimationFrame(render);
      }
    };

    window.addEventListener('resize', resize, { passive: true });
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerleave', onPointerLeave, { passive: true });
    document.addEventListener('visibilitychange', onVisibilityChange);

    return () => {
      cancelAnimationFrame(rafId);
      window.clearTimeout(popTimer);
      themeObserver.disconnect();
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerleave', onPointerLeave);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, []);

  // Option 1: Keep playing -> unblur & restart 15s timer for next updated message
  const handleContinueGame = () => {
    stateRef.current.nudgeOpen = false;
    stateRef.current.activePlayMs = 0;
    setShowNudge(false);
  };

  // Option 2: Get back to work -> permanently stop the game for this session
  const handleBackToWork = () => {
    stateRef.current.dismissed = true;
    stateRef.current.nudgeOpen = false;
    setDismissed(true);
    setGameActive(false);
    setShowNudge(false);
    try {
      window.sessionStorage.setItem(DISMISSED_KEY, '1');
    } catch {
      // Ignore storage errors
    }
  };

  useEffect(() => {
    if (!showNudge) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') handleBackToWork();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showNudge]);

  const rank = getRank(score);
  const progressPct = Math.min(100, Math.round((score / rank.next) * 100));
  const nudgeCopy = getFriendlyNudge(nudgeRound, score);

  return (
    <>
      <div
        className="fixed inset-0 z-0 pointer-events-none overflow-hidden transition-colors duration-500 bg-[#F6F8FA] dark:bg-[#0D1117]"
        aria-hidden="true"
      >
        <div className="absolute -top-36 right-[-8%] w-[460px] h-[460px] rounded-full bg-[#6366F1]/10 dark:bg-[#818CF8]/12 blur-[120px]" />
        <div className="absolute -bottom-44 left-[-6%] w-[420px] h-[420px] rounded-full bg-[#10B981]/10 dark:bg-[#34D399]/10 blur-[120px]" />
        <canvas ref={canvasRef} className="absolute inset-0 block w-full h-full" />
      </div>

      {/* High-Visibility Bottom Arcade Score Dock */}
      {gameActive && !dismissed && !showNudge && (
        <div className="fixed bottom-6 left-1/2 z-40 animate-hud-rise max-w-[94vw]">
          <div className="p-[1.5px] rounded-2xl bg-gradient-to-r from-[#6366F1] via-[#818CF8] to-[#10B981] shadow-[0_14px_38px_rgba(99,102,241,0.34)]">
            <div className="flex items-center gap-3.5 px-4 py-2.5 rounded-[14.5px] bg-[#1F2328] dark:bg-[#161B22] text-[#E6EDF3]">
              {/* Glowing icon badge */}
              <div className="relative flex items-center justify-center w-9 h-9 rounded-xl bg-[#6366F1]/20 border border-[#818CF8]/35 text-[#34D399] shrink-0">
                <Sparkles className="w-4 h-4" />
              </div>

              {/* Rank + Milestone Progress */}
              <div className="min-w-[126px]">
                <div className="flex items-center gap-1.5">
                  <Flame className="w-3 h-3 text-[#34D399]" />
                  <span className="font-mono text-[10px] font-bold tracking-wider text-[#34D399]">
                    {rank.label}
                  </span>
                </div>
                <div className="mt-1.5 h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#818CF8] to-[#34D399] transition-all duration-300"
                    style={{ width: `${progressPct}%` }}
                  />
                </div>
              </div>

              {/* High-Contrast Score Counter */}
              <div className="flex items-center gap-2 pl-2 border-l border-white/12">
                <div className="text-right leading-none">
                  <div className="font-mono text-[9.5px] uppercase tracking-wider text-[#8B949E]">
                    Sparks
                  </div>
                  <div
                    className={`font-mono text-xl font-extrabold text-white transition-transform duration-150 ${
                      scorePop ? 'scale-125 text-[#34D399]' : 'scale-100'
                    }`}
                  >
                    {score}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleBackToWork}
                  aria-label="Close spark game"
                  className="ml-1 p-1.5 rounded-lg text-[#8B949E] hover:text-white hover:bg-white/10 transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Full-Screen Blurred Focus Modal with Frog Lottie */}
      {showNudge && !dismissed && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="focus-modal-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) handleBackToWork();
          }}
          className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-[#F6F8FA]/65 dark:bg-[#0D1117]/75 backdrop-blur-md transition-all duration-300"
        >
          <div className="w-full max-w-md p-[1.5px] rounded-3xl bg-gradient-to-br from-[#6366F1] via-[#818CF8]/70 to-[#10B981] shadow-[0_24px_70px_rgba(13,17,23,0.45)]">
            <div className="rounded-[22.5px] bg-white dark:bg-[#161B22] px-6 py-7 sm:px-8 sm:py-8 text-center">
              {/* Frog Lottie Centerpiece (lazy-loaded only when modal opens) */}
              <div className="mx-auto mb-3 w-36 h-36 rounded-2xl bg-[#F6F8FA] dark:bg-[#0D1117] border border-[#D0D7DE] dark:border-[#30363D] flex items-center justify-center overflow-hidden">
                <Suspense fallback={<div className="w-12 h-12 rounded-full bg-[#6366F1]/20 animate-pulse" />}>
                  <LazyDotLottie
                    src={`${base}lottie/frog.lottie`}
                    loop
                    autoplay
                    className="w-32 h-32"
                  />
                </Suspense>
              </div>

              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full font-mono text-[11px] font-bold tracking-wider bg-[#10B981]/12 dark:bg-[#34D399]/15 text-[#10B981] dark:text-[#34D399] mb-3">
                <Sparkles className="w-3 h-3" />
                {nudgeCopy.badge}
              </span>

              <h2
                id="focus-modal-title"
                className="text-xl sm:text-2xl font-extrabold tracking-tight text-[#1F2328] dark:text-[#E6EDF3] mb-2.5"
              >
                {nudgeCopy.title}
              </h2>

              <p className="text-sm sm:text-base text-[#656D76] dark:text-[#8B949E] leading-relaxed mb-6">
                {nudgeCopy.body}
              </p>

              {/* Two Clear Friendly Actions */}
              <div className="flex flex-col sm:flex-row gap-2.5">
                <button
                  type="button"
                  onClick={handleContinueGame}
                  className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl text-sm font-semibold text-[#1F2328] dark:text-[#E6EDF3] bg-[#F6F8FA] dark:bg-[#0D1117] border border-[#D0D7DE] dark:border-[#30363D] hover:border-[#6366F1] dark:hover:border-[#818CF8] transition-colors"
                >
                  <Gamepad2 className="w-4 h-4 text-[#6366F1] dark:text-[#818CF8]" />
                  <span>Keep playing</span>
                </button>

                <button
                  type="button"
                  onClick={handleBackToWork}
                  className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl text-sm font-semibold text-white dark:text-[#0D1117] bg-[#6366F1] dark:bg-[#818CF8] hover:opacity-90 transition-opacity shadow-sm"
                >
                  <span>Back to my README</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
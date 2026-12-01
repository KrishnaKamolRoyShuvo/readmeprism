import { useEffect, useRef } from 'react';

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  hue: number;
  alpha: number;
}

export default function InteractiveBackground() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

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
    let time = 0;

    const mouse = { x: width * 0.5, y: height * 0.35, active: false };
    const particles: Particle[] = [];

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      // Re-seed particle count proportionally to screen area
      const targetCount = Math.min(72, Math.max(28, Math.floor((width * height) / 22000)));
      particles.length = 0;
      const hues = [210, 238, 275]; // Prism blue, indigo, violet
      for (let i = 0; i < targetCount; i++) {
        particles.push({
          x: Math.random() * width,
          y: Math.random() * height,
          vx: (Math.random() - 0.5) * 0.32,
          vy: (Math.random() - 0.5) * 0.32,
          radius: Math.random() * 1.8 + 0.9,
          hue: hues[i % hues.length],
          alpha: Math.random() * 0.45 + 0.25,
        });
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      mouse.x = e.clientX;
      mouse.y = e.clientY;
      mouse.active = true;
    };

    const onPointerLeave = () => {
      mouse.active = false;
    };

    // React instantly when Day/Night mode toggles on <html>
    const themeObserver = new MutationObserver(() => {
      isDark = document.documentElement.classList.contains('dark');
    });
    themeObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['class'],
    });

    const drawWaves = () => {
      const waveColors = isDark
        ? ['rgba(10, 132, 255, 0.14)', 'rgba(94, 92, 230, 0.12)', 'rgba(191, 90, 242, 0.10)']
        : ['rgba(10, 132, 255, 0.11)', 'rgba(94, 92, 230, 0.09)', 'rgba(191, 90, 242, 0.08)'];

      waveColors.forEach((stroke, idx) => {
        ctx.beginPath();
        const baseY = height * (0.28 + idx * 0.16);
        const amp = 26 + idx * 10;
        const freq = 0.0024 + idx * 0.0007;

        for (let x = 0; x <= width; x += 28) {
          const distX = x - mouse.x;
          const influence = mouse.active ? Math.exp(-(distX * distX) / 90000) : 0;
          const pull = influence * ((mouse.y - baseY) * 0.18);
          const y =
            baseY +
            Math.sin(x * freq + time * (0.008 + idx * 0.003) + idx * 1.4) * amp +
            pull;

          if (x === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.strokeStyle = stroke;
        ctx.lineWidth = 1.4;
        ctx.stroke();
      });
    };

    const render = () => {
      if (document.hidden) {
        rafId = requestAnimationFrame(render);
        return;
      }

      ctx.clearRect(0, 0, width, height);

      // Ambient cursor spotlight glow
      const glowRadius = Math.max(width, height) * 0.38;
      const grad = ctx.createRadialGradient(mouse.x, mouse.y, 0, mouse.x, mouse.y, glowRadius);
      if (isDark) {
        grad.addColorStop(0, 'rgba(10, 132, 255, 0.16)');
        grad.addColorStop(0.45, 'rgba(94, 92, 230, 0.07)');
        grad.addColorStop(1, 'rgba(5, 5, 7, 0)');
      } else {
        grad.addColorStop(0, 'rgba(10, 132, 255, 0.12)');
        grad.addColorStop(0.45, 'rgba(191, 90, 242, 0.06)');
        grad.addColorStop(1, 'rgba(245, 245, 247, 0)');
      }
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, width, height);

      drawWaves();

      // Update & draw interactive particles + subtle constellation lines
      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        if (!prefersReduced) {
          p.x += p.vx;
          p.y += p.vy;

          if (mouse.active) {
            const dx = mouse.x - p.x;
            const dy = mouse.y - p.y;
            const dist = Math.hypot(dx, dy);
            if (dist > 1 && dist < 170) {
              const force = (170 - dist) / 170;
              p.x -= (dx / dist) * force * 0.55;
              p.y -= (dy / dist) * force * 0.55;
            }
          }

          if (p.x < -10) p.x = width + 10;
          if (p.x > width + 10) p.x = -10;
          if (p.y < -10) p.y = height + 10;
          if (p.y > height + 10) p.y = -10;
        }

        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.fillStyle = isDark
          ? `hsla(${p.hue}, 95%, 70%, ${p.alpha})`
          : `hsla(${p.hue}, 82%, 52%, ${p.alpha * 0.7})`;
        ctx.fill();

        // Connect nearby nodes
        for (let j = i + 1; j < particles.length; j++) {
          const q = particles[j];
          const d = Math.hypot(p.x - q.x, p.y - q.y);
          if (d < 125) {
            const lineAlpha = (1 - d / 125) * (isDark ? 0.14 : 0.11);
            ctx.beginPath();
            ctx.moveTo(p.x, p.y);
            ctx.lineTo(q.x, q.y);
            ctx.strokeStyle = isDark
              ? `rgba(120, 170, 255, ${lineAlpha})`
              : `rgba(94, 92, 230, ${lineAlpha})`;
            ctx.lineWidth = 0.8;
            ctx.stroke();
          }
        }
      }

      if (!prefersReduced) {
        time += 1;
        rafId = requestAnimationFrame(render);
      }
    };

    resize();
    render();

    window.addEventListener('resize', resize, { passive: true });
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerleave', onPointerLeave, { passive: true });

    return () => {
      cancelAnimationFrame(rafId);
      themeObserver.disconnect();
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerleave', onPointerLeave);
    };
  }, []);

  return (
    <div
      className="fixed inset-0 z-0 pointer-events-none overflow-hidden transition-colors duration-500 bg-[#f5f5f7] dark:bg-[#050507]"
      aria-hidden="true"
    >
      {/* Soft top-right + bottom-left prism nebula orbs */}
      <div className="absolute -top-40 right-[-10%] w-[520px] h-[520px] rounded-full bg-[#0a84ff]/15 dark:bg-[#0a84ff]/18 blur-[120px]" />
      <div className="absolute -bottom-48 left-[-8%] w-[500px] h-[500px] rounded-full bg-[#bf5af2]/12 dark:bg-[#bf5af2]/16 blur-[130px]" />
      <canvas ref={canvasRef} className="absolute inset-0 block w-full h-full" />
    </div>
  );
}
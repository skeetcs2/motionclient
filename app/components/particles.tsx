import { useEffect, useRef } from "react";

/**
 * Ambient dust particles for the dark theme: a fixed, click-through canvas behind all content.
 * - Only runs while <html data-theme="dark">; stops completely in the light theme.
 * - Density scales with viewport area (capped), DPR capped at 2, ~30 fps.
 * - Pauses when the tab is hidden; a single static frame under prefers-reduced-motion.
 */
export function Particles() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const root = document.documentElement;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");

    type P = { x: number; y: number; r: number; vx: number; vy: number; a: number; tw: number; ph: number; depth: number };
    let parts: P[] = [];
    let w = 0, h = 0, dpr = 1, raf = 0, last = 0, running = false;

    const seed = () => {
      w = window.innerWidth; h = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
      const n = Math.min(140, Math.round((w * h) / 11000));
      parts = Array.from({ length: n }, () => {
        const depth = Math.random();                 // 0 = far, 1 = near
        return {
          x: Math.random() * w, y: Math.random() * h,
          r: 0.6 + depth * 1.5,
          vx: (Math.random() - 0.5) * 0.08 * (0.4 + depth),
          vy: -(0.04 + Math.random() * 0.12) * (0.4 + depth),
          a: 0.2 + depth * 0.6,
          tw: 0.4 + Math.random() * 1.4,
          ph: Math.random() * Math.PI * 2,
          depth,
        };
      });
    };

    let scrollY = window.scrollY;
    const draw = (time: number) => {
      const t = time / 1000;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      const dy = (window.scrollY - scrollY);
      scrollY = window.scrollY;
      for (const p of parts) {
        if (!reduce.matches) {
          p.x += p.vx; p.y += p.vy - dy * 0.08 * p.depth;   // gentle drift + scroll parallax
          if (p.y < -4) { p.y = h + 4; p.x = Math.random() * w; }
          else if (p.y > h + 4) { p.y = -4; p.x = Math.random() * w; }
          if (p.x < -4) p.x = w + 4; else if (p.x > w + 4) p.x = -4;
        }
        const alpha = p.a * (reduce.matches ? 0.8 : 0.55 + 0.45 * Math.sin(t * p.tw + p.ph));
        ctx.globalAlpha = Math.max(0, alpha);
        ctx.fillStyle = "#fff";
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    };

    const loop = (time: number) => {
      raf = 0;
      if (!running) return;
      if (time - last >= 33) { last = time; draw(time); }
      if (!reduce.matches && document.visibilityState === "visible") raf = requestAnimationFrame(loop);
    };

    const sync = () => {
      const dark = root.dataset.theme === "dark";
      if (dark && !running) {
        running = true;
        canvas.style.opacity = "1";
        if (!parts.length) seed();
        draw(performance.now());
        if (!raf) raf = requestAnimationFrame(loop);
      } else if (!dark && running) {
        running = false;
        canvas.style.opacity = "0";
        cancelAnimationFrame(raf); raf = 0;
      }
    };

    let resizeTimer = 0;
    const onResize = () => {
      clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(() => { seed(); if (running) draw(performance.now()); }, 150);
    };
    const onVis = () => { if (running && !raf) raf = requestAnimationFrame(loop); };
    const onMotion = () => { if (running) { draw(performance.now()); onVis(); } };

    const mo = new MutationObserver(sync);
    mo.observe(root, { attributes: true, attributeFilter: ["data-theme"] });
    window.addEventListener("resize", onResize);
    document.addEventListener("visibilitychange", onVis);
    reduce.addEventListener("change", onMotion);
    sync();

    return () => {
      running = false;
      cancelAnimationFrame(raf);
      clearTimeout(resizeTimer);
      mo.disconnect();
      window.removeEventListener("resize", onResize);
      document.removeEventListener("visibilitychange", onVis);
      reduce.removeEventListener("change", onMotion);
    };
  }, []);

  return (
    <canvas
      ref={ref}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 -z-10 size-full opacity-0 transition-opacity duration-700"
    />
  );
}

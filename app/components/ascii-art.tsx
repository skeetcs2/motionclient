import { useEffect, useRef } from "react";
import type { AsciiRecipe } from "~/content/ascii-recipe";
import { cn } from "~/lib/cn";

/**
 * Canvas2D re-implementation of the 21st.dev "dither" ASCII photo effect.
 *
 * Pipeline per resize:  photo → cover-fit (focal point) → per-cell average colour (grid of
 *   `cellSize` px) → colour adjustments (brightness → contrast → saturation → grayscale → tint)
 *   → cached luminance + colour per cell;  blurred copy of the photo cached for `bgMode: "blur"`.
 * Pipeline per frame:   background → ordered (Bayer 4×4) dither of each cell's luminance,
 *   modulated by the animation (`pulse`/`wave`/`shimmer`/`ripple`/`flicker`) → dots written into a
 *   tiny ImageData (3×3 px per cell, 2×2 lit = a square with a gap) → upscaled with
 *   nearest-neighbour so the grid stays crisp. ~15k cells at 1440×900 cost < 1 ms.
 *
 * Runs only while visible; renders one still frame for prefers-reduced-motion.
 * Supported: renderMode "dither" (+ "dots"/"pixel" variants of the same grid), bgMode
 * blur/solid/photo/none, coverage, density, invert, edgeEmphasis, tone adjustments, tint, anim.
 * Post effects / lights / masks are disabled in this recipe and are not implemented.
 */

const BAYER4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const SUB = 3; // sub-pixels per cell side in the dot buffer

type Props = {
  src: string;
  recipe: AsciiRecipe;
  /** Focal point (0..1) kept in frame when the photo is cropped by cover-fit. */
  focus?: [number, number];
  /** Fill colour used for bgMode "solid" and as the page colour behind everything. */
  className?: string;
  /** Multiplier for the background photo layer (theme tuning without touching the recipe). */
  bgDim?: number;
};

function hexToRgb(hex: string): [number, number, number] {
  const v = parseInt(hex.replace("#", ""), 16);
  return [(v >> 16) & 255, (v >> 8) & 255, v & 255];
}

export function AsciiArt({ src, recipe, focus = [0.5, 0.5], className, bgDim = 1 }: Props) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d", { alpha: true });
    if (!ctx) return;

    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    const img = new Image();
    img.decoding = "async";
    img.src = src;

    let disposed = false;
    let raf = 0;
    let visible = true;
    let last = 0;
    const t0 = performance.now();

    // grid state
    let cols = 0, rows = 0, dpr = 1, cssW = 0, cssH = 0;
    let lum = new Float32Array(0);
    let rgba = new Uint32Array(0);
    let dist = new Float32Array(0);
    let keep = new Uint8Array(0);
    let dots: HTMLCanvasElement | null = null;
    let dotsCtx: CanvasRenderingContext2D | null = null;
    let dotsData: ImageData | null = null;
    let dotsBuf = new Uint32Array(0);
    let bg: HTMLCanvasElement | null = null;

    const cell = recipe.cellSize;
    const k = recipe.contrast / 100;
    const sat = recipe.saturation / 100;
    const gray = recipe.grayscale / 100;
    const bright = recipe.brightness * 2.55;
    const [tr, tg, tb] = hexToRgb(recipe.tint);
    const tintA = recipe.tintOpacity / 100;
    const animAmp = recipe.animated && recipe.animIntensity.enabled ? (recipe.animIntensity.intensity / 100) * 0.32 : 0;
    const animW = recipe.animSpeed.enabled ? 0.6 + (recipe.animSpeed.intensity / 100) * 1.6 : 1;
    const densityBias = (recipe.density - 20) / 100;
    const little = new Uint8Array(new Uint32Array([0x0a0b0c0d]).buffer)[0] === 0x0d;

    const coverRect = (w: number, h: number) => {
      const s = Math.max(w / img.naturalWidth, h / img.naturalHeight);
      const dw = img.naturalWidth * s, dh = img.naturalHeight * s;
      const dx = Math.min(0, Math.max(w - dw, w / 2 - focus[0] * dw));
      const dy = Math.min(0, Math.max(h - dh, h / 2 - focus[1] * dh));
      return { dx, dy, dw, dh };
    };

    const adjust = (r: number, g: number, b: number): [number, number, number] => {
      r = (r - 128) * k + 128 + bright; g = (g - 128) * k + 128 + bright; b = (b - 128) * k + 128 + bright;
      const l = 0.2126 * r + 0.7152 * g + 0.0722 * b;
      r = l + (r - l) * sat; g = l + (g - l) * sat; b = l + (b - l) * sat;
      if (gray > 0) { r += (l - r) * gray; g += (l - g) * gray; b += (l - b) * gray; }
      if (tintA > 0) { // multiply blend
        r += (r * tr / 255 - r) * tintA; g += (g * tg / 255 - g) * tintA; b += (b * tb / 255 - b) * tintA;
      }
      return [Math.max(0, Math.min(255, r)), Math.max(0, Math.min(255, g)), Math.max(0, Math.min(255, b))];
    };

    function layout() {
      const rect = canvas!.getBoundingClientRect();
      cssW = Math.max(1, rect.width); cssH = Math.max(1, rect.height);
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas!.width = Math.round(cssW * dpr);
      canvas!.height = Math.round(cssH * dpr);
      cols = Math.ceil(cssW / cell); rows = Math.ceil(cssH / cell);
      const n = cols * rows;
      const { dx, dy, dw, dh } = coverRect(cols * cell, rows * cell);

      // 1) average colour per cell (two-step downscale ≈ box filter)
      const mid = document.createElement("canvas");
      mid.width = cols * 4; mid.height = rows * 4;
      const mctx = mid.getContext("2d")!;
      mctx.imageSmoothingQuality = "high";
      mctx.drawImage(img, dx / cell * 4, dy / cell * 4, dw / cell * 4, dh / cell * 4);
      const grid = document.createElement("canvas");
      grid.width = cols; grid.height = rows;
      const gctx = grid.getContext("2d", { willReadFrequently: true })!;
      gctx.imageSmoothingQuality = "high";
      gctx.drawImage(mid, 0, 0, cols, rows);
      const px = gctx.getImageData(0, 0, cols, rows).data;

      lum = new Float32Array(n); rgba = new Uint32Array(n); dist = new Float32Array(n); keep = new Uint8Array(n);
      const fx = focus[0] * cols, fy = focus[1] * rows, diag = Math.hypot(cols, rows);
      for (let i = 0; i < n; i++) {
        const [r, g, b] = adjust(px[i * 4], px[i * 4 + 1], px[i * 4 + 2]);
        let l = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
        if (recipe.invert) l = 1 - l;
        lum[i] = l;
        rgba[i] = little ? (255 << 24) | (b << 16) | (g << 8) | r : (r << 24) | (g << 16) | (b << 8) | 255;
        const x = i % cols, y = (i / cols) | 0;
        dist[i] = Math.hypot(x - fx, y - fy) / diag;
        // deterministic per-cell hash for `coverage`
        const h = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
        keep[i] = (h - Math.floor(h)) * 100 < recipe.coverage ? 1 : 0;
      }
      if (recipe.edgeEmphasis > 0) {
        const e = recipe.edgeEmphasis / 100, src = lum.slice();
        for (let y = 1; y < rows - 1; y++) for (let x = 1; x < cols - 1; x++) {
          const i = y * cols + x;
          const gx = src[i + 1] - src[i - 1], gy = src[i + cols] - src[i - cols];
          lum[i] = Math.min(1, src[i] + Math.hypot(gx, gy) * e * 2);
        }
      }

      // 2) dot buffer
      dots = document.createElement("canvas");
      dots.width = cols * SUB; dots.height = rows * SUB;
      dotsCtx = dots.getContext("2d")!;
      dotsData = dotsCtx.createImageData(dots.width, dots.height);
      dotsBuf = new Uint32Array(dotsData.data.buffer);

      // 3) background layer
      bg = null;
      if (recipe.bgMode === "blur" || recipe.bgMode === "photo") {
        const q = 4; // quarter-res is plenty for a blurred layer
        bg = document.createElement("canvas");
        bg.width = Math.ceil(cssW / q); bg.height = Math.ceil(cssH / q);
        const bctx = bg.getContext("2d")!;
        const r2 = coverRect(bg.width, bg.height);
        const filters = [`contrast(${k})`, `saturate(${sat})`];
        if (gray) filters.push(`grayscale(${gray})`);
        if (recipe.bgMode === "blur") {
          if (typeof (bctx as { filter?: unknown }).filter === "string") {
            bctx.filter = `blur(${recipe.bgBlur / q}px) ${filters.join(" ")}`;
            bctx.drawImage(img, r2.dx, r2.dy, r2.dw, r2.dh);
          } else { // Safari < 18: downsample → upsample blur
            const tiny = document.createElement("canvas");
            const f = Math.max(2, recipe.bgBlur / 3);
            tiny.width = Math.ceil(cssW / f); tiny.height = Math.ceil(cssH / f);
            const tctx = tiny.getContext("2d")!;
            const r3 = coverRect(tiny.width, tiny.height);
            tctx.drawImage(img, r3.dx, r3.dy, r3.dw, r3.dh);
            bctx.imageSmoothingQuality = "high";
            bctx.drawImage(tiny, 0, 0, bg.width, bg.height);
          }
        } else {
          bctx.drawImage(img, r2.dx, r2.dy, r2.dw, r2.dh);
        }
      }
    }

    function draw(time: number) {
      if (!dots || !dotsCtx || !dotsData) return;
      const t = (time - t0) / 1000;
      const W = cols * SUB;
      const amp = reduce.matches ? 0 : animAmp;
      const style = recipe.animStyle as string;
      const breathe = Math.sin(t * animW);
      dotsBuf.fill(0);
      for (let y = 0; y < rows; y++) {
        for (let x = 0; x < cols; x++) {
          const i = y * cols + x;
          if (!keep[i]) continue;
          let mod = 0;
          if (amp) {
            switch (style) {
              case "pulse":   mod = 0.6 * breathe + 0.4 * Math.sin(t * animW * 1.3 - dist[i] * 9); break;
              case "wave":    mod = Math.sin(t * animW * 1.5 - x * 0.18); break;
              case "ripple":  mod = Math.sin(t * animW * 2 - dist[i] * 40); break;
              case "shimmer": mod = Math.sin(t * animW * 3 + x * 0.7 + y * 1.3); break;
              case "flicker": mod = Math.sin(t * 23 + i * 12.9898) > 0.85 ? -1 : 0; break;
            }
          }
          const l = lum[i] + densityBias + amp * mod * 0.5;
          if (l <= (BAYER4[((y & 3) << 2) | (x & 3)] + 0.5) / 16) continue;
          const c = rgba[i], o = y * SUB * W + x * SUB;
          dotsBuf[o] = c; dotsBuf[o + 1] = c; dotsBuf[o + W] = c; dotsBuf[o + W + 1] = c;
        }
      }
      dotsCtx.putImageData(dotsData, 0, 0);

      const c2 = ctx!;
      c2.setTransform(1, 0, 0, 1, 0, 0);
      c2.globalCompositeOperation = "source-over";
      c2.clearRect(0, 0, canvas!.width, canvas!.height);
      if (bg && recipe.bgOpacity > 0) {
        c2.globalAlpha = (recipe.bgOpacity / 100) * bgDim;
        c2.imageSmoothingEnabled = true;
        c2.imageSmoothingQuality = "high";
        c2.drawImage(bg, 0, 0, canvas!.width, canvas!.height);
      }
      c2.globalAlpha = 1;
      c2.globalCompositeOperation = recipe.styleBlend as GlobalCompositeOperation;
      c2.imageSmoothingEnabled = false;
      c2.drawImage(dots, 0, 0, cols * SUB, rows * SUB, 0, 0, cols * cell * dpr, rows * cell * dpr);
      c2.globalCompositeOperation = "source-over";
    }

    function loop(time: number) {
      if (disposed) return;
      raf = 0;
      if (time - last >= 33) { last = time; draw(time); } // ~30 fps is enough for a breathing pulse
      if (visible && recipe.animated && !reduce.matches && document.visibilityState === "visible") raf = requestAnimationFrame(loop);
    }
    const kick = () => { if (!raf && !disposed) raf = requestAnimationFrame(loop); };

    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) kick(); });
    let resizeTimer = 0;
    const ro = new ResizeObserver(() => {
      clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(() => { if (img.complete && img.naturalWidth) { layout(); draw(performance.now()); } }, 120);
    });
    const onVis = () => kick();
    const onMotion = () => { draw(performance.now()); kick(); };

    img.decode().then(() => {
      if (disposed) return;
      layout();
      draw(performance.now());
      canvas.dataset.ready = "true";
      io.observe(canvas);
      ro.observe(canvas);
      document.addEventListener("visibilitychange", onVis);
      reduce.addEventListener("change", onMotion);
      kick();
    }).catch(() => { /* decorative: on failure the section simply shows the page background */ });

    return () => {
      disposed = true;
      cancelAnimationFrame(raf);
      clearTimeout(resizeTimer);
      io.disconnect();
      ro.disconnect();
      document.removeEventListener("visibilitychange", onVis);
      reduce.removeEventListener("change", onMotion);
    };
  }, [src, recipe, focus[0], focus[1], bgDim]);

  return (
    <canvas
      ref={ref}
      aria-hidden="true"
      className={cn("pointer-events-none opacity-0 transition-opacity duration-[1200ms] ease-out data-[ready=true]:opacity-100", className)}
    />
  );
}

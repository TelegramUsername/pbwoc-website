"use client";

import { useEffect, useRef } from "react";

/** Twelve frames a second is plenty for pixel art, and a fifth of the work of sixty. */
const FRAME_MS = 1000 / 12;

type Props = {
  width: number;
  height: number;
  /** Paints the drawing as it is `seconds` in. */
  draw: (ctx: CanvasRenderingContext2D, seconds: number) => void;
  /** What the drawing shows, for people who cannot see it. */
  label: string;
  /** The moment shown to people who have asked for no motion. */
  stillAt?: number;
  /** Which element's width the drawing may fill. Defaults to the canvas's own wrapper. */
  space?: (wrapper: HTMLElement) => HTMLElement | null;
};

/**
 * A small canvas scaled up without blurring. It only animates while it is on screen and
 * the tab is visible, and time stands still in between, so it resumes where it left off.
 */
export default function PixelCanvas({ width, height, draw, label, stillAt = 0, space }: Props) {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const wrapper = wrapperRef.current;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    const room = wrapper && (space ? space(wrapper) : wrapper);
    if (!room || !canvas || !ctx) return;

    // Each square of the drawing must cover a whole number of screen pixels, or some
    // squares come out fatter than others. On a phone that still fills the width.
    const fit = () => {
      const density = window.devicePixelRatio || 1;
      const scale = Math.max(1, Math.floor((room.clientWidth * density) / width)) / density;
      canvas.style.width = `${width * scale}px`;
      canvas.style.height = `${height * scale}px`;
    };
    fit();
    const resize = new ResizeObserver(fit);
    resize.observe(room);

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      draw(ctx, stillAt);
      return () => resize.disconnect();
    }

    let raf = 0;
    let onScreen = true;
    let lastDraw = 0;
    let played = 0;
    let lastTick = performance.now();

    const tick = (now: number) => {
      played += Math.min(now - lastTick, 250);
      lastTick = now;
      if (now - lastDraw >= FRAME_MS) {
        lastDraw = now;
        draw(ctx, played / 1000);
      }
      raf = requestAnimationFrame(tick);
    };

    const start = () => {
      cancelAnimationFrame(raf);
      if (!onScreen || document.hidden) return;
      lastTick = performance.now();
      raf = requestAnimationFrame(tick);
    };

    const visibility = new IntersectionObserver(([entry]) => {
      onScreen = entry.isIntersecting;
      start();
    });
    visibility.observe(canvas);
    document.addEventListener("visibilitychange", start);
    draw(ctx, 0);
    start();

    return () => {
      cancelAnimationFrame(raf);
      resize.disconnect();
      visibility.disconnect();
      document.removeEventListener("visibilitychange", start);
    };
  }, [width, height, draw, stillAt, space]);

  return (
    <div ref={wrapperRef} className="pixel-frame">
      <canvas ref={canvasRef} width={width} height={height} role="img" aria-label={label} />
    </div>
  );
}

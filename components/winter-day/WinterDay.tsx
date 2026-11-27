"use client";

import { useEffect, useRef, useState } from "react";
import { drawScene, HEIGHT, WIDTH } from "./draw";
import { beatAt, BEATS } from "./script";

/** Twelve frames a second is plenty for pixel art, and a fifth of the work of sixty. */
const FRAME_MS = 1000 / 12;
/** The frame shown to people who have asked for no motion: the day's ending. */
const STILL_BEAT = BEATS.findIndex((beat) => beat.caption === "Merged.");

export default function WinterDay() {
  const figureRef = useRef<HTMLElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [beatIndex, setBeatIndex] = useState(0);

  useEffect(() => {
    // The card shrinks to fit the drawing, so the room available is its parent's width.
    const space = figureRef.current?.parentElement;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!space || !canvas || !ctx) return;

    // Each square of the drawing must cover a whole number of screen pixels, or some
    // squares come out fatter than others. On a phone that still fills the width.
    const fit = () => {
      const density = window.devicePixelRatio || 1;
      const scale = Math.max(1, Math.floor((space.clientWidth * density) / WIDTH)) / density;
      canvas.style.width = `${WIDTH * scale}px`;
      canvas.style.height = `${HEIGHT * scale}px`;
    };
    fit();
    const resize = new ResizeObserver(fit);
    resize.observe(space);

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const stillAt = BEATS.slice(0, STILL_BEAT).reduce((sum, beat) => sum + beat.seconds, 0) + 3;
      drawScene(ctx, stillAt);
      setBeatIndex(STILL_BEAT);
      return () => resize.disconnect();
    }

    let raf = 0;
    let onScreen = true;
    let lastDraw = 0;
    let lastBeat = -1;
    // Time only moves while the animation is being watched, so it resumes where it left off.
    let played = 0;
    let lastTick = performance.now();

    const tick = (now: number) => {
      played += Math.min(now - lastTick, 250);
      lastTick = now;
      if (now - lastDraw >= FRAME_MS) {
        lastDraw = now;
        const seconds = played / 1000;
        drawScene(ctx, seconds);
        const { index } = beatAt(seconds);
        if (index !== lastBeat) {
          lastBeat = index;
          setBeatIndex(index);
        }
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
    drawScene(ctx, 0);
    start();

    return () => {
      cancelAnimationFrame(raf);
      resize.disconnect();
      visibility.disconnect();
      document.removeEventListener("visibilitychange", start);
    };
  }, []);

  const beat = BEATS[beatIndex];

  return (
    <figure ref={figureRef} className="winter-day">
      <div className="winter-day-frame">
        <canvas
          ref={canvasRef}
          width={WIDTH}
          height={HEIGHT}
          role="img"
          aria-label="A pixel drawing of a contributor's winter day: wrapped in a blanket at a desk by a snowy window, they pick an old issue, write a fix, get review comments from a maintainer, and the pull request is merged at midnight."
        />
      </div>
      <figcaption className="winter-day-caption">
        <span>{beat.clock}</span>
        {beat.caption}
      </figcaption>
    </figure>
  );
}

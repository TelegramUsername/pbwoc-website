"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { type Ctx } from "./palette";
import PixelCanvas from "./PixelCanvas";
import { drawSnowWalk, HEIGHT } from "./snow-walk";

/**
 * A snowman walking through falling snow, in a strip as wide as the space it is given.
 * The drawing keeps the same size on screen and gets wider or narrower, so the snowman
 * is never stretched: the strip is measured, and drawn that many pixels across.
 */
export default function SnowWalk({ scale = 3 }: { scale?: number }) {
  const wrapper = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);

  useEffect(() => {
    const el = wrapper.current;
    if (!el) return;
    const measure = () => setWidth(Math.floor(el.clientWidth / scale));
    measure();
    const resize = new ResizeObserver(measure);
    resize.observe(el);
    return () => resize.disconnect();
  }, [scale]);

  const draw = useCallback(
    (ctx: Ctx, seconds: number) => drawSnowWalk(ctx, width, seconds),
    [width],
  );
  // The strip itself, not the canvas's own wrapper, is what the drawing may fill.
  const space = useCallback(() => wrapper.current, []);

  return (
    <div ref={wrapper} className="snow-walk" aria-hidden>
      {width > 20 && (
        <PixelCanvas
          width={width}
          height={HEIGHT}
          draw={draw}
          space={space}
          // Partway across, mid-step, for people who have asked for no motion.
          stillAt={6}
          label="A snowman in a green hat and scarf walking through falling snow."
        />
      )}
    </div>
  );
}

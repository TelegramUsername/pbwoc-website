import { C, px, scatter, type Ctx } from "./palette";

/** How tall the strip is, in drawing pixels. The snowman is 23 of them. */
export const HEIGHT = 34;

const TWIG = "#9a7650";
const SHADE = "#c9cec6";

/** Seconds spent walking, then standing to wave, before setting off again. */
const WALK = 11;
const WAVE = 2.6;
const SPEED = 9;

/** A row of the snowman's body: `width` pixels centred on `cx`, shaded on the side behind. */
function row(ctx: Ctx, cx: number, y: number, width: number) {
  px(ctx, cx - width / 2, y, width, 1, C.snow);
  px(ctx, cx - width / 2, y, 1, 1, SHADE);
}

/**
 * The snowman, facing right, with its boots on row `ground`. `step` is 0 or 1 as it walks,
 * which swaps the boots, bobs the body and swings the arms. `wave` is 0 while walking and
 * runs from 0 to 1 over a wave.
 */
function snowman(ctx: Ctx, cx: number, ground: number, step: number, wave: number, time: number) {
  const walking = wave === 0;
  const bob = walking ? step : 0;
  const foot = ground - 1;
  // Boots: one forward, one back, swapping each step.
  px(ctx, cx - 5 + (walking ? step * 3 : 1), foot, 3, 1, C.frame);
  px(ctx, cx + 1 - (walking ? step * 3 : -1), foot, 3, 1, C.frame);

  const base = foot - bob;
  [8, 10, 12, 12, 12, 12, 10, 8].forEach((width, i) => row(ctx, cx, base - 8 + i, width));
  // The upper two balls lean into each step, which is most of what makes it a walk.
  const lean = walking ? step : 0;
  [6, 8, 8, 8, 6].forEach((width, i) => row(ctx, cx + lean, base - 13 + i, width));
  [4, 6, 6, 6, 4].forEach((width, i) => row(ctx, cx + lean, base - 18 + i, width));

  const top = cx + lean;
  // Coal buttons, eyes, and a carrot pointing the way it is going.
  px(ctx, top, base - 11, 1, 1, C.ink);
  px(ctx, top, base - 9, 1, 1, C.ink);
  px(ctx, top, base - 16, 1, 1, C.ink);
  px(ctx, top + 2, base - 16, 1, 1, C.ink);
  px(ctx, top + 3, base - 15, 2, 1, C.warm);

  // A green hat and scarf. The scarf's tail streams out behind, and flaps.
  px(ctx, top - 4, base - 19, 8, 1, C.greenDark);
  px(ctx, top - 2, base - 22, 4, 3, C.green);
  px(ctx, top - 4, base - 13, 8, 1, C.green);
  const flap = Math.floor(time * 5) % 2;
  px(ctx, top - 6, base - 13 + flap, 2, 1, C.green);
  px(ctx, top - 7, base - 12 + flap, 1, 1, C.greenDark);

  // Twig arms. The back one swings; the front one swings too, or goes up to wave.
  const swing = walking ? step : 0;
  px(ctx, top - 5, base - 11, 1, 1, TWIG);
  px(ctx, top - 6, base - 11 + swing, 1, 1, TWIG);
  px(ctx, top - 7, base - 10 + swing, 1, 1, TWIG);
  if (walking) {
    px(ctx, top + 4, base - 11, 1, 1, TWIG);
    px(ctx, top + 5, base - 11 - swing, 1, 1, TWIG);
    px(ctx, top + 6, base - 12 - swing, 1, 1, TWIG);
  } else {
    const side = Math.floor(wave * 6) % 2;
    px(ctx, top + 4, base - 12, 1, 1, TWIG);
    px(ctx, top + 5, base - 13, 1, 1, TWIG);
    px(ctx, top + 5 + side, base - 14, 1, 1, TWIG);
    px(ctx, top + 5 + side * 2, base - 15, 1, 1, TWIG);
  }
}

/**
 * A snowman walking left to right through falling snow, along the bottom edge of a strip
 * `width` pixels wide. Every so often it stops, waves, and walks on. Once off the right
 * edge it comes back in from the left.
 */
export function drawSnowWalk(ctx: Ctx, width: number, time: number) {
  ctx.clearRect(0, 0, width, HEIGHT);

  // Snow behind the snowman: small and dim, so it reads as further away.
  const flakes = Math.round(width / 4);
  for (let i = 0; i < flakes; i++) {
    const near = i % 3 === 0;
    const fall = (near ? 9 : 5) + scatter(i) * 4;
    const y = (time * fall + scatter(i + 100) * HEIGHT) % (HEIGHT + 2);
    const x = scatter(i + 200) * width + Math.sin(time * 0.9 + i) * (near ? 2 : 1);
    px(ctx, x, y - 1, 1, 1, near ? C.snow : C.mist);
  }

  // The ground it walks on: a line of settled snow.
  px(ctx, 0, HEIGHT - 1, width, 1, C.snow);

  const cycle = WALK + WAVE;
  const into = time % cycle;
  const walked = Math.floor(time / cycle) * WALK + Math.min(into, WALK);
  const x = ((walked * SPEED) % (width + 30)) - 15;
  const wave = into > WALK ? (into - WALK) / WAVE : 0;
  snowman(ctx, Math.round(x), HEIGHT - 1, Math.floor(walked * 4) % 2, wave, time);
}

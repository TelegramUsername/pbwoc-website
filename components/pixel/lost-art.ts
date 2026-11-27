import { C, px, type Ctx } from "./palette";
import { chair, desk, heater, mug, room, windowView } from "./winter-day";

/** The same room as the hero, so it is drawn at the same size. */
export { HEIGHT, WIDTH } from "./winter-day";

/** Three-by-five digits for the laptop screen. */
const DIGITS: Record<string, string[]> = {
  "4": ["X.X", "X.X", "XXX", "..X", "..X"],
  "0": ["XXX", "X.X", "X.X", "X.X", "XXX"],
};

function screen404(ctx: Ctx, time: number) {
  px(ctx, 105, 43, 18, 17, C.screenBg);
  [..."404"].forEach((digit, i) => {
    DIGITS[digit].forEach((row, y) => {
      [...row].forEach((cell, x) => {
        if (cell === "X") px(ctx, 107 + i * 5 + x, 48 + y, 1, 1, C.green);
      });
    });
  });
  if (time % 1.2 < 0.6) px(ctx, 107, 55, 3, 1, C.mist);
}

/** The cat, pacing the window sill. `x` is its back foot, `facing` is 1 for right and -1 for left. */
function strollingCat(ctx: Ctx, time: number, x: number, facing: 1 | -1, walking: boolean) {
  // Standing on the sill, so it shows as a silhouette against the snow outside.
  const feet = 54;
  // Mirror around x, so one set of numbers draws both directions.
  const at = (dx: number, w: number) => (facing === 1 ? x + dx : x - dx - w + 1);
  const step = walking ? Math.floor(time * 6) % 2 : 0;

  px(ctx, at(0, 12), feet - 7, 12, 5, C.cat);
  px(ctx, at(1, 8), feet - 4, 8, 1, C.catShade);
  px(ctx, at(10, 5), feet - 10, 5, 5, C.cat);
  px(ctx, at(10, 1), feet - 11, 1, 1, C.cat);
  px(ctx, at(14, 1), feet - 11, 1, 1, C.cat);
  px(ctx, at(13, 1), feet - 8, 1, 1, C.green);
  // Tail up, with a curl at the end that sways.
  px(ctx, at(-1, 1), feet - 11, 1, 6, C.cat);
  px(ctx, at(-1 - Math.round(Math.sin(time * 3)), 1), feet - 12, 1, 1, C.cat);

  if (walking) {
    px(ctx, at(1 + step, 1), feet - 2, 1, 2, C.cat);
    px(ctx, at(4 - step, 1), feet - 2, 1, 2, C.cat);
    px(ctx, at(8 + step, 1), feet - 2, 1, 2, C.cat);
    px(ctx, at(11 - step, 1), feet - 2, 1, 2, C.cat);
  } else {
    // Sitting: haunches down, front legs straight.
    px(ctx, at(0, 5), feet - 3, 5, 3, C.cat);
    px(ctx, at(9, 1), feet - 2, 1, 2, C.cat);
    px(ctx, at(11, 1), feet - 2, 1, 2, C.cat);
  }
}

const WALK = 4;
const SIT = 1.6;

/**
 * The page that is not there: the contributor's room with nobody in it. The laptop says
 * 404 and the cat is pacing the window sill.
 */
export function drawLost(ctx: Ctx, time: number) {
  const dark = 0.35;
  room(ctx, 0);
  heater(ctx, time, 0);
  desk(ctx);
  chair(ctx);
  // The blanket, left over the back of the chair.
  px(ctx, 61, 49, 7, 20, C.blanket);
  px(ctx, 61, 49, 2, 20, C.blanketShade);
  px(ctx, 63, 69, 16, 5, C.blanket);
  px(ctx, 63, 73, 16, 1, C.blanketShade);
  mug(ctx, time, 132, 58, false);

  px(ctx, 0, 0, 144, 108, `rgba(5, 8, 14, ${dark * 0.62})`);
  windowView(ctx, time, "#4b4a6a", "#b08a8f", dark);
  heater(ctx, time, 1);
  screen404(ctx, time);

  // Along the sill, a sit and a look around, and back again.
  const lap = time % ((WALK + SIT) * 2);
  const left = 13;
  const right = 39;
  if (lap < WALK) strollingCat(ctx, time, left + ((right - left) * lap) / WALK, 1, true);
  else if (lap < WALK + SIT) strollingCat(ctx, time, right, 1, false);
  else if (lap < WALK * 2 + SIT) {
    const back = (lap - WALK - SIT) / WALK;
    strollingCat(ctx, time, right + 13 - (right - left) * back, -1, true);
  } else strollingCat(ctx, time, left + 13, -1, false);
}

import { C, px, type Ctx } from "./palette";
import type { Beat } from "./script";
import { desk, mug, person, room, screen } from "./winter-day";

/** Both portraits share one size, with the floor at the same height, so the cards line up. */
export const WIDTH = 84;
export const HEIGHT = 66;

/** Someone at work on a fix: the character from the hero, mid-afternoon. */
const AT_WORK: Beat = {
  seconds: 6,
  screen: "code",
  pose: "type",
  cold: false,
  heater: false,
  mug: true,
  light: { top: "#9fb4c2", bottom: "#d7e0e2", dark: 0 },
};

/** The contributor: a close view of the desk from the hero scene. */
export function drawContributor(ctx: Ctx, time: number) {
  ctx.save();
  ctx.translate(-58, -28);
  room(ctx, 0);
  desk(ctx);
  person(ctx, time, AT_WORK, 0);
  mug(ctx, time, 129, 58, true);
  screen(ctx, time, "code", (time % 6) / 6);
  ctx.restore();
}

const OUTCOMES = ["pass", "pass", "fail", "pass"] as const;
/** Seconds the maintainer spends on each pull request before deciding. */
const PER_REVIEW = 1.7;

/** The maintainer: headphones on, working down a list of pull requests one at a time. */
export function drawMaintainer(ctx: Ctx, time: number) {
  const loop = time % (PER_REVIEW * (OUTCOMES.length + 1.5));
  const reviewing = Math.floor(loop / PER_REVIEW);
  const deciding = loop % PER_REVIEW > PER_REVIEW - 0.25 && reviewing < OUTCOMES.length;

  // Room, with the published bar pinned to the wall.
  px(ctx, 0, 0, WIDTH, HEIGHT, C.wall);
  px(ctx, 0, 0, WIDTH, 4, C.wallShade);
  px(ctx, 0, 60, WIDTH, 6, C.floor);
  px(ctx, 0, 59, WIDTH, 1, C.baseboard);
  px(ctx, 3, 7, 13, 18, C.paper);
  px(ctx, 7, 5, 5, 3, C.mist);
  for (let row = 0; row < 4; row++) {
    px(ctx, 5, 10 + row * 4, 2, 2, C.greenDark);
    px(ctx, 8, 11 + row * 4, 6 - (row % 2) * 2, 1, C.mist);
  }

  // Chair, legs, and a pale hoodie.
  px(ctx, 14, 30, 2, 22, C.deskLeg);
  px(ctx, 14, 50, 19, 2, C.deskLeg);
  px(ctx, 15, 52, 2, 8, C.deskLeg);
  px(ctx, 30, 52, 2, 8, C.deskLeg);
  px(ctx, 23, 49, 16, 4, C.trousers);
  px(ctx, 36, 53, 4, 6, C.trousers);
  px(ctx, 36, 58, 7, 2, C.paper);
  px(ctx, 17, 29, 17, 21, C.slipper);
  px(ctx, 17, 29, 3, 21, C.mist);
  px(ctx, 24, 30, 1, 5, C.mist);
  px(ctx, 27, 30, 1, 5, C.mist);

  // Head, hair, glasses, and headphones in the one bright colour.
  px(ctx, 21, 17, 10, 10, C.skin);
  px(ctx, 21, 25, 10, 2, C.skinShade);
  px(ctx, 20, 14, 12, 4, C.ink);
  px(ctx, 20, 18, 2, 3, C.ink);
  px(ctx, 25, 20, 3, 3, C.paper);
  px(ctx, 29, 20, 3, 3, C.paper);
  const blink = time % 3.7 > 3.55;
  px(ctx, 26, 21, 1, blink ? 0 : 1, C.ink);
  px(ctx, 30, 21, 1, blink ? 0 : 1, C.ink);
  px(ctx, 29, 25, 2, 1, C.ink);
  px(ctx, 20, 13, 12, 1, C.green);
  px(ctx, 19, 17, 3, 6, C.green);

  // One hand on the mouse. It clicks as each decision is made.
  px(ctx, 32, 36, 4, 3, C.slipper);
  px(ctx, 35, 39, 11, 2, C.slipper);
  px(ctx, 46, 39 - (deciding ? 1 : 0), 2, 2, C.skin);
  px(ctx, 47, 40, 4, 2, C.mist);

  // Desk, a plant, and a monitor big enough to read a diff on.
  px(ctx, 38, 42, 46, 3, C.desk);
  px(ctx, 40, 45, 2, 15, C.deskLeg);
  px(ctx, 80, 45, 2, 15, C.deskLeg);
  px(ctx, 79, 38, 4, 4, C.deskLeg);
  px(ctx, 80, 34, 1, 4, C.greenDark);
  px(ctx, 78, 35, 2, 1, C.greenDark);
  px(ctx, 81, 33, 2, 1, C.greenDark);
  px(ctx, 62, 38, 4, 4, C.laptopDark);
  px(ctx, 57, 41, 14, 1, C.laptop);
  px(ctx, 48, 11, 30, 27, C.laptopDark);
  px(ctx, 50, 13, 26, 23, C.screenBg);
  px(ctx, 50, 13, 26, 3, "#18221a");
  px(ctx, 51, 14, 7, 1, C.green);

  // The queue. Rows above the cursor are decided, the row under it is being read.
  OUTCOMES.forEach((outcome, row) => {
    const y = 18 + row * 4;
    if (row === reviewing) px(ctx, 50, y - 1, 26, 4, "#18221a");
    px(ctx, 56, y + 1, 12 + ((row * 5) % 7), 1, C.mist);
    if (row < reviewing) {
      if (outcome === "pass") {
        px(ctx, 51, y + 1, 1, 1, C.green);
        px(ctx, 52, y + 2, 1, 1, C.green);
        px(ctx, 53, y + 1, 1, 1, C.green);
        px(ctx, 54, y, 1, 1, C.green);
      } else {
        for (let i = 0; i < 3; i++) {
          px(ctx, 51 + i, y + i, 1, 1, C.danger);
          px(ctx, 53 - i, y + i, 1, 1, C.danger);
        }
      }
    } else if (row === reviewing && time % 0.6 < 0.4) {
      px(ctx, 52, y + 1, 2, 1, C.warm);
    }
  });
}

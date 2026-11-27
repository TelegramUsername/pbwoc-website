import { beatAt, BEATS, type Beat, type Screen } from "./script";

/** The picture is drawn on a small grid and scaled up by whole numbers, so every square stays square. */
export const WIDTH = 144;
export const HEIGHT = 108;

const C = {
  wall: "#1c2019",
  wallShade: "#171a15",
  floor: "#10130f",
  baseboard: "#2a3027",
  frame: "#434b3f",
  sill: "#566050",
  snow: "#f1f3f0",
  hill: "#27302b",
  desk: "#4a5245",
  deskLeg: "#333a30",
  laptop: "#79826f",
  laptopDark: "#252a23",
  screenBg: "#0c120d",
  blanket: "#6d7868",
  blanketShade: "#57614f",
  skin: "#e3b58f",
  skinShade: "#c7986f",
  ink: "#0d0d0d",
  green: "#37ff00",
  greenDark: "#22a800",
  paper: "#f1f3f0",
  mist: "#9ba199",
  trousers: "#2b312a",
  heater: "#3d4439",
  warm: "#ff9a4d",
  slipper: "#c9cec6",
  cat: "#23281f",
  catShade: "#3a4136",
  rug: "#2c3a2a",
  rugStripe: "#3d5139",
  danger: "#ff6a55",
};

/** The PBWoC mark. The merged pull request ends the day by assembling it on the wall. */
const MARK = ["X.X.X", ".XXX.", "XXXXX", ".XXX.", "X.X.X"];
const MARK_CELLS = MARK.flatMap((row, y) =>
  [...row].flatMap((cell, x) => (cell === "X" ? [{ x, y }] : [])),
);

type Ctx = CanvasRenderingContext2D;

function px(ctx: Ctx, x: number, y: number, w: number, h: number, colour: string) {
  ctx.fillStyle = colour;
  ctx.fillRect(Math.round(x), Math.round(y), w, h);
}

const clamp = (v: number) => Math.min(1, Math.max(0, v));
const ease = (v: number) => 1 - (1 - clamp(v)) ** 3;

/** Blends two #rrggbb colours. Returns #rrggbb, so the result can be blended again. */
function mix(a: string, b: string, amount: number) {
  const pa = parseInt(a.slice(1), 16);
  const pb = parseInt(b.slice(1), 16);
  const channel = (shift: number) => {
    const from = (pa >> shift) & 255;
    const to = (pb >> shift) & 255;
    return Math.round(from + (to - from) * clamp(amount));
  };
  const value = (channel(16) << 16) | (channel(8) << 8) | channel(0);
  return `#${value.toString(16).padStart(6, "0")}`;
}

/** A cheap repeatable random number, so snow and stars sit in the same place every frame. */
const scatter = (n: number) => {
  const v = Math.sin(n * 127.1) * 43758.5453;
  return v - Math.floor(v);
};

function room(ctx: Ctx, daylight: number) {
  px(ctx, 0, 0, WIDTH, HEIGHT, C.wall);
  px(ctx, 0, 0, WIDTH, 6, C.wallShade);
  px(ctx, 0, 88, WIDTH, 20, C.floor);
  px(ctx, 0, 87, WIDTH, 1, C.baseboard);

  // A rug, and a calendar stuck on December.
  px(ctx, 56, 93, 86, 9, C.rug);
  px(ctx, 58, 95, 82, 1, C.rugStripe);
  px(ctx, 58, 99, 82, 1, C.rugStripe);
  px(ctx, 72, 14, 15, 14, C.paper);
  px(ctx, 72, 14, 15, 4, C.greenDark);
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 5; col++)
      px(ctx, 74 + col * 2 + (col > 2 ? 1 : 0), 20 + row * 2, 1, 1, C.mist);
  }
  px(ctx, 79, 12, 1, 2, C.mist);

  // While the sun is up, the window throws a patch of light across the floor.
  if (daylight > 0.05) {
    ctx.globalAlpha = daylight * 0.09;
    for (let row = 0; row < 12; row++) px(ctx, 14 + row * 2, 89 + row, 40, 1, C.paper);
    ctx.globalAlpha = 1;
  }
}

function windowView(ctx: Ctx, time: number, top: string, bottom: string, dark: number) {
  const x = 10;
  const y = 10;
  const w = 48;
  const h = 42;

  // Sky in four bands, hills, and the snow lying outside.
  for (let band = 0; band < 4; band++) {
    px(ctx, x, y + band * 8, w, 8, mix(top, bottom, band / 3));
  }
  px(ctx, x, y + 32, w, 10, mix(bottom, C.snow, 0.55 - dark * 0.3));
  for (let i = 0; i < 6; i++) {
    const tree = x + 3 + i * 8 + (i % 2) * 2;
    px(ctx, tree + 1, y + 24, 1, 2, C.hill);
    px(ctx, tree, y + 26, 3, 3, C.hill);
    px(ctx, tree - 1, y + 29, 5, 3, C.hill);
  }

  // Stars come out as it gets dark.
  if (dark > 0.5) {
    for (let i = 0; i < 9; i++) {
      const twinkle = Math.sin(time * 2 + i * 1.7) > -0.3;
      if (twinkle)
        px(ctx, x + 2 + scatter(i) * (w - 4), y + 1 + scatter(i + 40) * 14, 1, 1, C.mist);
    }
  }

  // Snow never stops.
  for (let i = 0; i < 22; i++) {
    const speed = 5 + scatter(i) * 6;
    const fall = (time * speed + scatter(i + 9) * h) % h;
    const drift = Math.sin(time * 0.8 + i) * 1.5;
    px(ctx, x + ((scatter(i + 20) * w + drift + w) % w), y + fall, 1, 1, C.snow);
  }

  // Frost in the corners, then the frame and the sill.
  for (const [fx, fy] of [
    [0, 0],
    [1, 0],
    [0, 1],
    [w - 1, 0],
    [w - 2, 0],
    [w - 1, 1],
    [0, h - 1],
    [1, h - 1],
    [w - 1, h - 1],
  ]) {
    px(ctx, x + fx, y + fy, 1, 1, C.snow);
  }
  px(ctx, x - 2, y - 2, w + 4, 2, C.frame);
  px(ctx, x - 2, y + h, w + 4, 2, C.frame);
  px(ctx, x - 2, y - 2, 2, h + 4, C.frame);
  px(ctx, x + w, y - 2, 2, h + 4, C.frame);
  px(ctx, x + w / 2 - 1, y, 2, h, C.frame);
  px(ctx, x, y + h / 2 - 1, w, 2, C.frame);
  px(ctx, x - 4, y + h + 2, w + 8, 2, C.sill);
}

function cat(ctx: Ctx, time: number) {
  const x = 38;
  const y = 48;
  px(ctx, x, y + 1, 11, 5, C.cat);
  px(ctx, x + 9, y - 1, 5, 5, C.cat);
  px(ctx, x + 9, y - 2, 1, 1, C.cat);
  px(ctx, x + 13, y - 2, 1, 1, C.cat);
  px(ctx, x + 2, y + 3, 6, 1, C.catShade);
  // Eyes shut, with the odd slow blink open.
  px(ctx, x + 10, y + 1, 1, 1, time % 9 > 8.6 ? C.green : C.catShade);
  px(ctx, x + 12, y + 1, 1, 1, time % 9 > 8.6 ? C.green : C.catShade);
  const flick = Math.sin(time * 1.3) > 0.6 ? -1 : 0;
  px(ctx, x - 3, y + 4 + flick, 4, 1, C.cat);
  px(ctx, x - 4, y + 3 + flick, 1, 1, C.cat);
}

function heater(ctx: Ctx, time: number, on: number) {
  const x = 14;
  const y = 68;
  px(ctx, x, y, 24, 18, C.heater);
  px(ctx, x + 2, y + 18, 2, 2, C.heater);
  px(ctx, x + 20, y + 18, 2, 2, C.heater);
  for (let bar = 0; bar < 4; bar++) {
    const glow =
      on > 0 ? mix(C.wallShade, C.warm, on * (0.8 + 0.2 * Math.sin(time * 6 + bar))) : C.wallShade;
    px(ctx, x + 3, y + 3 + bar * 4, 18, 2, glow);
  }
}

function desk(ctx: Ctx) {
  px(ctx, 88, 64, 52, 3, C.desk);
  px(ctx, 90, 67, 2, 21, C.deskLeg);
  px(ctx, 136, 67, 2, 21, C.deskLeg);
  px(ctx, 100, 62, 26, 2, C.laptop);
  px(ctx, 103, 41, 22, 21, C.laptopDark);
}

function mug(ctx: Ctx, time: number, x: number, y: number, steaming: boolean) {
  px(ctx, x, y, 5, 6, C.paper);
  px(ctx, x + 5, y + 1, 1, 3, C.paper);
  px(ctx, x + 1, y + 1, 3, 1, C.warm);
  if (steaming) {
    const wave = Math.round(Math.sin(time * 3));
    px(ctx, x + 1 + wave, y - 3, 1, 2, C.mist);
    px(ctx, x + 3 - wave, y - 6, 1, 2, C.mist);
  }
}

function screen(ctx: Ctx, time: number, what: Screen, progress: number) {
  const x = 105;
  const y = 43;
  const w = 18;
  const h = 17;
  const fill = (colour: string) => px(ctx, x, y, w, h, colour);
  const line = (row: number, length: number, colour = C.mist) =>
    px(ctx, x + 1, y + row, length, 1, colour);

  switch (what) {
    case "off":
      fill("#141a15");
      px(ctx, x + 8, y + 8, 2, 1, C.mist);
      break;
    case "issue":
      fill(C.screenBg);
      px(ctx, x + 1, y + 1, 6, 2, C.green);
      line(5, 15);
      line(8, 11);
      line(11, 13);
      line(14, 7);
      break;
    case "code": {
      fill(C.screenBg);
      const lengths = [9, 13, 6, 14, 10, 12, 5];
      const shown = Math.min(lengths.length, Math.floor(progress * lengths.length * 1.15) + 1);
      for (let i = 0; i < shown; i++) {
        px(
          ctx,
          x + 1 + (i % 3 === 1 ? 2 : 0),
          y + 1 + i * 2,
          lengths[i],
          1,
          i % 3 === 0 ? C.green : C.mist,
        );
      }
      if (time % 0.8 < 0.4)
        px(ctx, x + 2 + lengths[shown - 1], y + 1 + (shown - 1) * 2, 1, 1, C.paper);
      break;
    }
    case "fail":
      fill("#2a100d");
      for (let i = 0; i < 9; i++) {
        px(ctx, x + 5 + i, y + 4 + i, 1, 1, C.danger);
        px(ctx, x + 13 - i, y + 4 + i, 1, 1, C.danger);
        px(ctx, x + 6 + i, y + 4 + i, 1, 1, C.danger);
        px(ctx, x + 12 - i, y + 4 + i, 1, 1, C.danger);
      }
      break;
    case "pass":
      fill(C.screenBg);
      for (let i = 0; i < 4; i++) {
        if (progress * 5 < i + 0.5) break;
        px(ctx, x + 2, y + 3 + i * 3, 1, 1, C.green);
        px(ctx, x + 3, y + 4 + i * 3, 1, 1, C.green);
        px(ctx, x + 4, y + 3 + i * 3, 1, 1, C.green);
        px(ctx, x + 5, y + 2 + i * 3, 1, 1, C.green);
        px(ctx, x + 8, y + 3 + i * 3, 4 + ((i * 3) % 5), 1, C.mist);
      }
      break;
    case "pr":
      fill(C.screenBg);
      // Two branches joining, and a row of waiting dots.
      px(ctx, x + 4, y + 3, 2, 2, C.green);
      px(ctx, x + 4, y + 5, 1, 6, C.green);
      px(ctx, x + 4, y + 11, 2, 2, C.green);
      px(ctx, x + 11, y + 3, 2, 2, C.mist);
      px(ctx, x + 12, y + 5, 1, 3, C.mist);
      px(ctx, x + 6, y + 8, 7, 1, C.mist);
      for (let i = 0; i < 3; i++) {
        if (Math.floor(time * 2) % 4 > i) px(ctx, x + 9 + i * 2, y + 13, 1, 1, C.paper);
      }
      break;
    case "review":
      fill(C.screenBg);
      for (let i = 0; i < 3; i++) {
        if (progress * 4 < i + 0.4) break;
        px(ctx, x + 1, y + 2 + i * 5, 2, 2, C.warm);
        px(ctx, x + 4, y + 2 + i * 5, 12, 1, C.mist);
        px(ctx, x + 4, y + 4 + i * 5, 8, 1, C.mist);
      }
      break;
    case "merged":
      fill(C.green);
      px(ctx, x + 5, y + 9, 1, 1, C.ink);
      px(ctx, x + 6, y + 10, 1, 1, C.ink);
      px(ctx, x + 7, y + 11, 1, 1, C.ink);
      px(ctx, x + 8, y + 10, 1, 1, C.ink);
      px(ctx, x + 9, y + 9, 1, 1, C.ink);
      px(ctx, x + 10, y + 8, 1, 1, C.ink);
      px(ctx, x + 11, y + 7, 1, 1, C.ink);
      px(ctx, x + 12, y + 6, 1, 1, C.ink);
      break;
  }
}

function person(ctx: Ctx, time: number, beat: Beat, elapsed: number) {
  const shiver = beat.cold ? Math.round(Math.sin(time * 34)) : 0;
  const pose = beat.pose;
  // Sipping happens in the middle of its beat, not all the way through.
  const sipping =
    (pose === "sip" && elapsed > 1.2 && elapsed < 3.1) ||
    (pose === "rub" && elapsed > 2.4 && elapsed < 3.8);
  const asleep = pose === "sleep";
  const headX = 72 + shiver + (asleep ? 8 : 0);
  const headY = 39 + (pose === "slump" ? 2 : 0) + (asleep ? 13 : 0);
  const bodyX = 67 + shiver;

  // Chair.
  px(ctx, 63, 48, 2, 28, C.deskLeg);
  px(ctx, 63, 74, 20, 2, C.deskLeg);
  px(ctx, 64, 76, 2, 12, C.deskLeg);
  px(ctx, 80, 76, 2, 12, C.deskLeg);

  // Legs and slippers.
  px(ctx, 74, 73, 17, 4, C.trousers);
  px(ctx, 88, 77, 4, 9, C.trousers);
  px(ctx, 88, 86, 7, 2, C.slipper);

  // Wrapped in a blanket.
  px(ctx, bodyX, 51, 19, 23, C.blanket);
  px(ctx, bodyX, 51, 3, 23, C.blanketShade);
  px(ctx, bodyX + 3, 72, 16, 2, C.blanketShade);
  px(ctx, bodyX - 2, 60, 2, 12, C.blanket);

  // Head, scarf and a beanie in the one bright colour in the room.
  px(ctx, headX, headY, 10, 9, C.skin);
  px(ctx, headX, headY + 7, 10, 2, C.skinShade);
  const blink = time % 4.2 > 4.05 || asleep;
  px(ctx, headX + 7, headY + 3, 1, blink ? 1 : 2, C.ink);
  px(ctx, headX + 8, headY + 6, 2, 1, pose === "cheer" ? C.paper : C.ink);
  px(ctx, headX - 1, headY - 4, 12, 4, C.green);
  px(ctx, headX - 1, headY, 12, 1, C.greenDark);
  px(ctx, headX + 4, headY - 6, 2, 2, C.green);
  if (!asleep) {
    px(ctx, bodyX + 4, 48 + (pose === "slump" ? 2 : 0), 12, 3, C.paper);
    px(ctx, bodyX + 5, 51, 3, 6, C.paper);
  }

  // Arms.
  const hand = (x: number, y: number) => px(ctx, x, y, 2, 2, C.skin);
  if (pose === "cheer") {
    const up = Math.round(Math.sin(time * 9));
    px(ctx, bodyX - 2, 40 + up, 3, 13, C.blanket);
    px(ctx, bodyX + 18, 40 - up, 3, 13, C.blanket);
    hand(bodyX - 2, 38 + up);
    hand(bodyX + 19, 38 - up);
  } else if (sipping) {
    px(ctx, bodyX + 17, 52, 4, 3, C.blanket);
    px(ctx, bodyX + 18, 47, 3, 6, C.blanket);
    mug(ctx, time, headX + 10, headY + 3, false);
  } else if (pose === "rub") {
    const rub = Math.round(Math.sin(time * 16));
    px(ctx, bodyX + 16, 57, 6, 3, C.blanket);
    hand(bodyX + 21 + rub, 57);
    hand(bodyX + 22 - rub, 58);
  } else if (asleep) {
    px(ctx, bodyX + 16, 58, 14, 3, C.blanket);
    hand(bodyX + 30, 59);
  } else {
    const tap = pose === "type" ? Math.floor(time * 9) % 2 : 0;
    px(ctx, bodyX + 16, 56, 4, 3, C.blanket);
    px(ctx, bodyX + 19, 59, 13, 2, C.blanket);
    hand(bodyX + 32, 59 - tap);
    hand(bodyX + 35, 60 - (1 - tap) * (pose === "type" ? 1 : 0));
  }

  // You can see your breath until the heater is on.
  if (beat.cold && !sipping) {
    const puff = (time % 2.4) / 2.4;
    if (puff < 0.6) {
      px(ctx, headX + 12 + puff * 8, headY + 5 - puff * 4, 2, 1, C.mist);
      px(ctx, headX + 14 + puff * 10, headY + 3 - puff * 5, 1, 1, C.mist);
    }
  }

  if (asleep) {
    const rise = (time % 2) / 2;
    px(ctx, headX + 9 + rise * 3, headY - 9 - rise * 5, 3, 1, C.mist);
    px(ctx, headX + 10 + rise * 3, headY - 8 - rise * 5, 1, 1, C.mist);
    px(ctx, headX + 9 + rise * 3, headY - 7 - rise * 5, 3, 1, C.mist);
  }

  return { sipping };
}

/** The reviewer's reply, popping out of the laptop. */
function reviewBubble(ctx: Ctx, time: number, elapsed: number) {
  const pop = ease(elapsed / 0.35);
  if (pop <= 0) return;
  const y = 30 - pop * 4;
  px(ctx, 106, y, 17, 9, C.paper);
  px(ctx, 110, y + 9, 3, 2, C.paper);
  for (let i = 0; i < 3; i++) {
    if (Math.floor(time * 3) % 4 > i) px(ctx, 109 + i * 4, y + 4, 2, 2, C.ink);
  }
}

/** Thirteen green squares leave the laptop and settle on the wall as the mark. */
function mark(ctx: Ctx, amount: number, fade: number) {
  if (amount <= 0 || fade <= 0) return;
  ctx.globalAlpha = fade;
  MARK_CELLS.forEach((cell, i) => {
    const arrive = ease((amount * 1.6 - i * 0.045) / 1);
    const targetX = 101 + cell.x * 5;
    const targetY = 9 + cell.y * 5;
    const x = 113 + (targetX - 113) * arrive + Math.sin(i * 2.1) * 10 * (1 - arrive) * arrive * 2;
    const y = 50 + (targetY - 50) * arrive;
    if (arrive > 0) px(ctx, x, y, 4, 4, C.green);
  });
  ctx.globalAlpha = 1;
}

/** Paints the whole room as it is `time` seconds into the day. */
export function drawScene(ctx: Ctx, time: number) {
  const { index, beat, previous, elapsed, progress } = beatAt(time);

  // Light changes over the first second and a half of a beat, not in one jump.
  const turn = clamp(elapsed / 1.5);
  const top = mix(previous.light.top, beat.light.top, turn);
  const bottom = mix(previous.light.bottom, beat.light.bottom, turn);
  const dark = previous.light.dark + (beat.light.dark - previous.light.dark) * turn;
  const heat =
    previous.heater === beat.heater ? Number(beat.heater) : beat.heater ? turn : 1 - turn;

  room(ctx, 1 - clamp(dark / 0.45));
  heater(ctx, time, 0);
  desk(ctx);
  const { sipping } = person(ctx, time, beat, elapsed);
  if (beat.mug && !sipping) mug(ctx, time, 129, 58, true);

  // Night falls over everything that does not give off light.
  if (dark > 0) px(ctx, 0, 0, WIDTH, HEIGHT, `rgba(5, 8, 14, ${dark * 0.62})`);

  windowView(ctx, time, top, bottom, dark);
  cat(ctx, time);
  heater(ctx, time, heat);
  screen(ctx, time, beat.screen, progress);
  if (beat.screen === "review") reviewBubble(ctx, time, elapsed);

  // The laptop lights the face once the room is dark.
  if (dark > 0.3 && beat.pose !== "sleep") {
    px(ctx, 82, 41 + (beat.pose === "slump" ? 2 : 0), 1, 7, `rgba(55, 255, 0, ${dark * 0.5})`);
  }

  const merged = BEATS.findIndex((b) => b.screen === "merged");
  if (index === merged) mark(ctx, elapsed / 1.4, 1);
  // It stays up while they sleep, and is gone by morning.
  if (index > merged) mark(ctx, 1, clamp((beat.seconds - elapsed) / 1.2));
}

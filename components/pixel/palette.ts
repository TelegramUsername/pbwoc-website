/** Colours and small helpers shared by every pixel drawing on the site. */

export const C = {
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

export type Ctx = CanvasRenderingContext2D;

export function px(ctx: Ctx, x: number, y: number, w: number, h: number, colour: string) {
  ctx.fillStyle = colour;
  ctx.fillRect(Math.round(x), Math.round(y), w, h);
}

export const clamp = (v: number) => Math.min(1, Math.max(0, v));
export const ease = (v: number) => 1 - (1 - clamp(v)) ** 3;

/** Blends two #rrggbb colours. Returns #rrggbb, so the result can be blended again. */
export function mix(a: string, b: string, amount: number) {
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
export const scatter = (n: number) => {
  const v = Math.sin(n * 127.1) * 43758.5453;
  return v - Math.floor(v);
};

/**
 * The story the hero animation tells: one winter day of a contributor, from a cold
 * morning to a merged pull request. Each beat sets what the room looks like and the
 * line shown under the picture. Edit the day here; draw.ts only knows how to paint it.
 */

export type Screen = "off" | "issue" | "code" | "fail" | "pass" | "pr" | "review" | "merged";
export type Pose = "idle" | "type" | "sip" | "rub" | "slump" | "cheer" | "sleep";
/** Top and bottom colour of the sky outside, and how dark the room is (0 day, 1 night). */
export type Light = { top: string; bottom: string; dark: number };

export type Beat = {
  seconds: number;
  clock: string;
  caption: string;
  screen: Screen;
  pose: Pose;
  /** Shivering and visible breath. */
  cold: boolean;
  heater: boolean;
  mug: boolean;
  light: Light;
};

const DAWN: Light = { top: "#3a4658", bottom: "#8d8fa3", dark: 0.45 };
const DAY: Light = { top: "#9fb4c2", bottom: "#d7e0e2", dark: 0 };
const DUSK: Light = { top: "#4b4a6a", bottom: "#b08a8f", dark: 0.35 };
const NIGHT: Light = { top: "#0c1018", bottom: "#1a2230", dark: 0.7 };

export const BEATS: Beat[] = [
  {
    seconds: 4.5,
    clock: "07:40",
    caption: "Too cold to leave the blanket. Laptop open anyway.",
    screen: "off",
    pose: "idle",
    cold: true,
    heater: false,
    mug: false,
    light: DAWN,
  },
  {
    seconds: 4,
    clock: "08:10",
    caption: "Chai first.",
    screen: "off",
    pose: "sip",
    cold: true,
    heater: false,
    mug: true,
    light: DAWN,
  },
  {
    seconds: 5,
    clock: "09:30",
    caption: "Picks an issue that has been open since October.",
    screen: "issue",
    pose: "idle",
    cold: true,
    heater: false,
    mug: true,
    light: DAY,
  },
  {
    seconds: 6,
    clock: "11:00",
    caption: "Writes the fix.",
    screen: "code",
    pose: "type",
    cold: false,
    heater: false,
    mug: true,
    light: DAY,
  },
  {
    seconds: 4,
    clock: "13:20",
    caption: "Tests fail. Fingers are frozen.",
    screen: "fail",
    pose: "slump",
    cold: true,
    heater: false,
    mug: true,
    light: DAY,
  },
  {
    seconds: 4.5,
    clock: "13:25",
    caption: "Heater on. More chai.",
    screen: "fail",
    pose: "rub",
    cold: false,
    heater: true,
    mug: true,
    light: DAY,
  },
  {
    seconds: 5,
    clock: "16:40",
    caption: "Tests pass.",
    screen: "pass",
    pose: "type",
    cold: false,
    heater: true,
    mug: true,
    light: DUSK,
  },
  {
    seconds: 4,
    clock: "18:00",
    caption: "Opens the pull request.",
    screen: "pr",
    pose: "idle",
    cold: false,
    heater: true,
    mug: true,
    light: DUSK,
  },
  {
    seconds: 4.5,
    clock: "21:10",
    caption: "A maintainer replies with three comments.",
    screen: "review",
    pose: "slump",
    cold: false,
    heater: true,
    mug: true,
    light: NIGHT,
  },
  {
    seconds: 4.5,
    clock: "23:30",
    caption: "Fixes all three.",
    screen: "code",
    pose: "type",
    cold: false,
    heater: true,
    mug: true,
    light: NIGHT,
  },
  {
    seconds: 5,
    clock: "00:05",
    caption: "Merged.",
    screen: "merged",
    pose: "cheer",
    cold: false,
    heater: true,
    mug: true,
    light: NIGHT,
  },
  {
    seconds: 5,
    clock: "00:30",
    caption: "Asleep at the desk. Worth it.",
    screen: "merged",
    pose: "sleep",
    cold: false,
    heater: true,
    mug: true,
    light: NIGHT,
  },
];

export const LOOP_SECONDS = BEATS.reduce((sum, beat) => sum + beat.seconds, 0);

/** Which beat is playing at `time` seconds, the one before it, and how far in we are. */
export function beatAt(time: number) {
  let t = ((time % LOOP_SECONDS) + LOOP_SECONDS) % LOOP_SECONDS;
  for (let index = 0; index < BEATS.length; index++) {
    const beat = BEATS[index];
    if (t < beat.seconds) {
      const previous = BEATS[(index + BEATS.length - 1) % BEATS.length];
      return { index, beat, previous, elapsed: t, progress: t / beat.seconds };
    }
    t -= beat.seconds;
  }
  throw new Error("unreachable");
}

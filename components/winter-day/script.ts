/**
 * The story the hero animation tells: one winter day of a contributor, from a cold
 * morning to a merged pull request. Each beat sets what the room looks like. Edit the day here; draw.ts only knows how to paint it.
 */

export type Screen = "off" | "issue" | "code" | "fail" | "pass" | "pr" | "review" | "merged";
export type Pose = "idle" | "type" | "sip" | "rub" | "slump" | "cheer" | "sleep";
/** Top and bottom colour of the sky outside, and how dark the room is (0 day, 1 night). */
export type Light = { top: string; bottom: string; dark: number };

export type Beat = {
  seconds: number;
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
  // 07:40  Too cold to leave the blanket. Laptop open anyway.
  {
    seconds: 4.5,
    screen: "off",
    pose: "idle",
    cold: true,
    heater: false,
    mug: false,
    light: DAWN,
  },
  // 08:10  Chai first.
  {
    seconds: 4,
    screen: "off",
    pose: "sip",
    cold: true,
    heater: false,
    mug: true,
    light: DAWN,
  },
  // 09:30  Picks an issue that has been open since October.
  {
    seconds: 5,
    screen: "issue",
    pose: "idle",
    cold: true,
    heater: false,
    mug: true,
    light: DAY,
  },
  // 11:00  Writes the fix.
  {
    seconds: 6,
    screen: "code",
    pose: "type",
    cold: false,
    heater: false,
    mug: true,
    light: DAY,
  },
  // 13:20  Tests fail. Fingers are frozen.
  {
    seconds: 4,
    screen: "fail",
    pose: "slump",
    cold: true,
    heater: false,
    mug: true,
    light: DAY,
  },
  // 13:25  Heater on. More chai.
  {
    seconds: 4.5,
    screen: "fail",
    pose: "rub",
    cold: false,
    heater: true,
    mug: true,
    light: DAY,
  },
  // 16:40  Tests pass.
  {
    seconds: 5,
    screen: "pass",
    pose: "type",
    cold: false,
    heater: true,
    mug: true,
    light: DUSK,
  },
  // 18:00  Opens the pull request.
  {
    seconds: 4,
    screen: "pr",
    pose: "idle",
    cold: false,
    heater: true,
    mug: true,
    light: DUSK,
  },
  // 21:10  A maintainer replies with three comments.
  {
    seconds: 4.5,
    screen: "review",
    pose: "slump",
    cold: false,
    heater: true,
    mug: true,
    light: NIGHT,
  },
  // 23:30  Fixes all three.
  {
    seconds: 4.5,
    screen: "code",
    pose: "type",
    cold: false,
    heater: true,
    mug: true,
    light: NIGHT,
  },
  // 00:05  Merged.
  {
    seconds: 5,
    screen: "merged",
    pose: "cheer",
    cold: false,
    heater: true,
    mug: true,
    light: NIGHT,
  },
  // 00:30  Asleep at the desk. Worth it.
  {
    seconds: 5,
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

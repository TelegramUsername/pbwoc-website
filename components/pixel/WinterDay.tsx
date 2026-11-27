"use client";

import PixelCard from "./PixelCard";
import { BEATS } from "./script";
import { drawScene, HEIGHT, WIDTH } from "./winter-day";

/** People who have asked for no motion see the end of the day: the merge. */
const MERGED_AT =
  BEATS.slice(
    0,
    BEATS.findIndex((beat) => beat.screen === "merged"),
  ).reduce((sum, beat) => sum + beat.seconds, 0) + 3;

/** The hero animation: one winter day of a contributor. The story is in script.ts. */
export default function WinterDay() {
  return (
    <PixelCard
      width={WIDTH}
      height={HEIGHT}
      draw={drawScene}
      stillAt={MERGED_AT}
      label="A pixel drawing of a contributor's winter day: wrapped in a blanket at a desk by a snowy window, they pick an old issue, write a fix, get review comments from a maintainer, and the pull request is merged at midnight."
    />
  );
}

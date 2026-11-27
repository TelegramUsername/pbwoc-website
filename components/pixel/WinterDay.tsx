"use client";

import PixelCanvas from "./PixelCanvas";
import { BEATS } from "./script";
import { drawScene, HEIGHT, WIDTH } from "./winter-day";

/** People who have asked for no motion see the end of the day: the merge. */
const MERGED_AT =
  BEATS.slice(
    0,
    BEATS.findIndex((beat) => beat.screen === "merged"),
  ).reduce((sum, beat) => sum + beat.seconds, 0) + 3;

/** The card shrinks to fit the drawing, so the room available is the width of what holds the card. */
const besideTheHeadline = (wrapper: HTMLElement) =>
  wrapper.closest("figure")?.parentElement ?? null;

/** The hero animation: one winter day of a contributor. The story is in script.ts. */
export default function WinterDay() {
  return (
    <figure className="winter-day">
      <PixelCanvas
        width={WIDTH}
        height={HEIGHT}
        draw={drawScene}
        stillAt={MERGED_AT}
        space={besideTheHeadline}
        label="A pixel drawing of a contributor's winter day: wrapped in a blanket at a desk by a snowy window, they pick an old issue, write a fix, get review comments from a maintainer, and the pull request is merged at midnight."
      />
    </figure>
  );
}

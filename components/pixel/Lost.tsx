"use client";

import { drawLost, HEIGHT, WIDTH } from "./lost-art";
import PixelCard from "./PixelCard";

/** The 404 illustration: the room from the hero, empty, with the cat on the window sill. */
export default function Lost() {
  return (
    <PixelCard
      width={WIDTH}
      height={HEIGHT}
      draw={drawLost}
      stillAt={5}
      label="The contributor's room with nobody in it. The chair is empty, the laptop shows 404, and a cat is pacing the window sill."
    />
  );
}

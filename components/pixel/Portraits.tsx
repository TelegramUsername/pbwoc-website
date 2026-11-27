"use client";

import PixelCanvas from "./PixelCanvas";
import { drawContributor, drawMaintainer, HEIGHT, WIDTH } from "./portrait-art";

export function MaintainerPortrait() {
  return (
    <PixelCanvas
      width={WIDTH}
      height={HEIGHT}
      draw={drawMaintainer}
      stillAt={7.5}
      label="A maintainer in headphones at a large monitor, working down a list of pull requests and marking each one."
    />
  );
}

export function ContributorPortrait() {
  return (
    <PixelCanvas
      width={WIDTH}
      height={HEIGHT}
      draw={drawContributor}
      stillAt={4}
      label="A contributor in a green beanie, wrapped in a blanket, typing at a laptop with a steaming mug beside it."
    />
  );
}

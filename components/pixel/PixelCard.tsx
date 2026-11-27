"use client";

import PixelCanvas from "./PixelCanvas";

type Props = Omit<React.ComponentProps<typeof PixelCanvas>, "space">;

/** The card shrinks to fit the drawing, so the room available is the width of what holds the card. */
const besideTheText = (wrapper: HTMLElement) => wrapper.closest("figure")?.parentElement ?? null;

/** A drawing in the dark card with the green offset, as used in the hero. */
export default function PixelCard(props: Props) {
  return (
    <figure className="pixel-card">
      <PixelCanvas {...props} space={besideTheText} />
    </figure>
  );
}

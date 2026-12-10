"use client";

import { useState } from "react";

/**
 * A project's logo: the picture of the GitHub account its repository lives under. While
 * that loads, and for a project hosted somewhere else, it is a tile with the project's
 * first letter.
 */
export default function ProjectLogo({ name, src }: { name: string; src: string | null }) {
  const [failed, setFailed] = useState(false);
  const letter =
    name
      .replace(/^sample:\s*/i, "")
      .trim()[0]
      ?.toUpperCase() ?? "?";
  return (
    <span className="project-logo" aria-hidden>
      {letter}
      {src && !failed && (
        // A plain img: the picture is tiny, comes from GitHub, and needs no resizing by us.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={src}
          alt=""
          width={48}
          height={48}
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
        />
      )}
    </span>
  );
}

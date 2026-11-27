"use client";

import NextLink from "next/link";
import { usePathname } from "next/navigation";
import type { ComponentProps, MouseEvent } from "react";
import { startPageTransition } from "./PageTransition";

/**
 * A next/link that plays the page transition. Anything unusual falls back to an ordinary
 * navigation: a new tab, a modified click, a link to the current page, reduced motion.
 */
export default function Link({ href, onClick, ...rest }: ComponentProps<typeof NextLink>) {
  const pathname = usePathname();

  function handleClick(event: MouseEvent<HTMLAnchorElement>) {
    onClick?.(event);

    const url = typeof href === "string" ? href : null;
    const plainClick =
      event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;
    if (
      event.defaultPrevented ||
      !url?.startsWith("/") ||
      !plainClick ||
      rest.target === "_blank" ||
      url.split(/[?#]/)[0] === pathname ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return;
    }

    // If the transition is not mounted, let the click through as a normal navigation.
    if (startPageTransition(url)) event.preventDefault();
  }

  return <NextLink href={href} onClick={handleClick} {...rest} />;
}

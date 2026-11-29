"use client";

import NextLink from "next/link";
import { usePathname } from "next/navigation";
import { useBasePath } from "@/context/base-path-context";
import type { ComponentProps, MouseEvent } from "react";
import { startPageTransition } from "./PageTransition";

export default function Link({ href, onClick, ...rest }: ComponentProps<typeof NextLink>) {
  const pathname = usePathname();
  const basePath = useBasePath();

  const resolvedHref =
    typeof href === "string" && href.startsWith("/") ? `${basePath}${href}` : href;

  function handleClick(event: MouseEvent<HTMLAnchorElement>) {
    onClick?.(event);

    const url = typeof resolvedHref === "string" ? resolvedHref : null;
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

    if (startPageTransition(url)) event.preventDefault();
  }

  return <NextLink href={resolvedHref} onClick={handleClick} {...rest} />;
}

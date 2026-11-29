"use client";

import { usePathname } from "next/navigation";
import { useRouter } from "@/hooks/use-router";
import { useEffect, useRef, useState } from "react";
import { LogoMark } from "./Logo";

/**
 * idle    the curtain waits below the screen
 * cover   it rises over the current page
 * hold    fully covering, while the next page loads underneath
 * reveal  it carries on upwards and uncovers the new page
 */
type Phase = "idle" | "cover" | "hold" | "reveal";

/** The longest the curtain will stay closed waiting for a slow route. */
const MAX_HOLD_MS = 4000;

let begin: ((url: string) => boolean) | null = null;

/** Called by Link. Returns true if the transition has taken charge of this click. */
export function startPageTransition(url: string): boolean {
  return begin ? begin(url) : false;
}

export default function PageTransition() {
  const router = useRouter();
  const pathname = usePathname();
  const [phase, setPhase] = useState<Phase>("idle");
  const phaseRef = useRef<Phase>("idle");
  const target = useRef<string | null>(null);

  function go(next: Phase) {
    phaseRef.current = next;
    setPhase(next);
  }

  useEffect(() => {
    begin = (url) => {
      // Already running: swallow the click, so a double click cannot start a second
      // navigation underneath the first.
      if (phaseRef.current !== "idle") return true;
      target.current = url;
      go("cover");
      return true;
    };
    return () => {
      begin = null;
    };
  }, []);

  // The new route is on screen. Give it two frames to paint, then open.
  useEffect(() => {
    if (phaseRef.current !== "hold") return;
    const id = requestAnimationFrame(() => requestAnimationFrame(() => go("reveal")));
    return () => cancelAnimationFrame(id);
  }, [pathname]);

  // Never trap anyone behind the curtain.
  useEffect(() => {
    if (phase !== "hold") return;
    const id = setTimeout(() => go("reveal"), MAX_HOLD_MS);
    return () => clearTimeout(id);
  }, [phase]);

  function onTransitionEnd(event: React.TransitionEvent<HTMLDivElement>) {
    if (event.target !== event.currentTarget || event.propertyName !== "transform") return;
    if (phaseRef.current === "cover" && target.current) {
      go("hold");
      router.push(target.current);
      // Nothing to wait for if the route is somehow already showing.
      if (target.current.split(/[?#]/)[0] === window.location.pathname) go("reveal");
    } else if (phaseRef.current === "reveal") {
      target.current = null;
      go("idle");
    }
  }

  return (
    <div className="curtain" data-phase={phase} onTransitionEnd={onTransitionEnd} aria-hidden>
      <LogoMark height={84} />
    </div>
  );
}

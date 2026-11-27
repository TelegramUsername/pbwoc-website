"use client";

import { useCallback, useState } from "react";

type Props = {
  children: React.ReactNode;
  as?: "div" | "section";
  className?: string;
  id?: string;
};

/**
 * Marks itself `data-shown` the first time it scrolls into view. It does not animate
 * anything itself: children opt in with the `r-rise` and `r-wipe` classes.
 */
export default function Reveal({ children, as: Tag = "div", className, id }: Props) {
  const [shown, setShown] = useState(false);

  const observe = useCallback((node: HTMLElement | null) => {
    if (!node) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setShown(true);
      return;
    }
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setShown(true);
          observer.disconnect();
        }
      },
      { rootMargin: "0px 0px -12% 0px", threshold: 0.1 },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  return (
    <Tag
      ref={observe}
      id={id}
      className={className}
      data-reveal=""
      data-shown={shown ? "true" : undefined}
    >
      {children}
    </Tag>
  );
}

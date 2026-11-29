// hooks/use-router.ts
"use client";

import { useRouter as useNextRouter } from "next/navigation";
import { useBasePath } from "@/context/base-path-context";

export function useRouter() {
  const router = useNextRouter();
  const basePath = useBasePath();

  return {
    ...router,
    push: (href: string) => router.push(href.startsWith("/") ? `${basePath}${href}` : href),
    replace: (href: string) => router.replace(href.startsWith("/") ? `${basePath}${href}` : href),
    prefetch: (href: string) => router.prefetch(href.startsWith("/") ? `${basePath}${href}` : href),
  };
}

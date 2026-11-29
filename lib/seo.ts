import type { Metadata } from "next";
import { pageAt } from "@/content/pages";
import { SITE_NAME } from "@/content/site";

/**
 * What every page's link preview has in common. A page's own openGraph replaces the
 * layout's instead of adding to it, share image included, so both spread this in. The
 * image is app/opengraph-image.png and the words are those in app/opengraph-image.alt.txt.
 */
export const OPEN_GRAPH = {
  type: "website",
  siteName: SITE_NAME,
  images: [
    {
      url: "/opengraph-image.png",
      width: 1200,
      height: 630,
      alt: "PBWoC: Forget contributions that mean nothing beyond a green square on GitHub.",
    },
  ],
};

/** Title, description, canonical address and link preview for a public page. */
export function pageMeta(path: string): Metadata {
  const page = pageAt(path);
  return {
    // The home page's title already carries the site name, so it skips the layout's suffix.
    title: path === "/" ? { absolute: page.title } : page.title,
    description: page.description,
    alternates: { canonical: path },
    openGraph: { ...OPEN_GRAPH, url: path, title: page.title, description: page.description },
  };
}

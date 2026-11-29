import type { MetadataRoute } from "next";
import { PAGES, urlOf } from "@/content/pages";

export default function sitemap(): MetadataRoute.Sitemap {
  return PAGES.map((page) => ({ url: urlOf(page.path) }));
}

import type { MetadataRoute } from "next";
import { BASE_PATH, SITE_URL } from "@/content/site";

/**
 * Everyone may read the public pages, AI crawlers included. /admin is left out on purpose:
 * it is kept out of indexes by a noindex tag and header, which a crawler can only see if
 * it is allowed to fetch the page.
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: `${BASE_PATH}/api/` },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}

import { pageAt, urlOf } from "@/content/pages";
import {
  CONTACT_EMAIL,
  EDITION,
  ORG_NAME,
  ORG_URL,
  SITE_NAME,
  SITE_SHORT_NAME,
  SITE_URL,
} from "@/content/site";
import { STAGES } from "@/content/timeline";

/**
 * The schema.org descriptions of the site, for search engines and AI assistants. Like the
 * page descriptions, they only repeat what the pages say, and the dates are the ones in
 * content/timeline.ts.
 */

const ORG_ID = `${ORG_URL}/#organization`;
const SITE_ID = `${SITE_URL}/#website`;
const PROGRAM_ID = `${SITE_URL}/#program`;

const online = {
  eventAttendanceMode: "https://schema.org/OnlineEventAttendanceMode",
  eventStatus: "https://schema.org/EventScheduled",
  location: { "@type": "VirtualLocation", url: SITE_URL },
};

/** Who runs it, the site, and the program with each of its stages. Goes on the home page. */
export function programGraph() {
  const { description } = pageAt("/");
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        "@id": ORG_ID,
        name: ORG_NAME,
        url: ORG_URL,
        email: CONTACT_EMAIL,
        description: "A student open source community based in Bangalore.",
        address: { "@type": "PostalAddress", addressLocality: "Bangalore", addressCountry: "IN" },
        award: "Student Community of the Year, FOSS United IndiaFOSS 2026 awards",
      },
      {
        "@type": "WebSite",
        "@id": SITE_ID,
        name: SITE_NAME,
        alternateName: SITE_SHORT_NAME,
        url: SITE_URL,
        description,
        inLanguage: "en",
        publisher: { "@id": ORG_ID },
      },
      {
        "@type": "Event",
        "@id": PROGRAM_ID,
        name: EDITION,
        alternateName: SITE_SHORT_NAME,
        description,
        url: SITE_URL,
        image: `${SITE_URL}/opengraph-image.png`,
        startDate: STAGES[0].start,
        endDate: STAGES[STAGES.length - 1].end,
        ...online,
        organizer: { "@id": ORG_ID },
        subEvent: STAGES.map((stage) => ({
          "@type": "Event",
          name: stage.title,
          description: stage.body,
          startDate: stage.start,
          endDate: stage.end,
          ...online,
          organizer: { "@id": ORG_ID },
          superEvent: { "@id": PROGRAM_ID },
        })),
      },
    ],
  };
}

/** The trail from the home page down to this page. */
export function breadcrumbs(path: string) {
  const trail = [pageAt(path)];
  while (trail[0].path !== "/") trail.unshift(pageAt(trail[0].parent ?? "/"));
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: trail.map((page, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: page.name,
      item: urlOf(page.path),
    })),
  };
}

export function faqPage(questions: { q: string; a: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: questions.map(({ q, a }) => ({
      "@type": "Question",
      name: q,
      acceptedAnswer: { "@type": "Answer", text: a },
    })),
  };
}

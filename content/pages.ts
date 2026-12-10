import { EDITION, SITE_NAME, SITE_SHORT_NAME, SITE_URL } from "./site";
import { dayOf } from "./timeline";

/**
 * Every public page: its address and what search results, link previews and llms.txt say
 * about it. The page metadata, the sitemap and the breadcrumbs all read from here.
 *
 * Titles and descriptions may only repeat what the pages themselves say. Dates are taken
 * from content/timeline.ts so they cannot drift.
 */
export type Page = {
  path: string;
  /** Short name, used in breadcrumbs and lists of pages. */
  name: string;
  /** The page's own part of the browser title. The layout adds the site name. */
  title: string;
  description: string;
  /** The page this one sits under, when that is not the home page. */
  parent?: string;
};

export const PAGES: Page[] = [
  {
    path: "/",
    name: "Home",
    title: `${EDITION} (${SITE_SHORT_NAME})`,
    description: `${SITE_NAME} (${SITE_SHORT_NAME}) is a global, online open source program run by Point Blank. Maintainers choose who they mentor. No leaderboard, no points.`,
  },
  {
    path: "/maintainers",
    name: "For maintainers",
    title: "For open source maintainers",
    description: `What ${SITE_SHORT_NAME} offers open source maintainers, how the program works and what we ask of you. You choose who you mentor. Registration for this edition closed on ${dayOf("closes")}.`,
  },
  {
    path: "/contributors",
    name: "For contributors",
    title: "For contributors",
    description: `Who can take part in ${SITE_SHORT_NAME} as a contributor, how to get in during the contribution window that ends on ${dayOf("contributions", "end")}, and what you get.`,
  },
  {
    path: "/rules",
    name: "Rules and code of conduct",
    title: "Rules and code of conduct",
    description: `The code of conduct and the rules for contributors and maintainers taking part in ${SITE_NAME}, and what happens if someone breaks them.`,
  },
  {
    path: "/register",
    name: "Register",
    title: "Register to take part",
    description: `Take part in ${EDITION} as a maintainer or as a contributor. Maintainer registration closed on ${dayOf("closes")}.`,
  },
  {
    path: "/apply",
    name: "Register a project",
    title: "Register your open source project",
    description: `Maintainer registration for ${SITE_NAME}. A person reads every registration and replies to it. Registration closed on ${dayOf("closes")}.`,
    parent: "/register",
  },
  {
    path: "/contribute",
    name: "Contribute",
    title: "Contributor registration",
    description: `Contributor registration for ${SITE_SHORT_NAME} is not open yet. Selected projects are announced on ${dayOf("announced")}. Leave your email and we will tell you the day it opens.`,
    parent: "/register",
  },
  {
    path: "/sponsor",
    name: "Get featured",
    title: "Sponsor and get featured",
    description: `Support ${SITE_NAME}. Contributions go towards prizes and gifts for participants, and sponsors are featured on the site.`,
  },
  {
    path: "/contact",
    name: "Contact",
    title: "Contact the organising team",
    description: `Write to the ${SITE_NAME} organising team about registering a project, supporting the program or anything else. A person reads every message.`,
  },
  {
    path: "/help",
    name: "Help",
    title: "Help and common questions",
    description: `Short answers about ${SITE_SHORT_NAME}: whether you need an account, when contributor applications open, whether there is a leaderboard, and what happens if a project is turned down.`,
  },
  {
    path: "/terms",
    name: "Terms",
    title: "Terms and what the forms collect",
    description: `What the ${SITE_NAME} site collects through its forms and what it is used for. Program terms and a privacy policy will be published here later.`,
  },
];

export function pageAt(path: string): Page {
  const page = PAGES.find((item) => item.path === path);
  if (!page) throw new Error(`No page at ${path}`);
  return page;
}

/** The full address of a page on the live site. */
export const urlOf = (path: string) => (path === "/" ? SITE_URL : SITE_URL + path);

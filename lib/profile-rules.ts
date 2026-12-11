/** What both the browser and the server need to know about a profile. Nothing here touches the database. */

import { isCountry } from "@/lib/countries";

/** The kinds of work a contributor can say they want to do, with examples to recognise them by. */
export const DOMAINS = [
  { id: "web", label: "Web development", examples: "React, Next.js, Node.js, Django" },
  { id: "android", label: "Android and mobile", examples: "Kotlin, Jetpack Compose, Flutter" },
  { id: "systems", label: "Systems", examples: "C, C++, Rust, Linux, compilers" },
  { id: "ml", label: "Machine learning", examples: "Python, PyTorch, data pipelines" },
  { id: "devops", label: "DevOps and cloud", examples: "Docker, Kubernetes, CI" },
  { id: "security", label: "Security", examples: "CTFs, reverse engineering, tooling" },
] as const;

/** A preferred domain is one of the ids above or something the person typed themselves. */
export const MAX_DOMAINS = 4;
export const CUSTOM_DOMAIN_MAX = 40;

export const ABOUT_MAX = 600;
export const WHY_MAX = 600;
/** Enough to say something. A profile of one word tells a maintainer nothing. */
export const ANSWER_MIN = 30;

/** A domain as people read it: the listed name, or their own words. */
export const domainLabel = (domain: string) =>
  DOMAINS.find((item) => item.id === domain)?.label ?? domain;

/** What a profile has to hold before it counts as set up. Maintainers are asked for less. */
export type ProfileKind = "contributor" | "maintainer";

export type ProfileAnswers = {
  name: string;
  country: string;
  about: string;
  whyOpenSource: string;
  domains: string[];
};

/**
 * The first thing missing from a set of answers, in words for the person, or null. `only`
 * narrows the check to some fields, which is how one step of the setup is checked alone.
 */
export function missingFrom(
  kind: ProfileKind,
  answers: ProfileAnswers,
  has: { github: boolean; resume: boolean },
  only?: string[],
): { field: string; message: string } | null {
  const contributor = kind === "contributor";
  const short = (text: string) => text.trim().length < ANSWER_MIN;
  const checks: [field: string, missing: boolean, message: string][] = [
    ["name", answers.name.trim().length < 2, "Add your name."],
    ["country", !isCountry(answers.country), "Pick your country from the list."],
    [
      "about",
      contributor && short(answers.about),
      `Tell us a little more about yourself, at least ${ANSWER_MIN} characters.`,
    ],
    [
      "whyOpenSource",
      contributor && short(answers.whyOpenSource),
      `Say a little more, at least ${ANSWER_MIN} characters.`,
    ],
    ["domains", contributor && answers.domains.length === 0, "Pick at least one."],
    ["github", !has.github, "Connect your GitHub account."],
    ["resume", contributor && !has.resume, "Upload your résumé."],
  ];
  const found = checks.find(([field, missing]) => missing && (!only || only.includes(field)));
  return found ? { field: found[0], message: found[2] } : null;
}

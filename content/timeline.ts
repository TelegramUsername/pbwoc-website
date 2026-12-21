/**
 * The program's dates. This is the only place they are written down: the timeline on the
 * home page reads from here, including working out which stage is happening today.
 *
 * The rows are the ones in the Notion page "Website Content / 1. Home", in the same words. `start` and `end`
 * are in Indian time. `when` is what people read, so the two must agree.
 */

export type Audience = "maintainers" | "contributors";

export type Stage = {
  id: string;
  title: string;
  when: string;
  start: string;
  end: string;
  who: Audience[];
  body: string;
};

export const STAGES: Stage[] = [
  {
    id: "opens",
    title: "Maintainer registration opens",
    when: "30 Nov",
    start: "2026-11-30T00:00:00+05:30",
    end: "2026-11-30T23:59:59+05:30",
    who: ["maintainers"],
    body: "Maintainer registration opens.",
  },
  {
    id: "closes",
    title: "Maintainer registration closes",
    when: "11 Dec",
    // Extended by a day. This one is in UTC: it ends at 5:29 am on the 12th in India.
    start: "2026-12-11T00:00:00Z",
    end: "2026-12-11T23:59:59Z",
    who: ["maintainers"],
    body: "Maintainer registration closes.",
  },
  {
    id: "announced",
    title: "Selected projects are announced",
    when: "14 Dec",
    start: "2026-12-14T00:00:00+05:30",
    end: "2026-12-14T11:59:59+05:30",
    who: ["maintainers", "contributors"],
    body: "Selected projects are announced.",
  },
  {
    id: "contributions",
    title: "Contribution window",
    // Extended by two weeks on 21 December: the last week of December is a holiday week.
    when: "14 Dec–14 Jan",
    start: "2026-12-14T12:00:00+05:30",
    end: "2027-01-14T23:59:59+05:30",
    who: ["contributors"],
    body: "Explore projects, make contributions and tell maintainers why you want to work with them.",
  },
  {
    id: "selection",
    title: "Maintainers choose their contributors",
    when: "15–21 Jan",
    start: "2027-01-15T00:00:00+05:30",
    end: "2027-01-21T23:59:59+05:30",
    who: ["maintainers", "contributors"],
    body: "Maintainers choose their contributors.",
  },
  {
    id: "selected",
    title: "Selected contributors are announced",
    when: "23 Jan",
    start: "2027-01-23T00:00:00+05:30",
    end: "2027-01-23T11:59:59+05:30",
    who: ["maintainers", "contributors"],
    body: "Selected contributors are announced.",
  },
  {
    id: "coding",
    title: "Coding period",
    when: "23 Jan–24 Feb",
    start: "2027-01-23T12:00:00+05:30",
    end: "2027-02-24T23:59:59+05:30",
    who: ["maintainers", "contributors"],
    body: "The coding period.",
  },
  {
    id: "nominations",
    title: "Maintainers nominate their best contributors",
    when: "8–14 Mar",
    start: "2027-03-08T00:00:00+05:30",
    end: "2027-03-14T23:59:59+05:30",
    who: ["maintainers", "contributors"],
    body: "Maintainers nominate their best contributors. We publish the final report.",
  },
];

const FULL_DAY = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "Asia/Kolkata",
});

/** How the registration deadline is written wherever it is given to the minute. */
export const REGISTRATION_CLOSES = "11 December, 11:59 pm UTC";

/** A stage's first or last day written out with its year, as in "10 December 2026". */
export function dayOf(id: string, edge: "start" | "end" = "start"): string {
  const stage = STAGES.find((item) => item.id === id);
  if (!stage) throw new Error(`No stage called ${id}`);
  return FULL_DAY.format(new Date(stage[edge]));
}

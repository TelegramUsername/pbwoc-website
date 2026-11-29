/**
 * The program's dates. This is the only place they are written down: the timeline on the
 * home page reads from here, including working out which stage is happening today.
 *
 * The rows are the ones in the team's Notion timeline, in the same words. `start` and `end`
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
    body: "Maintainers can register a project or an organisation from today.",
  },
  {
    id: "closes",
    title: "Maintainer registration closes",
    when: "10 Dec",
    start: "2026-12-10T00:00:00+05:30",
    end: "2026-12-10T23:59:59+05:30",
    who: ["maintainers"],
    body: "The last day to register a project or an organisation.",
  },
  {
    id: "announced",
    title: "Selected projects and organisations announced",
    when: "16 Dec",
    start: "2026-12-16T00:00:00+05:30",
    end: "2026-12-16T11:59:59+05:30",
    who: ["maintainers", "contributors"],
    body: "The projects and organisations taking part are announced.",
  },
  {
    id: "contributions",
    title: "Contribution window",
    when: "16–31 Dec",
    start: "2026-12-16T12:00:00+05:30",
    end: "2026-12-31T23:59:59+05:30",
    who: ["contributors"],
    body: "Explore projects, make contributions and tell maintainers why you want to work with them.",
  },
  {
    id: "selection",
    title: "Maintainers choose their contributors",
    when: "1–7 Jan",
    start: "2027-01-01T00:00:00+05:30",
    end: "2027-01-07T23:59:59+05:30",
    who: ["maintainers", "contributors"],
    body: "Maintainers go through the contributions and pick the people they want to mentor.",
  },
  {
    id: "selected",
    title: "Selected contributors announced",
    when: "10 Jan",
    start: "2027-01-10T00:00:00+05:30",
    end: "2027-01-10T11:59:59+05:30",
    who: ["maintainers", "contributors"],
    body: "The contributors each maintainer has chosen are announced.",
  },
  {
    id: "coding",
    title: "Coding period",
    when: "10 Jan–10 Feb",
    start: "2027-01-10T12:00:00+05:30",
    end: "2027-02-10T23:59:59+05:30",
    who: ["maintainers", "contributors"],
    body: "Contributors work on their project with its maintainer.",
  },
  {
    id: "nominations",
    title: "Maintainers nominate their best contributors, final report published",
    when: "End of Feb",
    start: "2027-02-22T00:00:00+05:30",
    end: "2027-02-28T23:59:59+05:30",
    who: ["maintainers", "contributors"],
    body: "Maintainers nominate the contributors who made the biggest difference, and we publish the final report.",
  },
];

const FULL_DAY = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "Asia/Kolkata",
});

/** A stage's first or last day written out with its year, as in "10 December 2026". */
export function dayOf(id: string, edge: "start" | "end" = "start"): string {
  const stage = STAGES.find((item) => item.id === id);
  if (!stage) throw new Error(`No stage called ${id}`);
  return FULL_DAY.format(new Date(stage[edge]));
}

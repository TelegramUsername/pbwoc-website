/**
 * The program's dates. This is the only place they are written down: the timeline on the
 * home page reads from here, including working out which stage is happening today.
 *
 * `start` and `end` are in Indian time. `when` is what people read, so the two must agree.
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
    id: "registration",
    title: "Maintainer registration",
    when: "30 Nov to 10 Dec",
    start: "2026-11-30T00:00:00+05:30",
    end: "2026-12-10T23:59:59+05:30",
    who: ["maintainers"],
    body: "Maintainers register a project or an organisation. Registration opens on 30 November and closes on 10 December.",
  },
  {
    id: "announced",
    title: "Projects announced",
    when: "16 Dec",
    start: "2026-12-16T00:00:00+05:30",
    end: "2026-12-16T12:00:00+05:30",
    who: ["maintainers", "contributors"],
    body: "Selected projects and organisations are announced.",
  },
  {
    id: "contributions",
    title: "Contribution window",
    when: "16 to 31 Dec",
    start: "2026-12-16T12:00:00+05:30",
    end: "2026-12-31T23:59:59+05:30",
    who: ["contributors"],
    body: "Explore projects, make contributions and tell maintainers why you want to work with them.",
  },
  {
    id: "selection",
    title: "Maintainers choose",
    when: "1 to 7 Jan",
    start: "2027-01-01T00:00:00+05:30",
    end: "2027-01-07T23:59:59+05:30",
    who: ["maintainers", "contributors"],
    body: "Maintainers choose their contributors. Selected contributors are announced on 10 January.",
  },
  {
    id: "coding",
    title: "Coding period",
    when: "10 Jan to 10 Feb",
    start: "2027-01-10T00:00:00+05:30",
    end: "2027-02-10T23:59:59+05:30",
    who: ["maintainers", "contributors"],
    body: "Contributors work on their project with its maintainer.",
  },
  {
    id: "nominations",
    title: "Nominations and report",
    when: "End of Feb",
    start: "2027-02-22T00:00:00+05:30",
    end: "2027-02-28T23:59:59+05:30",
    who: ["maintainers", "contributors"],
    body: "Maintainers nominate their best contributors. We publish the final report.",
  },
];

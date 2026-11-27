/**
 * The program's dates. This is the only place they are written down: the timeline on the
 * How it works page reads from here, including working out which stage is happening today.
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
    title: "Project registration",
    when: "30 November to 15 December",
    start: "2026-11-30T00:00:00+05:30",
    end: "2026-12-15T23:59:59+05:30",
    who: ["maintainers"],
    body: "Maintainers register their projects. A person reads every one and checks it against the bar, and every one gets a reply.",
  },
  {
    id: "list",
    title: "Project list published",
    when: "16 December",
    start: "2026-12-16T00:00:00+05:30",
    end: "2026-12-16T12:00:00+05:30",
    who: ["maintainers", "contributors"],
    body: "The accepted projects go up together, once. Nothing is added afterwards, so you can read the whole list before choosing.",
  },
  {
    id: "contributions",
    title: "Contribution window",
    when: "16 to 31 December",
    start: "2026-12-16T12:00:00+05:30",
    end: "2026-12-31T23:59:59+05:30",
    who: ["contributors"],
    body: "Contributors pick a project, make real contributions to it, and write a short reason for wanting to work on it. Not a long proposal.",
  },
  {
    id: "selection",
    title: "Maintainers choose",
    when: "First week of January",
    start: "2027-01-01T00:00:00+05:30",
    end: "2027-01-10T23:59:59+05:30",
    who: ["maintainers", "contributors"],
    body: "Each maintainer picks contributors from the people who turned up and did the work. Then the final list of contributors is published.",
  },
  {
    id: "coding",
    title: "Coding period",
    when: "Mid January onwards",
    start: "2027-01-11T00:00:00+05:30",
    end: "2027-03-10T23:59:59+05:30",
    who: ["maintainers", "contributors"],
    body: "One to two months. Contributors work on their project with its maintainers. At the end, work is judged on what was done, with written feedback, and not on a count of pull requests.",
  },
];

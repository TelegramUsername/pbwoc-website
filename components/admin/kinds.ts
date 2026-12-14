import type { Entry, Kind } from "@/lib/statuses";
import { repoSlug } from "./format";

type KindView = {
  tab: string;
  noun: string;
  /** Heading of the first table column. */
  heading: string;
  title: (entry: Entry) => string;
  /** The small line under the title in the table. */
  detail: (entry: Entry) => string;
  /** Fields shown in the drawer, in this order. */
  fields: string[];
  notesLabel: string;
  notesHint?: string;
  /** Whether applicants of this kind are told the outcome by email from the panel. */
  decisionEmail?: boolean;
  /** Whether entries from the same email address are shown together in the table. */
  groupByPerson?: boolean;
};

const bare = (url = "") => url.replace(/^https?:\/\//, "");

/** Everything the dashboard needs to know about a kind of entry, in one place. */
export const KIND_VIEW: Record<Kind, KindView> = {
  mentor: {
    tab: "Projects",
    noun: "projects",
    heading: "Project",
    title: (e) => e.fields.projectName || "Untitled project",
    detail: (e) => repoSlug(e.fields.repoUrl),
    fields: [
      "repoUrl",
      "projectUrl",
      "name",
      "email",
      "secondaryEmail",
      "coMaintainers",
      "linkedin",
      "maintainers",
      "description",
      "expectations",
    ],
    notesLabel: "Internal notes",
    notesHint: "For the organisers only. Never sent to the applicant.",
    decisionEmail: true,
    groupByPerson: true,
  },
  sponsor: {
    tab: "Get featured",
    noun: "sponsors",
    heading: "Organisation",
    title: (e) => e.fields.organisation || "Unnamed organisation",
    detail: (e) => bare(e.fields.website),
    fields: ["organisation", "name", "email", "website", "linkedin", "message"],
    notesLabel: "Notes",
  },
  notify: {
    tab: "Notify list",
    noun: "people",
    heading: "Email",
    title: (e) => e.fields.email,
    detail: (e) => e.fields.name ?? "",
    fields: ["email", "name"],
    notesLabel: "Notes",
  },
};

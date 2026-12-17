export type Kind = "mentor" | "sponsor" | "notify";

export const KINDS: Kind[] = ["mentor", "sponsor", "notify"];

export const COLLECTIONS: Record<Kind, string> = {
  mentor: "mentor_applications",
  sponsor: "sponsor_applications",
  notify: "notify_list",
};

export type Entry = {
  id: string;
  kind: Kind;
  status: string;
  /** Written for the applicant. Goes into the decision email. */
  feedback: string;
  /** For the organisers only. Never sent anywhere. */
  notes: string;
  /** Set once a decision email has gone out. */
  decisionSent: { status: string; at: string; to: string } | null;
  /** When the maintainer was last emailed a link to sign in, if ever. */
  invitedAt: string | null;
  /** When a reviewer approved the decision email as it stands. It waits in the outbox. */
  approvedAt: string | null;
  /** Why the last attempt to send it did not go through. */
  mailError: string | null;
  submittedAt: string;
  fields: Record<string, string>;
};

/** The first status in each list is where every new entry starts. */
export const STATUSES: Record<Kind, string[]> = {
  // "withdrawn" is a project that was accepted and later taken off the list.
  mentor: ["new", "shortlisted", "accepted", "rejected", "withdrawn"],
  sponsor: ["new", "contacted", "confirmed", "declined"],
  notify: ["waiting", "told"],
};

/** The outcome each kind is working towards. Counted on the dashboard and shown in green. */
export const GOAL: Record<Kind, string> = {
  mentor: "accepted",
  sponsor: "confirmed",
  notify: "told",
};

// Untouched, in progress, and the last of a four-step list is the "no". Always shown
// beside the status name, never on its own.
const NEUTRAL = "#8b9186";
const IN_PROGRESS = "#fab219";
const DONE = "#0ca30c";
const NO = "#d03b3b";

export function statusTone(kind: Kind, status: string): string {
  if (status === GOAL[kind]) return DONE;
  const position = STATUSES[kind].indexOf(status);
  if (position <= 0) return NEUTRAL;
  if (status === "rejected" || status === "withdrawn") return NO;
  return position === STATUSES[kind].length - 1 ? NO : IN_PROGRESS;
}

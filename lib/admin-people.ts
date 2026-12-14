import { isMaintainer, profileDone, type User } from "@/lib/account/users";
import type { Application } from "@/lib/applications";
import { countryName } from "@/lib/countries";
import { db } from "@/lib/mongo";
import { activityOf } from "@/lib/monitor";
import type { Activity } from "@/lib/monitor-rules";
import { domainLabel } from "@/lib/profile-rules";
import { listProjects } from "@/lib/projects";
import { COLLECTIONS, GOAL } from "@/lib/statuses";

export const FLAG_REASON_MAX = 600;

/** A mark an organiser puts on a person. Their reason is shown to maintainers as written. */
export type Flag = { reason: string; at: string };

/** One account, as the organisers see it. */
export type Person = {
  uid: string;
  name: string;
  email: string | null;
  emailVerified: boolean;
  role: "contributor" | "maintainer";
  providers: string[];
  github: string | null;
  country: string;
  domains: string[];
  about: string;
  whyOpenSource: string;
  linkedin: string;
  twitter: string;
  /** A maintainer's public picture, by id. */
  picture: string | null;
  resume: { id: string; name: string } | null;
  setupDone: boolean;
  joinedAt: string;
  lastSeenAt: string;
  flag: Flag | null;
  blocked: boolean;
  /** For a contributor: what they applied to, and what they have uploaded for each. */
  applications: {
    id: string;
    project: string;
    selected: boolean;
    appliedAt: string;
    documents: { label: string; fileId: string | null }[];
  }[];
  /** What they have done on the project repositories. Null when nothing has been seen. */
  activity: Activity | null;
  /** For a maintainer: the names of the projects they run. */
  projects: string[];
};

const iso = (value: unknown) => new Date((value as Date) ?? Date.now()).toISOString();

/** Every account, newest first, with their applications or projects. */
export async function loadPeople(): Promise<Person[]> {
  const database = await db();
  const [users, applications, projects, registrations] = await Promise.all([
    database.collection<User>("users").find({}).sort({ createdAt: -1 }).limit(5000).toArray(),
    database.collection<Application>("applications").find({}).sort({ createdAt: 1 }).toArray(),
    listProjects(),
    database
      .collection(COLLECTIONS.mentor)
      .find({ status: GOAL.mentor }, { projection: { email: 1, projectName: 1, coMaintainers: 1 } })
      .toArray(),
  ]);

  // Maintainers are not watched: only contributors' work on the projects is looked up.
  const activity = await activityOf(
    users.flatMap((user) => (user.github && !isMaintainer(user) ? user.github.id : [])),
  );
  const projectById = new Map(projects.map((project) => [project.id, project]));
  const applied = new Map<string, Application[]>();
  for (const row of applications) applied.set(row.uid, [...(applied.get(row.uid) ?? []), row]);
  const maintained = new Map<string, string[]>();
  for (const row of registrations) {
    const emails = [row.email, ...(Array.isArray(row.coMaintainers) ? row.coMaintainers : [])];
    for (const email of new Set(emails.map((item) => String(item ?? "").toLowerCase()))) {
      maintained.set(email, [...(maintained.get(email) ?? []), String(row.projectName ?? "")]);
    }
  }

  return users.map((user) => ({
    uid: user._id,
    name: user.name || "No name yet",
    email: user.email,
    emailVerified: Boolean(user.emailVerified),
    role: isMaintainer(user) ? "maintainer" : "contributor",
    providers: user.providers ?? [],
    github: user.github?.login ?? null,
    country: user.country ? countryName(user.country) : "",
    domains: (user.domains ?? []).map(domainLabel),
    about: user.about ?? "",
    whyOpenSource: user.whyOpenSource ?? "",
    linkedin: user.linkedin ?? "",
    twitter: user.twitter ?? "",
    picture: user.picture?.id ?? null,
    resume: user.resume ? { id: user.resume.id, name: user.resume.name } : null,
    setupDone: profileDone(user),
    joinedAt: iso(user.createdAt),
    lastSeenAt: iso(user.lastSeenAt),
    flag: user.flag ? { reason: user.flag.reason, at: iso(user.flag.at) } : null,
    blocked: Boolean(user.blocked),
    applications: (applied.get(user._id) ?? []).map((row) => {
      const project = projectById.get(row.projectId);
      return {
        id: String(row._id),
        project: project?.name ?? "A project no longer taking part",
        selected: Boolean(row.selected),
        appliedAt: iso(row.createdAt),
        documents: (project?.documents ?? []).map((document) => ({
          label: document.label,
          fileId: row.files?.[document.id]?.id ?? null,
        })),
      };
    }),
    activity: (user.github && activity.get(user.github.id)) || null,
    projects:
      isMaintainer(user) && user.email ? (maintained.get(user.email.toLowerCase()) ?? []) : [],
  }));
}

export type PersonChange = { flag?: { reason: string } | null; blocked?: boolean };

/**
 * An organiser flags a person for the maintainers, clears the flag, or blocks the account.
 */
export async function changePerson(
  uid: string,
  body: unknown,
): Promise<{ ok: true; flag?: Flag | null } | { ok: false; status: number; error: string }> {
  const raw = typeof body === "object" && body !== null ? (body as Record<string, unknown>) : {};
  const set: Record<string, unknown> = {};
  const unset: Record<string, ""> = {};
  let flag: Flag | null | undefined;

  if (raw.flag === null) {
    unset.flag = "";
    flag = null;
  } else if (raw.flag !== undefined) {
    const reason =
      typeof (raw.flag as { reason?: unknown })?.reason === "string"
        ? (raw.flag as { reason: string }).reason.trim().slice(0, FLAG_REASON_MAX)
        : "";
    if (reason.length < 10) {
      return {
        ok: false,
        status: 400,
        error: "Write a sentence on why. Maintainers read it as written.",
      };
    }
    const at = new Date();
    set.flag = { reason, at };
    flag = { reason, at: at.toISOString() };
  }
  if (typeof raw.blocked === "boolean") set.blocked = raw.blocked;
  if (!Object.keys(set).length && !Object.keys(unset).length) {
    return { ok: false, status: 400, error: "Bad request." };
  }

  const result = await (await db()).collection<User>("users").updateOne(
    { _id: uid },
    {
      ...(Object.keys(set).length ? { $set: set } : {}),
      ...(Object.keys(unset).length ? { $unset: unset } : {}),
    },
  );
  if (!result.matchedCount) return { ok: false, status: 404, error: "Not found." };
  return { ok: true, flag };
}

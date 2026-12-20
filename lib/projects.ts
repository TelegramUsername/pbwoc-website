import { ObjectId, type Document, type WithId } from "mongodb";
import {
  DEFAULT_DOCUMENTS,
  DESCRIPTION_MAX,
  LABEL_MAX,
  MAX_DOCUMENTS,
  type ProjectDocument,
} from "@/lib/file-rules";
import { db } from "@/lib/mongo";
import { COLLECTIONS, GOAL } from "@/lib/statuses";

/** A project contributors can apply to: an accepted registration, with only its public answers. */
export type Project = {
  id: string;
  name: string;
  /** The picture of the GitHub account the repository lives under, if it is on GitHub. */
  logo: string | null;
  repoUrl: string;
  projectUrl: string | null;
  description: string;
  /** What the maintainer said they want worked on this winter. */
  wants: string;
  maintainerName: string;
  /** GitHub profiles of the people who will review pull requests. */
  maintainers: string[];
  /** What applicants are asked to upload. Set by the maintainer, one to three of them. */
  documents: ProjectDocument[];
  /**
   * Everyone who maintains it and has set up their profile: the person who registered it
   * first, then any co-maintainers, in the order they were added.
   */
  profiles: MaintainerProfile[];
};

export type MaintainerProfile = {
  name: string;
  bio: string;
  /** The id of their picture, served from /api/pictures. */
  picture: string | null;
  linkedin: string;
  twitter: string;
  github: string | null;
};

const text = (value: unknown) => (typeof value === "string" ? value : "");
const link = (value: unknown) => (/^https?:\/\//.test(text(value)) ? text(value) : null);

/** GitHub serves an account's picture at its profile address with .png on the end. */
function logoOf(repoUrl: string): string | null {
  const owner =
    /^https?:\/\/(?:www\.)?github\.com\/([A-Za-z0-9](?:[A-Za-z0-9-]{0,38}))(?:\/|$)/.exec(
      repoUrl,
    )?.[1];
  return owner ? `https://github.com/${owner}.png?size=96` : null;
}

function toProject(row: WithId<Document>): Project {
  return {
    id: String(row._id),
    name: text(row.projectName),
    logo: logoOf(text(row.repoUrl)),
    repoUrl: link(row.repoUrl) ?? `https://${text(row.repoUrl).replace(/^\/+/, "")}`,
    projectUrl: link(row.projectUrl),
    description: text(row.description),
    wants: text(row.expectations),
    maintainerName: text(row.name),
    maintainers: text(row.maintainers)
      .split("\n")
      .filter((line) => link(line)),
    documents: readDocuments(row.documents) ?? DEFAULT_DOCUMENTS,
    profiles: [],
  };
}

/** Everyone a registration names as a maintainer: who registered it, then co-maintainers. */
const emailsOf = (row: Document) => [
  ...new Set(
    [row.email, ...(Array.isArray(row.coMaintainers) ? row.coMaintainers : [])]
      .map((email) => text(email).toLowerCase())
      .filter(Boolean),
  ),
];

/**
 * Adds each maintainer's own profile to their projects: every account whose confirmed email
 * is one the project names as a maintainer, once its setup is finished.
 */
async function withProfiles(rows: WithId<Document>[]): Promise<Project[]> {
  const projects = rows.map(toProject);
  if (!rows.some((row) => emailsOf(row).length)) return projects;
  const accounts = await (
    await db()
  )
    .collection("users")
    .find({ roles: "maintainer", emailVerified: true, profileDoneAt: { $ne: null } })
    .toArray();
  const byEmail = new Map(accounts.map((account) => [text(account.email).toLowerCase(), account]));
  return projects.map((project, i) => ({
    ...project,
    profiles: emailsOf(rows[i]).flatMap((email, position) => {
      const account = byEmail.get(email);
      if (!account) return [];
      return {
        name: text(account.name) || (position === 0 ? project.maintainerName : ""),
        bio: text(account.about),
        picture: typeof account.picture?.id === "string" ? account.picture.id : null,
        linkedin: text(account.linkedin),
        twitter: text(account.twitter),
        github: typeof account.github?.login === "string" ? account.github.login : null,
      };
    }),
  }));
}

const tidy = (value: unknown, max: number) =>
  typeof value === "string" ? value.trim().replace(/\s+/g, " ").slice(0, max) : "";

/** Like `tidy`, for text of several paragraphs: line breaks stay, at most one blank line in a row. */
const tidyLines = (value: unknown, max: number) =>
  typeof value === "string"
    ? value
        .replace(/\r\n?/g, "\n")
        .split("\n")
        .map((line) => line.replace(/[ \t]+/g, " ").trimEnd())
        .join("\n")
        .replace(/\n{3,}/g, "\n\n")
        .trim()
        .slice(0, max)
    : "";

/**
 * A list of documents as a maintainer may set it: one to three, each with a name. Returns
 * null for anything else. Used both for what is stored and for what a maintainer sends.
 */
export function readDocuments(value: unknown): ProjectDocument[] | null {
  if (!Array.isArray(value) || value.length < 1 || value.length > MAX_DOCUMENTS) return null;
  const documents: ProjectDocument[] = [];
  for (const item of value) {
    const raw = typeof item === "object" && item !== null ? (item as Record<string, unknown>) : {};
    const label = tidy(raw.label, LABEL_MAX);
    const id = typeof raw.id === "string" && /^[a-z0-9]{1,24}$/.test(raw.id) ? raw.id : "";
    if (!label || !id || documents.some((other) => other.id === id)) return null;
    documents.push({
      id,
      label,
      description: tidyLines(raw.description, DESCRIPTION_MAX),
      required: raw.required === true,
    });
  }
  return documents;
}

const accepted = async () => (await db()).collection(COLLECTIONS.mentor);

export async function listProjects(): Promise<Project[]> {
  const rows = await (
    await accepted()
  )
    .find({ status: GOAL.mentor })
    .sort({ projectName: 1 })
    .toArray();
  return withProfiles(rows);
}

export async function findProject(id: string): Promise<Project | null> {
  if (!ObjectId.isValid(id)) return null;
  const row = await (await accepted()).findOne({ _id: new ObjectId(id), status: GOAL.mentor });
  return row && toProject(row);
}

/**
 * Projects that were on the list and have since been taken off it, by id. Shown by name
 * only, to the people who applied to them and on the public list, with no reason given.
 */
export async function withdrawnProjects(): Promise<Map<string, string>> {
  const rows = await (
    await accepted()
  )
    .find({ status: "withdrawn" }, { projection: { projectName: 1 } })
    .sort({ projectName: 1 })
    .toArray();
  return new Map(rows.map((row) => [String(row._id), text(row.projectName)]));
}

/** Matches an email whatever capitals it was typed with on the registration form. */
export const sameEmail = (email: string) => ({
  $regex: `^${email.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`,
  $options: "i",
});

/**
 * The accepted projects this person maintains: the ones registered from their email, and
 * the ones an organiser has added them to as a co-maintainer. Two people sometimes register
 * the same project. It is listed once, and the second person is added to it this way.
 */
export async function projectsOf(email: string | null): Promise<Project[]> {
  if (!email) return [];
  const rows = await (
    await accepted()
  )
    .find({
      status: GOAL.mentor,
      // Co-maintainers are stored in lower case, by whoever adds them.
      $or: [{ email: sameEmail(email) }, { coMaintainers: email.toLowerCase() }],
    })
    .sort({ projectName: 1 })
    .toArray();
  return rows.map(toProject);
}

/** Stores what a project asks its applicants for. The caller has checked who is asking. */
export async function storeDocuments(projectId: string, documents: ProjectDocument[]) {
  await (await accepted()).updateOne({ _id: new ObjectId(projectId) }, { $set: { documents } });
}

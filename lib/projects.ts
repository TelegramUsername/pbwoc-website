import { ObjectId, type Document, type WithId } from "mongodb";
import { db } from "@/lib/mongo";
import { COLLECTIONS, GOAL } from "@/lib/statuses";

/** A project contributors can apply to: an accepted registration, with only its public answers. */
export type Project = {
  id: string;
  name: string;
  repoUrl: string;
  projectUrl: string | null;
  description: string;
  /** What the maintainer said they want worked on this winter. */
  wants: string;
  maintainerName: string;
  /** GitHub profiles of the people who will review pull requests. */
  maintainers: string[];
};

const text = (value: unknown) => (typeof value === "string" ? value : "");
const link = (value: unknown) => (/^https?:\/\//.test(text(value)) ? text(value) : null);

function toProject(row: WithId<Document>): Project {
  return {
    id: String(row._id),
    name: text(row.projectName),
    repoUrl: link(row.repoUrl) ?? `https://${text(row.repoUrl).replace(/^\/+/, "")}`,
    projectUrl: link(row.projectUrl),
    description: text(row.description),
    wants: text(row.expectations),
    maintainerName: text(row.name),
    maintainers: text(row.maintainers)
      .split("\n")
      .filter((line) => link(line)),
  };
}

const accepted = async () => (await db()).collection(COLLECTIONS.mentor);

export async function listProjects(): Promise<Project[]> {
  const rows = await (
    await accepted()
  )
    .find({ status: GOAL.mentor })
    .sort({ projectName: 1 })
    .toArray();
  return rows.map(toProject);
}

export async function findProject(id: string): Promise<Project | null> {
  if (!ObjectId.isValid(id)) return null;
  const row = await (await accepted()).findOne({ _id: new ObjectId(id), status: GOAL.mentor });
  return row && toProject(row);
}

/** Matches an email whatever capitals it was typed with on the registration form. */
export const sameEmail = (email: string) => ({
  $regex: `^${email.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`,
  $options: "i",
});

/** The accepted projects registered from this email: the ones that person maintains. */
export async function projectsOf(email: string | null): Promise<Project[]> {
  if (!email) return [];
  const rows = await (
    await accepted()
  )
    .find({ status: GOAL.mentor, email: sameEmail(email) })
    .sort({ projectName: 1 })
    .toArray();
  return rows.map(toProject);
}

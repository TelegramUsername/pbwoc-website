import { ObjectId } from "mongodb";
import type { User } from "@/lib/account/users";
import { db } from "@/lib/mongo";
import { applicationsOpen, MAX_APPLICATIONS, PROPOSAL_MAX } from "@/lib/program";
import { findProject, projectsOf } from "@/lib/projects";

/** One contributor's application to one project. */
export type Application = {
  _id: ObjectId;
  uid: string;
  projectId: string;
  proposal: string;
  /** Optional link to a résumé or portfolio. */
  resume: string;
  /** Set by the project's maintainer. */
  selected: boolean;
  createdAt: Date;
  updatedAt: Date;
};

export type Result<T = unknown> = ({ ok: true } & T) | { ok: false; status: number; error: string };

const refuse = (status: number, error: string) => ({ ok: false as const, status, error });
const CLOSED = "Applications are closed. The contribution window has ended.";

let indexed: Promise<unknown> | null = null;

async function applications() {
  const collection = (await db()).collection<Application>("applications");
  // A contributor applies to a project once, however many times the button is pressed.
  indexed ??= collection.createIndex({ uid: 1, projectId: 1 }, { unique: true });
  await indexed;
  return collection;
}

export async function applicationsOf(uid: string): Promise<Application[]> {
  return (await applications()).find({ uid }).sort({ createdAt: 1 }).toArray();
}

export async function apply(user: User, projectId: unknown): Promise<Result> {
  if (!user.profileDoneAt) return refuse(409, "Finish your profile first.");
  if (!applicationsOpen()) return refuse(409, CLOSED);
  const project = typeof projectId === "string" ? await findProject(projectId) : null;
  if (!project) return refuse(404, "That project is not taking part.");

  const collection = await applications();
  const mine = await collection.find({ uid: user._id }).toArray();
  if (mine.some((application) => application.projectId === project.id)) return { ok: true };
  if (mine.length >= MAX_APPLICATIONS) {
    return refuse(
      409,
      `You can apply to ${MAX_APPLICATIONS} projects at most. Withdraw from one to apply here.`,
    );
  }

  const now = new Date();
  try {
    await collection.insertOne({
      _id: new ObjectId(),
      uid: user._id,
      projectId: project.id,
      proposal: "",
      resume: "",
      selected: false,
      createdAt: now,
      updatedAt: now,
    });
  } catch (error) {
    // Two presses at once: the second meets the unique index, and the first has done the job.
    if ((error as { code?: number }).code !== 11000) throw error;
  }
  return { ok: true };
}

/** The signed-in person's own application, or null: nobody can touch anyone else's. */
async function own(user: User, id: string) {
  if (!ObjectId.isValid(id)) return null;
  return (await applications()).findOne({ _id: new ObjectId(id), uid: user._id });
}

export async function saveProposal(user: User, id: string, body: unknown): Promise<Result> {
  if (!applicationsOpen()) return refuse(409, CLOSED);
  const application = await own(user, id);
  if (!application) return refuse(404, "That application was not found.");

  const raw = typeof body === "object" && body !== null ? (body as Record<string, unknown>) : {};
  const proposal = typeof raw.proposal === "string" ? raw.proposal.trim() : "";
  const resume = typeof raw.resume === "string" ? raw.resume.trim().slice(0, 300) : "";
  if (proposal.length > PROPOSAL_MAX) {
    return refuse(400, `Keep the proposal under ${PROPOSAL_MAX} characters.`);
  }
  if (resume && !/^https:\/\/[^\s]+\.[^\s]+$/.test(resume)) {
    return refuse(400, "The link has to start with https://");
  }

  await (
    await applications()
  ).updateOne({ _id: application._id }, { $set: { proposal, resume, updatedAt: new Date() } });
  return { ok: true };
}

export async function withdraw(user: User, id: string): Promise<Result> {
  if (!applicationsOpen()) return refuse(409, CLOSED);
  const application = await own(user, id);
  if (!application) return refuse(404, "That application was not found.");
  await (await applications()).deleteOne({ _id: application._id });
  return { ok: true };
}

export type Applicant = {
  id: string;
  name: string;
  github: string | null;
  country: string;
  proposal: string;
  resume: string;
  selected: boolean;
  appliedAt: Date;
};

/** Everyone who applied to a project, for its maintainer. Oldest first. */
export async function applicantsOf(projectId: string): Promise<Applicant[]> {
  const rows = await (await applications()).find({ projectId }).sort({ createdAt: 1 }).toArray();
  const people = await (
    await db()
  )
    .collection<User>("users")
    .find({ _id: { $in: rows.map((row) => row.uid) } })
    .toArray();
  const byId = new Map(people.map((person) => [person._id, person]));
  return rows.flatMap((row) => {
    const person = byId.get(row.uid);
    // An application whose account has been removed or blocked is not shown.
    if (!person || person.blocked) return [];
    return {
      id: String(row._id),
      name: person.name,
      github: person.github?.login ?? null,
      country: person.country,
      proposal: row.proposal,
      resume: row.resume,
      selected: row.selected,
      appliedAt: row.createdAt,
    };
  });
}

export async function countApplicants(projectIds: string[]): Promise<Map<string, number>> {
  const counts = await (
    await applications()
  )
    .aggregate<{ _id: string; n: number }>([
      { $match: { projectId: { $in: projectIds } } },
      { $group: { _id: "$projectId", n: { $sum: 1 } } },
    ])
    .toArray();
  return new Map(counts.map((row) => [row._id, row.n]));
}

/** A maintainer marks, or unmarks, someone as selected. Only on a project they maintain. */
export async function setSelected(user: User, id: string, selected: unknown): Promise<Result> {
  if (typeof selected !== "boolean" || !ObjectId.isValid(id)) return refuse(400, "Bad request.");
  const collection = await applications();
  const application = await collection.findOne({ _id: new ObjectId(id) });
  const mine = user.emailVerified ? await projectsOf(user.email) : [];
  if (!application || !mine.some((project) => project.id === application.projectId)) {
    return refuse(404, "That application was not found.");
  }
  await collection.updateOne(
    { _id: application._id },
    { $set: { selected, updatedAt: new Date() } },
  );
  return { ok: true };
}

import { ObjectId } from "mongodb";
import { isMaintainer, profileDone, type User } from "@/lib/account/users";
import type { ProjectDocument, StoredFile } from "@/lib/file-rules";
import { deleteFile, saveFile } from "@/lib/files";
import { db } from "@/lib/mongo";
import { applicationsNotYet, applicationsOpen, MAX_APPLICATIONS } from "@/lib/program";
import {
  findProject,
  listProjects,
  projectsOf,
  readDocuments,
  storeDocuments,
} from "@/lib/projects";

/** One contributor's application to one project. */
export type Application = {
  _id: ObjectId;
  uid: string;
  projectId: string;
  /** What the contributor has uploaded, by the id of the document the project asks for. */
  files: Record<string, StoredFile>;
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
  if (!profileDone(user)) return refuse(409, "Finish your profile first.");
  if (isMaintainer(user)) return refuse(403, "Maintainers do not apply to projects.");
  if (applicationsNotYet()) {
    return refuse(409, "Applying opens with the contribution window, at noon on 14 December.");
  }
  if (!applicationsOpen()) return refuse(409, CLOSED);
  const project = typeof projectId === "string" ? await findProject(projectId) : null;
  if (!project) return refuse(404, "That project is not taking part.");

  const collection = await applications();
  const mine = await collection.find({ uid: user._id }).toArray();
  if (mine.some((application) => application.projectId === project.id)) return { ok: true };
  // An application to a project that has since left the list does not use up a place.
  const listed = new Set((await listProjects()).map((item) => item.id));
  if (mine.filter((application) => listed.has(application.projectId)).length >= MAX_APPLICATIONS) {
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
      files: {},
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

/** One of the contributor's own applications and the document on it that a request names. */
async function ownDocument(user: User, id: string, documentId: unknown) {
  const application = await own(user, id);
  const project = application && (await findProject(application.projectId));
  const document = project?.documents.find((item) => item.id === documentId);
  return application && document ? { application, document } : null;
}

/** Uploads one of the documents a project asks for, replacing any earlier upload of it. */
export async function attachFile(
  user: User,
  id: string,
  documentId: unknown,
  upload: unknown,
): Promise<Result<{ file: StoredFile }>> {
  if (!applicationsOpen()) return refuse(409, CLOSED);
  if (!(upload instanceof File)) return refuse(400, "Choose a file to upload.");
  const found = await ownDocument(user, id, documentId);
  if (!found) return refuse(404, "That application was not found.");
  const { application, document } = found;

  const saved = await saveFile(upload, { uid: user._id, applicationId: id, document: document.id });
  if (!saved.ok) return saved;
  await (
    await applications()
  ).updateOne(
    { _id: application._id },
    { $set: { [`files.${document.id}`]: saved.file, updatedAt: new Date() } },
  );
  // Only once the new one is in place, so a failed upload never loses the old file.
  await deleteFile(application.files?.[document.id]?.id);
  return { ok: true, file: saved.file };
}

export async function removeFile(user: User, id: string, documentId: unknown): Promise<Result> {
  if (!applicationsOpen()) return refuse(409, CLOSED);
  const found = await ownDocument(user, id, documentId);
  if (!found) return refuse(404, "That application was not found.");
  const { application, document } = found;
  await (
    await applications()
  ).updateOne(
    { _id: application._id },
    { $unset: { [`files.${document.id}`]: "" }, $set: { updatedAt: new Date() } },
  );
  await deleteFile(application.files?.[document.id]?.id);
  return { ok: true };
}

/**
 * A maintainer changes what their project asks applicants for. Taking a document off the
 * list also deletes what applicants had already uploaded for it, so the count of those is
 * reported back first unless `confirmed` is set.
 */
export async function setDocuments(
  user: User,
  projectId: string,
  body: unknown,
): Promise<
  | Result<{ documents: ProjectDocument[] }>
  | { ok: false; status: 409; error: string; wouldDelete: number }
> {
  const project = (user.emailVerified ? await projectsOf(user.email) : []).find(
    (p) => p.id === projectId,
  );
  if (!project) return refuse(404, "That project was not found.");
  const raw = typeof body === "object" && body !== null ? (body as Record<string, unknown>) : {};
  const documents = readDocuments(raw.documents);
  if (!documents) {
    return refuse(400, "Ask for one to three documents, and give each a name.");
  }

  const kept = new Set(documents.map((item) => item.id));
  const dropped = project.documents.filter((item) => !kept.has(item.id)).map((item) => item.id);
  const collection = await applications();
  const affected = dropped.length
    ? await collection
        .find({ projectId, $or: dropped.map((id) => ({ [`files.${id}`]: { $exists: true } })) })
        .toArray()
    : [];
  const doomed = affected.flatMap((application) =>
    dropped.flatMap((id) => application.files?.[id]?.id ?? []),
  );
  if (doomed.length && raw.confirmed !== true) {
    return {
      ok: false,
      status: 409,
      wouldDelete: doomed.length,
      error: `${doomed.length} uploaded ${doomed.length === 1 ? "file" : "files"} would be deleted.`,
    };
  }

  await storeDocuments(projectId, documents);
  if (dropped.length) {
    await collection.updateMany(
      { projectId },
      { $unset: Object.fromEntries(dropped.map((id) => [`files.${id}`, ""])) },
    );
    await Promise.all(doomed.map((id) => deleteFile(id)));
  }
  return { ok: true, documents };
}

/**
 * Whether this person may open a stored file: the contributor it belongs to, or a
 * maintainer of the project it was sent to.
 */
export async function mayRead(
  user: User,
  file: { uid: string; applicationId: string },
): Promise<boolean> {
  if (file.uid === user._id) return true;
  if (!user.emailVerified) return false;
  const mine = (await projectsOf(user.email)).map((project) => project.id);
  if (!mine.length) return false;
  const collection = await applications();
  // A résumé belongs to the person, not to one application: it opens for the maintainer
  // of any project that person has applied to.
  if (file.applicationId === "profile") {
    return Boolean(await collection.findOne({ uid: file.uid, projectId: { $in: mine } }));
  }
  if (!ObjectId.isValid(file.applicationId)) return false;
  const application = await collection.findOne({ _id: new ObjectId(file.applicationId) });
  return Boolean(application && mine.includes(application.projectId));
}

export async function withdraw(user: User, id: string): Promise<Result> {
  if (!applicationsOpen()) return refuse(409, CLOSED);
  const application = await own(user, id);
  if (!application) return refuse(404, "That application was not found.");
  await (await applications()).deleteOne({ _id: application._id });
  await Promise.all([...Object.values(application.files ?? {}).map((file) => deleteFile(file.id))]);
  return { ok: true };
}

export type Applicant = {
  id: string;
  name: string;
  github: string | null;
  country: string;
  about: string;
  whyOpenSource: string;
  domains: string[];
  resume: StoredFile | null;
  files: Record<string, StoredFile>;
  selected: boolean;
  appliedAt: Date;
  /** Why the organisers flagged this person, if they did. */
  flagged: string | null;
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
      country: person.country ?? "",
      about: person.about ?? "",
      whyOpenSource: person.whyOpenSource ?? "",
      domains: person.domains ?? [],
      resume: person.resume ?? null,
      files: row.files ?? {},
      selected: row.selected,
      appliedAt: row.createdAt,
      flagged: person.flag?.reason ?? null,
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

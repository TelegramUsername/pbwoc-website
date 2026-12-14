import { db } from "./mongo";
import { COLLECTIONS, STATUSES, type Entry, type Kind } from "./statuses";

const META = new Set([
  "_id",
  "kind",
  "status",
  "notes",
  "feedback",
  "decisionSent",
  "invited",
  "mailApproved",
  "mailError",
  "mailSending",
  "submittedAt",
  "updatedAt",
]);

export async function loadEntries(kind: Kind): Promise<Entry[]> {
  const docs = await (
    await db()
  )
    .collection(COLLECTIONS[kind])
    .find({})
    .sort({ submittedAt: -1 })
    .limit(2000)
    .toArray();

  return docs.map((doc) => {
    const fields: Record<string, string> = {};
    // Shown in the drawer with the other answers, so it is clear who else can sign in for it.
    if (Array.isArray(doc.coMaintainers) && doc.coMaintainers.length) {
      fields.coMaintainers = doc.coMaintainers.map(String).join(", ");
    }
    for (const [key, value] of Object.entries(doc)) {
      if (!META.has(key) && typeof value === "string") fields[key] = value;
    }
    return {
      id: String(doc._id),
      kind,
      status: STATUSES[kind].includes(doc.status) ? doc.status : STATUSES[kind][0],
      feedback: typeof doc.feedback === "string" ? doc.feedback : "",
      notes: typeof doc.notes === "string" ? doc.notes : "",
      decisionSent: doc.decisionSent
        ? {
            status: String(doc.decisionSent.status),
            at: new Date(doc.decisionSent.at).toISOString(),
            to: String(doc.decisionSent.to),
          }
        : null,
      invitedAt: doc.invited?.at ? new Date(doc.invited.at).toISOString() : null,
      approvedAt: doc.mailApproved?.at ? new Date(doc.mailApproved.at).toISOString() : null,
      mailError: doc.mailSending
        ? "Sending started and did not finish. Check with the applicant before approving it again."
        : typeof doc.mailError === "string"
          ? doc.mailError
          : null,
      submittedAt: new Date(doc.submittedAt ?? Date.now()).toISOString(),
      fields,
    };
  });
}

import { NextResponse } from "next/server";
import { ObjectId } from "mongodb";
import { isAdmin } from "@/lib/auth";
import { db } from "@/lib/mongo";
import { withinHourlyLimit } from "@/lib/rate-limit";
import { notReady } from "@/lib/outbox";
import { COLLECTIONS, STATUSES, type Kind } from "@/lib/statuses";

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await isAdmin())) {
    return NextResponse.json({ error: "Not signed in." }, { status: 401 });
  }
  if (!(await withinHourlyLimit(request.headers, "admin-write"))) {
    return NextResponse.json({ error: "Too many changes. Try again shortly." }, { status: 429 });
  }

  const { id } = await params;
  const body = await request.json().catch(() => null);
  const kind = body?.kind as Kind;
  if (!ObjectId.isValid(id) || !STATUSES[kind]) {
    return NextResponse.json({ error: "Bad request." }, { status: 400 });
  }

  const set: Record<string, unknown> = { updatedAt: new Date() };
  if (typeof body.status === "string") {
    if (!STATUSES[kind].includes(body.status)) {
      return NextResponse.json({ error: "Unknown status." }, { status: 400 });
    }
    set.status = body.status;
  }
  if (typeof body.notes === "string") set.notes = body.notes.slice(0, 8000);
  if (typeof body.feedback === "string") set.feedback = body.feedback.slice(0, 8000);

  try {
    const collection = (await db()).collection(COLLECTIONS[kind]);
    const before = await collection.findOne({ _id: new ObjectId(id) });
    if (!before) return NextResponse.json({ error: "Not found." }, { status: 404 });

    // An approval is of one exact email. Change the decision or the note and it is withdrawn.
    const unset: Record<string, ""> = {};
    const changed =
      (set.status !== undefined && set.status !== before.status) ||
      (set.feedback !== undefined && set.feedback !== (before.feedback ?? ""));
    if (changed || body.approved === false) unset.mailApproved = "";
    if (body.approved === true && kind === "mentor") {
      const problem = notReady({ ...before, ...set });
      if (problem) return NextResponse.json({ error: problem }, { status: 409 });
      set.mailApproved = { at: new Date() };
      delete unset.mailApproved;
      unset.mailError = "";
      unset.mailSending = "";
    }

    await collection.updateOne(
      { _id: before._id },
      { $set: set, ...(Object.keys(unset).length && { $unset: unset }) },
    );
    return NextResponse.json({
      ok: true,
      approvedAt:
        set.mailApproved !== undefined
          ? (set.mailApproved as { at: Date }).at.toISOString()
          : unset.mailApproved !== undefined
            ? null
            : before.mailApproved?.at
              ? new Date(before.mailApproved.at).toISOString()
              : null,
    });
  } catch (err) {
    console.error("[pbwoc] admin update failed", err);
    return NextResponse.json({ error: "Could not save." }, { status: 500 });
  }
}

import { NextResponse } from "next/server";
import { ObjectId } from "mongodb";
import { isAdmin } from "@/lib/auth";
import { db } from "@/lib/mongo";
import { withinHourlyLimit } from "@/lib/rate-limit";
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
    const result = await (
      await db()
    )
      .collection(COLLECTIONS[kind])
      .updateOne({ _id: new ObjectId(id) }, { $set: set });
    if (!result.matchedCount) {
      return NextResponse.json({ error: "Not found." }, { status: 404 });
    }
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[pbwoc] admin update failed", err);
    return NextResponse.json({ error: "Could not save." }, { status: 500 });
  }
}

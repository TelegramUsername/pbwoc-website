import { NextResponse } from "next/server";
import { ObjectId } from "mongodb";
import { inviteMaintainer } from "@/lib/account/invite";
import { isAdmin } from "@/lib/auth";
import { db } from "@/lib/mongo";
import { withinHourlyLimit } from "@/lib/rate-limit";
import { COLLECTIONS, GOAL } from "@/lib/statuses";
import { EMAIL_PATTERN } from "@/lib/validate";

const refuse = (error: string, status: number) => NextResponse.json({ error }, { status });

/**
 * Emails the maintainer of an accepted project a link to set a password and sign in. The
 * address is the one saved on the registration, never one from the request.
 */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await isAdmin())) return refuse("Not signed in.", 401);
  if (!(await withinHourlyLimit(request.headers, "admin-send"))) {
    return refuse("Too many emails sent this hour. Try again later.", 429);
  }

  const { id } = await params;
  if (!ObjectId.isValid(id)) return refuse("Bad request.", 400);
  const projects = (await db()).collection(COLLECTIONS.mentor);
  const entry = await projects.findOne({ _id: new ObjectId(id) });
  if (!entry) return refuse("Not found.", 404);
  if (entry.status !== GOAL.mentor) return refuse("Accept the project first.", 409);

  const to = String(entry.email ?? "");
  if (!EMAIL_PATTERN.test(to)) return refuse("The email address on this entry is not valid.", 409);

  const result = await inviteMaintainer(to);
  if (!result.ok) return refuse(result.error ?? "That did not go through.", 502);

  const invited = { at: new Date(), to };
  await projects.updateOne({ _id: entry._id }, { $set: { invited } });
  return NextResponse.json({ ok: true, invited });
}

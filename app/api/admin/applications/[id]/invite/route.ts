import { NextResponse } from "next/server";
import { ObjectId } from "mongodb";
import { signInLinkEmail } from "@/content/emails";
import { inviteLink } from "@/lib/account/invite";
import { isAdmin } from "@/lib/auth";
import { mailConfigured, sendDecisionMail } from "@/lib/mail";
import { db } from "@/lib/mongo";
import { withinHourlyLimit } from "@/lib/rate-limit";
import { COLLECTIONS, GOAL } from "@/lib/statuses";
import { EMAIL_PATTERN } from "@/lib/validate";

const refuse = (error: string, status: number) => NextResponse.json({ error }, { status });

/**
 * Emails the maintainer of an accepted project their personal sign-in link again. It first
 * goes out inside the acceptance email; this is for when that one is lost or has expired.
 * The address is the one saved on the registration, never one from the request.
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

  if (!mailConfigured()) return refuse("Mail is not set up on the server.", 503);
  const link = await inviteLink(to, request.headers.get("origin"));
  if (!link) return refuse("SESSION_SECRET is not set, so no sign-in link can be made.", 503);
  try {
    await sendDecisionMail(
      to,
      signInLinkEmail({
        name: String(entry.name ?? ""),
        project: String(entry.projectName ?? ""),
        link,
      }),
    );
  } catch (err) {
    console.error("[pbwoc] sign-in link mail failed", err);
    return refuse("The mail server refused that. Nothing was sent.", 502);
  }

  const invited = { at: new Date(), to };
  await projects.updateOne({ _id: entry._id }, { $set: { invited } });
  return NextResponse.json({ ok: true, invited });
}

import { NextResponse } from "next/server";
import { ObjectId } from "mongodb";
import { decisionEmail, isDecision, isDiscordInvite } from "@/content/emails";
import { inviteLink } from "@/lib/account/invite";
import { isAdmin } from "@/lib/auth";
import { mailConfigured, sendDecisionMail } from "@/lib/mail";
import { db } from "@/lib/mongo";
import { withinHourlyLimit } from "@/lib/rate-limit";
import { COLLECTIONS } from "@/lib/statuses";
import { EMAIL_PATTERN } from "@/lib/validate";

const refuse = (error: string, status: number) => NextResponse.json({ error }, { status });

/**
 * Emails the applicant the decision on their project. Everything in the email comes from
 * what is saved on the entry, never from the request, so what was previewed is what goes.
 */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await isAdmin())) return refuse("Not signed in.", 401);
  if (!(await withinHourlyLimit(request.headers, "admin-send"))) {
    return refuse("Too many emails sent this hour. Try again later.", 429);
  }

  const { id } = await params;
  if (!ObjectId.isValid(id)) return refuse("Bad request.", 400);
  const body = await request.json().catch(() => ({}));

  const projects = (await db()).collection(COLLECTIONS.mentor);
  const entry = await projects.findOne({ _id: new ObjectId(id) });
  if (!entry) return refuse("Not found.", 404);

  const status = String(entry.status ?? "new");
  const feedback = typeof entry.feedback === "string" ? entry.feedback.trim() : "";
  const to = String(entry.email ?? "");

  if (!isDecision(status)) return refuse("Mark the project accepted or rejected first.", 409);
  if (status === "rejected" && !feedback) {
    return refuse("A rejection has to go out with feedback. Write and save it first.", 409);
  }
  if (!EMAIL_PATTERN.test(to))
    return refuse("The applicant\u2019s email address is not valid.", 409);
  if (entry.decisionSent && body?.again !== true) {
    return refuse("A decision email was already sent for this project.", 409);
  }
  if (!mailConfigured()) return refuse("Mail is not set up on the server.", 503);

  // An acceptance carries the maintainer's personal sign-in link.
  const signInLink =
    status === "accepted" ? await inviteLink(to, request.headers.get("origin")) : undefined;
  if (signInLink === null)
    return refuse("SESSION_SECRET is not set, so no sign-in link can be made.", 503);
  // An acceptance carries the maintainers' Discord invite, and does not go out without it.
  const discordInvite = process.env.MAINTAINER_DISCORD_INVITE;
  if (status === "accepted" && !isDiscordInvite(discordInvite)) {
    return refuse("MAINTAINER_DISCORD_INVITE is not set on the server. Nothing was sent.", 503);
  }

  try {
    await sendDecisionMail(
      to,
      decisionEmail(status, {
        name: String(entry.name ?? ""),
        project: String(entry.projectName ?? ""),
        feedback,
        signInLink,
        discordInvite,
      }),
    );
  } catch (err) {
    console.error("[pbwoc] decision mail failed", err);
    return refuse("The mail server refused that. Nothing was sent.", 502);
  }

  const decisionSent = { status, at: new Date(), to };
  await projects.updateOne(
    { _id: entry._id },
    { $set: { decisionSent, ...(signInLink && { invited: { at: decisionSent.at, to } }) } },
  );
  return NextResponse.json({
    decisionSent: { ...decisionSent, at: decisionSent.at.toISOString() },
  });
}

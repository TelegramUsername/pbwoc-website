import { endSession, fromOurPages, sessionsConfigured, startSession } from "@/lib/account/session";
import { emailFromInvite } from "@/lib/account/invite";
import { identityFrom } from "@/lib/account/token";
import { connectGithub, noteLinkFor, profileDone, rememberSignIn } from "@/lib/account/users";
import { mongoConfigured } from "@/lib/mongo";
import { withinHourlyLimit } from "@/lib/rate-limit";

const refuse = (status: number, error: string) => Response.json({ error }, { status });

/** Signs in: swaps the ID token Firebase gave the browser for our own session cookie. */
export async function POST(request: Request) {
  if (!fromOurPages(request)) return refuse(403, "That request did not come from this site.");
  if (!sessionsConfigured() || !mongoConfigured()) {
    return refuse(503, "Sign-in is not set up on the server yet.");
  }
  if (!(await withinHourlyLimit(request.headers, "session"))) {
    return refuse(429, "Too many sign-in attempts from this network. Try again in an hour.");
  }

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const identity = await identityFrom(body?.idToken);
  if (!identity) return refuse(401, "That sign-in could not be confirmed. Try again.");

  // A maintainer's personal link counts only for the address it was sent to.
  const invited = await emailFromInvite(body?.invite);
  const user = await rememberSignIn(identity, Boolean(invited && invited === identity.email));
  // A link used with some other address does nothing, which is confusing without a word.
  if (invited) await noteLinkFor(user._id, invited === identity.email ? null : invited);
  if (user.blocked)
    return refuse(403, "This account has been blocked. Write to us if that is a mistake.");

  // Signing in with GitHub hands the browser a GitHub token, which saves a separate
  // "connect GitHub" step. A failure here is not fatal: the profile page asks again.
  if (!user.github && body?.githubToken) await connectGithub(user, body.githubToken);

  await startSession(user._id);
  return Response.json({ ok: true, profileDone: profileDone(user) });
}

/** Signs out. */
export async function DELETE(request: Request) {
  if (!fromOurPages(request)) return refuse(403, "That request did not come from this site.");
  await endSession();
  return Response.json({ ok: true });
}

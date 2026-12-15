import { fromOurPages } from "@/lib/account/session";
import { connectGithub, currentUser, disconnectGithub } from "@/lib/account/users";
import { withinHourlyLimit } from "@/lib/rate-limit";

const refuse = (status: number, error: string) => Response.json({ error }, { status });

/** Connects the GitHub account that the browser has just been given a token for. */
export async function POST(request: Request) {
  if (!fromOurPages(request)) return refuse(403, "That request did not come from this site.");
  const user = await currentUser();
  if (!user) return refuse(401, "Not signed in.");
  if (!(await withinHourlyLimit(request.headers, "account-write"))) {
    return refuse(429, "Too many changes in one hour. Try again later.");
  }
  const body = (await request.json().catch(() => null)) as { token?: unknown } | null;
  const result = await connectGithub(user, body?.token);
  if (!result.ok) return refuse(result.status, result.error);
  const fresh = await currentUser();
  return Response.json({ ok: true, github: fresh?.github?.login ?? null });
}

/** Disconnects the GitHub account, for someone who connected the wrong one. */
export async function DELETE(request: Request) {
  if (!fromOurPages(request)) return refuse(403, "That request did not come from this site.");
  const user = await currentUser();
  if (!user) return refuse(401, "Not signed in.");
  if (!(await withinHourlyLimit(request.headers, "account-write"))) {
    return refuse(429, "Too many changes in one hour. Try again later.");
  }
  const result = await disconnectGithub(user);
  return result.ok ? Response.json({ ok: true }) : refuse(result.status, result.error);
}

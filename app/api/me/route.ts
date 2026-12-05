import { fromOurPages } from "@/lib/account/session";
import { currentUser, publicProfile, saveProfile } from "@/lib/account/users";
import { withinHourlyLimit } from "@/lib/rate-limit";

const refuse = (status: number, error: string) => Response.json({ error }, { status });

export async function GET() {
  const user = await currentUser();
  return user ? Response.json(publicProfile(user)) : refuse(401, "Not signed in.");
}

/** Saves the one-time profile. */
export async function PATCH(request: Request) {
  if (!fromOurPages(request)) return refuse(403, "That request did not come from this site.");
  const user = await currentUser();
  if (!user) return refuse(401, "Not signed in.");
  if (!(await withinHourlyLimit(request.headers, "account-write"))) {
    return refuse(429, "Too many changes in one hour. Try again later.");
  }
  const result = await saveProfile(user, await request.json().catch(() => null));
  return result.ok ? Response.json({ ok: true }) : refuse(result.status, result.error);
}

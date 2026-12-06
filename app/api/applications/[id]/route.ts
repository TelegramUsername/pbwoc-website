import { fromOurPages } from "@/lib/account/session";
import { currentUser } from "@/lib/account/users";
import { saveProposal, withdraw } from "@/lib/applications";
import { withinHourlyLimit } from "@/lib/rate-limit";

const refuse = (status: number, error: string) => Response.json({ error }, { status });
type Context = { params: Promise<{ id: string }> };

async function signedIn(request: Request) {
  if (!fromOurPages(request)) return refuse(403, "That request did not come from this site.");
  const user = await currentUser();
  if (!user) return refuse(401, "Not signed in.");
  if (!(await withinHourlyLimit(request.headers, "account-write"))) {
    return refuse(429, "Too many changes in one hour. Try again later.");
  }
  return user;
}

/** Saves the proposal, and the optional link, on one of the contributor's own applications. */
export async function PATCH(request: Request, { params }: Context) {
  const user = await signedIn(request);
  if (user instanceof Response) return user;
  const result = await saveProposal(
    user,
    (await params).id,
    await request.json().catch(() => null),
  );
  return result.ok ? Response.json({ ok: true }) : refuse(result.status, result.error);
}

/** Withdraws one of the contributor's own applications. */
export async function DELETE(request: Request, { params }: Context) {
  const user = await signedIn(request);
  if (user instanceof Response) return user;
  const result = await withdraw(user, (await params).id);
  return result.ok ? Response.json({ ok: true }) : refuse(result.status, result.error);
}

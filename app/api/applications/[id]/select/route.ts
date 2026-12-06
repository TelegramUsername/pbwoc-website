import { fromOurPages } from "@/lib/account/session";
import { currentUser } from "@/lib/account/users";
import { setSelected } from "@/lib/applications";
import { withinHourlyLimit } from "@/lib/rate-limit";

const refuse = (status: number, error: string) => Response.json({ error }, { status });

/** A maintainer selects, or unselects, an applicant on one of their projects. */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!fromOurPages(request)) return refuse(403, "That request did not come from this site.");
  const user = await currentUser();
  if (!user) return refuse(401, "Not signed in.");
  if (!(await withinHourlyLimit(request.headers, "account-write"))) {
    return refuse(429, "Too many changes in one hour. Try again later.");
  }
  const body = (await request.json().catch(() => null)) as { selected?: unknown } | null;
  const result = await setSelected(user, (await params).id, body?.selected);
  return result.ok ? Response.json({ ok: true }) : refuse(result.status, result.error);
}

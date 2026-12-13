import { fromOurPages } from "@/lib/account/session";
import { attachPicture, currentUser, removePicture } from "@/lib/account/users";
import { MAX_FILE_BYTES, TOO_BIG } from "@/lib/file-rules";
import { withinHourlyLimit } from "@/lib/rate-limit";

const refuse = (status: number, error: string) => Response.json({ error }, { status });

async function signedIn(request: Request) {
  if (!fromOurPages(request)) return refuse(403, "That request did not come from this site.");
  const user = await currentUser();
  if (!user) return refuse(401, "Not signed in.");
  if (!(await withinHourlyLimit(request.headers, "account-write"))) {
    return refuse(429, "Too many changes in one hour. Try again later.");
  }
  return user;
}

/** Uploads the signed-in person's picture. */
export async function POST(request: Request) {
  const user = await signedIn(request);
  if (user instanceof Response) return user;
  if (Number(request.headers.get("content-length") ?? 0) > MAX_FILE_BYTES + 64 * 1024) {
    return refuse(413, TOO_BIG);
  }
  const form = await request.formData().catch(() => null);
  const result = await attachPicture(user, form?.get("file"));
  if (!result.ok) return refuse(result.status, result.error);
  return Response.json({ ok: true, file: "file" in result ? result.file : null });
}

export async function DELETE(request: Request) {
  const user = await signedIn(request);
  if (user instanceof Response) return user;
  const result = await removePicture(user);
  return result.ok ? Response.json({ ok: true }) : refuse(result.status, result.error);
}

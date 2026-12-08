import { fromOurPages } from "@/lib/account/session";
import { currentUser } from "@/lib/account/users";
import { attachFile, removeFile } from "@/lib/applications";
import { MAX_FILE_BYTES, TOO_BIG } from "@/lib/file-rules";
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

/** Uploads one of the documents the project asks for, on the contributor's own application. */
export async function POST(request: Request, { params }: Context) {
  const user = await signedIn(request);
  if (user instanceof Response) return user;
  // Refused before the body is read, when the browser says up front that it is too big.
  if (Number(request.headers.get("content-length") ?? 0) > MAX_FILE_BYTES + 64 * 1024) {
    return refuse(413, TOO_BIG);
  }
  const form = await request.formData().catch(() => null);
  const result = await attachFile(
    user,
    (await params).id,
    form?.get("document"),
    form?.get("file"),
  );
  return result.ok
    ? Response.json({ ok: true, file: result.file })
    : refuse(result.status, result.error);
}

/** Removes an uploaded file. `?document=` names which of the project's documents it is. */
export async function DELETE(request: Request, { params }: Context) {
  const user = await signedIn(request);
  if (user instanceof Response) return user;
  const document = new URL(request.url).searchParams.get("document");
  const result = await removeFile(user, (await params).id, document);
  return result.ok ? Response.json({ ok: true }) : refuse(result.status, result.error);
}

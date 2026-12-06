import { currentUser } from "@/lib/account/users";
import { mayRead } from "@/lib/applications";
import { isAdmin } from "@/lib/auth";
import { readFile } from "@/lib/files";

/**
 * Serves an uploaded proposal or résumé to the contributor who sent it, a maintainer of the
 * project it was sent to, or an organiser. Everyone else gets the same "not found".
 */
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const missing = () => Response.json({ error: "Not found." }, { status: 404 });
  const user = await currentUser();
  const admin = await isAdmin();
  if (!user && !admin) return missing();
  const file = await readFile((await params).id);
  if (!file || !(admin || (user && (await mayRead(user, file))))) return missing();

  // Uploaded by a stranger, so nothing in it is allowed to run. A PDF opens in the
  // browser's own viewer; every other format is handed over as a download.
  const disposition = file.type === "application/pdf" ? "inline" : "attachment";
  return new Response(new Uint8Array(file.bytes), {
    headers: {
      "Content-Type": file.type,
      "Content-Disposition": `${disposition}; filename*=UTF-8''${encodeURIComponent(file.name)}`,
      "Content-Security-Policy": "default-src 'none'; sandbox",
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, no-store",
    },
  });
}

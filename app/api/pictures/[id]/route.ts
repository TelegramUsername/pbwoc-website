import { readFile } from "@/lib/files";

/**
 * A maintainer's profile picture, for anyone: it is shown on the public list of projects.
 * Only pictures are served from here. Every other upload stays behind /api/files.
 */
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const file = await readFile((await params).id);
  if (!file || file.document !== "picture" || !file.type.startsWith("image/")) {
    return Response.json({ error: "Not found." }, { status: 404 });
  }
  return new Response(new Uint8Array(file.bytes), {
    headers: {
      "Content-Type": file.type,
      "Content-Security-Policy": "default-src 'none'; sandbox",
      "X-Content-Type-Options": "nosniff",
      // A new upload gets a new address, so one address never changes what it shows.
      "Cache-Control": "public, max-age=31536000, immutable",
    },
  });
}

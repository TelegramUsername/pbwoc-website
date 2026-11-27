import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/auth";
import { parseRepo, runCheck, type Row } from "@/lib/barcheck";
import { db, mongoConfigured } from "@/lib/mongo";
import { withinHourlyLimit } from "@/lib/rate-limit";

/** A repository's answers barely change within a few hours, and every reuse saves five GitHub calls. */
const CACHE_MS = 6 * 60 * 60 * 1000;
/** Bump when the wording or the rules in lib/barcheck.ts change, so old answers are not served. */
const CACHE_VERSION = 2;

type Cached = { _id: string; version?: number; rows: Row[]; fetchedAt: Date };

async function cacheCollection() {
  return (await db()).collection<Cached>("bar_checks");
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const repo = parseRepo(url.searchParams.get("repo") ?? "");
  if (!repo) return NextResponse.json({ error: "Not a repository." }, { status: 400 });

  const key = repo.toLowerCase();
  // Only a signed-in reviewer may skip the cache.
  const fresh = url.searchParams.has("fresh") && (await isAdmin());
  const cache = mongoConfigured() ? await cacheCollection().catch(() => null) : null;

  if (cache && !fresh) {
    const hit = await cache.findOne({ _id: key }).catch(() => null);
    if (hit && hit.version === CACHE_VERSION && Date.now() - hit.fetchedAt.getTime() < CACHE_MS) {
      return NextResponse.json({ rows: hit.rows, cached: true });
    }
  }

  if (!(await withinHourlyLimit(request.headers, "bar-check"))) {
    return NextResponse.json({ error: "Too many checks from this address." }, { status: 429 });
  }

  try {
    const rows = await runCheck(repo, process.env.GITHUB_TOKEN);
    await cache
      ?.updateOne(
        { _id: key },
        { $set: { rows, version: CACHE_VERSION, fetchedAt: new Date() } },
        { upsert: true },
      )
      .catch(() => null);
    return NextResponse.json({ rows, cached: false });
  } catch (error) {
    const code = error instanceof Error ? error.message : "";
    if (code === "404") return NextResponse.json({ error: "Not found." }, { status: 404 });
    if (code === "403" || code === "429") {
      return NextResponse.json({ error: "GitHub limit reached." }, { status: 429 });
    }
    return NextResponse.json({ error: "GitHub did not answer." }, { status: 502 });
  }
}

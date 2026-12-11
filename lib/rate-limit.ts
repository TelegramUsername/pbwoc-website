import { createHash } from "node:crypto";
import { db, mongoConfigured } from "./mongo";

/**
 * Requests allowed per hour, per endpoint. `each` is per network, `total` is for the
 * whole site. The total is what actually protects the inbox and the database: a per-network
 * limit alone is easy to get around by changing network.
 *
 * Sign-in has no total on purpose. With one, anybody could lock the organisers out by
 * using it up.
 */
export const LIMITS = {
  apply: { each: 10, total: 150 },
  sponsor: { each: 10, total: 60 },
  contact: { each: 3, total: 25 },
  notify: { each: 10, total: 400 },
  /** Uncached checks only. Cached answers are free. */
  "bar-check": { each: 20, total: 600 },
  /** Signing in. No total, for the same reason as the admin sign-in below. */
  session: { each: 400 },
  /** Saving a profile step, uploading or replacing a file, applying, selecting. */
  "account-write": { each: 3000 },
  "admin-login": { each: 10 },
  "admin-write": { each: 600 },
  /** Decision emails. One per project, plus the odd correction. */
  "admin-send": { each: 150 },
} satisfies Record<string, { each: number; total?: number }>;

export type Bucket = keyof typeof LIMITS;

type Counter = { _id: string; count: number; expiresAt: Date };

let indexed: Promise<unknown> | null = null;

async function counters() {
  const collection = (await db()).collection<Counter>("rate_limits");
  // Lets MongoDB delete old counters by itself.
  indexed ??= collection.createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 });
  await indexed;
  return collection;
}

/**
 * Who a request counts as. IPv4 is the address. IPv6 is cut to its /64, because one
 * home or phone connection owns that whole range and can hop around inside it freely.
 */
export function networkOf(headers: Headers): string {
  // pointblank.club sits behind Cloudflare, which names the visitor here. Requests that
  // reach the host directly do not carry it and fall back to the forwarded address.
  const address =
    headers.get("cf-connecting-ip") ??
    headers.get("x-forwarded-for")?.split(",")[0].trim() ??
    "unknown";
  if (!address.includes(":")) return address;

  const [head, tail = ""] = address.toLowerCase().split("::");
  const left = head ? head.split(":") : [];
  const right = tail ? tail.split(":") : [];
  const zeros = Array(Math.max(0, 8 - left.length - right.length)).fill("0");
  const groups = address.includes("::") ? [...left, ...zeros, ...right] : left;
  return `${groups.slice(0, 4).join(":")}::/64`;
}

async function bump(collection: Awaited<ReturnType<typeof counters>>, id: string, hour: number) {
  const counter = await collection.findOneAndUpdate(
    { _id: id },
    { $inc: { count: 1 }, $setOnInsert: { expiresAt: new Date((hour + 2) * 3_600_000) } },
    { upsert: true, returnDocument: "after" },
  );
  return counter?.count ?? 0;
}

/**
 * Counts one use of `bucket` and says whether it is still within both limits.
 * Fails open: if the database is unreachable nobody is locked out.
 */
export async function withinHourlyLimit(headers: Headers, bucket: Bucket): Promise<boolean> {
  if (!mongoConfigured()) return true;
  const limit: { each: number; total?: number } = LIMITS[bucket];
  try {
    const collection = await counters();
    const hour = Math.floor(Date.now() / 3_600_000);

    if ((await bump(collection, `${bucket}:${networkOf(headers)}:${hour}`, hour)) > limit.each) {
      return false;
    }
    // Only requests that passed their own limit count towards the site-wide one, so a
    // single blocked sender cannot use it up for everyone else.
    return !limit.total || (await bump(collection, `${bucket}:all:${hour}`, hour)) <= limit.total;
  } catch {
    return true;
  }
}

/**
 * True if this exact content was already handled in the last day. Remembers a hash,
 * never the content itself.
 */
export async function isRepeat(bucket: Bucket, content: string): Promise<boolean> {
  if (!mongoConfigured()) return false;
  try {
    const collection = await counters();
    const hash = createHash("sha256").update(content).digest("hex").slice(0, 32);
    const result = await collection.updateOne(
      { _id: `${bucket}:repeat:${hash}` },
      { $setOnInsert: { count: 1, expiresAt: new Date(Date.now() + 86_400_000) } },
      { upsert: true },
    );
    return result.upsertedCount === 0;
  } catch {
    return false;
  }
}

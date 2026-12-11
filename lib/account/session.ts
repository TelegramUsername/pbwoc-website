import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { BASE_PATH } from "@/content/site";

export const SESSION_COOKIE = "pbwoc_session";
/** Readable by the page, and says only that someone is signed in. Lets the header show it. */
export const SIGNED_IN_COOKIE = "pbwoc_signed_in";

const DAYS = 5;
const MAX_AGE = DAYS * 24 * 60 * 60;

function secret(): Uint8Array | null {
  const value = process.env.SESSION_SECRET;
  // A short secret would make the cookie forgeable, so it counts as not configured.
  return value && value.length >= 32 ? new TextEncoder().encode(value) : null;
}

export const sessionsConfigured = () => Boolean(secret());

const cookieOptions = {
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: BASE_PATH || "/",
};

/** Signs the person in on this browser for five days. */
export async function startSession(uid: string) {
  const key = secret();
  if (!key) throw new Error("SESSION_SECRET is not set");
  const token = await new SignJWT({})
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(uid)
    .setIssuedAt()
    .setExpirationTime(`${DAYS}d`)
    .sign(key);
  const jar = await cookies();
  jar.set(SESSION_COOKIE, token, { ...cookieOptions, httpOnly: true, maxAge: MAX_AGE });
  jar.set(SIGNED_IN_COOKIE, "1", { ...cookieOptions, maxAge: MAX_AGE });
}

export async function endSession() {
  const jar = await cookies();
  jar.set(SESSION_COOKIE, "", { ...cookieOptions, httpOnly: true, maxAge: 0 });
  jar.set(SIGNED_IN_COOKIE, "", { ...cookieOptions, maxAge: 0 });
}

/** The user ID in a valid, unexpired session cookie, or null. */
export async function sessionUid(): Promise<string | null> {
  const key = secret();
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!key || !token) return null;
  try {
    const { payload } = await jwtVerify(token, key, { algorithms: ["HS256"] });
    return typeof payload.sub === "string" && payload.sub ? payload.sub : null;
  } catch {
    return null;
  }
}

const OUR_HOSTS = new Set(["pointblank.club", "www.pointblank.club", "woc.pointblank.club"]);

/**
 * Whether a request that changes something was sent by our own pages. Browsers attach
 * Origin to these; a form on another site would carry that site's.
 */
export function fromOurPages(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return false;
  try {
    const { hostname, host } = new URL(origin);
    return OUR_HOSTS.has(hostname) || host === request.headers.get("host");
  } catch {
    return false;
  }
}

/** Where to go after signing in. Only paths inside this site are followed. */
export function safeNext(next: unknown, fallback = "/dashboard"): string {
  if (typeof next !== "string") return fallback;
  const path = next.startsWith(BASE_PATH + "/") ? next.slice(BASE_PATH.length) : next;
  // One leading slash, then not another slash or a backslash: rules out other hosts.
  return /^\/[^/\\]/.test(path) && !path.includes("://") ? path : fallback;
}

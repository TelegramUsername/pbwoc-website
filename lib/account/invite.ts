import { SignJWT, jwtVerify } from "jose";
import { BASE_PATH, SITE_URL } from "@/content/site";

const PURPOSE = "maintainer-invite";
const DAYS = 14;

function secret(): Uint8Array | null {
  const value = process.env.SESSION_SECRET;
  return value && value.length >= 32 ? new TextEncoder().encode(value) : null;
}

/**
 * A maintainer's personal sign-in link, which goes in their acceptance email. Whoever
 * opens it has shown they can read that mailbox, so signing in through it, with any
 * method, confirms the address is theirs. That is what makes them a maintainer.
 *
 * `origin` is the site the organiser sent it from, so a link sent from a test deployment
 * leads back to that deployment.
 */
export async function inviteLink(email: string, origin: string | null): Promise<string | null> {
  const key = secret();
  if (!key) return null;
  const token = await new SignJWT({ purpose: PURPOSE, email: email.toLowerCase() })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${DAYS}d`)
    .sign(key);
  const site = origin && isOurs(origin) ? origin + BASE_PATH : SITE_URL;
  return `${site}/signin?mode=signup&invite=${token}`;
}

/** Our own hosts, plus whatever a deployment preview or a local run is served from. */
function isOurs(origin: string): boolean {
  try {
    const { hostname, protocol } = new URL(origin);
    return (
      (protocol === "https:" &&
        // Not the host's own vercel.app address: sign-in windows are refused there.
        /(^|\.)pointblank\.club$|\.netlify\.app$/.test(hostname)) ||
      hostname === "localhost"
    );
  } catch {
    return false;
  }
}

/** The email address a sign-in link was made for, or null if it is forged or has expired. */
export async function emailFromInvite(token: unknown): Promise<string | null> {
  const key = secret();
  if (!key || typeof token !== "string" || token.length > 1024) return null;
  try {
    const { payload } = await jwtVerify(token, key, { algorithms: ["HS256"] });
    return payload.purpose === PURPOSE && typeof payload.email === "string" ? payload.email : null;
  } catch {
    return null;
  }
}

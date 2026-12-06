import { randomBytes } from "node:crypto";

const KEY = process.env.NEXT_PUBLIC_FIREBASE_API_KEY;
const API = "https://identitytoolkit.googleapis.com/v1/accounts";

async function firebase(action: string, body: unknown): Promise<{ ok: boolean; code: string }> {
  const response = await fetch(`${API}:${action}?key=${KEY}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    cache: "no-store",
  });
  const payload = await response.json().catch(() => ({}));
  return { ok: response.ok, code: String(payload?.error?.message ?? "") };
}

/**
 * Gives a maintainer a way in: makes sure an account exists for their email, then has
 * Firebase email them a link to choose a password. Following that link also proves the
 * address is theirs, which is what makes them a maintainer when they sign in.
 *
 * The account is created with a random password nobody ever sees. A maintainer who would
 * rather use Google or GitHub with the same email can ignore the link and do that.
 */
export async function inviteMaintainer(email: string): Promise<{ ok: boolean; error?: string }> {
  if (!KEY) return { ok: false, error: "Sign-in is not set up on the server." };

  const created = await firebase("signUp", {
    email,
    password: randomBytes(32).toString("base64url"),
    returnSecureToken: false,
  });
  if (!created.ok && !created.code.startsWith("EMAIL_EXISTS")) {
    return {
      ok: false,
      error: created.code.startsWith("OPERATION_NOT_ALLOWED")
        ? "Signing in with email is switched off in Firebase."
        : "Firebase would not create that account.",
    };
  }

  const sent = await firebase("sendOobCode", { requestType: "PASSWORD_RESET", email });
  return sent.ok ? { ok: true } : { ok: false, error: "Firebase did not send the email." };
}

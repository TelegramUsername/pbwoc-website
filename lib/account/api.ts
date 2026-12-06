import { BASE_PATH } from "@/content/site";

/** Calls one of this site's own endpoints from the browser. Throws with the server's words. */
export async function send(path: string, method: string, body?: unknown) {
  const response = await fetch(`${BASE_PATH}${path}`, {
    method,
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(payload.error ?? "That did not go through. Try again.");
  return payload;
}

import { runCheck, type Row } from "./barcheck";
import { BASE_PATH } from "@/content/site";

/**
 * What the browser calls. The server answers from its cache or its own GitHub allowance.
 * If it cannot (limit reached, no database), the check runs here instead and spends the
 * visitor's own allowance, so one busy hour on the server does not break the card.
 */
export async function checkRepo(repo: string, fresh = false): Promise<Row[]> {
  const query = new URLSearchParams({ repo });
  if (fresh) query.set("fresh", "1");

  const response = await fetch(`${BASE_PATH}/api/bar-check?${query}`).catch(() => null);
  if (response?.ok) return (await response.json()).rows;
  if (response?.status === 404) throw new Error("404");
  return runCheck(repo);
}

export function checkErrorMessage(error: unknown): string {
  const code = error instanceof Error ? error.message : "";
  if (code === "404") return "Could not find that repository. It has to be public.";
  if (code === "403" || code === "429") {
    return "GitHub's hourly limit is used up for the moment. Try again in a few minutes.";
  }
  return "Could not reach GitHub. Check your connection and try again.";
}

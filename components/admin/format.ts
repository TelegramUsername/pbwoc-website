import { parseRepo } from "@/lib/barcheck";

export const DAY = 86_400_000;

export const cap = (s: string) => s[0].toUpperCase() + s.slice(1);

export function ago(iso: string) {
  const diff = Date.now() - new Date(iso).getTime();
  if (diff < 60_000) return "just now";
  if (diff < 3_600_000) return `${Math.floor(diff / 60_000)}m ago`;
  if (diff < DAY) return `${Math.floor(diff / 3_600_000)}h ago`;
  if (diff < 30 * DAY) return `${Math.floor(diff / DAY)}d ago`;
  return new Date(iso).toLocaleDateString("en", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export function repoSlug(url = "") {
  return parseRepo(url) ?? url.replace(/^https?:\/\//, "");
}

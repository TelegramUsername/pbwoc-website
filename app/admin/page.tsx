import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { isAdmin } from "@/lib/auth";
import { loadEntries } from "@/lib/admin-data";
import { KINDS, type Entry, type Kind } from "@/lib/statuses";
import { mongoConfigured } from "@/lib/mongo";
import Dashboard from "@/components/admin/Dashboard";

export const metadata: Metadata = { title: "Admin", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function AdminPage() {
  if (!(await isAdmin())) redirect("/admin/login");

  let entries: Record<Kind, Entry[]> = { mentor: [], sponsor: [], notify: [] };
  let problem: string | null = null;

  if (!mongoConfigured()) {
    problem = "MONGODB_URI is not set, so there is nothing to read.";
  } else {
    try {
      const loaded = await Promise.all(KINDS.map(loadEntries));
      entries = Object.fromEntries(KINDS.map((kind, i) => [kind, loaded[i]])) as typeof entries;
    } catch (err) {
      console.error("[pbwoc] admin could not read the database", err);
      problem = "Could not reach the database. Check the connection string and network access.";
    }
  }

  return <Dashboard initial={entries} problem={problem} />;
}

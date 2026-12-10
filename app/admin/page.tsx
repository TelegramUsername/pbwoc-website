import { redirect } from "next/navigation";
import { isDiscordInvite } from "@/content/emails";
import { isAdmin } from "@/lib/auth";
import { loadEntries } from "@/lib/admin-data";
import { sendTime, serverNotReady } from "@/lib/outbox";
import { KINDS, type Entry, type Kind } from "@/lib/statuses";
import { mongoConfigured } from "@/lib/mongo";
import Dashboard from "@/components/admin/Dashboard";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  if (!(await isAdmin())) redirect("/admin/login");

  let entries: Record<Kind, Entry[]> = { mentor: [], sponsor: [], notify: [] };
  let problem: string | null = null;
  let sendAt: string | null = null;

  if (!mongoConfigured()) {
    problem = "MONGODB_URI is not set, so there is nothing to read.";
  } else {
    try {
      const loaded = await Promise.all(KINDS.map(loadEntries));
      sendAt = (await sendTime())?.toISOString() ?? null;
      entries = Object.fromEntries(KINDS.map((kind, i) => [kind, loaded[i]])) as typeof entries;
    } catch (err) {
      console.error("[pbwoc] admin could not read the database", err);
      problem = "Could not reach the database. Check the connection string and network access.";
    }
  }

  // Shown to signed-in organisers only, so the email they preview is the email that is sent.
  const invite = process.env.MAINTAINER_DISCORD_INVITE;
  return (
    <Dashboard
      initial={entries}
      problem={problem}
      discordInvite={isDiscordInvite(invite) ? invite : null}
      sendAt={sendAt}
      mailProblem={serverNotReady()}
    />
  );
}

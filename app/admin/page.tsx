import { redirect } from "next/navigation";
import { isDiscordInvite } from "@/content/emails";
import { isAdmin } from "@/lib/auth";
import { loadEntries } from "@/lib/admin-data";
import { loadPeople, type Person } from "@/lib/admin-people";
import { sendTime, serverNotReady } from "@/lib/outbox";
import { KINDS, type Entry, type Kind } from "@/lib/statuses";
import { lastCollection, type Collection } from "@/lib/monitor";
import { mongoConfigured } from "@/lib/mongo";
import Dashboard from "@/components/admin/Dashboard";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  if (!(await isAdmin())) redirect("/admin/login");

  let entries: Record<Kind, Entry[]> = { mentor: [], sponsor: [], notify: [] };
  let people: Person[] = [];
  let collection: Collection = null;
  let problem: string | null = null;
  let sendAt: string | null = null;

  if (!mongoConfigured()) {
    problem = "MONGODB_URI is not set, so there is nothing to read.";
  } else {
    try {
      const [loaded, accounts, collected] = await Promise.all([
        Promise.all(KINDS.map(loadEntries)),
        loadPeople(),
        lastCollection(),
      ]);
      people = accounts;
      collection = collected;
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
      people={people}
      collection={collection}
      problem={problem}
      discordInvite={isDiscordInvite(invite) ? invite : null}
      sendAt={sendAt}
      mailProblem={serverNotReady()}
    />
  );
}

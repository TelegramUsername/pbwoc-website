import { db } from "@/lib/mongo";
import { activityFrom, type Activity, type GithubEvent } from "@/lib/monitor-rules";

/** When the project repositories were last read, and whether that went well. */
export type Collection = { at: string; ok: boolean; problems: string[] } | null;

/** What each of these GitHub accounts has done on the project repositories. */
export async function activityOf(githubIds: number[]): Promise<Map<number, Activity>> {
  if (!githubIds.length) return new Map();
  const rows = await (
    await db()
  )
    .collection<GithubEvent>("gh_events")
    .find({ userId: { $in: githubIds } })
    .toArray();
  const byPerson = new Map<number, GithubEvent[]>();
  for (const row of rows) byPerson.set(row.userId, [...(byPerson.get(row.userId) ?? []), row]);
  return new Map([...byPerson].map(([id, events]) => [id, activityFrom(events)]));
}

export async function lastCollection(): Promise<Collection> {
  const run = await (
    await db()
  )
    .collection("gh_runs")
    .find({})
    .sort({ startedAt: -1 })
    .limit(1)
    .next();
  return run
    ? {
        at: new Date(run.finishedAt ?? run.startedAt).toISOString(),
        ok: Boolean(run.ok),
        problems: Array.isArray(run.problems) ? run.problems.map(String).slice(0, 20) : [],
      }
    : null;
}

/**
 * What the collector stores about work on the project repositories, and what the admin
 * panel makes of it. Nothing here flags anyone: a signal is a suggestion to look, and an
 * organiser decides. This file imports nothing, so the scripts can read it as it is.
 */

/** One pull request, or one "can I take this" comment on an issue, on a project repository. */
export type GithubEvent = {
  kind: "pr" | "claim";
  /** owner/name */
  repo: string;
  /** The GitHub account's numeric id, which does not change when a username does. */
  userId: number;
  /** The pull request's number, or the number of the issue that was asked for. */
  number: number;
  title: string;
  state: "open" | "merged" | "closed";
  labels: string[];
  createdAt: Date;
  url: string;
};

/**
 * The lines past which the panel suggests a look. Starting guesses, to be moved once real
 * contributors have been at it for a few days.
 */
export const THRESHOLDS = {
  /** Pull requests closed without merging. */
  closedUnmerged: 4,
  /** Pull requests opened inside any 24 hours. */
  burst: 6,
  /** Projects with a pull request still open, at once. */
  spread: 4,
  /** Issues asked for with no pull request on that project since. */
  abandonedClaims: 4,
  /** How long someone has after asking for an issue before it counts as abandoned. */
  claimGraceDays: 4,
  /** Projects sent a pull request with the same title. */
  sameTitle: 3,
};

/** Labels maintainers use to say a pull request should not have been opened. */
const UNWANTED = /^(spam|invalid|low[- ]quality|slop)$/i;

export type Signal = {
  id: "unwanted" | "closedUnmerged" | "burst" | "spread" | "abandonedClaims" | "sameTitle";
  /** A plain sentence, usable as it is in the reason for a flag. */
  text: string;
  /** The pull requests or comments behind it. */
  links: string[];
};

export type Activity = {
  opened: number;
  merged: number;
  open: number;
  closedUnmerged: number;
  /** Project repositories with at least one pull request. */
  projects: number;
  /** Issues asked for. */
  claims: number;
  signals: Signal[];
  /** The latest pull requests, newest first. */
  recent: { title: string; url: string; repo: string; state: GithubEvent["state"]; at: string }[];
};

const DAY = 86_400_000;
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const sameWords = (title: string) =>
  title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

/** One person's numbers and signals, from every event that carries their GitHub id. */
export function activityFrom(events: GithubEvent[], now = Date.now()): Activity {
  const prs = events
    .filter((event) => event.kind === "pr")
    .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  const claims = events.filter((event) => event.kind === "claim");
  const closed = prs.filter((pr) => pr.state === "closed");
  const open = prs.filter((pr) => pr.state === "open");
  const signals: Signal[] = [];

  const unwanted = prs.filter((pr) => pr.labels.some((label) => UNWANTED.test(label)));
  if (unwanted.length) {
    signals.push({
      id: "unwanted",
      text: `${plural(unwanted.length, "pull request")} labelled spam or invalid by maintainers.`,
      links: unwanted.map((pr) => pr.url),
    });
  }

  if (closed.length >= THRESHOLDS.closedUnmerged) {
    signals.push({
      id: "closedUnmerged",
      text: `${closed.length} of ${plural(prs.length, "pull request")} closed without merging.`,
      links: closed.map((pr) => pr.url),
    });
  }

  // The busiest 24 hours: for each pull request, how many were opened in the day after it.
  const oldestFirst = [...prs].reverse();
  let burst: GithubEvent[] = [];
  oldestFirst.forEach((first, i) => {
    const run = oldestFirst
      .slice(i)
      .filter((pr) => pr.createdAt.getTime() - first.createdAt.getTime() < DAY);
    if (run.length > burst.length) burst = run;
  });
  if (burst.length >= THRESHOLDS.burst) {
    signals.push({
      id: "burst",
      text: `${burst.length} pull requests opened within 24 hours.`,
      links: burst.map((pr) => pr.url),
    });
  }

  const openOn = new Set(open.map((pr) => pr.repo));
  if (openOn.size >= THRESHOLDS.spread) {
    signals.push({
      id: "spread",
      text: `Pull requests open on ${openOn.size} projects at once.`,
      links: open.map((pr) => pr.url),
    });
  }

  const abandoned = claims.filter(
    (claim) =>
      now - claim.createdAt.getTime() > THRESHOLDS.claimGraceDays * DAY &&
      !prs.some((pr) => pr.repo === claim.repo && pr.createdAt >= claim.createdAt),
  );
  if (abandoned.length >= THRESHOLDS.abandonedClaims) {
    signals.push({
      id: "abandonedClaims",
      text: `Asked for ${plural(abandoned.length, "issue")} and opened no pull request on those projects since.`,
      links: abandoned.map((claim) => claim.url),
    });
  }

  const byTitle = new Map<string, GithubEvent[]>();
  for (const pr of prs) {
    const key = sameWords(pr.title);
    if (key) byTitle.set(key, [...(byTitle.get(key) ?? []), pr]);
  }
  for (const same of byTitle.values()) {
    const repos = new Set(same.map((pr) => pr.repo));
    if (repos.size >= THRESHOLDS.sameTitle) {
      signals.push({
        id: "sameTitle",
        text: `The same pull request, "${same[0].title}", sent to ${repos.size} projects.`,
        links: same.map((pr) => pr.url),
      });
    }
  }

  return {
    opened: prs.length,
    merged: prs.filter((pr) => pr.state === "merged").length,
    open: open.length,
    closedUnmerged: closed.length,
    projects: new Set(prs.map((pr) => pr.repo)).size,
    claims: claims.length,
    signals,
    recent: prs.slice(0, 8).map((pr) => ({
      title: pr.title,
      url: pr.url,
      repo: pr.repo,
      state: pr.state,
      at: pr.createdAt.toISOString(),
    })),
  };
}

/** Whether a comment on an issue is someone asking to be given it. */
export const asksForIssue = (body: string) =>
  /(^|\s)\/assign\b|\bassign(ed)?\s+(this\s+|it\s+|the\s+issue\s+)?(to\s+)?me\b|\b(can|could|may|shall)\s+i\s+(please\s+)?(work|take|pick|have|try|do|get)\b|\bi\s*(would|['’]?d)\s+(like|love)\s+to\s+(work|take|contribute|fix|solve|pick)\b|\bi\s*(want|wish)\s+to\s+(work|take|fix|solve|contribute)\b|\b(i['’]?ll|i\s+will|i\s+can|let\s+me)\s+(work|take|fix|pick)\b|\bi['’]?m\s+(working|interested)\b|\bi\s+am\s+(working|interested)\b|\bplease\s+assign\b|\bassign\s+me\b/i.test(
    body,
  );

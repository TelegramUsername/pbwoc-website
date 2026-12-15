// Reads what has happened on the PBWoC project repositories and stores it for the admin
// panel: pull requests, and comments asking to be given an issue. Public data only.
//
//   node scripts/collect-github.mjs            the scheduled run, several times a day
//   node scripts/collect-github.mjs --dry      print what it would store, and store nothing
//
// It runs during the contribution window and does nothing outside it. Settings come from the
// environment, or from .env.local on a laptop:
//   MONGODB_URI, MONGODB_DB   where to write
//   GITHUB_TOKEN              a token with no permissions, for the higher request allowance
//   MONITOR_SINCE             a date to count from instead of the window, for trying it out
//   MONITOR_REPOS             owner/name,owner/name to read instead of the accepted projects

import { existsSync, readFileSync } from "node:fs";
import { MongoClient } from "mongodb";
import { STAGES } from "../content/timeline.ts";
import { asksForIssue } from "../lib/monitor-rules.ts";

const env = { ...process.env };
if (existsSync(".env.local")) {
  for (const line of readFileSync(".env.local", "utf8").split("\n")) {
    const at = line.indexOf("=");
    if (at < 1 || line.startsWith("#")) continue;
    env[line.slice(0, at)] ??= line.slice(at + 1).replace(/^["']|["']$/g, "");
  }
}

const dry = process.argv.includes("--dry");
const stage = STAGES.find((item) => item.id === "contributions");
const since = new Date(env.MONITOR_SINCE || stage.start);
const started = new Date();

if (!env.MONITOR_SINCE) {
  // One run after the window closes picks up its last hours. Then there is nothing to do.
  const until = new Date(stage.end).getTime() + 7 * 3_600_000;
  if (started < since || started.getTime() > until) {
    console.log(`Outside the contribution window (${stage.when}). Nothing collected.`);
    process.exit(0);
  }
}

/** Stop this far short of the allowance, so the token is never run dry. */
const KEEP_BACK = 15;
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
let requests = 0;
let remaining = Infinity;

class OutOfRequests extends Error {}

async function github(path) {
  if (remaining <= KEEP_BACK) throw new OutOfRequests();
  await sleep(120);
  requests += 1;
  const response = await fetch(`https://api.github.com${path}`, {
    headers: {
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
      "User-Agent": "pbwoc-activity",
      ...(env.GITHUB_TOKEN && { Authorization: `Bearer ${env.GITHUB_TOKEN}` }),
    },
  });
  const left = Number(response.headers.get("x-ratelimit-remaining"));
  if (Number.isFinite(left)) remaining = left;
  if ((response.status === 403 || response.status === 429) && left === 0) throw new OutOfRequests();
  if (!response.ok) throw new Error(`GitHub answered ${response.status} for ${path}`);
  return response.json();
}

const person = (user) => user && user.type === "User" && typeof user.id === "number";

/** Pull requests touched since `from`, newest change first, stopping at the first older one. */
async function pullRequests(repo, from) {
  const found = [];
  for (let page = 1; page <= 50; page += 1) {
    const rows = await github(
      `/repos/${repo}/pulls?state=all&sort=updated&direction=desc&per_page=100&page=${page}`,
    );
    for (const pr of rows) {
      if (new Date(pr.updated_at) < from) return found;
      if (!person(pr.user) || new Date(pr.created_at) < since) continue;
      found.push({
        _id: `pr:${repo}#${pr.number}`,
        kind: "pr",
        repo,
        userId: pr.user.id,
        login: pr.user.login,
        number: pr.number,
        title: String(pr.title ?? "").slice(0, 300),
        state: pr.merged_at ? "merged" : pr.state === "open" ? "open" : "closed",
        labels: (pr.labels ?? []).map((label) => String(label.name).toLowerCase()).slice(0, 20),
        createdAt: new Date(pr.created_at),
        url: pr.html_url,
      });
    }
    if (rows.length < 100) return found;
  }
  return found;
}

/** Comments since `from` in which someone asks to be given an issue. */
async function claims(repo, from) {
  const found = [];
  for (let page = 1; page <= 50; page += 1) {
    const rows = await github(
      `/repos/${repo}/issues/comments?since=${from.toISOString()}&sort=created&direction=asc&per_page=100&page=${page}`,
    );
    for (const comment of rows) {
      const issue = /\/issues\/(\d+)#/.exec(comment.html_url ?? "")?.[1];
      // A comment on a pull request has /pull/ in its address, and is not a claim.
      if (!issue || !person(comment.user) || new Date(comment.created_at) < since) continue;
      if (!asksForIssue(String(comment.body ?? "").slice(0, 2000))) continue;
      found.push({
        _id: `claim:${repo}#${issue}:${comment.user.id}`,
        kind: "claim",
        repo,
        userId: comment.user.id,
        login: comment.user.login,
        number: Number(issue),
        title: "",
        state: "open",
        labels: [],
        createdAt: new Date(comment.created_at),
        url: comment.html_url,
      });
    }
    if (rows.length < 100) return found;
  }
  return found;
}

const repoOf = (url) =>
  /^(?:https?:\/\/)?(?:www\.)?github\.com\/([\w.-]+\/[\w.-]+?)(?:\.git)?(?:[/?#]|$)/i
    .exec(String(url ?? "").trim())?.[1]
    ?.toLowerCase();

/** The account a link points at, when it names an organisation or a person and no repository. */
const ownerOf = (url) =>
  /^(?:https?:\/\/)?(?:www\.)?github\.com\/([\w.-]+)\/?(?:[?#]|$)/i
    .exec(String(url ?? "").trim())?.[1]
    ?.toLowerCase();

/** How many of an account's repositories are read, the most recently pushed first. */
const PER_OWNER = 25;

/**
 * Some projects registered a whole organisation. Its repositories that have seen a push
 * since the window opened are the ones contributors can have worked on.
 */
async function reposUnder(owner) {
  const rows = await github(`/users/${owner}/repos?type=owner&sort=pushed&per_page=100`);
  return rows
    .filter((repo) => !repo.fork && !repo.archived && new Date(repo.pushed_at) >= since)
    .slice(0, PER_OWNER)
    .map((repo) => repo.full_name.toLowerCase());
}

const mongo = dry && !env.MONGODB_URI ? null : new MongoClient(env.MONGODB_URI);
await mongo?.connect();
const db = mongo?.db(env.MONGODB_DB || "pbwoc");

const problems = [];
let repos;
if (env.MONITOR_REPOS) {
  repos = env.MONITOR_REPOS.split(",").map((repo) => repo.trim().toLowerCase());
} else {
  const links = (
    await db
      .collection("mentor_applications")
      .find({ status: "accepted" }, { projection: { repoUrl: 1 } })
      .toArray()
  ).map((row) => row.repoUrl);
  const found = new Set(links.map(repoOf).filter(Boolean));
  const owners = new Set(
    links
      .filter((link) => !repoOf(link))
      .map(ownerOf)
      .filter(Boolean),
  );
  for (const owner of owners) {
    try {
      for (const repo of await reposUnder(owner)) found.add(repo);
    } catch (error) {
      problems.push(`${owner}: ${error.message}`);
    }
  }
  repos = [...found];
}

const events = db?.collection("gh_events");
const synced = db?.collection("gh_repos");
if (!dry) await events.createIndex({ userId: 1 });

let stored = 0;

// The repositories read longest ago go first, so one cut short by the allowance is not
// starved by the ones before it in the list.
const last = new Map(
  ((await synced?.find({}).toArray()) ?? []).map((row) => [row._id, row.syncedAt]),
);
repos.sort((a, b) => (last.get(a)?.getTime() ?? 0) - (last.get(b)?.getTime() ?? 0));

for (const repo of repos) {
  // Ten minutes of overlap, so nothing that landed while the last run was going is missed.
  const from = last.get(repo) ? new Date(Math.max(since, last.get(repo) - 600_000)) : since;
  try {
    const found = [...(await pullRequests(repo, from)), ...(await claims(repo, from))];
    if (dry) {
      console.log(`\n${repo}: ${found.length} since ${from.toISOString()}`);
      for (const event of found) {
        console.log(
          `  ${event.kind === "pr" ? event.state.padEnd(6) : "claim "} ${event.login.padEnd(22)} #${event.number} ${event.title}`,
        );
      }
      continue;
    }
    if (found.length) {
      await events.bulkWrite(
        found.map(({ _id, createdAt, ...rest }) => ({
          updateOne: {
            filter: { _id },
            // The first time someone asked for an issue is the one that counts.
            update: { $set: { ...rest, seenAt: started }, $setOnInsert: { createdAt } },
            upsert: true,
          },
        })),
        { ordered: false },
      );
    }
    stored += found.length;
    await synced.updateOne(
      { _id: repo },
      { $set: { syncedAt: started, problem: null } },
      { upsert: true },
    );
  } catch (error) {
    if (error instanceof OutOfRequests) {
      problems.push(`Ran out of GitHub requests at ${repo}. The rest wait for the next run.`);
      break;
    }
    problems.push(`${repo}: ${error.message}`);
    if (!dry) {
      await synced.updateOne({ _id: repo }, { $set: { problem: error.message } }, { upsert: true });
    }
  }
}

const summary = {
  startedAt: started,
  finishedAt: new Date(),
  repos: repos.length,
  stored,
  requests,
  problems,
  ok: problems.length === 0,
};
if (!dry) await db.collection("gh_runs").insertOne(summary);
console.log(
  `${dry ? "Dry run. " : ""}${repos.length} repositories, ${stored} rows stored, ${requests} requests${
    Number.isFinite(remaining) ? `, ${remaining} left this hour` : ""
  }.`,
);
for (const problem of problems) console.log(`  problem: ${problem}`);
await mongo?.close();
// A run where nothing could be read should show red in the workflow list.
if (repos.length && problems.length >= repos.length) process.exit(1);

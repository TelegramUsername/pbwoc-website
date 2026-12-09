// The rules that turn collected GitHub activity into numbers and signals:
//   node scripts/test-monitor.mjs
// Nothing here touches the network or the database.

import assert from "node:assert/strict";
import { activityFrom, asksForIssue, THRESHOLDS } from "../lib/monitor-rules.ts";

const DAY = 86_400_000;
const now = Date.parse("2026-12-25T12:00:00Z");
let n = 0;
const pr = (extra = {}) => {
  n += 1;
  return {
    kind: "pr",
    repo: "org/one",
    userId: 1,
    number: n,
    title: `Change ${n}`,
    state: "open",
    labels: [],
    createdAt: new Date(now - n * 2 * DAY),
    url: `https://github.com/org/one/pull/${n}`,
    ...extra,
  };
};
const claim = (extra = {}) => ({ ...pr(), kind: "claim", title: "", ...extra });
const ids = (events) => activityFrom(events, now).signals.map((signal) => signal.id);

// Asking for an issue
for (const yes of [
  "Can I work on this?",
  "please assign this to me",
  "/assign",
  "I'd like to work on this issue",
  "I would love to take this up",
  "Hey, could I take this one?",
  "assign me",
  "I'm interested in this, I am working on a fix",
  "I want to fix this",
]) {
  assert.ok(asksForIssue(yes), `"${yes}" asks for the issue`);
}
for (const no of [
  "This also happens on Firefox.",
  "Thanks, that fixed it for me",
  "The assignment operator is wrong here",
  "Can you share the logs?",
  "I think the bug is in the parser",
]) {
  assert.ok(!asksForIssue(no), `"${no}" does not`);
}

// Numbers
const mixed = [
  pr({ state: "merged" }),
  pr({ state: "merged", repo: "org/two" }),
  pr({ state: "closed" }),
  pr(),
  claim(),
];
const counted = activityFrom(mixed, now);
assert.deepEqual(
  [
    counted.opened,
    counted.merged,
    counted.open,
    counted.closedUnmerged,
    counted.projects,
    counted.claims,
  ],
  [4, 2, 1, 1, 2, 1],
  "pull requests and issue requests are counted",
);
assert.deepEqual(counted.signals, [], "ordinary work raises nothing");
assert.equal(counted.recent.length, 4, "claims are not listed as pull requests");
assert.ok(counted.recent[0].at > counted.recent[3].at, "newest first");
assert.deepEqual(activityFrom([], now).signals, [], "nothing in, nothing out");

// Each signal, one short of its line and then on it
const times = (count, make) => Array.from({ length: count }, (_, i) => make(i));

assert.deepEqual(ids(times(THRESHOLDS.closedUnmerged - 1, () => pr({ state: "closed" }))), []);
assert.deepEqual(ids(times(THRESHOLDS.closedUnmerged, () => pr({ state: "closed" }))), [
  "closedUnmerged",
]);
assert.deepEqual(
  ids(times(THRESHOLDS.closedUnmerged + 3, () => pr({ state: "merged" }))),
  [],
  "merged work is never held against anyone",
);

const within = (i) => pr({ createdAt: new Date(now - DAY + i * 3_600_000), state: "merged" });
assert.deepEqual(ids(times(THRESHOLDS.burst - 1, within)), []);
assert.deepEqual(ids(times(THRESHOLDS.burst, within)), ["burst"]);
assert.deepEqual(
  ids(
    times(THRESHOLDS.burst, (i) =>
      pr({ createdAt: new Date(now - i * 1.1 * DAY), state: "merged" }),
    ),
  ),
  [],
  "the same number spread over days is not a burst",
);

assert.deepEqual(ids(times(THRESHOLDS.spread - 1, (i) => pr({ repo: `org/r${i}` }))), []);
assert.deepEqual(ids(times(THRESHOLDS.spread, (i) => pr({ repo: `org/r${i}` }))), ["spread"]);
assert.deepEqual(
  ids(times(THRESHOLDS.spread + 2, () => pr())),
  [],
  "several open on one project is not spreading thin",
);

const old = new Date(now - (THRESHOLDS.claimGraceDays + 1) * DAY);
const asked = (i) => claim({ repo: `org/c${i}`, createdAt: old });
assert.deepEqual(ids(times(THRESHOLDS.abandonedClaims - 1, asked)), []);
assert.deepEqual(ids(times(THRESHOLDS.abandonedClaims, asked)), ["abandonedClaims"]);
assert.deepEqual(
  ids(
    times(THRESHOLDS.abandonedClaims, (i) =>
      claim({ repo: `org/c${i}`, createdAt: new Date(now - DAY) }),
    ),
  ),
  [],
  "a request from yesterday has not been abandoned",
);
assert.deepEqual(
  ids(
    times(THRESHOLDS.abandonedClaims, (i) => [
      asked(i),
      pr({ repo: `org/c${i}`, createdAt: new Date(old.getTime() + DAY), state: "merged" }),
    ]).flat(),
  ),
  [],
  "nor has one followed by a pull request on that project",
);

const copy = (i) =>
  pr({
    repo: `org/t${i}`,
    title: i ? "fix typo in README" : "Fix typo in README.",
    state: "merged",
  });
assert.deepEqual(ids(times(THRESHOLDS.sameTitle - 1, copy)), []);
assert.deepEqual(ids(times(THRESHOLDS.sameTitle, copy)), ["sameTitle"]);
assert.deepEqual(
  ids(times(THRESHOLDS.sameTitle + 1, () => pr({ title: "Fix typo", state: "merged" }))),
  [],
  "the same title on one project is not the same change sent around",
);

assert.deepEqual(ids([pr({ labels: ["bug"] })]), []);
const spam = activityFrom([pr({ labels: ["spam"], state: "closed" })], now).signals;
assert.equal(spam[0].id, "unwanted", "one pull request labelled spam is enough");
assert.ok(spam[0].links[0].startsWith("https://github.com/"), "with a link to it");

console.log("ok: asking for an issue, the counts, and every signal on both sides of its line");

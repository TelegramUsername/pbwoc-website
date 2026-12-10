// The decision outbox, checked against a running build that was started with
// MAIL_DRY_RUN=1 and a CRON_SECRET, on a test database:
//   MONGODB_DB=pbwoc_staging node scripts/e2e-outbox.mjs http://localhost:3000/woc
// No email leaves the machine. Everything it creates is removed at the end.

import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { MongoClient } from "mongodb";
import { loadEnv } from "./lib.mjs";

const base = process.argv[2] ?? "http://localhost:3000/woc";
const env = loadEnv();
const dbName = env.MONGODB_DB || "pbwoc";
if (dbName === "pbwoc") throw new Error("Not on the live database. Set MONGODB_DB to a test one.");
if (!process.env.CRON_SECRET) throw new Error("Run with the CRON_SECRET the server was given.");

const tag = `e2e-outbox-${Date.now()}`;
const admin = `pbwoc_admin=${createHmac("sha256", env.ADMIN_PASSWORD).update("pbwoc-admin-session-v1").digest("hex")}`;
const call = (path, { method = "POST", body, cookie = admin, bearer } = {}) =>
  fetch(base + path, {
    method,
    headers: {
      ...(cookie && { Cookie: cookie }),
      ...(bearer && { Authorization: `Bearer ${bearer}` }),
      ...(body && { "Content-Type": "application/json" }),
    },
    body: body && JSON.stringify(body),
  });
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const mongo = new MongoClient(env.MONGODB_URI);
await mongo.connect();
const db = mongo.db(dbName);
const rows = db.collection("mentor_applications");
const before = await db.collection("settings").findOne({ _id: "outbox" });
assert.equal(
  await rows.countDocuments({ mailApproved: { $exists: true } }),
  0,
  "the test database has approved emails of its own waiting; not touching it",
);

const make = async (name, status, feedback = "") =>
  (
    await rows.insertOne({
      e2e: tag,
      kind: "mentor",
      name: "Test Maintainer",
      email: `${tag}@example.com`,
      projectName: name,
      repoUrl: "https://github.com/example/none",
      status,
      feedback,
      submittedAt: new Date(),
    })
  ).insertedId;
const patch = (id, body, cookie = admin) =>
  call(`/api/admin/applications/${id}`, {
    method: "PATCH",
    body: { kind: "mentor", ...body },
    cookie,
  });
const row = (id) => rows.findOne({ _id: id });
const at = (ms) =>
  call("/api/admin/outbox", {
    method: "PUT",
    body: { sendAt: new Date(Date.now() + ms).toISOString() },
  });
const run = async (options) => (await call("/api/admin/outbox/run", options)).json();

try {
  const yes = await make("Accepted one", "accepted");
  const no = await make("Rejected one", "rejected", "The repository has no licence.");
  const bare = await make("Rejected without a note", "rejected");
  const undecided = await make("Still new", "new");

  // Who may touch it
  assert.equal((await call("/api/admin/outbox/run", { cookie: null })).status, 401);
  assert.equal(
    (await call("/api/admin/outbox/run", { cookie: null, bearer: "wrong-secret-wrong-secret" }))
      .status,
    401,
  );
  assert.equal(
    (await call("/api/admin/outbox", { method: "PUT", body: { sendAt: null }, cookie: null }))
      .status,
    401,
  );
  assert.equal(
    (await patch(yes, { approved: true }, null)).status,
    401,
    "approving needs an organiser",
  );

  // Approving
  assert.equal(
    (await patch(bare, { approved: true })).status,
    409,
    "a rejection without feedback cannot be approved",
  );
  assert.equal(
    (await patch(undecided, { approved: true })).status,
    409,
    "nor can a project with no decision",
  );
  assert.equal((await patch(yes, { approved: true })).status, 200);
  assert.equal((await patch(no, { approved: true })).status, 200);
  assert.ok((await row(yes)).mailApproved, "an approval is stored");
  assert.equal((await patch(no, { feedback: "The repository has no licence file." })).status, 200);
  assert.equal((await row(no)).mailApproved, undefined, "editing the note withdraws the approval");
  assert.equal((await patch(no, { approved: true })).status, 200);
  assert.equal((await patch(yes, { status: "shortlisted" })).status, 200);
  assert.equal((await row(yes)).mailApproved, undefined, "so does changing the decision");
  await patch(yes, { status: "accepted", approved: true });
  assert.equal((await patch(no, { notes: "internal" })).status, 200);
  assert.ok((await row(no)).mailApproved, "internal notes do not");

  // Nothing goes before a time is set, or before it comes
  await call("/api/admin/outbox", { method: "PUT", body: { sendAt: null } });
  let result = await run();
  assert.deepEqual([result.due, result.sent], [false, 0], "with no time set nothing is sent");
  assert.equal(
    (await call("/api/admin/outbox", { method: "PUT", body: { sendAt: "soon" } })).status,
    400,
  );
  assert.equal((await at(6000)).status, 200);
  result = await run();
  assert.deepEqual([result.due, result.sent], [false, 0], "before the time nothing is sent");
  result = await run({ cookie: null, bearer: process.env.CRON_SECRET });
  assert.deepEqual([result.due, result.sent], [false, 0], "whoever asks");
  assert.equal((await row(yes)).decisionSent, undefined);

  // At the time, everything approved goes, once
  const due = Date.now() + 6000;
  while (Date.now() < due - 5500) await sleep(100);
  await sleep(6100);
  result = await run({ cookie: null, bearer: process.env.CRON_SECRET });
  assert.deepEqual(
    [result.due, result.sent, result.failed, result.remaining],
    [true, 2, 0, 0],
    "once the time has come the scheduled job sends both approved emails",
  );
  assert.equal(result.entries, undefined, "and is told nothing about the applicants");
  assert.equal((await row(yes)).decisionSent.status, "accepted");
  assert.equal((await row(no)).decisionSent.status, "rejected");
  assert.equal((await row(bare)).decisionSent, undefined, "what was not approved stays unsent");
  assert.equal((await row(yes)).mailApproved, undefined);
  assert.equal(
    (await db.collection("settings").findOne({ _id: "outbox" })).sendAt,
    null,
    "the time is cleared when the queue is empty",
  );
  result = await run();
  assert.deepEqual([result.due, result.sent], [false, 0], "a second run sends nothing again");

  // Several callers at the same second: each email still goes exactly once
  const many = [];
  for (let i = 0; i < 9; i += 1) many.push(await make(`Batch ${i}`, "accepted"));
  for (const id of many) await patch(id, { approved: true });
  await at(-1000);
  let sent = 0;
  for (let round = 0; round < 10; round += 1) {
    const results = await Promise.all([
      run(),
      run(),
      run({ cookie: null, bearer: process.env.CRON_SECRET }),
    ]);
    sent += results.reduce((sum, r) => sum + (r.sent ?? 0), 0);
    if ((await rows.countDocuments({ e2e: tag, mailApproved: { $exists: true } })) === 0) break;
  }
  assert.equal(sent, 9, "nine approved emails, three callers at once, nine sent in all");
  assert.equal(
    await rows.countDocuments({
      e2e: tag,
      projectName: /^Batch/,
      "decisionSent.status": "accepted",
    }),
    9,
  );
  assert.equal(
    await rows.countDocuments({ e2e: tag, mailSending: { $exists: true } }),
    0,
    "none left half-sent",
  );

  // A second email to someone already written to has to be approved again
  assert.equal((await patch(yes, { approved: true })).status, 200);
  await at(-1000);
  result = await run();
  assert.equal(result.sent, 1, "an approved second email goes out");

  console.log(
    "ok: who may send, approving and withdrawing, nothing before the time, everything once at it, several callers at once",
  );
} finally {
  await rows.deleteMany({ e2e: tag });
  await db
    .collection("settings")
    .updateOne({ _id: "outbox" }, { $set: { sendAt: before?.sendAt ?? null } }, { upsert: true });
  await mongo.close();
}

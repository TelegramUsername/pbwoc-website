// Walks the whole loop against a running site: submit the form, sign in to the admin,
// change a status, save notes and feedback, preview the decision email (without sending
// it), run the bar check. Removes the row it created.
//   node scripts/e2e.mjs [base-url]
import assert from "node:assert/strict";
import { MongoClient } from "mongodb";
import { launch, loadEnv } from "./lib.mjs";

const base = process.argv[2] ?? "http://localhost:3000/woc";
const env = loadEnv();
const marker = `e2e-${Date.now()}`;

const submit = await fetch(`${base}/api/apply`, {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({
    name: "End To End",
    email: `${marker}@example.com`,
    projectName: marker,
    repoUrl: "https://github.com/pointblank-club/vestigo",
    description: "Created by scripts/e2e.mjs.",
    expectations: "To be deleted at the end of the run.",
    agreedToRules: "on",
  }),
});
// Once maintainer registration has closed, the form is refused. The rest of the run still
// needs a registration to work on, so one is written straight to the database.
if (submit.status === 403) {
  assert.match((await submit.json()).error, /registration closed/, "the closed form says why");
  const direct = await new MongoClient(env.MONGODB_URI).connect();
  await direct
    .db(env.MONGODB_DB)
    .collection("mentor_applications")
    .insertOne({
      kind: "mentor",
      status: "new",
      notes: "",
      name: "End To End",
      email: `${marker}@example.com`,
      projectName: marker,
      repoUrl: "https://github.com/pointblank-club/vestigo",
      description: "Created by scripts/e2e.mjs.",
      expectations: "To be deleted at the end of the run.",
      submittedAt: new Date(),
    });
  await direct.close();
} else {
  assert.equal(submit.status, 200, "form submission");
}
const formWas = submit.status === 403 ? "form (closed)" : "form";

const unauth = await fetch(`${base}/api/admin/applications/000000000000000000000000`, {
  method: "PATCH",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ kind: "mentor", status: "accepted" }),
});
assert.equal(unauth.status, 401, "admin API refuses anonymous writes");

const browser = await launch();
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await page.goto(`${base}/admin`);
  assert.match(page.url(), /\/admin\/login$/, "admin redirects to login");

  await page.fill("#password", "definitely-wrong");
  await page.click("button[type=submit]");
  await page.waitForSelector("p[role=alert]");

  await page.fill("#password", env.ADMIN_PASSWORD);
  await page.click("button[type=submit]");
  await page.waitForSelector(".adm-table");

  await page.click(`text=${marker}`);
  await page.waitForSelector(".adm-drawer");
  await page.click(".adm-seg >> text=Rejected");
  await page.fill("#adm-notes", "Checked by the end to end run.");
  await page.click("#adm-notes ~ div >> text=Save");
  await page.fill("#adm-feedback", `Feedback written by ${marker}.`);
  await page.click("#adm-feedback ~ div >> text=Save");
  await page.waitForSelector("text=Preview email");

  // The preview must show the saved feedback and none of the internal notes. Not sent:
  // the address is made up, and a test should not put mail in anyone's inbox.
  await page.click("text=Preview email");
  const preview = await page.innerText(".adm-mail-body");
  assert.ok(preview.includes(`Feedback written by ${marker}.`), "preview carries the feedback");
  assert.ok(!preview.includes("Checked by the end to end run."), "preview leaves out notes");
  await page.click(".adm-modal-foot >> text=Back");

  await page.click("text=Run it");
  await page.waitForSelector(".adm-check", { timeout: 20_000 });

  await page.reload();
  await page.waitForSelector(".adm-table");
  const row = await page.innerText(`tr:has-text("${marker}")`);
  assert.match(row, /Rejected/, "status survives a reload");

  // The contributor notify list takes an address once, however often it is entered.
  for (let i = 0; i < 2; i++) {
    const notify = await fetch(`${base}/api/notify`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: `${marker}@example.com` }),
    });
    assert.equal(notify.status, 200, "notify sign-up");
  }
  const check = await new MongoClient(env.MONGODB_URI).connect();
  const rows = await check
    .db(env.MONGODB_DB)
    .collection("notify_list")
    .countDocuments({ email: `${marker}@example.com` });
  await check.close();
  assert.equal(rows, 1, "one row per address");

  console.log(`ok: ${formWas}, admin, status, notes, email preview, bar check, notify list`);
} finally {
  await browser.close();
  const client = await new MongoClient(env.MONGODB_URI).connect();
  await client
    .db(env.MONGODB_DB)
    .collection("mentor_applications")
    .deleteMany({ projectName: marker });
  // The notify list sign-up made above, which would otherwise pile up run after run.
  await client
    .db(env.MONGODB_DB)
    .collection("notify_list")
    .deleteMany({ email: `${marker}@example.com` });
  await client.close();
}

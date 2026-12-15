// The pages as a person uses them, in a real browser, with real Firebase password accounts:
//   MONGODB_DB=pbwoc_staging node scripts/e2e-real.mjs https://pbwoc.netlify.app/woc
// The other tests sign people in by writing the session cookie themselves, which is quick
// but never touches Firebase or the forms. This one types into the forms: a contributor on
// a phone, then a maintainer who arrives by their sign-in link on a laptop.
//
// The one thing it cannot do is GitHub's own sign-in window, so it sets the GitHub account
// in the database at that step. Everything it creates is removed at the end, the Firebase
// accounts included. It refuses to run against the live database.

import assert from "node:assert/strict";
import { deflateSync, crc32 } from "node:zlib";
import { SignJWT } from "jose";
import { GridFSBucket, MongoClient, ObjectId } from "mongodb";
import { launch, loadEnv } from "./lib.mjs";

const base = process.argv[2] ?? "http://localhost:3000/woc";
const site = new URL(base);
const env = loadEnv();
const dbName = env.MONGODB_DB || "pbwoc";
if (dbName === "pbwoc") throw new Error("Not on the live database. Set MONGODB_DB to a test one.");

const tag = `real-${Date.now()}`;
const PASSWORD = `Pw-${tag}-x9`;
const contributorEmail = `pbwoc-${tag}-c@example.com`;
const maintainerEmail = `pbwoc-${tag}-m@example.com`;

const mongo = new MongoClient(env.MONGODB_URI);
await mongo.connect();
const db = mongo.db(dbName);
const users = db.collection("users");

/** A real PNG of a given size in pixels, and a PDF padded to a given size in bytes. */
function png(side = 96) {
  const chunk = (type, data) => {
    const body = Buffer.concat([Buffer.from(type), data]);
    const length = Buffer.alloc(4);
    length.writeUInt32BE(data.length);
    const sum = Buffer.alloc(4);
    sum.writeUInt32BE(crc32(body));
    return Buffer.concat([length, body, sum]);
  };
  const head = Buffer.alloc(13);
  head.writeUInt32BE(side, 0);
  head.writeUInt32BE(side, 4);
  head[8] = 8;
  head[9] = 2;
  const raw = Buffer.alloc(side * (1 + side * 3), 120);
  for (let y = 0; y < side; y += 1) raw[y * (1 + side * 3)] = 0;
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", head),
    chunk("IDAT", deflateSync(raw)),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}
const pdf = (bytes) =>
  Buffer.concat([Buffer.from("%PDF-1.4\n"), Buffer.alloc(bytes, "a"), Buffer.from("\n%%EOF")]);

/** Removes a Firebase account made by this run, by signing in to it and deleting it. */
async function forget(email) {
  const key = env.NEXT_PUBLIC_FIREBASE_API_KEY;
  const call = (method, body) =>
    fetch(`https://identitytoolkit.googleapis.com/v1/accounts:${method}?key=${key}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Referer: site.origin + "/" },
      body: JSON.stringify(body),
    }).then((response) => response.json());
  const signedIn = await call("signInWithPassword", {
    email,
    password: PASSWORD,
    returnSecureToken: true,
  });
  if (signedIn.idToken) await call("delete", { idToken: signedIn.idToken });
  return Boolean(signedIn.idToken);
}

const problems = [];
function watch(page, who) {
  page.on("pageerror", (error) => problems.push(`${who}: page error: ${error.message}`));
  page.on("response", (response) => {
    if (response.status() >= 500) problems.push(`${who}: ${response.status()} ${response.url()}`);
  });
}
const step = (text) => console.log(`  ${text}`);

/** The account the site made for an email, once it has. */
async function accountOf(email) {
  for (let i = 0; i < 40; i += 1) {
    const found = await users.findOne({ email });
    if (found) return found;
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error(`no account was made for ${email}`);
}

// A project for the maintainer to arrive at, registered from their address and accepted.
const project = (
  await db.collection("mentor_applications").insertOne({
    e2e: tag,
    kind: "mentor",
    name: "Real Maintainer",
    email: maintainerEmail,
    projectName: `Zz real run ${tag}`,
    repoUrl: "https://github.com/example/real-run",
    description: "A project that exists only for the length of this run.",
    expectations: "Nothing. It is here to be applied to once.",
    maintainers: "https://github.com/example",
    status: "accepted",
    submittedAt: new Date(),
  })
).insertedId;

const browser = await launch();
try {
  // ---------------------------------------------------------------- a contributor, on a phone
  console.log("contributor, on a phone");
  const phone = await browser.newContext({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
    deviceScaleFactor: 3,
    userAgent:
      "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1",
  });
  const c = await phone.newPage();
  watch(c, "contributor");

  await c.goto(`${base}/signup`, { waitUntil: "networkidle" });
  await c.fill("#signup-email", contributorEmail);
  await c.fill("#signup-password", "short");
  await c.locator('[data-side="signup"] button[type=submit]').tap();
  assert.ok(await c.locator("#signup-password-problem").count(), "a short password is turned down");
  await c.fill("#signup-password", PASSWORD);
  await c.locator('[data-side="signup"] button[type=submit]').tap();
  await c.waitForURL(/\/welcome/, { timeout: 30000 });
  step("signed up with an email and password, and landed on setup");
  assert.ok(await c.getByText("Signed in as").count(), "setup says who is signed in");

  await c.locator("button[type=submit]").tap();
  assert.match(await c.locator(".field-problem").first().innerText(), /name/i);
  await c.fill("#profile-name", "Real Contributor");
  // The country, chosen the way a thumb does it: a few letters, then a tap on the list.
  await c.locator("#profile-country").tap();
  await c.locator("#profile-country").pressSequentially("ind", { delay: 40 });
  await c.locator(".country-list li", { hasText: /^India$/ }).tap();
  assert.equal(
    await c.inputValue("#profile-country"),
    "India",
    "a tap on the list picks the country",
  );
  await c.fill(
    "#profile-about",
    "I am a test person who studies computer science and likes small, sharp tools.",
  );
  await c.locator("button[type=submit]").tap();
  await c.waitForSelector("#profile-whyOpenSource");
  step("step 1: name, country picked by tapping the list, about");

  await c.fill(
    "#profile-whyOpenSource",
    "Because the software I use every day was given away by people I will never meet.",
  );
  await c.locator(".domain").first().tap();
  await c.locator("button[type=submit]").tap();
  await c.waitForSelector("#profile-github");
  step("step 2: why open source, and a kind of work");

  await c.locator("button[type=submit]").tap();
  assert.match(await c.locator(".field-problem").first().innerText(), /GitHub/);
  assert.ok(
    await c.locator("#profile-github").isEnabled(),
    "the Connect GitHub button is there to press",
  );
  const contributor = await accountOf(contributorEmail);
  assert.deepEqual(contributor.roles, ["contributor"]);
  await users.updateOne(
    { _id: contributor._id },
    { $set: { github: { id: 800000000 + (Date.now() % 1000000), login: `real-c-${tag}` } } },
  );
  await c.reload({ waitUntil: "networkidle" });
  assert.ok(await c.getByText("Connected as").count(), "setup comes back to the same step");
  // The wrong account connected: it can be taken off again, and the button comes back.
  await c.getByRole("button", { name: /Disconnect/ }).tap();
  await c.waitForSelector("#profile-github", { timeout: 20000 });
  assert.equal(
    (await users.findOne({ _id: contributor._id })).github,
    null,
    "disconnecting clears it",
  );
  await users.updateOne(
    { _id: contributor._id },
    { $set: { github: { id: 800000000 + (Date.now() % 1000000), login: `real-c-${tag}` } } },
  );
  await c.reload({ waitUntil: "networkidle" });
  assert.ok(await c.getByText("Connected as").count());
  // A cv of a realistic size, and one that is too big.
  const cv = c.locator(".profile-resume input[type=file]");
  await cv.setInputFiles({ name: "big.pdf", mimeType: "application/pdf", buffer: pdf(1_200_000) });
  assert.match(await c.locator(".profile-resume .field-problem").innerText(), /larger than 1 MB/);
  await cv.setInputFiles({ name: "cv.pdf", mimeType: "application/pdf", buffer: pdf(350_000) });
  await c.waitForSelector(".profile-resume .file-current", { timeout: 30000 });
  await c.locator("button[type=submit]").tap();
  await c.waitForSelector("#profile-adult");
  step("step 3: GitHub (set by hand), a 350 KB cv uploaded, an oversized one refused");

  const finish = c.locator("button[type=submit]");
  assert.ok(await finish.isDisabled(), "Finish waits for the boxes");
  await c.locator("#profile-adult").tap();
  await c.locator("#profile-agreed").tap();
  assert.ok(await finish.isEnabled());
  await finish.tap();
  await c.waitForURL(/\/dashboard$/, { timeout: 30000 });
  step("step 4: confirmed, and landed on the dashboard");

  const card = c.locator(".project", { hasText: `Zz real run ${tag}` });
  await card.scrollIntoViewIfNeeded();
  await card.getByRole("button", { name: "Apply" }).tap();
  await c.locator("dialog[open]").getByRole("button", { name: "Apply" }).tap();
  // Applying takes them to their applications, where the documents are uploaded.
  await c.waitForURL(/\/dashboard\/mine/, { timeout: 20000 });
  await c
    .locator(".file-field input[type=file]")
    .first()
    .setInputFiles({ name: "proposal.pdf", mimeType: "application/pdf", buffer: pdf(120_000) });
  await c.waitForSelector(".file-current", { timeout: 30000 });
  step("applied to a project and uploaded a proposal");

  await c.goto(`${base}/dashboard/account`, { waitUntil: "networkidle" });
  await c.getByRole("button", { name: "Sign out" }).tap();
  await c.waitForURL((url) => !url.pathname.includes("dashboard"), { timeout: 20000 });
  await c.goto(`${base}/dashboard`, { waitUntil: "networkidle" });
  assert.match(c.url(), /\/signin/, "signed out means signed out");
  await c.fill("#signin-email", contributorEmail);
  await c.fill("#signin-password", "not the password");
  await c.locator('[data-side="signin"] button[type=submit]').tap();
  await c
    .locator('[data-side="signin"] [role=alert], [data-side="signin"] .field-problem')
    .first()
    .waitFor({ timeout: 20000 });
  await c.fill("#signin-password", PASSWORD);
  await c.locator('[data-side="signin"] button[type=submit]').tap();
  await c.waitForURL(/\/dashboard/, { timeout: 30000 });
  step("signed out, refused with a wrong password, and signed back in");
  await phone.close();

  // ------------------------------------------------- a maintainer, by their link, on a laptop
  console.log("maintainer, by their sign-in link");
  const invite = await new SignJWT({ purpose: "maintainer-invite", email: maintainerEmail })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("14d")
    .sign(new TextEncoder().encode(env.SESSION_SECRET));
  const laptop = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const m = await laptop.newPage();
  watch(m, "maintainer");
  await m.goto(`${base}/signin?mode=signup&invite=${invite}`, { waitUntil: "networkidle" });
  assert.ok(await m.getByText("You were invited as a maintainer").first().isVisible());
  assert.equal(
    await m.inputValue("#signup-email"),
    maintainerEmail,
    "the link fills in the address",
  );
  await m.fill("#signup-password", PASSWORD);
  await m.locator('[data-side="signup"] button[type=submit]').click();
  await m.waitForURL(/\/welcome/, { timeout: 30000 });
  assert.equal(await m.locator(".page-label").innerText(), "Maintainer");
  const maintainer = await accountOf(maintainerEmail);
  assert.deepEqual(maintainer.roles, ["maintainer"], "the link makes them a maintainer");
  step("set a password through the link, and landed on the maintainer's setup");

  // Coming back through the same link later: the form says "sign up" again, and the same
  // password has to simply let them in.
  const again = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const back = await again.newPage();
  watch(back, "maintainer, returning");
  await back.goto(`${base}/signin?mode=signup&invite=${invite}`, { waitUntil: "networkidle" });
  await back.fill("#signup-password", "a different password");
  await back.locator('[data-side="signup"] button[type=submit]').click();
  await back.getByText("That email already has an account").first().waitFor({ timeout: 20000 });
  await back.fill("#signup-password", PASSWORD);
  await back.locator('[data-side="signup"] button[type=submit]').click();
  await back.waitForURL(/\/welcome/, { timeout: 30000 });
  await again.close();
  step("came back through the link, and the same password signed them in");

  await m.fill("#profile-name", "Real Maintainer");
  await m.locator("#profile-country").click();
  await m.locator("#profile-country").pressSequentially("united k", { delay: 30 });
  await m.keyboard.press("Enter");
  assert.equal(await m.inputValue("#profile-country"), "United Kingdom");
  await m.locator("#profile-picture input[type=file]").setInputFiles({
    name: "me.png",
    mimeType: "image/png",
    buffer: png(),
  });
  await m.waitForSelector(".file-picture", { timeout: 30000 });
  await m.waitForFunction(() => document.querySelector(".file-picture")?.naturalWidth > 0);
  await m.fill("#profile-about", "I maintain this project and review most of what is sent to it.");
  await m.fill("#profile-linkedin", "not a profile");
  await m.locator("button[type=submit]").click();
  assert.match(await m.locator(".field-problem").first().innerText(), /LinkedIn/);
  await m.fill("#profile-linkedin", "");
  await m.locator("button[type=submit]").click();
  await m.waitForSelector("#profile-github");
  step("step 1: display name, country by keyboard, picture, bio, LinkedIn and X left empty");

  await users.updateOne(
    { _id: maintainer._id },
    { $set: { github: { id: 810000000 + (Date.now() % 1000000), login: `real-m-${tag}` } } },
  );
  await m.reload({ waitUntil: "networkidle" });
  // With nothing left to fill in, setup opens straight on the last step.
  if (!(await m.locator("#profile-terms").count())) await m.locator("button[type=submit]").click();
  await m.waitForSelector("#profile-terms");
  for (const box of ["adult", "agreed", "terms"]) await m.check(`#profile-${box}`);
  assert.ok(await m.locator("button[type=submit]").isDisabled(), "Finish waits for the last box");
  await m.check("#profile-promo");
  await m.locator("button[type=submit]").click();
  await m.waitForURL(/\/dashboard\/maintain/, { timeout: 30000 });
  step("step 2 and 3: GitHub (set by hand), the four boxes, and on to their projects");

  await m.getByRole("link", { name: new RegExp(`Zz real run ${tag}`) }).click();
  await m.waitForURL(new RegExp(`/dashboard/maintain/${project}`));
  const applicant = m.locator(".applicant", { hasText: "Real Contributor" });
  await applicant.waitFor({ timeout: 20000 });
  for (const name of ["Résumé", "Proposal"]) {
    const href = await applicant.getByRole("link", { name }).getAttribute("href");
    const opened = await laptop.request.get(new URL(href, site.origin).href);
    assert.equal(opened.status(), 200, `the maintainer can open the applicant's ${name}`);
  }
  await applicant.getByRole("button", { name: "Select" }).click();
  await applicant.getByRole("button", { name: /Selected/ }).waitFor({ timeout: 20000 });
  step("saw the applicant, opened their cv and proposal, and selected them");

  await m.getByRole("link", { name: "What applicants upload" }).click();
  await m.waitForURL(/\/form$/);
  const label = m.locator("input").first();
  await label.fill("Proposal and plan");
  await m.getByRole("button", { name: "Save changes" }).click();
  await m.getByText("Saved.").waitFor({ timeout: 20000 });
  step("renamed what applicants are asked for, and saved it");

  const list = await laptop.newPage();
  watch(list, "public list");
  await list.goto(`${base}/projects`, { waitUntil: "networkidle" });
  await list.fill("#project-search", tag);
  await list.locator(".project-tile").first().click();
  const box = list.locator("dialog[open]");
  await box.locator(".maintainer").waitFor({ timeout: 10000 });
  assert.match(await box.locator(".maintainer").innerText(), /Real Maintainer/);
  assert.ok(
    await box
      .locator(".maintainer img")
      .evaluate((image) => image.complete && image.naturalWidth > 0),
    "the maintainer's picture shows on the public list",
  );
  step("the public list shows the maintainer's name, bio and picture");
  await laptop.close();

  assert.deepEqual(problems, [], "no page errors and no server errors along the way");
  console.log("ok: a contributor on a phone and a maintainer by their link, end to end");
} finally {
  await browser.close();
  const made = await users.find({ email: { $in: [contributorEmail, maintainerEmail] } }).toArray();
  const applications = await db
    .collection("applications")
    .find({ $or: [{ uid: { $in: made.map((u) => u._id) } }, { projectId: String(project) }] })
    .toArray();
  const files = [
    ...made.flatMap((u) => [u.resume?.id, u.picture?.id]),
    ...applications.flatMap((a) => Object.values(a.files ?? {}).map((file) => file.id)),
  ].filter(Boolean);
  const bucket = new GridFSBucket(db, { bucketName: "uploads" });
  for (const id of files) await bucket.delete(new ObjectId(id)).catch(() => {});
  await db.collection("applications").deleteMany({ _id: { $in: applications.map((a) => a._id) } });
  await users.deleteMany({ _id: { $in: made.map((u) => u._id) } });
  await db.collection("mentor_applications").deleteOne({ _id: project });
  const gone = [await forget(contributorEmail), await forget(maintainerEmail)];
  console.log(
    `cleaned up: ${made.length} accounts, ${files.length} files, Firebase accounts removed: ${gone.filter(Boolean).length}`,
  );
  if (problems.length) console.log("seen along the way:\n  " + problems.join("\n  "));
  await mongo.close();
}

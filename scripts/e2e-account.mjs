// Sign-in, sessions, profile and the account pages, checked against a running build:
//   node scripts/e2e-account.mjs http://localhost:3000/woc
// Real Google and GitHub sign-in cannot be driven from a script, so this signs test users in
// by writing their session cookie itself, with the same secret the server uses. Everything it
// creates is removed at the end.

import assert from "node:assert/strict";
import { generateKeyPair, SignJWT } from "jose";
import { MongoClient } from "mongodb";
import { launch, loadEnv } from "./lib.mjs";

const base = process.argv[2] ?? "http://localhost:3000/woc";
const origin = new URL(base).origin;
const env = loadEnv();
const tag = `e2e-acct-${Date.now()}`;
const secret = new TextEncoder().encode(env.SESSION_SECRET);

const cookieFor = async (uid, expires = "5d") =>
  `pbwoc_session=${await new SignJWT({}).setProtectedHeader({ alg: "HS256" }).setSubject(uid).setIssuedAt().setExpirationTime(expires).sign(secret)}`;

const call = (path, { cookie, method = "GET", body, from = origin } = {}) =>
  fetch(base + path, {
    method,
    redirect: "manual",
    headers: {
      ...(cookie && { Cookie: cookie }),
      ...(from && { Origin: from }),
      ...(body && { "Content-Type": "application/json" }),
    },
    body: body && JSON.stringify(body),
  });
const goesTo = (response) =>
  new URL(response.headers.get("location"), base).pathname +
  new URL(response.headers.get("location"), base).search;

const mongo = new MongoClient(env.MONGODB_URI);
await mongo.connect();
const db = mongo.db(env.MONGODB_DB || "pbwoc");
const users = db.collection("users");
const newUser = (uid, extra = {}) => ({
  _id: uid,
  email: `${uid}@example.com`,
  name: "Test Person",
  photo: null,
  providers: ["google.com"],
  github: null,
  roles: ["contributor"],
  country: "",
  adult: false,
  agreedToRulesAt: null,
  profileDoneAt: null,
  createdAt: new Date(),
  lastSeenAt: new Date(),
  ...extra,
});

const browser = await launch();
try {
  // Signed out
  let r = await call("/dashboard");
  assert.equal(
    goesTo(r),
    "/woc/signin?next=%2Fdashboard",
    "a signed-out visitor is sent to sign in, and back afterwards",
  );
  assert.equal((await call("/api/me")).status, 401, "no profile without a session");
  assert.equal(
    (await call("/signup")).headers.get("location").includes("/signin?mode=signup"),
    true,
    "/signup is the other side of /signin",
  );
  for (const page of ["/signin", "/dashboard", "/welcome"]) {
    assert.match(
      (await call(page)).headers.get("x-robots-tag") ?? "",
      /noindex/,
      `${page} is kept out of search`,
    );
  }

  // Signing in: only a token Google signed for this project is accepted
  r = await call("/api/session", { method: "POST", body: { idToken: "not-a-token" } });
  assert.equal(r.status, 401, "a made-up token is refused");
  assert.equal(r.headers.get("set-cookie"), null, "and sets no cookie");
  const { privateKey } = await generateKeyPair("RS256");
  const forged = await new SignJWT({ email: "x@example.com" })
    .setProtectedHeader({ alg: "RS256", kid: "nope" })
    .setSubject("someone")
    .setAudience(env.NEXT_PUBLIC_FIREBASE_PROJECT_ID)
    .setIssuer(`https://securetoken.google.com/${env.NEXT_PUBLIC_FIREBASE_PROJECT_ID}`)
    .setExpirationTime("1h")
    .sign(privateKey);
  assert.equal(
    (await call("/api/session", { method: "POST", body: { idToken: forged } })).status,
    401,
    "a token signed by someone else is refused",
  );
  assert.equal(
    (
      await call("/api/session", {
        method: "POST",
        body: { idToken: "x" },
        from: "https://evil.example",
      })
    ).status,
    403,
    "another site's origin is refused",
  );
  assert.equal(
    (await call("/api/session", { method: "POST", body: { idToken: "x" }, from: null })).status,
    403,
    "a request with no origin is refused",
  );

  // Sessions
  const uid = `${tag}-a`;
  await users.insertOne(newUser(uid));
  const cookie = await cookieFor(uid);
  assert.equal((await call("/api/me", { cookie })).status, 200, "a valid session is recognised");
  assert.equal(
    (await call("/api/me", { cookie: cookie.slice(0, -3) + "abc" })).status,
    401,
    "a tampered cookie is signed out",
  );
  assert.equal(
    (await call("/api/me", { cookie: await cookieFor(uid, "-1m") })).status,
    401,
    "an expired session is signed out",
  );
  assert.equal(
    (await call("/api/me", { cookie: await cookieFor(`${tag}-nobody`) })).status,
    401,
    "a session for a deleted account is signed out",
  );
  assert.equal(
    goesTo(await call("/admin", { cookie })).startsWith("/woc/admin/login"),
    true,
    "a user session does not open the admin panel",
  );

  // Profile
  assert.equal(
    goesTo(await call("/dashboard", { cookie })),
    "/woc/welcome?next=%2Fdashboard",
    "an unfinished profile goes to the profile step",
  );
  assert.equal((await call("/welcome", { cookie })).status, 200, "the profile step opens");
  const answers = { name: "Asha  Rao", country: "India", adult: true, agreed: true };
  assert.equal(
    (await call("/api/me", { method: "PATCH", body: answers })).status,
    401,
    "saving needs a session",
  );
  assert.equal(
    (
      await call("/api/me", {
        cookie,
        method: "PATCH",
        body: answers,
        from: "https://evil.example",
      })
    ).status,
    403,
    "saving from another site is refused",
  );
  for (const [missing, body] of [
    ["name", { ...answers, name: "" }],
    ["country", { ...answers, country: "" }],
    ["age", { ...answers, adult: false }],
    ["rules", { ...answers, agreed: false }],
  ]) {
    assert.equal(
      (await call("/api/me", { cookie, method: "PATCH", body })).status,
      400,
      `the profile is refused without ${missing}`,
    );
  }
  r = await call("/api/me", { cookie, method: "PATCH", body: answers });
  assert.equal(r.status, 400, "the profile is refused until GitHub is connected");
  assert.match((await r.json()).error, /GitHub/);
  assert.equal(
    (
      await call("/api/me/github", {
        cookie,
        method: "POST",
        body: { token: "gho_not_a_real_token_000000000000" },
      })
    ).status,
    400,
    "a GitHub token GitHub does not recognise is refused",
  );
  assert.equal((await users.findOne({ _id: uid })).github, null, "and nothing is stored");

  // The GitHub account is written here as the server would after asking GitHub.
  await users.updateOne({ _id: uid }, { $set: { github: { id: 990000001, login: "asha-test" } } });
  r = await call("/api/me", {
    cookie,
    method: "PATCH",
    body: {
      ...answers,
      name: "<b>Asha</b>  Rao " + "x".repeat(300),
      roles: ["maintainer"],
      github: { id: 1, login: "torvalds" },
      _id: "other",
    },
  });
  assert.equal(r.status, 200, "a complete profile saves");
  const saved = await users.findOne({ _id: uid });
  assert.ok(
    saved.profileDoneAt && saved.agreedToRulesAt && saved.adult,
    "and records the confirmations",
  );
  assert.equal(saved.name.length, 120, "a long name is cut to size");
  assert.deepEqual(
    [saved.roles, saved.github.login],
    [["contributor"], "asha-test"],
    "roles and the GitHub account cannot be set from the browser",
  );
  await assert.rejects(
    users.insertOne(newUser(`${tag}-b`, { github: { id: 990000001, login: "asha-test" } })),
    /duplicate/,
    "one GitHub account belongs to one PBWoC account",
  );

  // After the profile
  r = await call("/dashboard", { cookie });
  assert.equal(r.status, 200, "the dashboard opens");
  const html = await r.text();
  assert.ok(
    html.includes("&lt;b&gt;Asha") && !html.includes("<b>Asha</b>"),
    "a name with HTML in it is shown as text",
  );
  assert.equal(
    goesTo(await call("/welcome", { cookie })),
    "/woc/dashboard",
    "a finished profile skips the profile step",
  );
  assert.equal(
    goesTo(await call("/signin", { cookie })),
    "/woc/dashboard",
    "a signed-in visitor skips the sign-in page",
  );
  assert.equal(
    goesTo(await call("/signin?next=/rules", { cookie })),
    "/woc/rules",
    "a path on this site is followed after sign-in",
  );
  for (const bad of [
    "https://evil.example",
    "//evil.example",
    "/\\evil.example",
    "javascript:alert(1)",
  ]) {
    assert.equal(
      goesTo(await call(`/signin?next=${encodeURIComponent(bad)}`, { cookie })),
      "/woc/dashboard",
      `${bad} is not followed`,
    );
  }
  const me = await (await call(`/api/me?uid=${tag}-b`, { cookie })).json();
  assert.equal(
    me.github,
    "asha-test",
    "the profile endpoint only ever answers about the session's own account",
  );
  assert.deepEqual(
    Object.keys(me).sort(),
    ["country", "email", "github", "name", "photo", "profileDone", "roles"],
    "and gives out nothing else",
  );

  // Blocking and signing out
  await users.updateOne({ _id: uid }, { $set: { blocked: true } });
  assert.equal(
    (await call("/api/me", { cookie })).status,
    401,
    "a blocked account is signed out at once",
  );
  await users.updateOne({ _id: uid }, { $unset: { blocked: "" } });
  r = await call("/api/session", { cookie, method: "DELETE" });
  const cleared = r.headers.getSetCookie().find((c) => c.startsWith("pbwoc_session="));
  assert.match(cleared, /Max-Age=0/i, "signing out clears the session cookie");
  assert.match(cleared, /HttpOnly/i, "which scripts cannot read");
  assert.match(cleared, /Path=\/woc/i, "and which is scoped to this site");
  assert.match(cleared, /SameSite=lax/i);

  // Projects and applications. These need an accepted project, so they only run against a
  // database that is not the live one.
  if (db.databaseName !== "pbwoc") {
    const registrations = db.collection("mentor_applications");
    const applications = db.collection("applications");
    const maintainerUid = `${tag}-m`;
    const projectIds = [];
    for (const n of [1, 2, 3, 4]) {
      const { insertedId } = await registrations.insertOne({
        kind: "mentor",
        status: "accepted",
        name: "Test Maintainer",
        email: `${maintainerUid}@example.com`,
        projectName: `${tag} project ${n}`,
        repoUrl: "https://github.com/example/project",
        description: "A test project.",
        expectations: "Tests.",
        notes: "",
        submittedAt: new Date(),
        e2e: tag,
      });
      projectIds.push(String(insertedId));
    }
    const hidden = String(
      (
        await registrations.insertOne({
          kind: "mentor",
          status: "new",
          name: "x",
          email: "x@example.com",
          projectName: `${tag} not accepted`,
          repoUrl: "https://github.com/example/no",
          description: "d",
          expectations: "e",
          notes: "",
          submittedAt: new Date(),
          e2e: tag,
        })
      ).insertedId,
    );
    await users.updateOne({ _id: uid }, { $unset: { blocked: "" } });
    const applyTo = (projectId, as = cookie) =>
      call("/api/applications", { cookie: as, method: "POST", body: { projectId } });

    const listed = await (await call("/projects")).text();
    assert.ok(
      listed.includes(`${tag} project 1`) && !listed.includes(`${tag} not accepted`),
      "the public list shows accepted projects only",
    );
    assert.equal((await applyTo(projectIds[0], null)).status, 401, "applying needs a session");
    assert.equal(
      (await applyTo(hidden)).status,
      404,
      "a project that was not accepted cannot be applied to",
    );
    assert.equal((await applyTo("not-an-id")).status, 404, "nor can a made-up one");
    assert.equal((await applyTo(projectIds[0])).status, 200, "a contributor can apply");
    assert.equal((await applyTo(projectIds[0])).status, 200, "applying twice is harmless");
    assert.equal(await applications.countDocuments({ uid }), 1, "and leaves one application");
    await applyTo(projectIds[1]);
    await applyTo(projectIds[2]);
    r = await applyTo(projectIds[3]);
    assert.equal(r.status, 409, "a fourth project is refused");
    assert.match((await r.json()).error, /3 projects at most/);

    const [first] = await applications.find({ uid }).sort({ createdAt: 1 }).toArray();
    const edit = (id, body, as = cookie) =>
      call(`/api/applications/${id}`, { cookie: as, method: "PATCH", body });
    assert.equal(
      (
        await edit(first._id, {
          proposal: "I want to work on the parser.\n<script>alert(1)</script>",
          resume: "https://example.com/cv",
        })
      ).status,
      200,
      "a proposal saves",
    );
    assert.equal(
      (await edit(first._id, { proposal: "x".repeat(6001) })).status,
      400,
      "an overlong proposal is refused",
    );
    assert.equal(
      (await edit(first._id, { proposal: "ok", resume: "javascript:alert(1)" })).status,
      400,
      "a link that is not https is refused",
    );
    const otherUid = `${tag}-c`;
    await users.insertOne(
      newUser(otherUid, {
        github: { id: 990000003, login: "other-test" },
        country: "India",
        adult: true,
        agreedToRulesAt: new Date(),
        profileDoneAt: new Date(),
      }),
    );
    const other = await cookieFor(otherUid);
    assert.equal(
      (await edit(first._id, { proposal: "hijacked" }, other)).status,
      404,
      "nobody can edit someone else's proposal",
    );
    assert.equal(
      (await call(`/api/applications/${first._id}`, { cookie: other, method: "DELETE" })).status,
      404,
      "or withdraw it",
    );
    assert.match(
      (await applications.findOne({ _id: first._id })).proposal,
      /^I want to work on the parser/,
      "it is untouched",
    );
    const mine = await (await call("/dashboard/mine", { cookie })).text();
    assert.ok(
      mine.includes(`${tag} project 1`) && mine.includes("I want to work on the parser"),
      "My projects shows the application and its proposal",
    );
    assert.ok(!mine.includes("<script>alert(1)</script>"), "with the proposal shown as text");

    // The maintainer: a confirmed email that matches the accepted registrations
    const pick = (id, selected, as) =>
      call(`/api/applications/${id}/select`, { cookie: as, method: "POST", body: { selected } });
    assert.equal(
      (await pick(first._id, true, other)).status,
      404,
      "a contributor cannot select anyone",
    );
    assert.equal(
      (await call(`/dashboard/maintain/${projectIds[0]}`, { cookie: other })).status,
      404,
      "or open a project's applicants",
    );
    await users.insertOne(
      newUser(maintainerUid, {
        emailVerified: false,
        roles: ["contributor", "maintainer"],
        github: { id: 990000004, login: "maint-test" },
        country: "India",
        adult: true,
        agreedToRulesAt: new Date(),
        profileDoneAt: new Date(),
      }),
    );
    const maintainer = await cookieFor(maintainerUid);
    assert.equal(
      (await pick(first._id, true, maintainer)).status,
      404,
      "an unconfirmed email does not make a maintainer",
    );
    await users.updateOne({ _id: maintainerUid }, { $set: { emailVerified: true } });
    const applicantsPage = await (
      await call(`/dashboard/maintain/${projectIds[0]}`, { cookie: maintainer })
    ).text();
    assert.ok(
      applicantsPage.includes("asha-test") &&
        applicantsPage.includes("I want to work on the parser"),
      "the maintainer sees the applicant and the proposal",
    );
    assert.equal(
      (await pick(first._id, "yes", maintainer)).status,
      400,
      "selecting takes true or false",
    );
    assert.equal(
      (await pick(first._id, true, maintainer)).status,
      200,
      "the maintainer can select an applicant",
    );
    assert.equal((await applications.findOne({ _id: first._id })).selected, true);
    assert.equal((await edit(first._id, { proposal: "still mine", selected: false })).status, 200);
    assert.equal(
      (await applications.findOne({ _id: first._id })).selected,
      true,
      "a contributor cannot change their own selection",
    );

    assert.equal(
      (await call(`/api/applications/${first._id}`, { cookie, method: "DELETE" })).status,
      200,
      "a contributor can withdraw",
    );
    assert.equal(await applications.countDocuments({ uid }), 2);
    assert.equal(
      (await applyTo(projectIds[3])).status,
      200,
      "which frees a place for another project",
    );

    // In a real browser: the confirmation box, then writing a proposal
    const context2 = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    await context2.addCookies([
      {
        name: "pbwoc_session",
        value: other.split("=")[1],
        domain: new URL(base).hostname,
        path: "/woc",
        httpOnly: true,
      },
    ]);
    const page = await context2.newPage();
    await page.goto(`${base}/dashboard`, { waitUntil: "networkidle" });
    const card = page.locator(".project", { hasText: `${tag} project 2` });
    await card.getByRole("button", { name: "Apply" }).click();
    await page.locator("dialog[open]").getByRole("button", { name: "Cancel" }).click();
    assert.equal(
      await applications.countDocuments({ uid: otherUid }),
      0,
      "cancelling the box applies to nothing",
    );
    await card.getByRole("button", { name: "Apply" }).click();
    await page.locator("dialog[open]").getByRole("button", { name: "Apply" }).click();
    await page.waitForURL("**/dashboard/mine");
    await page.locator("textarea").fill("Written in the browser.");
    await page.getByRole("button", { name: "Save proposal" }).click();
    await page.getByText("Saved. You can keep editing").waitFor();
    assert.equal(
      (await applications.findOne({ uid: otherUid })).proposal,
      "Written in the browser.",
      "applying and saving a proposal work from the page",
    );
    await context2.close();

    await applications.deleteMany({ uid: { $regex: `^${tag}` } });
    await registrations.deleteMany({ e2e: tag });
    console.log(
      "ok: public list, applying, the limit of three, proposals, ownership, maintainer view, selecting, withdrawing",
    );
  } else {
    console.log("skipped: projects and applications (this is the live database)");
  }

  // The sign-in page and its switch
  for (const [name, viewport] of [
    ["desktop", { width: 1280, height: 800 }],
    ["phone", { width: 390, height: 780 }],
  ]) {
    const page = await browser.newPage({ viewport });
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    const shown = () => page.locator(".auth-side:not([inert]) h1").innerText();
    const settle = () => page.waitForTimeout(750);
    await page.goto(`${base}/signin`, { waitUntil: "networkidle" });
    assert.equal(await shown(), "Sign in", `${name}: /signin opens on the sign-in side`);
    const toggle = page.locator(".auth-panel button");
    await toggle.click();
    await settle();
    assert.equal(await shown(), "Create your account", `${name}: the switch moves to sign-up`);
    assert.equal(
      new URL(page.url()).searchParams.get("mode"),
      "signup",
      `${name}: and the address follows`,
    );
    assert.equal(
      await toggle.evaluate((el) => el === document.activeElement),
      true,
      `${name}: focus stays on the switch`,
    );
    assert.equal(
      await toggle.innerText(),
      "Sign in",
      `${name}: whose label now offers the way back`,
    );
    await page.goBack();
    await settle();
    assert.equal(await shown(), "Sign in", `${name}: the back button returns to sign-in`);
    for (let i = 0; i < 5; i++) await toggle.click();
    await settle();
    assert.equal(
      await shown(),
      "Create your account",
      `${name}: five quick switches end on the right side`,
    );
    const [panel, side] = await Promise.all([
      page.locator(".auth-panel").boundingBox(),
      page.locator(".auth-side:not([inert])").boundingBox(),
    ]);
    const overlap =
      name === "desktop"
        ? Math.min(panel.x + panel.width, side.x + side.width) - Math.max(panel.x, side.x)
        : 0;
    assert.ok(overlap < 2, `${name}: the panel has finished moving and is not over the form`);
    assert.equal(
      await page.evaluate(() => document.documentElement.scrollWidth > innerWidth),
      false,
      `${name}: no sideways scroll`,
    );
    assert.equal(
      await page.locator(".auth-side:not([inert]) .auth-button:not([disabled])").count(),
      2,
      `${name}: both sign-in buttons are ready`,
    );
    await page.goto(`${base}/signin?mode=signup`, { waitUntil: "networkidle" });
    assert.equal(
      await shown(),
      "Create your account",
      `${name}: ?mode=signup opens on the sign-up side`,
    );
    assert.deepEqual(errors, [], `${name}: no script errors`);
    await page.close();
  }
  const still = await browser.newPage({
    viewport: { width: 1280, height: 800 },
    reducedMotion: "reduce",
  });
  await still.goto(`${base}/signin`, { waitUntil: "networkidle" });
  const slide = await still
    .locator(".auth-panel")
    .evaluate((el) => parseFloat(getComputedStyle(el).transitionDuration));
  assert.ok(slide < 0.01, "with reduced motion the panel does not slide");
  await still.close();

  // Signed-in header, in a real browser with the two cookies the server would have set
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  await context.addCookies([
    {
      name: "pbwoc_session",
      value: cookie.split("=")[1],
      domain: new URL(base).hostname,
      path: "/woc",
      httpOnly: true,
    },
    { name: "pbwoc_signed_in", value: "1", domain: new URL(base).hostname, path: "/woc" },
  ]);
  const inside = await context.newPage();
  await inside.goto(base, { waitUntil: "networkidle" });
  assert.equal(
    await inside.locator("header a.nav-link", { hasText: "Dashboard" }).count(),
    1,
    "the header offers the dashboard to someone signed in",
  );
  await context.close();
  const outside = await browser.newPage();
  await outside.goto(base, { waitUntil: "networkidle" });
  assert.equal(
    await outside.locator("header a.nav-link", { hasText: "Sign in" }).count(),
    1,
    "and sign-in to everyone else",
  );

  // Too many attempts. Last, because it uses up this network's allowance for the hour.
  let limited = 0;
  for (let i = 0; i < 24; i++)
    limited +=
      (await call("/api/session", { method: "POST", body: { idToken: "x" } })).status === 429;
  assert.ok(limited >= 1 && limited <= 8, "sign-in attempts are capped per network");

  console.log(
    "ok: signed-out redirects, token checks, sessions, profile, GitHub rules, redirects, sign out, the sign-in switch, header, rate limit",
  );
} finally {
  await browser.close();
  await users.deleteMany({ _id: { $regex: `^${tag}` } });
  await db.collection("applications").deleteMany({ uid: { $regex: `^${tag}` } });
  await db.collection("mentor_applications").deleteMany({ e2e: tag });
  // The local test network's counters, so neither real use nor the next run is locked out.
  await db
    .collection("rate_limits")
    .deleteMany({
      _id: { $regex: "^(session|account-write):(unknown|0:0:0:0::/64|127\\.0\\.0\\.1):" },
    });
  await mongo.close();
}

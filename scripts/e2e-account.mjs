// Sign-in, sessions, profile and the account pages, checked against a running build:
//   node scripts/e2e-account.mjs http://localhost:3000/woc
// Real Google and GitHub sign-in cannot be driven from a script, so this signs test users in
// by writing their session cookie itself, with the same secret the server uses. Everything it
// creates is removed at the end.

import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { generateKeyPair, SignJWT } from "jose";
import { GridFSBucket, MongoClient, ObjectId } from "mongodb";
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
  about: "",
  whyOpenSource: "",
  domains: [],
  resume: null,
  adult: false,
  agreedToRulesAt: null,
  profileDoneAt: null,
  createdAt: new Date(),
  lastSeenAt: new Date(),
  ...extra,
});

/** The rest of a profile that has been through setup, for test users made directly. */
const finished = {
  country: "IN",
  about: "A test person who exists only for the length of this run.",
  whyOpenSource: "Because the tests need somebody who has answered this.",
  domains: ["web"],
  resume: { id: "0".repeat(24), name: "cv.pdf", size: 10, type: "application/pdf", at: new Date() },
  adult: true,
  agreedToRulesAt: new Date(),
  profileDoneAt: new Date(),
  // What a maintainer's profile also holds. Contributors are not asked for these.
  picture: { id: "1".repeat(24), name: "me.png", size: 10, type: "image/png", at: new Date() },
  linkedin: "https://www.linkedin.com/in/test-maintainer",
  twitter: "https://x.com/test_maintainer",
  maintainerTermsAt: new Date(),
  promoConsentAt: new Date(),
};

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

  // Profile: saved a step at a time, and only finished once nothing is missing
  assert.equal(
    goesTo(await call("/dashboard", { cookie })),
    "/woc/welcome?next=%2Fdashboard",
    "an unfinished profile goes to the profile setup",
  );
  assert.equal((await call("/welcome", { cookie })).status, 200, "the profile setup opens");
  const save = (body, as = cookie, from) =>
    call("/api/me", { cookie: as, method: "PATCH", body, ...(from && { from }) });
  const answers = {
    name: "<b>Asha</b>  Rao " + "x".repeat(300),
    country: "IN",
    about:
      "I am a third year student who builds small web tools.\n\n\n\nI like reading other people's code.",
    whyOpenSource:
      "Because the software I use every day was written in the open, and I want to give back.",
    domains: ["web", "Game engines", "web", "systems", "ml", "security", "devops"],
  };
  const finish = { ...answers, adult: true, agreed: true, finish: true };
  assert.equal((await save(answers, null)).status, 401, "saving needs a session");
  assert.equal(
    (await save(answers, cookie, "https://evil.example")).status,
    403,
    "saving from another site is refused",
  );
  assert.equal(
    (await save({ name: "Asha Rao", country: "IN" })).status,
    200,
    "one step can be saved by itself",
  );
  assert.equal(
    (await users.findOne({ _id: uid })).profileDoneAt,
    null,
    "which does not finish the profile",
  );
  for (const [missing, body] of [
    ["a name", { ...finish, name: "" }],
    ["a country", { ...finish, country: "" }],
    ["a real country", { ...finish, country: "Narnia" }],
    ["something about them", { ...finish, about: "too short" }],
    ["why open source", { ...finish, whyOpenSource: "" }],
    ["a preferred domain", { ...finish, domains: [] }],
  ]) {
    assert.equal(
      (await save(body)).status,
      400,
      `the profile cannot be finished without ${missing}`,
    );
  }
  r = await save(finish);
  assert.equal(r.status, 400, "nor until GitHub is connected");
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

  // Disconnecting GitHub, for someone who connected the wrong one
  const swapUid = `${tag}-swap`;
  await users.insertOne(newUser(swapUid, { github: { id: 990000021, login: "swap-test" } }));
  const swap = await cookieFor(swapUid);
  const unhook = (as) => call("/api/me/github", { cookie: as, method: "DELETE" });
  assert.equal((await unhook(null)).status, 401, "disconnecting GitHub needs a session");
  assert.equal(
    (await call("/api/me/github", { cookie: swap, method: "DELETE", from: "https://evil.example" }))
      .status,
    403,
    "and has to come from our own pages",
  );
  assert.equal((await unhook(swap)).status, 200, "an account with no applications can disconnect");
  assert.equal((await users.findOne({ _id: swapUid })).github, null);
  assert.equal((await unhook(swap)).status, 200, "and doing it twice is harmless");

  // With a real GitHub token to hand, the handover between a person's own two accounts
  if (process.env.E2E_GITHUB_TOKEN) {
    const token = process.env.E2E_GITHUB_TOKEN;
    const hook = (as) => call("/api/me/github", { cookie: as, method: "POST", body: { token } });
    const firstUid = `${tag}-gh1`;
    const secondUid = `${tag}-gh2`;
    await users.insertMany([newUser(firstUid), newUser(secondUid)]);
    const [first, second] = [await cookieFor(firstUid), await cookieFor(secondUid)];
    let hooked = await hook(first);
    assert.equal(hooked.status, 200, "a real token connects the GitHub account");
    const login = (await hooked.json()).github;
    assert.ok(login, "and says which account it is");
    hooked = await hook(second);
    assert.equal(hooked.status, 200, "connecting it from a second, unused account hands it over");
    assert.deepEqual(
      [
        (await users.findOne({ _id: firstUid })).github,
        (await users.findOne({ _id: secondUid })).github.login,
      ],
      [null, login],
      "it leaves the first account and sits on the second",
    );
    // An account that maintains a project is never emptied this way.
    await users.updateOne({ _id: secondUid }, { $set: { roles: ["maintainer"] } });
    assert.equal(
      (await hook(first)).status,
      409,
      "but it is not taken from an account that maintains a project",
    );
    assert.equal((await users.findOne({ _id: secondUid })).github.login, login);
    await users.updateOne({ _id: secondUid }, { $set: { github: null } });
    console.log(
      `  with a real token: connected ${login}, handed it over, and refused to take it from a maintainer`,
    );
  }

  // The GitHub account is written here as the server would after asking GitHub.
  await users.updateOne({ _id: uid }, { $set: { github: { id: 990000001, login: "asha-test" } } });
  r = await save(finish);
  assert.equal(r.status, 400, "nor without a résumé");
  assert.match((await r.json()).error, /résumé/);
  const resumeUpload = (name, bytes, as = cookie) => {
    const body = new FormData();
    body.set("file", new File([bytes], name));
    return fetch(`${base}/api/me/resume`, {
      method: "POST",
      body,
      headers: { Origin: origin, ...(as && { Cookie: as }) },
    });
  };
  const cv = new TextEncoder().encode("%PDF-1.4\nmy cv\n%%EOF");
  assert.equal(
    (await resumeUpload("cv.pdf", cv, null)).status,
    401,
    "uploading a résumé needs a session",
  );
  assert.equal((await resumeUpload("cv.exe", cv)).status, 415, "a résumé has to be a document");
  assert.equal((await resumeUpload("cv.pdf", cv)).status, 200, "a résumé uploads");
  for (const [missing, body] of [
    ["the age confirmation", { ...finish, adult: false }],
    ["agreeing to the rules", { ...finish, agreed: false }],
  ]) {
    assert.equal(
      (await save(body)).status,
      400,
      `the profile cannot be finished without ${missing}`,
    );
  }
  r = await save({
    ...finish,
    roles: ["maintainer"],
    github: { id: 1, login: "torvalds" },
    _id: "other",
    resume: null,
    emailVerified: true,
  });
  assert.equal(r.status, 200, "a complete profile finishes");
  const saved = await users.findOne({ _id: uid });
  assert.ok(
    saved.profileDoneAt && saved.agreedToRulesAt && saved.adult,
    "and records the confirmations",
  );
  assert.equal(saved.name.length, 120, "a long name is cut to size");
  assert.deepEqual(
    saved.domains,
    ["web", "Game engines", "systems", "ml"],
    "domains are de-duplicated and capped at four, and one of their own is kept",
  );
  assert.equal(saved.about.includes("\n\n\n"), false, "stray blank lines are tidied");
  assert.deepEqual(
    [saved.roles, saved.github.login, Boolean(saved.resume), saved.emailVerified ?? false],
    [["contributor"], "asha-test", true, false],
    "roles, the GitHub account, the résumé and the email's standing cannot be set from the browser",
  );
  await assert.rejects(
    users.insertOne(newUser(`${tag}-b`, { github: { id: 990000001, login: "asha-test" } })),
    /duplicate/,
    "one GitHub account belongs to one PBWoC account",
  );

  // Editing afterwards
  assert.equal(
    (await save({ about: "Now I mostly work on compilers, and maintain a small parser library." }))
      .status,
    200,
    "the profile can be edited later",
  );
  assert.equal((await save({ about: "" })).status, 400, "but not emptied of what setup required");
  assert.equal(
    (await call("/api/me/resume", { cookie, method: "DELETE" })).status,
    409,
    "a finished profile keeps a résumé",
  );
  const firstResume = saved.resume.id;
  assert.equal((await resumeUpload("new-cv.pdf", cv)).status, 200, "though it can be replaced");
  assert.equal(
    (await call(`/api/files/${firstResume}`, { cookie, from: null })).status,
    404,
    "and the old file is deleted",
  );
  assert.equal(
    (await call("/dashboard/account", { cookie })).status,
    200,
    "the account page opens with the profile in it",
  );

  // A maintainer is asked for how they appear on their project's page, and to accept the terms
  const leanUid = `${tag}-lean`;
  await users.insertOne(
    newUser(leanUid, { roles: ["maintainer"], github: { id: 990000009, login: "lean-test" } }),
  );
  const lean = await cookieFor(leanUid);
  const pictureUpload = (name, bytes, as = lean) => {
    const body = new FormData();
    body.set("file", new File([bytes], name));
    return fetch(`${base}/api/me/picture`, {
      method: "POST",
      body,
      headers: { Origin: origin, ...(as && { Cookie: as }) },
    });
  };
  const png = new Uint8Array([
    0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 1, 2, 3,
  ]);
  const whole = {
    name: "Mira Das",
    country: "IN",
    about: "I maintain a small parser library and review most of its pull requests.",
    linkedin: "linkedin.com/in/mira-das/",
    twitter: "@mira_das",
    adult: true,
    agreed: true,
    terms: true,
    promo: true,
    finish: true,
  };
  assert.equal(
    (await save(whole, lean)).status,
    400,
    "a maintainer cannot finish without a picture",
  );
  assert.equal((await pictureUpload("me.png", png, null)).status, 401, "a picture needs a session");
  assert.equal((await pictureUpload("me.pdf", cv)).status, 415, "a picture has to be a picture");
  assert.equal(
    (await pictureUpload("me.png", cv)).status,
    415,
    "a document renamed to .png is not a picture",
  );
  assert.equal(
    (await pictureUpload("me.svg", new TextEncoder().encode("<svg onload=alert(1)/>"))).status,
    415,
    "an SVG, which can carry a script, is not taken",
  );
  r = await pictureUpload("me.png", png);
  assert.equal(r.status, 200, "a picture uploads");
  const pictureId = (await r.json()).file.id;
  for (const [missing, body] of [
    [
      "a real LinkedIn profile, if one is given",
      { ...whole, linkedin: "https://example.com/in/mira" },
    ],
    ["a real X handle, if one is given", { ...whole, twitter: "not a handle at all" }],
    ["a bio", { ...whole, about: "hi" }],
    ["accepting the terms for maintainers", { ...whole, terms: false }],
    ["consent to promotion", { ...whole, promo: false }],
    ["agreeing to the rules", { ...whole, agreed: false }],
  ]) {
    assert.equal(
      (await save(body, lean)).status,
      400,
      `a maintainer cannot finish without ${missing}`,
    );
  }
  assert.equal((await save(whole, lean)).status, 200, "a complete maintainer profile finishes");
  const mira = await users.findOne({ _id: leanUid });
  assert.deepEqual(
    [mira.linkedin, mira.twitter],
    ["https://www.linkedin.com/in/mira-das", "https://x.com/mira_das"],
    "the links are stored as full addresses",
  );
  assert.ok(
    mira.maintainerTermsAt && mira.promoConsentAt && mira.profileDoneAt,
    "with when the terms and the consent were given",
  );
  r = await call(`/api/pictures/${pictureId}`, { from: null });
  assert.deepEqual(
    [r.status, r.headers.get("content-type")],
    [200, "image/png"],
    "a maintainer's picture is public",
  );
  assert.equal(
    (await call(`/api/pictures/${(await users.findOne({ _id: uid })).resume.id}`, { from: null }))
      .status,
    404,
    "but nothing else is served from there, a résumé least of all",
  );
  assert.equal(
    (await call(`/api/files/${pictureId}`, { from: null })).status,
    404,
    "and the private file address still needs a session",
  );
  assert.equal(
    (await call("/api/me/picture", { cookie: lean, method: "DELETE" })).status,
    409,
    "a finished maintainer profile keeps a picture",
  );
  assert.equal(
    (await save({ about: "" }, lean)).status,
    400,
    "and cannot be edited down to less than setup required",
  );
  assert.equal((await save({ twitter: "", linkedin: "" }, lean)).status, 200);
  assert.deepEqual(
    [
      (await users.findOne({ _id: leanUid })).twitter,
      (await users.findOne({ _id: leanUid })).linkedin,
    ],
    ["", ""],
    "LinkedIn and X are optional, and can be taken off again",
  );
  await users.updateOne({ _id: leanUid }, { $unset: { promoConsentAt: "" } });
  assert.equal(
    goesTo(await call("/dashboard/maintain", { cookie: lean })),
    "/woc/welcome?next=%2Fdashboard%2Fmaintain",
    "a maintainer from before a question was added is sent back through setup for it",
  );

  // A maintainer's sign-in link, opened in a browser that is signed in to some other account
  const linkFor = async (email) =>
    `/signin?mode=signup&invite=${await new SignJWT({ purpose: "maintainer-invite", email }).setProtectedHeader({ alg: "HS256" }).setIssuedAt().setExpirationTime("14d").sign(secret)}`;
  r = await call(await linkFor(`${tag}-someone-else@example.com`), { cookie });
  assert.equal(r.status, 200, "the sign-in form is shown, not a jump to the wrong dashboard");
  assert.ok(
    (await r.text()).includes("switches you"),
    "and it says which account they are in and that signing in switches them",
  );
  assert.equal(
    goesTo(await call("/dashboard/maintain", { cookie })).split("?")[0],
    "/woc/dashboard",
    "a contributor who lands on the maintainer page is sent to their own dashboard, not a dead end",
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
    // Some hosts carry the query string over onto the address they redirect to.
    goesTo(await call("/signin?next=/rules", { cookie })).split("?")[0],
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
      goesTo(await call(`/signin?next=${encodeURIComponent(bad)}`, { cookie })).split("?")[0],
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
    [
      "about",
      "country",
      "domains",
      "email",
      "emailVerified",
      "github",
      "linkedin",
      "name",
      "photo",
      "picture",
      "profileDone",
      "resume",
      "roles",
      "twitter",
      "whyOpenSource",
    ],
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
        // The fourth keeps what a project asks for by default.
        ...(n < 4 && {
          documents: [
            { id: "proposal", label: "Proposal", description: "A page or two.", required: true },
            { id: "resume", label: "Résumé", description: "Your current résumé.", required: false },
          ],
        }),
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

    // A test deployment shows the site as it is once the projects are out: registration closed.
    if (process.env.PBWOC_PREVIEW === "1") {
      r = await call("/api/apply", {
        method: "POST",
        body: {
          name: "Late",
          email: "late@example.com",
          projectName: "late",
          repoUrl: "https://github.com/a/b",
          description: "dd",
          expectations: "ee",
          agreedToRules: "on",
        },
      });
      assert.equal(r.status, 403, "a registration sent after the deadline is refused");
      assert.equal(await registrations.countDocuments({ projectName: "late" }), 0, "and not saved");
      assert.ok(
        (await (await call("/apply")).text()).includes("If you registered a project"),
        "the registration page says it has closed",
      );
      assert.ok(
        (await (await call("/register")).text()).includes("Closed"),
        "and so does the register page",
      );
    }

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

    // Files: the proposal and the résumé are uploaded documents
    const [first] = await applications.find({ uid }).sort({ createdAt: 1 }).toArray();
    const stored = db.collection("uploads.files");
    const pdf = (text = "hello") => new TextEncoder().encode(`%PDF-1.4\n${text}\n%%EOF`);
    const upload = (id, kind, name, bytes, as = cookie) => {
      const body = new FormData();
      body.set("document", kind);
      body.set("file", new File([bytes], name));
      return fetch(`${base}/api/applications/${id}/files`, {
        method: "POST",
        body,
        headers: { Origin: origin, ...(as && { Cookie: as }) },
      });
    };
    const download = (id, as) => call(`/api/files/${id}`, { cookie: as, from: null });

    assert.equal(
      (await upload(first._id, "proposal", "proposal.pdf", pdf(), null)).status,
      401,
      "uploading needs a session",
    );
    r = await upload(first._id, "proposal", 'my <img src=x> "proposal".pdf', pdf("first version"));
    assert.equal(r.status, 200, "a PDF proposal uploads");
    const firstFile = (await r.json()).file;
    for (const [why, name, bytes, status] of [
      [
        "a web page renamed to .pdf",
        "proposal.pdf",
        new TextEncoder().encode("<html><script>alert(1)</script></html>"),
        415,
      ],
      ["a program", "proposal.exe", pdf(), 415],
      ["an image", "scan.png", new Uint8Array([0x89, 0x50, 0x4e, 0x47]), 415],
      ["an empty file", "proposal.pdf", new Uint8Array(0), 400],
      [
        "a file over 2 MB",
        "proposal.pdf",
        new Uint8Array(2 * 1024 * 1024 + 1)
          .fill(0x20)
          .map((b, i) => "%PDF-"[i]?.charCodeAt(0) ?? b),
        413,
      ],
    ]) {
      assert.equal(
        (await upload(first._id, "proposal", name, bytes)).status,
        status,
        `${why} is refused`,
      );
    }
    assert.equal(
      (await upload(first._id, "coverletter", "x.pdf", pdf())).status,
      404,
      "a document the project does not ask for cannot be attached",
    );
    assert.equal(
      (await applications.findOne({ _id: first._id })).files.proposal.id,
      firstFile.id,
      "a refused upload leaves the earlier file in place",
    );

    r = await download(firstFile.id, cookie);
    assert.equal(r.status, 200, "the contributor can open their own file");
    assert.equal(await r.text(), "%PDF-1.4\nfirst version\n%%EOF", "and gets back what they sent");
    assert.equal(r.headers.get("content-type"), "application/pdf");
    assert.match(r.headers.get("content-disposition"), /^inline/, "a PDF opens in the browser");
    assert.equal(r.headers.get("x-content-type-options"), "nosniff");
    assert.match(
      r.headers.get("content-security-policy"),
      /sandbox/,
      "and nothing inside it may run",
    );

    r = await upload(
      first._id,
      "resume",
      "cv.docx",
      new Uint8Array([0x50, 0x4b, 0x03, 0x04, 1, 2, 3]),
    );
    assert.equal(r.status, 200, "a Word résumé uploads");
    const resume = (await r.json()).file;
    assert.match(
      (await download(resume.id, cookie)).headers.get("content-disposition"),
      /^attachment/,
      "anything but a PDF is a download",
    );
    assert.equal(
      (
        await upload(
          first._id,
          "proposal",
          "notes.md",
          new TextEncoder().encode("# Proposal\nPlain text."),
        )
      ).status,
      200,
      "Markdown is accepted, and replaces the proposal",
    );
    assert.equal((await download(firstFile.id, cookie)).status, 404, "the replaced file is gone");
    assert.equal(
      await stored.countDocuments({ "metadata.applicationId": String(first._id) }),
      2,
      "one proposal and one résumé are kept",
    );
    const current = (await applications.findOne({ _id: first._id })).files.proposal;

    const otherUid = `${tag}-c`;
    await users.insertOne(
      newUser(otherUid, {
        github: { id: 990000003, login: "other-test" },
        ...finished,
      }),
    );
    const other = await cookieFor(otherUid);
    assert.equal(
      (await upload(first._id, "proposal", "hijack.pdf", pdf("hijacked"), other)).status,
      404,
      "nobody can upload to someone else's application",
    );
    assert.equal(
      (
        await call(`/api/applications/${first._id}/files?document=proposal`, {
          cookie: other,
          method: "DELETE",
        })
      ).status,
      404,
      "or remove their file",
    );
    assert.equal(
      (await call(`/api/applications/${first._id}`, { cookie: other, method: "DELETE" })).status,
      404,
      "or withdraw it",
    );
    assert.equal(
      (await download(current.id, other)).status,
      404,
      "another contributor cannot open it",
    );
    assert.equal(
      (await download(current.id, null)).status,
      404,
      "nor can someone who is not signed in",
    );
    assert.equal(
      (await applications.findOne({ _id: first._id })).files.proposal.id,
      current.id,
      "it is untouched",
    );

    await upload(first._id, "proposal", 'my <img src=x> "proposal".pdf', pdf("final"));
    const mine = await (await call("/dashboard/mine", { cookie })).text();
    assert.ok(
      mine.includes(`${tag} project 1`) &&
        mine.includes("proposal.pdf") &&
        mine.includes("cv.docx"),
      "My projects shows the application and its files",
    );
    assert.ok(!mine.includes("<img src=x>"), "with a file name shown as text");
    const proposal = (await applications.findOne({ _id: first._id })).files.proposal;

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
        ...finished,
      }),
    );
    const maintainer = await cookieFor(maintainerUid);
    assert.equal(
      (await pick(first._id, true, maintainer)).status,
      404,
      "an unconfirmed email does not make a maintainer",
    );
    assert.equal((await download(proposal.id, maintainer)).status, 404, "or open a proposal");
    await users.updateOne({ _id: maintainerUid }, { $set: { emailVerified: true } });
    const applicantsPage = await (
      await call(`/dashboard/maintain/${projectIds[0]}`, { cookie: maintainer })
    ).text();
    assert.ok(
      applicantsPage.includes("asha-test") && applicantsPage.includes(`/api/files/${proposal.id}`),
      "the maintainer sees the applicant and a link to the proposal",
    );
    assert.equal(
      await (await download(proposal.id, maintainer)).text(),
      "%PDF-1.4\nfinal\n%%EOF",
      "and can open it",
    );
    const [secondApp] = await applications.find({ uid, projectId: projectIds[1] }).toArray();
    await registrations.updateOne(
      { _id: (await registrations.findOne({ projectName: `${tag} project 2` }))._id },
      { $set: { email: "someone-else@example.com" } },
    );
    r = await upload(secondApp._id, "proposal", "second.pdf", pdf("for project two"));
    assert.equal(
      (await download((await r.json()).file.id, maintainer)).status,
      404,
      "but not a proposal sent to a project they do not maintain",
    );
    assert.ok(
      (await (await call("/projects")).text()).includes(
        "https://www.linkedin.com/in/test-maintainer",
      ),
      "the public list carries the maintainer's own profile once they have set it up",
    );

    // Two people can maintain one listing: the second is added to it as a co-maintainer
    const coUid = `${tag}-co`;
    await users.insertOne(
      newUser(coUid, {
        emailVerified: true,
        roles: ["maintainer"],
        github: { id: 990000011, login: "co-test" },
        ...finished,
      }),
    );
    const co = await cookieFor(coUid);
    assert.equal(
      (await call(`/dashboard/maintain/${projectIds[0]}`, { cookie: co })).status,
      404,
      "someone who is not on a project cannot open its applicants",
    );
    await registrations.updateOne(
      { _id: new ObjectId(projectIds[0]) },
      { $set: { coMaintainers: [`${coUid}@example.com`] } },
    );
    assert.equal(
      (await call(`/dashboard/maintain/${projectIds[0]}`, { cookie: co })).status,
      200,
      "a co-maintainer added to it can",
    );
    assert.equal(
      (await download(proposal.id, co)).status,
      200,
      "and can open the proposals sent to it",
    );
    assert.equal(
      (await call(`/dashboard/maintain/${projectIds[1]}`, { cookie: co })).status,
      404,
      "but only on that project",
    );

    assert.equal(
      (await call("/api/me/github", { cookie, method: "DELETE" })).status,
      409,
      "a contributor who has applied cannot change their GitHub account",
    );
    assert.ok((await users.findOne({ _id: uid })).github, "and it is still connected");
    assert.equal(
      (await call("/api/me/github", { cookie: maintainer, method: "DELETE" })).status,
      200,
      "a maintainer can disconnect theirs",
    );
    assert.equal(
      goesTo(await call("/dashboard/maintain", { cookie: maintainer })).split("?")[0],
      "/woc/welcome",
      "and is then asked to connect one again",
    );
    await users.updateOne(
      { _id: maintainerUid },
      { $set: { github: { id: 990000004, login: "maint-test" } } },
    );

    // What a project asks for is the maintainer's to set: one to three documents
    const setDocs = (projectId, documents, as, confirmed) =>
      call(`/api/projects/${projectId}/documents`, {
        cookie: as,
        method: "PUT",
        body: { documents, confirmed },
      });
    const asked = [
      {
        id: "proposal",
        label: "Plan <b>of work</b>",
        description:
          "Two pages at most, in your own words.\n\n- **Which importer** you would build first\n- Why   that one\n\n\n\nSee https://example.com/guide for more. <i>No HTML</i>",
        required: true,
      },
      {
        id: "design1",
        label: "Design sketch",
        description: "A rough drawing is fine.",
        required: false,
      },
      { id: "resume", label: "Résumé", description: "", required: false },
    ];
    assert.equal(
      (await setDocs(projectIds[0], asked, other)).status,
      404,
      "a contributor cannot change what a project asks for",
    );
    assert.equal(
      (await setDocs(projectIds[1], asked, maintainer)).status,
      404,
      "nor can the maintainer of a different project",
    );
    assert.equal(
      (await setDocs(projectIds[0], [], maintainer)).status,
      400,
      "a project has to ask for at least one document",
    );
    assert.equal(
      (
        await setDocs(
          projectIds[0],
          [...asked, { id: "extra", label: "Fourth", description: "", required: false }],
          maintainer,
        )
      ).status,
      400,
      "and for three at most",
    );
    assert.equal(
      (await setDocs(projectIds[0], [{ ...asked[0], label: "  " }], maintainer)).status,
      400,
      "each document needs a name",
    );
    assert.equal(
      (await setDocs(projectIds[0], [asked[0], { ...asked[1], id: "proposal" }], maintainer))
        .status,
      400,
      "and its own id",
    );
    assert.equal(
      (await setDocs(projectIds[0], asked, maintainer)).status,
      200,
      "the maintainer can ask for three documents in their own words",
    );
    assert.equal(
      (await upload(first._id, "design1", "sketch.pdf", pdf("sketch"))).status,
      200,
      "a contributor can upload the new document",
    );
    const asking = await (await call("/dashboard/mine", { cookie })).text();
    assert.ok(
      asking.includes("Two pages at most, in your own words.") && asking.includes("Design sketch"),
      "contributors see the maintainer's own names and descriptions",
    );
    assert.ok(!asking.includes("<b>of work</b>"), "shown as text");
    assert.ok(
      asking.includes("<strong>Which importer</strong>") && asking.includes("<li>"),
      "with the maintainer's list and bold kept",
    );
    assert.ok(
      asking.includes('href="https://example.com/guide"') && !asking.includes("<i>No HTML</i>"),
      "links made clickable, and no HTML taken from it",
    );
    assert.equal(
      (
        await registrations.findOne({ projectName: `${tag} project 1` })
      ).documents[0].description.includes("\n\n\n"),
      false,
      "stray blank lines are tidied",
    );
    assert.equal(
      (await call(`/dashboard/maintain/${projectIds[0]}/form`, { cookie: maintainer })).status,
      200,
      "the maintainer has a page for editing this",
    );
    assert.equal(
      (await call(`/dashboard/maintain/${projectIds[0]}/form`, { cookie: other })).status,
      404,
      "which nobody else can open",
    );
    r = await setDocs(projectIds[0], [asked[0], asked[2]], maintainer);
    assert.equal(
      r.status,
      409,
      "taking a document away is held back when files were uploaded for it",
    );
    assert.equal((await r.json()).wouldDelete, 1, "and says how many would go");
    assert.ok(
      (await applications.findOne({ _id: first._id })).files.design1,
      "nothing is deleted until that is confirmed",
    );
    assert.equal(
      (await setDocs(projectIds[0], [asked[0], asked[2]], maintainer, true)).status,
      200,
      "confirming removes the document",
    );
    assert.equal(
      (await applications.findOne({ _id: first._id })).files.design1,
      undefined,
      "and the files uploaded for it",
    );
    assert.equal(
      await stored.countDocuments({
        "metadata.applicationId": String(first._id),
        "metadata.document": "design1",
      }),
      0,
    );
    assert.equal(
      (await upload(first._id, "design1", "sketch.pdf", pdf())).status,
      404,
      "which can no longer be uploaded",
    );
    assert.ok(
      (await applications.findOne({ _id: first._id })).files.proposal,
      "the other documents are untouched",
    );
    // A project taken off the list after people applied to it
    const goneId = projectIds[0];
    const goneName = (await registrations.findOne({ _id: new ObjectId(goneId) })).projectName;
    const appliedBefore = await applications.countDocuments({ uid });
    await registrations.updateOne({ _id: new ObjectId(goneId) }, { $set: { status: "withdrawn" } });
    let listPage = (await (await call("/projects")).text()).replace(/<!-- -->/g, "");
    assert.ok(
      !listPage.includes(`id="${goneId}"`) && listPage.includes("no longer taking part"),
      "it leaves the public list, which says so without giving a reason",
    );
    const minePage = (await (await call("/dashboard/mine", { cookie })).text()).replace(
      /<!-- -->/g,
      "",
    );
    assert.ok(
      minePage.includes(`${goneName} is no longer taking part`),
      "its applicants are told on their own page",
    );
    assert.equal(
      (await call(`/dashboard/maintain/${goneId}`, { cookie: maintainer })).status,
      404,
      "and its maintainer no longer has a page for it",
    );
    assert.equal(
      await applications.countDocuments({ uid }),
      appliedBefore,
      "nothing they sent is deleted",
    );
    await registrations.updateOne({ _id: new ObjectId(goneId) }, { $set: { status: "accepted" } });
    listPage = await (await call("/projects")).text();
    assert.ok(listPage.includes(`id="${goneId}"`), "putting it back restores it");

    // A maintainer is not also a contributor
    await users.updateOne({ _id: maintainerUid }, { $set: { roles: ["maintainer"] } });
    assert.equal(
      (await applyTo(projectIds[3], maintainer)).status,
      403,
      "a maintainer cannot apply to a project",
    );
    assert.equal(
      goesTo(await call("/dashboard", { cookie: maintainer })),
      "/woc/dashboard/maintain",
      "their dashboard opens on the projects they maintain",
    );
    assert.equal(
      goesTo(await call("/dashboard/mine", { cookie: maintainer })),
      "/woc/dashboard/maintain",
      "and they have no applications page",
    );
    const tabs = await (await call("/dashboard/maintain", { cookie: maintainer })).text();
    assert.ok(
      !tabs.includes('href="/woc/dashboard/mine"') &&
        tabs.includes('href="/woc/dashboard/maintain"'),
      "nor the contributor's tabs",
    );
    // The résumé from the profile goes to the maintainers of the projects applied to, and nobody else
    const profileResume = (await users.findOne({ _id: uid })).resume.id;
    assert.equal(
      (await download(profileResume, cookie)).status,
      200,
      "a contributor can open their own résumé",
    );
    assert.equal((await download(profileResume, other)).status, 404, "another contributor cannot");
    assert.equal((await download(profileResume, null)).status, 404, "nor someone signed out");
    assert.equal(
      (await download(profileResume, maintainer)).status,
      200,
      "the maintainer of a project they applied to can",
    );
    assert.ok(
      applicantsPage.includes(`/api/files/${profileResume}`) &&
        applicantsPage.includes("Game engines") &&
        applicantsPage.includes("compilers"),
      "and sees it beside the applicant's profile",
    );
    const strangerUid = `${tag}-s`;
    await users.insertOne(newUser(strangerUid, { resume: { id: "000000000000000000000000" } }));
    const stranger = await resumeUpload("stranger.pdf", cv, await cookieFor(strangerUid));
    assert.equal(
      (await download((await stranger.json()).file.id, maintainer)).status,
      404,
      "but not the résumé of someone who has not applied to them",
    );
    assert.match(
      (await (await call("/dashboard", { cookie })).text()).replace(/<!-- -->/g, ""),
      /Asks for proposal</,
      "a project asks only for a proposal unless its maintainer says otherwise",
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

    // An organiser can flag a person for the maintainers, and block an account
    const admin = `pbwoc_admin=${createHmac("sha256", env.ADMIN_PASSWORD).update("pbwoc-admin-session-v1").digest("hex")}`;
    const person = (id, body, as = admin) =>
      call(`/api/admin/people/${id}`, { cookie: as, method: "PATCH", body });
    const reason = `Opened the same pull request on four projects ${tag}`;
    const flagView = async () =>
      (
        await (await call(`/dashboard/maintain/${projectIds[0]}`, { cookie: maintainer })).text()
      ).replace(/<!-- -->/g, "");
    assert.equal(
      (await person(uid, { flag: { reason } }, null)).status,
      401,
      "flagging needs an organiser",
    );
    assert.equal(
      (await person(uid, { flag: { reason } }, maintainer)).status,
      401,
      "a maintainer's session is not an organiser's",
    );
    assert.equal(
      (await person(uid, { flag: { reason: "bad" } })).status,
      400,
      "a flag needs a reason of a sentence",
    );
    assert.equal((await person(uid, {})).status, 400, "and a change has to change something");
    assert.equal(
      (await person(`${tag}-nobody`, { flag: { reason } })).status,
      404,
      "an account that does not exist cannot be flagged",
    );
    assert.equal((await person(uid, { flag: { reason } })).status, 200, "an organiser can flag");
    let seen = await flagView();
    assert.ok(
      seen.includes("Flagged by the organisers") && seen.includes(reason),
      "the maintainer sees the flag and the reason on the applicant",
    );
    assert.ok(
      !(await (await call("/dashboard/mine", { cookie })).text()).includes(reason) &&
        !JSON.stringify(await (await call("/api/me", { cookie })).json()).includes(reason),
      "the contributor is not shown it",
    );
    const panel = await call("/admin", { cookie: admin });
    assert.equal(panel.status, 200, "the admin panel opens for an organiser");
    assert.ok((await panel.text()).includes("People"), "with a tab for people");
    // What the collector stored about them reaches the panel, as numbers and as signals
    const githubId = (await users.findOne({ _id: uid })).github.id;
    await db.collection("gh_events").insertMany(
      [1, 2, 3, 4].map((number) => ({
        _id: `pr:${tag}/repo#${number}`,
        e2e: tag,
        kind: "pr",
        repo: `${tag}/repo`,
        userId: githubId,
        login: "asha-test",
        number,
        title: `Change ${number} ${tag}`,
        state: "closed",
        labels: [],
        createdAt: new Date(Date.now() - number * 3 * 86_400_000),
        url: `https://github.com/${tag}/repo/pull/${number}`,
      })),
    );
    const withWork = await (await call("/admin", { cookie: admin })).text();
    assert.ok(
      withWork.includes("4 of 4 pull requests closed without merging.") &&
        withWork.includes(`Change 1 ${tag}`),
      "the panel has their pull requests and what stands out about them",
    );
    assert.ok(
      !(await flagView()).includes(`Change 1 ${tag}`) &&
        !(await flagView()).includes("closed without merging"),
      "maintainers see none of it unless an organiser writes a flag",
    );

    assert.equal((await person(uid, { flag: null })).status, 200, "a flag can be cleared");
    assert.ok(!(await flagView()).includes(reason), "and is gone for the maintainer");
    assert.equal((await users.findOne({ _id: uid })).flag, undefined);

    assert.equal((await person(uid, { blocked: true })).status, 200, "an organiser can block");
    assert.equal(
      (await call("/api/me", { cookie })).status,
      401,
      "a blocked account is signed out",
    );
    assert.equal(
      (await download(proposal.id, admin)).status,
      200,
      "an organiser can still open their documents",
    );
    assert.equal((await person(uid, { blocked: false })).status, 200, "and unblock");
    assert.equal((await call("/api/me", { cookie })).status, 200);

    assert.equal(
      (
        await call(`/api/applications/${first._id}/files?document=resume`, {
          cookie,
          method: "DELETE",
        })
      ).status,
      200,
      "a contributor can remove a file",
    );
    assert.equal((await applications.findOne({ _id: first._id })).files.resume, undefined);
    assert.equal(
      (await call(`/api/applications/${first._id}`, { cookie, method: "DELETE" })).status,
      200,
      "a contributor can withdraw",
    );
    assert.equal(
      await stored.countDocuments({ "metadata.applicationId": String(first._id) }),
      0,
      "which deletes the files that went with it",
    );
    assert.equal(await applications.countDocuments({ uid }), 2);
    assert.equal(
      (await applyTo(projectIds[3])).status,
      200,
      "and frees a place for another project",
    );

    // In a real browser: the confirmation box, then uploading a proposal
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
    const card = page.locator(".project", { hasText: `${tag} project 3` });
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
    const field = page.locator(".doc-row", { hasText: "Proposal" });
    await field.locator("input[type=file]").setInputFiles({
      name: "photo.png",
      mimeType: "image/png",
      buffer: Buffer.from([0x89, 0x50]),
    });
    await field.getByRole("alert").waitFor();
    assert.equal(
      await stored.countDocuments({ "metadata.uid": otherUid }),
      0,
      "a file of the wrong kind is stopped in the browser",
    );
    await field.locator("input[type=file]").setInputFiles({
      name: "from-the-browser.pdf",
      mimeType: "application/pdf",
      buffer: Buffer.from(pdf("browser")),
    });
    await field.getByText("from-the-browser.pdf").waitFor();
    assert.equal(
      (await applications.findOne({ uid: otherUid })).files.proposal.name,
      "from-the-browser.pdf",
      "applying and uploading a proposal work from the page",
    );
    await context2.close();

    for await (const file of stored.find({ "metadata.uid": { $regex: `^${tag}` } }))
      await new GridFSBucket(db, { bucketName: "uploads" }).delete(file._id);
    await applications.deleteMany({ uid: { $regex: `^${tag}` } });
    await registrations.deleteMany({ e2e: tag });
    console.log(
      "ok: public list, applying, the limit of three, uploads, file checks, who can open a file, maintainer view, selecting, withdrawing",
    );
  } else {
    console.log("skipped: projects and applications (this is the live database)");
  }

  // Signing up and walking away: the next visit picks the setup up where it stopped
  const awayUid = `${tag}-away`;
  await users.insertOne(newUser(awayUid, { github: { id: 990000008, login: "away-test" } }));
  const away = await cookieFor(awayUid);
  assert.equal(
    goesTo(await call("/signin", { cookie: away })),
    "/woc/welcome?next=%2Fdashboard",
    "someone half-way through setup who opens sign-in is taken back to it",
  );
  assert.equal(
    goesTo(await call("/dashboard/mine", { cookie: away })),
    "/woc/welcome?next=%2Fdashboard%2Fmine",
    "and so is any page of the dashboard, remembering where they were going",
  );
  assert.equal(
    (
      await call("/api/applications", {
        cookie: away,
        method: "POST",
        body: { projectId: "000000000000000000000000" },
      })
    ).status,
    409,
    "they cannot apply until the profile is finished",
  );
  {
    const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    await context.addCookies([
      {
        name: "pbwoc_session",
        value: away.split("=")[1],
        domain: new URL(base).hostname,
        path: "/woc",
        httpOnly: true,
      },
      { name: "pbwoc_signed_in", value: "1", domain: new URL(base).hostname, path: "/woc" },
    ]);
    const page = await context.newPage();
    const step = () => page.locator(".profile-card h2").innerText();
    const onward = () => page.getByRole("button", { name: "Save and continue" }).click();
    await page.goto(base, { waitUntil: "networkidle" });
    await page.locator("header a.nav-link", { hasText: "Dashboard" }).click();
    await page.waitForURL("**/welcome**");
    assert.equal(
      await step(),
      "About you",
      "coming back through the site's header lands on the first unfinished step",
    );

    // The country box: every country, narrowed by typing
    const country = page.locator("#profile-country");
    await country.click();
    assert.equal(await page.getByRole("option").count(), 249, "the list holds every country");
    await country.fill("ind");
    assert.equal(
      await page.getByRole("option").first().innerText(),
      "India",
      "typing narrows it, names that start with the letters first",
    );
    await country.fill("turkey");
    assert.equal(
      await page.getByRole("option").count(),
      1,
      "a country is found by its other names too",
    );
    await country.fill("zzzz");
    assert.equal(await page.locator(".country-none").count(), 1, "nonsense matches nothing");
    await onward();
    assert.equal(
      await page.locator("#profile-country-problem").innerText(),
      "Pick your country from the list.",
      "and typed text that is not a country is not accepted",
    );
    await country.fill("ind");
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("Enter");
    assert.equal(
      await country.inputValue(),
      "Indonesia",
      "arrow keys and Enter pick from the list",
    );
    await country.fill("india");
    await page
      .locator("#profile-about")
      .fill("Somebody who signed up, got this far, and closed the tab to finish later.");
    assert.equal(await country.inputValue(), "India", "typing a name out in full picks it");
    await onward();
    await page.getByRole("heading", { name: "You and open source" }).waitFor();
    assert.equal(
      (await users.findOne({ _id: awayUid })).country,
      "IN",
      "the country is stored as its code",
    );

    // Closing the tab here loses nothing
    await page.close();
    const later = await context.newPage();
    await later.goto(`${base}/signin`, { waitUntil: "networkidle" });
    assert.equal(
      new URL(later.url()).pathname,
      "/woc/welcome",
      "a later visit goes straight back to setup",
    );
    assert.equal(
      await later.locator(".profile-card h2").innerText(),
      "You and open source",
      "at the step they had reached",
    );
    await later.locator(".profile-steps button", { hasText: "About you" }).click();
    assert.equal(
      await later.locator("#profile-country").inputValue(),
      "India",
      "with their earlier answers still there",
    );
    await context.close();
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
  for (let i = 0; i < 412; i++)
    limited +=
      (await call("/api/session", { method: "POST", body: { idToken: "x" } })).status === 429;
  assert.ok(limited >= 1 && limited <= 40, "sign-in attempts are capped per network");

  console.log(
    "ok: signed-out redirects, token checks, sessions, profile, GitHub rules, redirects, sign out, the sign-in switch, header, rate limit",
  );
} finally {
  await browser.close();
  await users.deleteMany({ _id: { $regex: `^${tag}` } });
  for await (const file of db
    .collection("uploads.files")
    .find({ "metadata.uid": { $regex: `^${tag}` } })) {
    await new GridFSBucket(db, { bucketName: "uploads" }).delete(file._id).catch(() => {});
  }
  await db.collection("applications").deleteMany({ uid: { $regex: `^${tag}` } });
  await db.collection("gh_events").deleteMany({ e2e: tag });
  await db.collection("mentor_applications").deleteMany({ e2e: tag });
  // The local test network's counters, so neither real use nor the next run is locked out.
  // The last test uses up this network's sign-in allowance for the hour. Against a hosted
  // site the counter is under this machine's public address, which the script cannot know,
  // so on a test database every such counter goes. On the live one only the local ones do.
  // The last test uses up this network's sign-in allowance for the hour. Against a hosted
  // site the counter is under this machine's public address, which the script cannot know,
  // so on a test database every such counter goes. On the live one only the local ones do.
  await db.collection("rate_limits").deleteMany({
    _id: {
      $regex:
        (env.MONGODB_DB || "pbwoc") === "pbwoc"
          ? "^(session|account-write):(unknown|0:0:0:0::/64|127\\.0\\.0\\.1):"
          : "^(session|account-write):",
    },
  });
  await mongo.close();
}

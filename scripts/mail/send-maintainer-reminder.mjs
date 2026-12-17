// Reminds maintainers who have not finished setting up their profile, with a deadline.
//   node scripts/mail/send-maintainer-reminder.mjs                      shows who it would write to
//   node scripts/mail/send-maintainer-reminder.mjs --sample you@x.com   sends both versions to one address
//   node scripts/mail/send-maintainer-reminder.mjs --send               sends to the maintainers
// Each person written to is noted on their registration, so a second run skips them.

import { lookup } from "node:dns/promises";
import { existsSync, readFileSync } from "node:fs";
import { MongoClient } from "mongodb";
import nodemailer from "nodemailer";

// `--final` is the last call, sent on the day: the same deadline, said with how long is left.
const FINAL = process.argv.includes("--final");
const ENDS = new Date("2026-12-17T12:00:00Z");
const hoursLeft = Math.max(1, Math.round((ENDS.getTime() - Date.now()) / 3_600_000));
const DEADLINE = "Thursday 17 December, 12:00 UTC";
const SUBJECT = FINAL
  ? `Last reminder: finish your PBWoC maintainer setup in the next ${hoursLeft} hours`
  : "Please finish your PBWoC maintainer setup by 17 December, 12:00 UTC";
const REMINDER = FINAL ? "setup-17-dec-final" : "setup-17-dec";
const REPLY_TO = "contact@pointblank.club";
const NOREPLY = "noreply@pointblank.club";

const env = { ...process.env };
if (existsSync(".env.local")) {
  for (const line of readFileSync(".env.local", "utf8").split("\n")) {
    const at = line.indexOf("=");
    if (at < 1 || line.startsWith("#")) continue;
    env[line.slice(0, at)] ??= line.slice(at + 1).replace(/^["']|["']$/g, "");
  }
}
const sampleTo = process.argv.includes("--sample")
  ? process.argv[process.argv.indexOf("--sample") + 1]
  : null;
const send = process.argv.includes("--send");
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const safe = (text) =>
  String(text).replace(
    /[&<>"]/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c],
  );

/** The two versions of the email, as plain text and as the same words in the site's colours. */
function write({ name, projects, applicants, stuck }) {
  const project = projects.join(" and ");
  const first = name.trim().split(/\s+/)[0] || "there";
  const interest =
    applicants > 0
      ? `${applicants} ${applicants === 1 ? "person has" : "people have"} already applied to ${projects.length > 1 ? "them" : "it"}`
      : `people are already looking at ${projects.length > 1 ? "them" : "it"}`;
  const opening = FINAL
    ? `A last reminder about ${project}. The contribution window has been open for three days, and ${interest}, but your maintainer profile still isn't set up, so you can't see who they are and they are waiting on you.`
    : `A quick reminder about ${project}. Contributors started applying yesterday, and ${interest}, but your maintainer profile isn't set up yet, so you can't see who they are.`;
  const ask = FINAL
    ? `Please finish it by ${DEADLINE}, which is about ${hoursLeft} hours from now. It takes about two minutes.`
    : `Please finish it by ${DEADLINE}. It takes about two minutes.`;
  const steps = stuck
    ? [
        `You started this already and got stopped at "Connect GitHub". That was a bug on our side and it's fixed.`,
        `Sign in again at https://pointblank.club/woc/signin with the same email and password, then press Connect GitHub once more. Everything you filled in is still there.`,
      ]
    : [
        `Open the sign-in link in your acceptance email (subject "${projects[0]} is in PBWoC").`,
        `Set a password, or continue with Google using this same email address.`,
        `Add your display name, a picture and a short bio, connect GitHub, and tick the boxes at the end.`,
      ];
  const help = `If the link has gone missing or anything doesn't work, reply to this email or tag Rudy in #help on Discord.`;

  const text = [
    `Hi ${first},`,
    opening,
    ask,
    stuck ? steps.join("\n\n") : steps.map((line, i) => `${i + 1}. ${line}`).join("\n"),
    help,
    `Thanks,\nRudraksha\nPoint Blank\nhttps://pointblank.club/woc`,
  ].join("\n\n");

  const p = (inner, extra = "") => `<p style="margin:0 0 16px;${extra}">${inner}</p>`;
  const linked = (line) =>
    safe(line).replace(
      "https://pointblank.club/woc/signin",
      `<a href="https://pointblank.club/woc/signin" style="color:#0d0d0d;font-weight:600;">pointblank.club/woc/signin</a>`,
    );
  const body = [
    p(`Hi ${safe(first)},`),
    p(safe(opening)),
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 22px;"><tr><td style="background:#f1f3f0;border-left:4px solid #37ff00;padding:16px 20px;"><div style="font-size:11px;font-weight:700;letter-spacing:1.2px;color:#0d0d0d;">FINISH BY</div><div style="font-size:18px;font-weight:700;color:#0d0d0d;padding-top:4px;">${DEADLINE}</div><div style="font-size:14px;color:#3c403a;padding-top:4px;">${FINAL ? `About ${hoursLeft} hours from now. ` : ""}It takes about two minutes.</div></td></tr></table>`,
    stuck
      ? steps.map((line) => p(linked(line))).join("")
      : `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 8px;">${steps
          .map(
            (line, i) =>
              `<tr><td width="34" valign="top" style="padding:1px 0 14px;"><span style="display:inline-block;width:22px;height:22px;line-height:22px;text-align:center;background:#0d0d0d;color:#37ff00;font-size:12px;font-weight:700;border-radius:3px;">${i + 1}</span></td><td valign="top" style="padding:0 0 14px;font-size:15px;line-height:1.65;">${safe(line)}</td></tr>`,
          )
          .join("")}</table>`,
    p(safe(help)),
    p(`Thanks,<br /><b>Rudraksha</b><br />Point Blank`, "margin-bottom:26px;"),
  ].join("\n");

  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8" /><meta name="viewport" content="width=device-width, initial-scale=1" /><meta name="color-scheme" content="light only" /><title>${safe(SUBJECT)}</title></head>
<body style="margin:0;padding:0;background:#f1f3f0;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f1f3f0;"><tr><td align="center" style="padding:28px 12px;">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="width:100%;max-width:600px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#262924;">
<tr><td style="background:#0d0d0d;border-radius:6px 6px 0 0;padding:26px 30px;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
<td width="56" valign="middle"><img src="https://pointblank.club/woc/apple-icon.png" width="44" height="44" alt="" style="display:block;border:0;border-radius:4px;" /></td>
<td valign="middle" style="font-size:20px;font-weight:700;letter-spacing:-0.4px;color:#ffffff;">PBWoC<div style="font-size:12px;font-weight:400;letter-spacing:0;color:#8b9186;padding-top:2px;">Point Blank Winter of Code 2026</div></td>
<td valign="middle" align="right" style="font-size:12px;line-height:1.5;color:#c9cec6;"><span style="color:#37ff00;font-weight:700;">For maintainers</span><br />${safe(project)}</td>
</tr></table></td></tr>
<tr><td style="background:#ffffff;padding:32px 30px 10px;font-size:15px;line-height:1.65;">
${body}
</td></tr>
<tr><td style="background:#0d0d0d;border-radius:0 0 6px 6px;padding:20px 30px;font-size:12px;line-height:1.6;color:#8b9186;">You are getting this because ${safe(project)} was accepted into PBWoC and its maintainer profile is not finished. <a href="https://pointblank.club/woc" style="color:#37ff00;font-weight:700;text-decoration:none;">pointblank.club/woc</a></td></tr>
</table></td></tr></table></body></html>`;
  return { text, html };
}

async function transport() {
  const port = Number(env.SMTP_PORT ?? 465);
  const { address } = await lookup(env.SMTP_HOST, { family: 4 });
  const mailer = nodemailer.createTransport({
    host: address,
    port,
    secure: port === 465,
    auth: { user: NOREPLY, pass: env.SMTP_NOREPLY_PASS ?? env.SMTP_PASS },
    tls: { servername: env.SMTP_HOST },
    pool: true,
    maxConnections: 1,
    connectionTimeout: 30_000,
    greetingTimeout: 30_000,
    socketTimeout: 90_000,
  });
  await mailer.verify();
  return mailer;
}
const deliver = (mailer, to, mail) =>
  mailer.sendMail({
    from: { name: "PBWoC, Point Blank", address: NOREPLY },
    to,
    replyTo: REPLY_TO,
    subject: SUBJECT,
    ...mail,
  });

// Everyone the reminder is for: on an accepted project, and without a finished profile.
const mongo = new MongoClient(env.MONGODB_URI);
await mongo.connect();
const db = mongo.db(env.MONGODB_DB || "pbwoc");
const registrations = db.collection("mentor_applications");
const projects = await registrations
  .find({ status: "accepted" })
  .sort({ projectName: 1 })
  .toArray();
const users = await db.collection("users").find({}).toArray();
const account = new Map(users.map((user) => [String(user.email).toLowerCase(), user]));
const finished = (user) =>
  Boolean(
    user?.profileDoneAt &&
    user.maintainerTermsAt &&
    user.promoConsentAt &&
    user.picture &&
    user.github,
  );

const people = new Map();
for (const row of projects) {
  for (const [email, name] of [
    [row.email, row.name],
    ...(row.coMaintainers ?? []).map((email) => [email, ""]),
  ]) {
    const key = String(email).toLowerCase();
    const person = people.get(key) ?? {
      email: String(email),
      name: "",
      projects: [],
      ids: [],
      reminded: false,
    };
    person.name ||= String(name ?? "");
    person.projects.push(row.projectName);
    person.ids.push(String(row._id));
    person.reminded ||= (row.reminders ?? []).some((r) => r.kind === REMINDER && r.to === key);
    people.set(key, person);
  }
}
const due = [];
for (const [key, person] of people) {
  const user = account.get(key);
  if (finished(user) || person.reminded) continue;
  const applicants = await db
    .collection("applications")
    .countDocuments({ projectId: { $in: person.ids } });
  due.push({
    ...person,
    key,
    name: person.name || user?.name || "",
    applicants,
    stuck: Boolean(user),
  });
}

console.log(`${due.length} maintainers to remind, deadline ${DEADLINE}`);
for (const person of due) {
  console.log(
    `  ${person.stuck ? "started " : "not in  "} ${String(person.applicants).padStart(2)} applied  ${person.projects.join(" + ")}`,
  );
}

if (sampleTo) {
  const mailer = await transport();
  const one = due.find((person) => !person.stuck) ?? due[0];
  const two = due.find((person) => person.stuck) ?? { ...one, stuck: true };
  for (const person of [one, two]) await deliver(mailer, sampleTo, write(person));
  console.log(
    `two samples sent to ${sampleTo}: one for "${one.projects[0]}" (not signed in), one for "${two.projects[0]}" (stopped at GitHub)`,
  );
  mailer.close();
} else if (send) {
  const mailer = await transport();
  let sent = 0;
  for (const person of due) {
    try {
      await deliver(mailer, person.email, write(person));
      await registrations.updateMany(
        { projectName: { $in: person.projects }, status: "accepted" },
        { $push: { reminders: { kind: REMINDER, to: person.key, at: new Date() } } },
      );
      sent += 1;
    } catch (error) {
      console.log(`  failed: ${person.projects[0]}: ${String(error.message).slice(0, 200)}`);
    }
    await sleep(2500);
  }
  console.log(`sent ${sent} of ${due.length}`);
  mailer.close();
} else {
  console.log("nothing sent: run with --sample <address> or --send");
}
await mongo.close();

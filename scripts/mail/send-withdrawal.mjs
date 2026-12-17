// Tells the people concerned that a project has been taken off the list.
//   node scripts/mail/send-withdrawal.mjs maintainers            shows who it would write to
//   node scripts/mail/send-withdrawal.mjs maintainers --send     writes to the projects' maintainers
//   node scripts/mail/send-withdrawal.mjs contributors --send    writes to everyone who had applied
// Each email is noted where it was sent from, so a second run writes to nobody twice.

import { lookup } from "node:dns/promises";
import { existsSync, readFileSync } from "node:fs";
import { MongoClient } from "mongodb";
import nodemailer from "nodemailer";

const REPLY_TO = "contact@pointblank.club";
const NOREPLY = "noreply@pointblank.club";
const who = process.argv[2];
if (!["maintainers", "contributors"].includes(who))
  throw new Error("say maintainers or contributors");
const send = process.argv.includes("--send");

const env = { ...process.env };
if (existsSync(".env.local")) {
  for (const line of readFileSync(".env.local", "utf8").split("\n")) {
    const at = line.indexOf("=");
    if (at < 1 || line.startsWith("#")) continue;
    env[line.slice(0, at)] ??= line.slice(at + 1).replace(/^["']|["']$/g, "");
  }
}
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const safe = (text) =>
  String(text).replace(
    /[&<>"]/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c],
  );
const first = (name) =>
  String(name ?? "")
    .trim()
    .split(/\s+/)[0] || "there";

const toMaintainer = ({ name, project, applicants }) => ({
  subject: `${project} has been taken off the PBWoC list`,
  label: "For maintainers",
  paragraphs: [
    `Hi ${first(name)},`,
    `We're writing to let you know that ${project} has been taken off the Point Blank Winter of Code project list for this edition.`,
    `Every accepted project needed its maintainer to sign in and set up a profile, so they could see and review the people applying. We sent your sign-in link with the acceptance on 14 December and multiple reminders after that, with a deadline of Thursday 17 December, 12:00 UTC. That deadline has passed and the setup wasn't done. By then ${applicants === 1 ? "1 person" : `${applicants} people`} had applied to ${project} with nobody able to see them, and it wasn't fair to keep them waiting, so we have told them and freed them to apply elsewhere.`,
    `This is not a judgement on the project. ${project} cleared our review and we would have liked to have it. We'd be glad to see it registered again for the next edition.`,
    `Thanks,\nTeam Point Blank`,
  ],
});

const toContributor = ({ name, project }) => ({
  subject: `${project} is no longer part of PBWoC, and your place is free`,
  label: "For contributors",
  paragraphs: [
    `Hi ${first(name)},`,
    `You applied to ${project} on PBWoC. We're sorry to say it is no longer taking part in this edition and has been taken off the project list.`,
    `Your application to it is closed and no longer counts towards your three, so you have a free place. Have a look through the other projects and apply to one instead. The contribution window is open until 31 December.`,
    `https://pointblank.club/woc/dashboard`,
    `Nothing you did caused this, and it doesn't affect your other applications.`,
    `Sorry for the change of plan.`,
    `Team Point Blank`,
  ],
});

/** The same words as plain text and in the site's colours. */
function dress({ subject, label, paragraphs }, project) {
  const text = paragraphs.join("\n\n") + "\nhttps://pointblank.club/woc";
  const body = paragraphs
    .map((paragraph) =>
      /^https:\/\/\S+$/.test(paragraph)
        ? `<p style="margin:0 0 18px;"><a href="${paragraph}" style="display:inline-block;background:#0d0d0d;color:#37ff00;font-size:14px;font-weight:700;text-decoration:none;padding:11px 20px;border-radius:4px;">See the other projects</a></p>`
        : `<p style="margin:0 0 16px;">${safe(paragraph).replace(/\n/g, "<br />")}</p>`,
    )
    .join("\n");
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8" /><meta name="viewport" content="width=device-width, initial-scale=1" /><meta name="color-scheme" content="light only" /><title>${safe(subject)}</title></head>
<body style="margin:0;padding:0;background:#f1f3f0;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f1f3f0;"><tr><td align="center" style="padding:28px 12px;">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="width:100%;max-width:600px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#262924;">
<tr><td style="background:#0d0d0d;border-radius:6px 6px 0 0;padding:26px 30px;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
<td width="56" valign="middle"><img src="https://pointblank.club/woc/apple-icon.png" width="44" height="44" alt="" style="display:block;border:0;border-radius:4px;" /></td>
<td valign="middle" style="font-size:20px;font-weight:700;letter-spacing:-0.4px;color:#ffffff;">PBWoC<div style="font-size:12px;font-weight:400;letter-spacing:0;color:#8b9186;padding-top:2px;">Point Blank Winter of Code 2026</div></td>
<td valign="middle" align="right" style="font-size:12px;line-height:1.5;color:#c9cec6;"><span style="color:#37ff00;font-weight:700;">${label}</span><br />${safe(project)}</td>
</tr></table></td></tr>
<tr><td style="background:#ffffff;padding:32px 30px 14px;font-size:15px;line-height:1.65;">
${body}
</td></tr>
<tr><td style="background:#0d0d0d;border-radius:0 0 6px 6px;padding:20px 30px;font-size:12px;line-height:1.6;color:#8b9186;">Run by <a href="https://pointblank.club" style="color:#c9cec6;">Point Blank</a>. <a href="https://pointblank.club/woc" style="color:#37ff00;font-weight:700;text-decoration:none;">pointblank.club/woc</a></td></tr>
</table></td></tr></table></body></html>`;
  return { subject, text, html };
}

const mongo = new MongoClient(env.MONGODB_URI);
await mongo.connect();
const db = mongo.db(env.MONGODB_DB || "pbwoc");
const registrations = db.collection("mentor_applications");
const applications = db.collection("applications");
const aside = db.collection("applications_closed");
const gone = await registrations.find({ status: "withdrawn" }).sort({ projectName: 1 }).toArray();

const queue = [];
for (const row of gone) {
  // Applications still in place, and any set aside to free a place before the email went.
  const applied = [
    ...(await applications.find({ projectId: String(row._id) }).toArray()).map((a) => ({
      ...a,
      from: applications,
    })),
    ...(await aside.find({ projectId: String(row._id) }).toArray()).map((a) => ({
      ...a,
      from: aside,
    })),
  ];
  if (who === "maintainers") {
    if ((row.reminders ?? []).some((r) => r.kind === "withdrawn")) continue;
    queue.push({
      to: row.email,
      mail: dress(
        toMaintainer({ name: row.name, project: row.projectName, applicants: applied.length }),
        row.projectName,
      ),
      note: () =>
        registrations.updateOne(
          { _id: row._id },
          {
            $push: {
              reminders: { kind: "withdrawn", to: String(row.email).toLowerCase(), at: new Date() },
            },
          },
        ),
      line: `${row.projectName}: ${row.name}, ${applied.length} applied`,
    });
  } else {
    const people = await db
      .collection("users")
      .find({ _id: { $in: applied.map((a) => a.uid) } })
      .toArray();
    for (const application of applied) {
      const person = people.find((p) => p._id === application.uid);
      if (!person?.email || application.toldWithdrawn) continue;
      queue.push({
        to: person.email,
        mail: dress(
          toContributor({ name: person.name, project: row.projectName }),
          row.projectName,
        ),
        note: () =>
          application.from.updateOne(
            { _id: application._id },
            { $set: { toldWithdrawn: new Date() } },
          ),
        line: `${row.projectName}: ${person.name}`,
      });
    }
  }
}

console.log(`${queue.length} ${who} to write to`);
for (const item of queue) console.log("  " + item.line);

if (send && queue.length) {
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
  let sent = 0;
  for (const item of queue) {
    try {
      await mailer.sendMail({
        from: { name: "PBWoC, Point Blank", address: NOREPLY },
        to: item.to,
        replyTo: REPLY_TO,
        ...item.mail,
      });
      await item.note();
      sent += 1;
    } catch (error) {
      console.log(`  failed: ${item.line}: ${String(error.message).slice(0, 200)}`);
    }
    await sleep(2500);
  }
  console.log(`sent ${sent} of ${queue.length}`);
  mailer.close();
} else if (!send) {
  console.log("nothing sent: add --send");
}
await mongo.close();

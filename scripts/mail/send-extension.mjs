// Tells maintainers and contributors that the timeline moved two weeks later.
//   node scripts/mail/send-extension.mjs maintainers            shows who it would write to, and the email
//   node scripts/mail/send-extension.mjs maintainers --send     writes to everyone who maintains an accepted project
//   node scripts/mail/send-extension.mjs contributors --send    writes to every contributor account
// Each person written to is noted on their account (or registration), so a second run,
// after the mail server's hourly limit, writes only to the people not yet reached.

import { lookup } from "node:dns/promises";
import { existsSync, readFileSync } from "node:fs";
import { MongoClient } from "mongodb";
import nodemailer from "nodemailer";

const KIND = "extended-14-jan";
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
/** A first name to greet with, or nothing when all we have is an address or a placeholder. */
const firstName = (name) => {
  const first =
    String(name ?? "")
      .trim()
      .split(/\s+/)[0] ?? "";
  return first && !/^no$/i.test(first) && !first.includes("@") ? first : "";
};

// Each email as blocks: a paragraph, a list (an array) or a button (a link). **x** is bold.
const MAIL = {
  maintainers: {
    subject: "PBWoC dates moved by two weeks",
    label: "For maintainers",
    blocks: (name) => [
      name ? `Hi ${name},` : "Hi,",
      "We've moved the PBWoC timeline two weeks later. With the last week of December being a holiday for most people, contributors were going to have very little time, and we'd rather you got applications backed by real work.",
      "Here's what changes for you:",
      [
        "Contributors keep working on your project until 14 January.",
        "You choose your contributors between 15 and 21 January.",
        "We announce them on 23 January, and the coding period runs to 24 February.",
        "Nominations move to 8 to 14 March.",
      ],
      "If the new dates clash with something on your side, reply to this email and we'll work it out with you.",
      "Thanks,\nTeam Point Blank",
    ],
  },
  contributors: {
    subject: "PBWoC contributions now close on 14 January",
    label: "For contributors",
    blocks: (name) => [
      name ? `Hi ${name},` : "Hi,",
      "We've extended the contribution window by two weeks. You now have until **14 January** to contribute to projects, apply, and upload your proposals.",
      "The last week of December is a holiday for a lot of people, and we'd rather you had the time to do real work on a project than rush something out before New Year.",
      "The new dates:",
      [
        "Contributions and proposals: until 14 January",
        "Selected contributors announced: 23 January",
        "Coding period: 23 January to 24 February",
      ],
      "Maintainers pick people based on the work they actually see, so use the extra time to send pull requests, not just to write a longer proposal.",
      { link: "https://pointblank.club/woc/dashboard", text: "pointblank.club/woc/dashboard" },
      "Team Point Blank",
    ],
  },
};

function render(mail, name) {
  const blocks = mail.blocks(name);
  const text =
    blocks
      .map((block) =>
        Array.isArray(block)
          ? block.map((item) => `- ${item}`).join("\n")
          : typeof block === "object"
            ? block.text
            : block.replace(/\*\*/g, ""),
      )
      .join("\n\n") + "\n";
  const bold = (line) =>
    safe(line)
      .replace(/\*\*(.+?)\*\*/g, "<b>$1</b>")
      .replace(/\n/g, "<br />");
  const body = blocks
    .map((block) =>
      Array.isArray(block)
        ? `<ul style="margin:0 0 16px;padding-left:20px;">${block.map((item) => `<li style="margin:0 0 6px;">${bold(item)}</li>`).join("")}</ul>`
        : typeof block === "object"
          ? `<p style="margin:0 0 18px;"><a href="${block.link}" style="display:inline-block;background:#0d0d0d;color:#37ff00;font-size:14px;font-weight:700;text-decoration:none;padding:11px 20px;border-radius:4px;">${safe(block.text)}</a></p>`
          : `<p style="margin:0 0 16px;">${bold(block)}</p>`,
    )
    .join("\n");
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8" /><meta name="viewport" content="width=device-width, initial-scale=1" /><meta name="color-scheme" content="light only" /><title>${safe(mail.subject)}</title></head>
<body style="margin:0;padding:0;background:#f1f3f0;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f1f3f0;"><tr><td align="center" style="padding:28px 12px;">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="width:100%;max-width:600px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#262924;">
<tr><td style="background:#0d0d0d;border-radius:6px 6px 0 0;padding:26px 30px;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
<td width="56" valign="middle"><img src="https://pointblank.club/woc/apple-icon.png" width="44" height="44" alt="" style="display:block;border:0;border-radius:4px;" /></td>
<td valign="middle" style="font-size:20px;font-weight:700;letter-spacing:-0.4px;color:#ffffff;">PBWoC<div style="font-size:12px;font-weight:400;letter-spacing:0;color:#8b9186;padding-top:2px;">Point Blank Winter of Code 2026</div></td>
<td valign="middle" align="right" style="font-size:12px;line-height:1.5;color:#c9cec6;"><span style="color:#37ff00;font-weight:700;">${mail.label}</span><br />New dates</td>
</tr></table></td></tr>
<tr><td style="background:#ffffff;padding:32px 30px 14px;font-size:15px;line-height:1.65;">
${body}
</td></tr>
<tr><td style="background:#0d0d0d;border-radius:0 0 6px 6px;padding:20px 30px;font-size:12px;line-height:1.6;color:#8b9186;">Run by <a href="https://pointblank.club" style="color:#c9cec6;">Point Blank</a>. <a href="https://pointblank.club/woc" style="color:#37ff00;font-weight:700;text-decoration:none;">pointblank.club/woc</a></td></tr>
</table></td></tr></table></body></html>`;
  return { subject: mail.subject, text, html };
}

const mongo = new MongoClient(env.MONGODB_URI);
await mongo.connect();
const db = mongo.db(env.MONGODB_DB || "pbwoc");
const users = db.collection("users");
const registrations = db.collection("mentor_applications");
const notices = db.collection("notices");
await notices.createIndex({ kind: 1, to: 1 }, { unique: true });
const told = new Set((await notices.find({ kind: KIND }).toArray()).map((row) => row.to));

// One entry per address: maintainers from the accepted projects, contributors from accounts.
const people = new Map();
const accounts = await users.find({}).toArray();
const byEmail = new Map(
  accounts.map((account) => [String(account.email ?? "").toLowerCase(), account]),
);
if (who === "maintainers") {
  for (const row of await registrations.find({ status: "accepted" }).toArray()) {
    const emails = [row.email, ...(Array.isArray(row.coMaintainers) ? row.coMaintainers : [])];
    emails.forEach((email, i) => {
      const key = String(email).toLowerCase();
      const account = byEmail.get(key);
      people.set(
        key,
        people.get(key) ?? {
          email: key,
          name: firstName(account?.name) || (i === 0 ? firstName(row.name) : ""),
        },
      );
    });
  }
} else {
  for (const account of accounts) {
    if (account.roles?.includes("maintainer") || account.blocked || !account.email) continue;
    const key = String(account.email).toLowerCase();
    people.set(key, { email: key, name: firstName(account.name) });
  }
}
const queue = [...people.values()].filter((person) => !told.has(person.email));
console.log(`${queue.length} ${who} to write to (${told.size} already told about the new dates)`);
console.log(
  `\n--- the email, as written to the first of them ---\nSubject: ${MAIL[who].subject}\n\n${render(MAIL[who], queue[0]?.name ?? "").text}`,
);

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
    maxMessages: 500,
    connectionTimeout: 30_000,
    greetingTimeout: 30_000,
    socketTimeout: 90_000,
  });
  await mailer.verify();
  let sent = 0;
  let failedInARow = 0;
  for (const person of queue) {
    try {
      await mailer.sendMail({
        from: { name: "PBWoC, Point Blank", address: NOREPLY },
        to: person.email,
        replyTo: REPLY_TO,
        ...render(MAIL[who], person.name),
      });
      await notices.insertOne({ kind: KIND, to: person.email, at: new Date() });
      sent += 1;
      failedInARow = 0;
      if (sent % 20 === 0) console.log(`  ${sent} sent`);
    } catch (error) {
      failedInARow += 1;
      console.log(
        `  failed: ${person.email.replace(/^(.{2}).*(@.*)$/, "$1…$2")}: ${String(error.message).slice(0, 140)}`,
      );
      if (failedInARow >= 4) {
        console.log(
          "the mail server refused four in a row; stopping. Run again later for the rest.",
        );
        break;
      }
    }
    await sleep(2500);
  }
  console.log(`sent ${sent} of ${queue.length}`);
  mailer.close();
} else if (!send) {
  console.log("nothing sent: add --send");
}
await mongo.close();

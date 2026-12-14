// Tells everyone on the notify list that contributions are open, once each.
//   node scripts/mail/send-notify.mjs           shows who it would write to, and sends nothing
//   node scripts/mail/send-notify.mjs --send    sends
// Each person is marked "told" as their email goes, so running it again never writes to
// anyone twice. It stops by itself if the mail server starts refusing.

import { lookup } from "node:dns/promises";
import { existsSync, readFileSync } from "node:fs";
import { MongoClient } from "mongodb";
import nodemailer from "nodemailer";

const here = new URL(".", import.meta.url);
const html = readFileSync(new URL("contributors-open.html", here), "utf8");
const text = readFileSync(new URL("contributors-open.txt", here), "utf8");
const SUBJECT = "PBWoC is open for contributors";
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
const send = process.argv.includes("--send");
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function transport(user, pass) {
  const port = Number(env.SMTP_PORT ?? 465);
  // Through the operating system's resolver, and by address, as the site itself does.
  const { address } = await lookup(env.SMTP_HOST, { family: 4 });
  return nodemailer.createTransport({
    host: address,
    port,
    secure: port === 465,
    auth: { user, pass },
    tls: { servername: env.SMTP_HOST },
    // One connection kept open for the whole run. The mail server is slow to answer a new
    // one, and a fresh connection per message is what timed out the first time round.
    pool: true,
    maxConnections: 1,
    maxMessages: 500,
    connectionTimeout: 30_000,
    greetingTimeout: 30_000,
    socketTimeout: 90_000,
  });
}

// The no-reply mailbox if this machine can sign in to it, the team inbox if not.
let from = NOREPLY;
let mailer = await transport(NOREPLY, env.SMTP_NOREPLY_PASS ?? env.SMTP_PASS);
try {
  await mailer.verify();
} catch {
  from = env.SMTP_USER;
  mailer = await transport(env.SMTP_USER, env.SMTP_PASS);
  await mailer.verify();
}
console.log(`sending as ${from}, replies to ${REPLY_TO}`);

const mongo = new MongoClient(env.MONGODB_URI);
await mongo.connect();
const list = mongo.db(env.MONGODB_DB || "pbwoc").collection("notify_list");
const waiting = await list
  .find({ status: { $ne: "told" } })
  .sort({ submittedAt: 1 })
  .toArray();
console.log(
  `${waiting.length} people still to tell, ${await list.countDocuments({ status: "told" })} already told`,
);

let sent = 0;
let failedInARow = 0;
const failed = [];
for (const row of waiting) {
  const to = String(row.email ?? "").trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(to)) {
    failed.push(`${to}: not an address`);
    continue;
  }
  if (!send) continue;
  try {
    await mailer.sendMail({
      from: { name: "PBWoC, Point Blank", address: from },
      to,
      replyTo: REPLY_TO,
      subject: SUBJECT,
      text,
      html,
    });
    await list.updateOne(
      { _id: row._id },
      {
        $set: { status: "told", told: { at: new Date(), subject: SUBJECT }, updatedAt: new Date() },
      },
    );
    sent += 1;
    failedInARow = 0;
    if (sent % 20 === 0) console.log(`  ${sent} sent`);
  } catch (error) {
    failed.push(
      `${to.replace(/^(.{2}).*(@.*)$/, "$1…$2")}: ${String(error.message).slice(0, 120)}`,
    );
    failedInARow += 1;
    if (failedInARow >= 4) {
      console.log("the mail server refused four in a row; stopping here");
      break;
    }
  }
  await sleep(2500);
}

console.log(send ? `sent ${sent}, failed ${failed.length}` : "nothing sent: run with --send");
for (const line of failed) console.log("  failed:", line);
console.log(
  `told in all: ${await list.countDocuments({ status: "told" })} of ${await list.countDocuments()}`,
);
mailer.close();
await mongo.close();

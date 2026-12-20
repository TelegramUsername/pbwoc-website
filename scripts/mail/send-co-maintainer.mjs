// Tells someone they have been added to a project as a co-maintainer.
//   node scripts/mail/send-co-maintainer.mjs <email> "<first name>" "<project>" "<other maintainer>"            shows the email
//   node scripts/mail/send-co-maintainer.mjs <email> "<first name>" "<project>" "<other maintainer>" --send     sends it
// It has no personal sign-in link: Google confirms a Gmail address by itself, which is all
// the site needs to give a co-maintainer their role.
//
// --returning is for someone who already signed in once, through GitHub, and was made a
// contributor before they were added: their account has been turned into a maintainer's,
// so they sign in the same way as before. Pass "" as the name when it is not known.

import { lookup } from "node:dns/promises";
import { existsSync, readFileSync } from "node:fs";
import nodemailer from "nodemailer";

const [to, name, project, other] = process.argv.slice(2);
if (!to || name === undefined || !project || !other)
  throw new Error("give the email, first name, project and other maintainer");
const send = process.argv.includes("--send");
const returning = process.argv.includes("--returning");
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
const safe = (text) =>
  String(text).replace(
    /[&<>"]/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c],
  );

const subject = `You're now a maintainer of ${project} on PBWoC`;
const opening = returning
  ? [
      name ? `Hi ${name},` : `Hi,`,
      `You've been added as a maintainer of ${project} for Point Blank Winter of Code, alongside ${other}. You can now see everyone who applies to ${project}, read their proposals and help choose who gets selected.`,
      `When you signed in on the 14th, the site didn't know you were part of ${project} and set you up as a contributor. That's fixed on our side.`,
      `To get in:`,
    ]
  : [
      `Hi ${name},`,
      `You've been added as a maintainer of ${project} for Point Blank Winter of Code, alongside ${other}. That means you can see everyone who applies to ${project}, read their proposals and help choose who gets selected.`,
      `To get in:`,
    ];
const github = process.argv.find((arg) => arg.startsWith("--github="))?.slice(9) ?? "";
const steps = returning
  ? [
      `Go to pointblank.club/woc/signin`,
      `Sign in the same way as before, with "Continue with GitHub" as ${github}.`,
      `You'll go straight to the maintainer setup: a display name, a picture, a short bio, and the boxes at the end. Your GitHub is already connected.`,
    ]
  : [
      `Go to pointblank.club/woc/signin`,
      `Choose "Continue with Google" and pick ${to}. Please use Google, not the GitHub button or a password: Google is what confirms this address is yours, and that's what gives you the maintainer role.`,
      `Set up your profile: display name, a picture, a short bio, connect GitHub, and tick the boxes at the end.`,
    ];
const closing = [
  ...(returning ? [] : [`${project} already has applicants waiting, so the sooner the better.`]),
  `If anything doesn't work, reply to this email.`,
  `Thanks,\nTeam Point Blank`,
];

const text =
  [...opening, steps.map((step, i) => `${i + 1}. ${step}`).join("\n"), ...closing].join("\n\n") +
  "\nhttps://pointblank.club/woc";

const p = (line) => `<p style="margin:0 0 16px;">${safe(line).replace(/\n/g, "<br />")}</p>`;
const linked = (line) =>
  safe(line).replace(
    "pointblank.club/woc/signin",
    `<a href="https://pointblank.club/woc/signin" style="color:#0d0d0d;font-weight:600;">pointblank.club/woc/signin</a>`,
  );
const html = `<!doctype html><html lang="en"><head><meta charset="utf-8" /><meta name="viewport" content="width=device-width, initial-scale=1" /><meta name="color-scheme" content="light only" /><title>${safe(subject)}</title></head>
<body style="margin:0;padding:0;background:#f1f3f0;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f1f3f0;"><tr><td align="center" style="padding:28px 12px;">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="width:100%;max-width:600px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#262924;">
<tr><td style="background:#0d0d0d;border-radius:6px 6px 0 0;padding:26px 30px;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
<td width="56" valign="middle"><img src="https://pointblank.club/woc/apple-icon.png" width="44" height="44" alt="" style="display:block;border:0;border-radius:4px;" /></td>
<td valign="middle" style="font-size:20px;font-weight:700;letter-spacing:-0.4px;color:#ffffff;">PBWoC<div style="font-size:12px;font-weight:400;letter-spacing:0;color:#8b9186;padding-top:2px;">Point Blank Winter of Code 2026</div></td>
<td valign="middle" align="right" style="font-size:12px;line-height:1.5;color:#c9cec6;"><span style="color:#37ff00;font-weight:700;">For maintainers</span><br />${safe(project)}</td>
</tr></table></td></tr>
<tr><td style="background:#ffffff;padding:32px 30px 14px;font-size:15px;line-height:1.65;">
${opening.map(p).join("\n")}
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 8px;">${steps
  .map(
    (step, i) =>
      `<tr><td width="34" valign="top" style="padding:1px 0 14px;"><span style="display:inline-block;width:22px;height:22px;line-height:22px;text-align:center;background:#0d0d0d;color:#37ff00;font-size:12px;font-weight:700;border-radius:3px;">${i + 1}</span></td><td valign="top" style="padding:0 0 14px;font-size:15px;line-height:1.65;">${linked(step)}</td></tr>`,
  )
  .join("")}</table>
${closing.map(p).join("\n")}
</td></tr>
<tr><td style="background:#0d0d0d;border-radius:0 0 6px 6px;padding:20px 30px;font-size:12px;line-height:1.6;color:#8b9186;">Run by <a href="https://pointblank.club" style="color:#c9cec6;">Point Blank</a>. <a href="https://pointblank.club/woc" style="color:#37ff00;font-weight:700;text-decoration:none;">pointblank.club/woc</a></td></tr>
</table></td></tr></table></body></html>`;

console.log(`To: ${to}\nSubject: ${subject}\n\n${text}\n`);
if (!send) {
  console.log("nothing sent: add --send");
  process.exit(0);
}
const port = Number(env.SMTP_PORT ?? 465);
const { address } = await lookup(env.SMTP_HOST, { family: 4 });
const mailer = nodemailer.createTransport({
  host: address,
  port,
  secure: port === 465,
  auth: { user: NOREPLY, pass: env.SMTP_NOREPLY_PASS ?? env.SMTP_PASS },
  tls: { servername: env.SMTP_HOST },
  connectionTimeout: 30_000,
  greetingTimeout: 30_000,
  socketTimeout: 90_000,
});
const info = await mailer.sendMail({
  from: { name: "PBWoC, Point Blank", address: NOREPLY },
  to,
  replyTo: REPLY_TO,
  subject,
  text,
  html,
});
console.log(
  `sent: ${info.accepted.length ? "accepted by the mail server" : "not accepted"} ${info.response ?? ""}`.slice(
    0,
    160,
  ),
);

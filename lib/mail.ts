import { lookup } from "node:dns/promises";
import nodemailer from "nodemailer";
import { CONTACT_EMAIL, NOREPLY_EMAIL } from "@/content/site";

export function mailConfigured(): boolean {
  return Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS);
}

/** Opens a connection signed in as one mailbox. The server only lets a mailbox send as itself. */
async function transport(user: string, pass: string) {
  // For trying the sending flow on a test deployment: the message is built and dropped.
  if (process.env.MAIL_DRY_RUN === "1") return nodemailer.createTransport({ jsonTransport: true });
  const host = process.env.SMTP_HOST!;
  const port = Number(process.env.SMTP_PORT ?? 465);
  // Resolved through the operating system instead of nodemailer's own resolver, which
  // waits on an IPv6 answer that some networks never send and then times out.
  const { address } = await lookup(host, { family: 4 });
  return nodemailer.createTransport({
    host: address,
    port,
    secure: port === 465,
    auth: { user, pass },
    // The certificate is issued for the name, not the address we connect to.
    tls: { servername: host },
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 15_000,
  });
}

/** Header values must stay on one line. */
const oneLine = (value: string) => value.replace(/[\r\n]+/g, " ").trim();

export type ContactMessage = { name: string; email: string; topic?: string; message: string };

/**
 * Delivers a contact form message to the team inbox. It is sent from the inbox's own
 * address with Reply-To set to the visitor, so hitting reply answers the person who wrote.
 */
export async function sendContactMessage({ name, email, topic, message }: ContactMessage) {
  const mailer = await transport(process.env.SMTP_USER!, process.env.SMTP_PASS!);
  await mailer.sendMail({
    from: { name: `${oneLine(name)} via PBWoC`, address: process.env.SMTP_USER! },
    to: CONTACT_EMAIL,
    replyTo: { name: oneLine(name), address: email },
    subject: `[PBWoC] ${oneLine(topic || "Message from the contact form")}`.slice(0, 160),
    text: `${message}\n\n--\n${name} <${email}>\nSent from the contact form on the PBWoC site.`,
  });
}

/**
 * Sends an acceptance or rejection from the no-reply address. Reply-To is the team inbox,
 * so an applicant who answers reaches a person instead of a bounce.
 */
export async function sendDecisionMail(to: string, mail: { subject: string; text: string }) {
  const mailer = await transport(
    NOREPLY_EMAIL,
    process.env.SMTP_NOREPLY_PASS ?? process.env.SMTP_PASS!,
  );
  await mailer.sendMail({
    from: { name: "PBWoC, Point Blank", address: NOREPLY_EMAIL },
    to,
    replyTo: CONTACT_EMAIL,
    subject: oneLine(mail.subject).slice(0, 160),
    text: mail.text,
  });
}

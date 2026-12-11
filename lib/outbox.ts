import { timingSafeEqual } from "node:crypto";
import type { Document, WithId } from "mongodb";
import { decisionEmail, isDecision, isDiscordInvite } from "@/content/emails";
import { inviteLink } from "@/lib/account/invite";
import { mailConfigured, sendDecisionMail } from "@/lib/mail";
import { db } from "@/lib/mongo";
import { COLLECTIONS } from "@/lib/statuses";
import { EMAIL_PATTERN } from "@/lib/validate";

/**
 * Decision emails are not sent one at a time by whoever is reviewing. A reviewer approves
 * each email, an organiser sets one time for all of them, and at that time everything
 * approved goes out. This is the only place a decision email is sent from.
 */

const projects = async () => (await db()).collection(COLLECTIONS.mentor);
const settings = async () =>
  (await db()).collection<{ _id: string; sendAt: Date | null }>("settings");

/** How many emails one run sends, so a run always finishes inside the host's time limit. */
const BATCH = 4;

/** Why an entry's email cannot go out as it stands, or null if it can. */
export function notReady(entry: Document): string | null {
  const status = String(entry.status ?? "");
  if (!isDecision(status)) return "Mark the project accepted or rejected first.";
  if (status === "rejected" && !String(entry.feedback ?? "").trim()) {
    return "A rejection always goes out with feedback. Write some first.";
  }
  if (!EMAIL_PATTERN.test(String(entry.email ?? ""))) {
    return "The applicant’s email address is not valid.";
  }
  return null;
}

/** What is missing on the server before anything can be sent, or null. */
export function serverNotReady(): string | null {
  if (!mailConfigured()) return "Mail is not set up on the server.";
  if (!isDiscordInvite(process.env.MAINTAINER_DISCORD_INVITE)) {
    return "MAINTAINER_DISCORD_INVITE is not set on the server, so acceptances cannot be sent.";
  }
  if ((process.env.SESSION_SECRET ?? "").length < 32) {
    return "SESSION_SECRET is not set on the server, so no sign-in link can be made.";
  }
  return null;
}

export async function sendTime(): Promise<Date | null> {
  return (await (await settings()).findOne({ _id: "outbox" }))?.sendAt ?? null;
}

export async function setSendTime(sendAt: Date | null) {
  await (await settings()).updateOne({ _id: "outbox" }, { $set: { sendAt } }, { upsert: true });
}

/** True for a request from the scheduled job, which carries the shared secret. */
export function fromScheduler(request: Request): boolean {
  const secret = process.env.CRON_SECRET;
  const given = request.headers.get("authorization")?.replace(/^Bearer /, "") ?? "";
  if (!secret || secret.length < 16) return false;
  const a = Buffer.from(given);
  const b = Buffer.from(secret);
  return a.length === b.length && timingSafeEqual(a, b);
}

async function sendOne(entry: WithId<Document>, origin: string | null): Promise<string | null> {
  const status = String(entry.status);
  const to = String(entry.email);
  if (!isDecision(status)) return "The status changed after approval.";
  // An acceptance carries the maintainer's personal sign-in link, made as it is sent.
  const signInLink = status === "accepted" ? await inviteLink(to, origin) : undefined;
  if (signInLink === null) return "No sign-in link could be made. Nothing was sent.";
  try {
    await sendDecisionMail(
      to,
      decisionEmail(status, {
        name: String(entry.name ?? ""),
        project: String(entry.projectName ?? ""),
        feedback: String(entry.feedback ?? ""),
        discordInvite: process.env.MAINTAINER_DISCORD_INVITE,
        signInLink,
      }),
    );
  } catch (error) {
    console.error("[pbwoc] decision mail failed", error);
    return "The mail server refused it. Nothing was sent.";
  }
  await (
    await projects()
  ).updateOne(
    { _id: entry._id },
    {
      $set: {
        decisionSent: { status, at: new Date(), to },
        ...(signInLink && { invited: { at: new Date(), to } }),
      },
      $unset: { mailSending: "" },
    },
  );
  return null;
}

export type RunResult = {
  /** False when no time is set, or it has not come yet. */
  due: boolean;
  sent: number;
  failed: number;
  /** Approved emails still waiting after this run. Call again while this is above zero. */
  remaining: number;
  problem?: string;
};

/**
 * Sends a few of the approved emails if the set time has come. Safe to call from several
 * places at once: an email is claimed before it is sent, so it can only ever go out once.
 * One that fails is taken out of the queue with the reason, and has to be approved again.
 *
 * `origin` is the site an organiser's tab called from, so sign-in links sent from a test
 * deployment lead back to it. The scheduled job has none, and gets the real site.
 */
export async function runOutbox(origin: string | null = null): Promise<RunResult> {
  const at = await sendTime();
  if (!at || at.getTime() > Date.now()) return { due: false, sent: 0, failed: 0, remaining: 0 };
  const blocked = serverNotReady();
  const collection = await projects();
  if (blocked) {
    return {
      due: true,
      sent: 0,
      failed: 0,
      remaining: await collection.countDocuments({ mailApproved: { $exists: true } }),
      problem: blocked,
    };
  }

  let sent = 0;
  let failed = 0;
  for (let i = 0; i < BATCH; i += 1) {
    const entry = await collection.findOneAndUpdate(
      { mailApproved: { $exists: true } },
      { $unset: { mailApproved: "", mailError: "" }, $set: { mailSending: new Date() } },
      { sort: { "mailApproved.at": 1 } },
    );
    if (!entry) break;
    const problem = notReady(entry) ?? (await sendOne(entry, origin));
    if (problem) {
      failed += 1;
      await collection.updateOne(
        { _id: entry._id },
        { $set: { mailError: problem }, $unset: { mailSending: "" } },
      );
    } else {
      sent += 1;
    }
  }

  const remaining = await collection.countDocuments({ mailApproved: { $exists: true } });
  // With the queue empty the time is cleared, so a later approval waits for a new one.
  if (!remaining) await setSendTime(null);
  return { due: true, sent, failed, remaining };
}

import { CONTACT_EMAIL, SITE_URL } from "./site";

/**
 * The two decision emails, as plain text. Edit the wording here and nowhere else: the
 * admin preview and the email that is actually sent are both built by decisionEmail().
 */

export type Decision = "accepted" | "rejected";

type Details = {
  /** The applicant's name as they typed it. */
  name: string;
  project: string;
  /** Written by the reviewer. Required for a rejection, optional for an acceptance. */
  feedback: string;
  /**
   * The invite to the Discord server that gives the maintainer role, for an acceptance. It
   * is kept on the server and out of this repository, so anyone else building the email
   * gets the placeholder.
   */
  discordInvite?: string | null;
};

export const DISCORD_INVITE_PLACEHOLDER = "[the maintainers' Discord invite is added here]";

/** What an invite link has to look like before it is put in an email. */
export const isDiscordInvite = (value: unknown): value is string =>
  typeof value === "string" && /^https:\/\/discord\.(gg|com\/invite)\/[\w-]{2,64}$/.test(value);

const SIGN_OFF = `The PBWoC team
Point Blank
${SITE_URL}`;

const templates: Record<Decision, (d: Details) => { subject: string; body: string }> = {
  accepted: ({ name, project, feedback, discordInvite }) => ({
    subject: `${project} is in PBWoC`,
    body: `Hi ${name},

Good news: ${project} is in. Welcome to Point Blank Winter of Code. We read every registration ourselves, and yours was one of the ones that made us say "oh, nice".
${feedback ? `\nA note from us:\n\n${feedback}\n` : ""}
The projects go public on 14 December. One small thing before contributors start knocking on your door: join us on Discord.

${discordInvite ?? DISCORD_INVITE_PLACEHOLDER}

This link hands the maintainer role to whoever clicks it, so please keep it to yourself. Contributors will find their own way in.

We will write again before the 14th with your sign-in details. If anything about the project changes, just reply to this email. A human reads it, usually with chai in hand.`,
  }),

  rejected: ({ name, project, feedback }) => ({
    subject: `About ${project} and PBWoC`,
    body: `Hi ${name},

Thank you for registering ${project} for Point Blank Winter of Code. We are not able to include it in this edition.

We said every project would get written feedback, so here is what the reviewer found:

${feedback}

The bar for this edition is narrow on purpose, and it is published at ${SITE_URL}/rules so you can see exactly what we checked.

If you address the points above, we would be glad to see ${project} registered for a later edition. If you think we got something wrong, reply to this email and a person will read it.`,
  }),
};

export function decisionEmail(decision: Decision, details: Details) {
  const clean = {
    name: details.name.trim() || "there",
    project: details.project.trim() || "your project",
    feedback: details.feedback.trim(),
    discordInvite: isDiscordInvite(details.discordInvite) ? details.discordInvite : null,
  };
  const { subject, body } = templates[decision](clean);
  return { subject, text: `${body}\n\n${SIGN_OFF}\n`, replyTo: CONTACT_EMAIL };
}

export function isDecision(status: string): status is Decision {
  return status === "accepted" || status === "rejected";
}

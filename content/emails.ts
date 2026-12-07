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
   * The maintainer's personal sign-in link, for an acceptance. It is made when the email is
   * sent, so the preview shows where it will go.
   */
  signInLink?: string;
};

export const SIGN_IN_LINK_PLACEHOLDER =
  "[their personal sign-in link is added here when the email is sent]";

const signInBlock = (
  project: string,
  link: string,
) => `To see who applies to ${project} and to choose your contributors, sign in to the PBWoC site with this link:

${link}

It lets you set a password for this email address, or sign in with Google using it. The link is only for you and works for 14 days, so please do not forward it.`;

const SIGN_OFF = `The PBWoC team
Point Blank
${SITE_URL}`;

const templates: Record<Decision, (d: Details) => { subject: string; body: string }> = {
  accepted: ({ name, project, feedback, signInLink }) => ({
    subject: `${project} is in PBWoC`,
    body: `Hi ${name},

${project} has been accepted into Point Blank Winter of Code.

A person on the organising team read your registration and checked the project against the bar we publish. It cleared.
${feedback ? `\nA note from the reviewer:\n\n${feedback}\n` : ""}
What happens next: the project list is published once, on a single day, and ${project} will be on it.

${signInBlock(project, signInLink ?? SIGN_IN_LINK_PLACEHOLDER)}

If something about the project changes in the meantime, reply to this email.`,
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
    signInLink: details.signInLink,
  };
  const { subject, body } = templates[decision](clean);
  return { subject, text: `${body}\n\n${SIGN_OFF}\n`, replyTo: CONTACT_EMAIL };
}

/** The sign-in link on its own, for sending again after the acceptance email. */
export function signInLinkEmail(details: { name: string; project: string; link: string }) {
  const name = details.name.trim() || "there";
  const project = details.project.trim() || "your project";
  return {
    subject: `Your sign-in link for PBWoC`,
    text: `Hi ${name},\n\n${signInBlock(project, details.link)}\n\n${SIGN_OFF}\n`,
    replyTo: CONTACT_EMAIL,
  };
}

export function isDecision(status: string): status is Decision {
  return status === "accepted" || status === "rejected";
}

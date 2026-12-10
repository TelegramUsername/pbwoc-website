"use client";

import { useState } from "react";
import { decisionEmail, isDecision } from "@/content/emails";
import { BASE_PATH, NOREPLY_EMAIL } from "@/content/site";
import type { Entry } from "@/lib/statuses";
import type { EntryPatch } from "./Drawer";
import { ago, cap } from "./format";

type Props = {
  entry: Entry;
  /** The maintainers' Discord invite as the server has it, or null if it is not set. */
  discordInvite: string | null;
  onPatch: (change: EntryPatch) => Promise<boolean>;
};

/**
 * Everything about writing to the applicant, in one place: the reviewer's note, the whole
 * email as it will arrive with that note in it, and the approval. Nothing is sent from
 * here. An approved email waits in the outbox and goes out with the others.
 */
export default function MailBox({ entry, discordInvite, onPatch }: Props) {
  const [feedback, setFeedback] = useState(entry.feedback);
  // Which button is working, so it can say so while the server answers.
  const [doing, setDoing] = useState<"approve" | "withdraw" | "save" | "link" | null>(null);
  const busy = doing !== null;
  const [link, setLink] = useState<string | null>(null);

  const sent = entry.decisionSent;
  const decision = isDecision(entry.status) ? entry.status : null;
  const dirty = feedback !== entry.feedback;
  const approved = Boolean(entry.approvedAt) && !dirty;

  if (!decision) {
    return (
      <div>
        <p className="adm-label">Email to the applicant</p>
        <p className="adm-dim mt-2">
          Mark the project accepted or rejected to write to them. The email is put together here,
          with your note in it.
        </p>
        {sent && (
          <p className="adm-sent mt-2">
            {cap(sent.status)} email sent to {sent.to}, {ago(sent.at)}. The status has changed
            since.
          </p>
        )}
      </div>
    );
  }

  const mail = decisionEmail(decision, {
    name: entry.fields.name ?? "",
    project: entry.fields.projectName ?? "",
    feedback,
    discordInvite,
  });

  const blocker =
    decision === "rejected" && !feedback.trim()
      ? "A rejection always goes out with feedback. Write some above."
      : null;

  async function run(what: NonNullable<typeof doing>, change: EntryPatch) {
    setDoing(what);
    await onPatch(change);
    setDoing(null);
  }

  /** Sends only the sign-in link, for a maintainer who lost the acceptance email or let it lapse. */
  async function resendLink() {
    setDoing("link");
    try {
      const response = await fetch(`${BASE_PATH}/api/admin/applications/${entry.id}/invite`, {
        method: "POST",
      });
      const payload = await response.json().catch(() => ({}));
      setLink(
        response.ok
          ? `A fresh sign-in link was sent to ${entry.fields.email}.`
          : (payload.error ?? "That did not go through."),
      );
    } catch {
      setLink("That did not go through.");
    }
    setDoing(null);
  }

  const acceptedAt = sent?.status === "accepted" ? sent.at : null;
  const linkSentAt = [entry.invitedAt, acceptedAt].filter(Boolean).sort().pop() ?? null;

  return (
    <div className="adm-mailbox" data-approved={approved || undefined}>
      <div>
        <p className="adm-label">{decision === "accepted" ? "Acceptance" : "Rejection"} email</p>
        {sent && (
          <p className="adm-sent mt-2">
            {cap(sent.status)} email sent to {sent.to}, {ago(sent.at)}.
            {sent.status !== entry.status && " The status has changed since."}
          </p>
        )}
        {entry.mailError && (
          <p className="adm-warn mt-2" role="alert">
            The last attempt did not go through. {entry.mailError}
          </p>
        )}
      </div>

      <div>
        <label htmlFor="adm-feedback" className="adm-label">
          Your note to them
        </label>
        <p className="adm-dim mt-1">
          {decision === "accepted"
            ? "Optional. It goes into the email below exactly as written."
            : "Required. It goes into the email below exactly as written."}
        </p>
        <textarea
          id="adm-feedback"
          className="adm-input mt-2"
          rows={5}
          value={feedback}
          onChange={(event) => setFeedback(event.target.value)}
        />
      </div>

      <div>
        <p className="adm-label">What they will receive</p>
        <dl className="adm-mail-meta">
          <dt>To</dt>
          <dd>{entry.fields.email}</dd>
          <dt>From</dt>
          <dd>PBWoC, Point Blank &lt;{NOREPLY_EMAIL}&gt;</dd>
          <dt>Replies go to</dt>
          <dd>{mail.replyTo}</dd>
          <dt>Subject</dt>
          <dd>{mail.subject}</dd>
        </dl>
        <pre className="adm-mail-body">{mail.text}</pre>
      </div>

      {blocker && <p className="adm-dim">{blocker}</p>}
      {sent && !approved && (
        <p className="adm-dim">
          They have already been emailed. Approving this puts a second email in the outbox.
        </p>
      )}

      <div className="adm-mailbox-actions">
        {approved ? (
          <>
            <span className="adm-tag" data-tone="good">
              Approved {ago(entry.approvedAt!)}
            </span>
            <button
              type="button"
              className="adm-btn"
              disabled={busy}
              onClick={() => run("withdraw", { approved: false })}
            >
              {doing === "withdraw" ? "Withdrawing…" : "Withdraw approval"}
            </button>
          </>
        ) : (
          <>
            <button
              type="button"
              className="btn btn-green"
              disabled={busy || Boolean(blocker)}
              onClick={() => run("approve", { feedback, approved: true })}
            >
              {doing === "approve" ? "Approving…" : "Approve this email"}
            </button>
            <button
              type="button"
              className="adm-btn"
              disabled={busy || !dirty}
              onClick={() => run("save", { feedback })}
            >
              {doing === "save" ? "Saving…" : "Save the note only"}
            </button>
          </>
        )}
      </div>
      <p className="adm-dim">
        {approved
          ? "It is in the outbox and goes out at the time set there. Editing the note or the decision withdraws the approval."
          : dirty
            ? "Not saved yet. Nothing is sent from here: approved emails go out together from the outbox."
            : "Nothing is sent from here: approved emails go out together from the outbox."}
      </p>
      {decision === "accepted" && linkSentAt && (
        <p className="adm-dim adm-mailbox-link">
          {link ?? `Their sign-in link was last emailed ${ago(linkSentAt)}. It works for 14 days.`}{" "}
          <button type="button" onClick={resendLink} disabled={busy}>
            {doing === "link" ? "Sending…" : "Send only the sign-in link again"}
          </button>
        </p>
      )}
    </div>
  );
}

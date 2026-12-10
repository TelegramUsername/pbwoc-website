"use client";

import { useState } from "react";
import { decisionEmail, isDecision } from "@/content/emails";
import { BASE_PATH, NOREPLY_EMAIL } from "@/content/site";
import type { Entry } from "@/lib/statuses";
import { ago, cap } from "./format";

type Props = {
  entry: Entry;
  /** The maintainers' Discord invite as the server has it, or null if it is not set. */
  discordInvite: string | null;
  onSaveFeedback: (feedback: string) => Promise<boolean>;
  onSent: (id: string, decisionSent: NonNullable<Entry["decisionSent"]>) => void;
};

/**
 * Everything about writing to the applicant, in one place: the reviewer's note, the whole
 * email as it will arrive with that note in it, and the button that sends it.
 */
export default function MailBox({ entry, discordInvite, onSaveFeedback, onSent }: Props) {
  const [feedback, setFeedback] = useState(entry.feedback);
  const [state, setState] = useState<"idle" | "saving" | "sending" | "inviting">("idle");
  const [note, setNote] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  // A second email to someone already written to takes a second press.
  const [again, setAgain] = useState(false);

  const sent = entry.decisionSent;
  const decision = isDecision(entry.status) ? entry.status : null;
  const dirty = feedback !== entry.feedback;
  const busy = state !== "idle";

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
      : decision === "accepted" && !discordInvite
        ? "MAINTAINER_DISCORD_INVITE is not set on the server, so the acceptance cannot be sent yet."
        : null;

  async function save() {
    setState("saving");
    setError(null);
    const ok = await onSaveFeedback(feedback);
    setState("idle");
    setNote(ok ? "Note saved. Nothing has been sent." : null);
    if (!ok) setError("The note did not save. Try again.");
    return ok;
  }

  async function send() {
    if (sent && !again) return setAgain(true);
    setError(null);
    setNote(null);
    // The server builds the email from the saved note, so it is saved first.
    if (dirty && !(await save())) return;
    setState("sending");
    try {
      const response = await fetch(`${BASE_PATH}/api/admin/applications/${entry.id}/send`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ again: Boolean(sent) }),
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.error ?? "That did not send.");
      onSent(entry.id, payload.decisionSent);
      setNote(`Sent to ${entry.fields.email}.`);
      setAgain(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "That did not send.");
    } finally {
      setState("idle");
    }
  }

  /** Sends only the sign-in link, for a maintainer who lost the acceptance email or let it lapse. */
  async function resendLink() {
    setState("inviting");
    setError(null);
    setNote(null);
    try {
      const response = await fetch(`${BASE_PATH}/api/admin/applications/${entry.id}/invite`, {
        method: "POST",
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.error ?? "That did not go through.");
      setNote(`A fresh sign-in link was sent to ${entry.fields.email}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "That did not go through.");
    } finally {
      setState("idle");
    }
  }

  const acceptedAt = sent?.status === "accepted" ? sent.at : null;
  const linkSentAt = [entry.invitedAt, acceptedAt].filter(Boolean).sort().pop() ?? null;

  return (
    <div className="adm-mailbox">
      <div>
        <p className="adm-label">{decision === "accepted" ? "Acceptance" : "Rejection"} email</p>
        {sent && (
          <p className="adm-sent mt-2">
            {cap(sent.status)} email sent to {sent.to}, {ago(sent.at)}.
            {sent.status !== entry.status && " The status has changed since."}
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
          onChange={(event) => {
            setFeedback(event.target.value);
            setNote(null);
            setAgain(false);
          }}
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
      {again && sent && (
        <p className="adm-warn">
          They were already sent a {sent.status} email {ago(sent.at)}. Sending now puts a second
          email in their inbox. Press again to go ahead.
        </p>
      )}
      {error && (
        <p role="alert" className="adm-warn">
          {error}
        </p>
      )}

      <div className="adm-mailbox-actions">
        <button
          type="button"
          className="btn btn-green"
          onClick={send}
          disabled={busy || Boolean(blocker)}
        >
          {state === "sending"
            ? "Sending"
            : again
              ? "Yes, send it again"
              : sent
                ? "Send again"
                : `Send to ${entry.fields.email}`}
        </button>
        <button type="button" className="adm-btn" onClick={save} disabled={busy || !dirty}>
          {state === "saving" ? "Saving" : "Save the note for later"}
        </button>
        <span className="adm-dim" aria-live="polite">
          {note ?? (dirty ? "Note not saved yet." : "")}
        </span>
      </div>

      {decision === "accepted" && acceptedAt && (
        <p className="adm-dim adm-mailbox-link">
          Their sign-in link was last emailed {linkSentAt ? ago(linkSentAt) : "with the acceptance"}
          . It works for 14 days.{" "}
          <button type="button" onClick={resendLink} disabled={busy}>
            {state === "inviting" ? "Sending" : "Send only the sign-in link again"}
          </button>
        </p>
      )}
    </div>
  );
}

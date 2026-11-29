"use client";

import { useEffect, useState } from "react";
import { decisionEmail, isDecision } from "@/content/emails";
import { BASE_PATH, NOREPLY_EMAIL } from "@/content/site";
import type { Entry } from "@/lib/statuses";
import { ago, cap } from "./format";

type Props = {
  entry: Entry;
  /** True while the feedback box has edits that are not saved. */
  feedbackDirty: boolean;
  onSent: (id: string, decisionSent: NonNullable<Entry["decisionSent"]>) => void;
};

/** The "tell the applicant" step: shows the exact email, and sends it on confirmation. */
export default function DecisionEmail({ entry, feedbackDirty, onSent }: Props) {
  const [open, setOpen] = useState(false);
  const [state, setState] = useState<"idle" | "sending">("idle");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.stopPropagation();
        setOpen(false);
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [open]);

  const sent = entry.decisionSent;
  const decision = isDecision(entry.status) ? entry.status : null;

  // What stands between the reviewer and the preview, if anything.
  const blocker = !decision
    ? "Mark the project accepted or rejected to write to the applicant."
    : feedbackDirty
      ? "Save the feedback first, so the email uses what you just wrote."
      : decision === "rejected" && !entry.feedback.trim()
        ? "A rejection always goes out with feedback. Write some above."
        : null;

  const mail = decision
    ? decisionEmail(decision, {
        name: entry.fields.name ?? "",
        project: entry.fields.projectName ?? "",
        feedback: entry.feedback,
      })
    : null;

  async function send() {
    setState("sending");
    setError(null);
    try {
      const response = await fetch(`${BASE_PATH}/api/admin/applications/${entry.id}/send`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ again: Boolean(sent) }),
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.error ?? "That did not send.");
      onSent(entry.id, payload.decisionSent);
      setOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "That did not send.");
    } finally {
      setState("idle");
    }
  }

  return (
    <div>
      <p className="adm-label">Decision email</p>
      {sent && (
        <p className="adm-sent mt-2">
          {cap(sent.status)} email sent to {sent.to}, {ago(sent.at)}.
          {sent.status !== entry.status && " The status has changed since."}
        </p>
      )}
      {blocker ? (
        <p className="adm-dim mt-2">{blocker}</p>
      ) : (
        <button type="button" className="adm-btn mt-2" onClick={() => setOpen(true)}>
          {sent ? "Preview and send again" : "Preview email"}
        </button>
      )}

      {open && mail && decision && (
        <div className="adm-modal" role="dialog" aria-modal="true" aria-label="Email preview">
          <div className="adm-modal-card">
            <div className="adm-modal-head">
              <h3>{decision === "accepted" ? "Acceptance" : "Rejection"} email</h3>
              <button
                type="button"
                className="adm-x"
                onClick={() => setOpen(false)}
                aria-label="Close preview"
              >
                ✕
              </button>
            </div>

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

            {sent && (
              <p className="adm-warn">
                This applicant was already sent a {sent.status} email {ago(sent.at)}. Sending now
                puts a second email in their inbox.
              </p>
            )}
            {error && (
              <p role="alert" className="adm-warn">
                {error}
              </p>
            )}

            <div className="adm-modal-foot">
              <button type="button" className="adm-btn" onClick={() => setOpen(false)}>
                Back
              </button>
              <button
                type="button"
                className="btn btn-green"
                onClick={send}
                disabled={state === "sending"}
              >
                {state === "sending"
                  ? "Sending"
                  : sent
                    ? "Send again"
                    : `Send to ${entry.fields.email}`}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

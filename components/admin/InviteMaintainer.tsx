"use client";

import { useState } from "react";
import { BASE_PATH } from "@/content/site";
import { GOAL, type Entry } from "@/lib/statuses";
import { ago } from "./format";

/**
 * For an accepted project: sends its maintainer their personal sign-in link again. The link
 * first goes out inside the acceptance email, so this is only needed if that one was lost
 * or is more than 14 days old.
 */
export default function InviteMaintainer({ entry }: { entry: Entry }) {
  const [sentHere, setSentHere] = useState<string | null>(null);
  // The latest of: this button, an earlier use of it, and an acceptance email, which
  // carries the link too.
  const accepted = entry.decisionSent?.status === GOAL.mentor ? entry.decisionSent.at : null;
  const sentAt = [entry.invitedAt, accepted, sentHere].filter(Boolean).sort().pop() ?? null;
  const [state, setState] = useState<"idle" | "sending">("idle");
  const [error, setError] = useState<string | null>(null);

  if (entry.status !== GOAL.mentor) return null;

  async function send() {
    setState("sending");
    setError(null);
    try {
      const response = await fetch(`${BASE_PATH}/api/admin/applications/${entry.id}/invite`, {
        method: "POST",
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.error ?? "That did not go through.");
      setSentHere(payload.invited.at);
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : "That did not go through.");
    }
    setState("idle");
  }

  return (
    <div>
      <div className="flex items-center justify-between gap-4">
        <p className="adm-label">Maintainer sign-in</p>
        <button type="button" className="adm-btn" onClick={send} disabled={state === "sending"}>
          {state === "sending" ? "Sending" : sentAt ? "Send the link again" : "Send sign-in link"}
        </button>
      </div>
      <p className="adm-dim mt-2">
        {sentAt
          ? `Their sign-in link was last emailed to ${entry.fields.email} ${ago(sentAt)}.`
          : `The link goes out inside the acceptance email. Use this to send it to ${entry.fields.email} on its own.`}
      </p>
      {error && <p className="mt-2 text-[0.875rem] text-danger">{error}</p>}
    </div>
  );
}

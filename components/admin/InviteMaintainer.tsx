"use client";

import { useState } from "react";
import { BASE_PATH } from "@/content/site";
import { GOAL, type Entry } from "@/lib/statuses";
import { ago } from "./format";

/**
 * For an accepted project: emails its maintainer a link to set a password and sign in, so
 * they can see who applies. Sending again is fine; the newest link is the one that works.
 */
export default function InviteMaintainer({ entry }: { entry: Entry }) {
  const [sentAt, setSentAt] = useState(entry.invitedAt);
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
      setSentAt(payload.invited.at);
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
          ? `A link to set a password was emailed to ${entry.fields.email} ${ago(sentAt)}.`
          : `Emails ${entry.fields.email} a link to set a password. They can also just sign in with Google using that address.`}
      </p>
      {error && <p className="mt-2 text-[0.875rem] text-danger">{error}</p>}
    </div>
  );
}

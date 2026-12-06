"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { send } from "@/lib/account/api";

type Props = {
  id: string;
  proposal: string;
  resume: string;
  max: number;
};

/** The proposal for one application, and an optional link. Saved as often as needed. */
export default function ProposalForm({ id, max, ...saved }: Props) {
  const router = useRouter();
  const [proposal, setProposal] = useState(saved.proposal);
  const [resume, setResume] = useState(saved.resume);
  const [state, setState] = useState<"idle" | "saving" | "saved">("idle");
  const [error, setError] = useState<string | null>(null);
  const dirty = proposal !== saved.proposal || resume !== saved.resume;
  const over = proposal.length > max;

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    if (over) return setError(`Keep the proposal under ${max} characters.`);
    if (resume.trim() && !/^https:\/\/\S+\.\S+$/.test(resume.trim())) {
      return setError("The link has to start with https://");
    }
    setState("saving");
    try {
      await send(`/api/applications/${id}`, "PATCH", { proposal, resume });
      setState("saved");
      router.refresh();
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : "Could not save that. Try again.");
      setState("idle");
    }
  }

  return (
    <form onSubmit={onSubmit} className="proposal" noValidate>
      <div>
        <label htmlFor={`proposal-${id}`} className="field-label">
          Proposal
        </label>
        <textarea
          id={`proposal-${id}`}
          className="input"
          rows={12}
          value={proposal}
          aria-describedby={`proposal-${id}-count`}
          onChange={(e) => {
            setProposal(e.target.value);
            setState("idle");
          }}
        />
        <p id={`proposal-${id}-count`} className="proposal-count" data-over={over || undefined}>
          {proposal.length} of {max} characters
        </p>
      </div>

      <div>
        <label htmlFor={`resume-${id}`} className="field-label">
          Résumé or portfolio link <span className="field-opt">(optional)</span>
        </label>
        <input
          id={`resume-${id}`}
          type="url"
          className="input"
          placeholder="https://"
          value={resume}
          onChange={(e) => {
            setResume(e.target.value);
            setState("idle");
          }}
        />
      </div>

      {error && (
        <p role="alert" className="field-problem">
          {error}
        </p>
      )}

      <div className="proposal-actions">
        <button type="submit" className="btn btn-solid" disabled={state === "saving" || !dirty}>
          {state === "saving" ? "Saving" : "Save proposal"}
        </button>
        <p role="status" className="proposal-state">
          {dirty
            ? "You have changes that are not saved."
            : state === "saved" || saved.proposal
              ? "Saved. You can keep editing until the deadline."
              : ""}
        </p>
      </div>
    </form>
  );
}

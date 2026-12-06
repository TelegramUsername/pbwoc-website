"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { send } from "@/lib/account/api";
import Confirm from "./Confirm";

/** Applies to a project, after a confirmation. */
export function ApplyButton({
  projectId,
  name,
  limit,
}: {
  projectId: string;
  name: string;
  limit: number;
}) {
  const router = useRouter();
  return (
    <Confirm
      label="Apply"
      title={`Apply to ${name}?`}
      confirmLabel="Apply"
      onConfirm={async () => {
        await send("/api/applications", "POST", { projectId });
        router.push("/dashboard/mine");
        router.refresh();
      }}
    >
      <p>
        It will be added to My projects, where you upload your proposal. You can apply to {limit}{" "}
        projects at most, and withdraw any time before the deadline.
      </p>
    </Confirm>
  );
}

/** Withdraws an application, after a confirmation. The proposal goes with it. */
export function WithdrawButton({ id, name }: { id: string; name: string }) {
  const router = useRouter();
  return (
    <Confirm
      label="Withdraw"
      className="dash-quiet"
      title={`Withdraw from ${name}?`}
      confirmLabel="Withdraw"
      onConfirm={async () => {
        await send(`/api/applications/${id}`, "DELETE");
        router.refresh();
      }}
    >
      <p>
        The files you uploaded for this project will be deleted. You can apply again before the
        deadline.
      </p>
    </Confirm>
  );
}

/** A maintainer's choice on one applicant. */
export function SelectButton({ id, selected }: { id: string; selected: boolean }) {
  const router = useRouter();
  const [working, setWorking] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function toggle() {
    setWorking(true);
    setError(null);
    try {
      await send(`/api/applications/${id}/select`, "POST", { selected: !selected });
      router.refresh();
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : "That did not go through.");
    }
    setWorking(false);
  }

  return (
    <div>
      <button
        type="button"
        className={selected ? "btn btn-line" : "btn btn-solid"}
        aria-pressed={selected}
        onClick={toggle}
        disabled={working}
      >
        {working ? "One moment" : selected ? "Selected. Undo" : "Select"}
      </button>
      {error && (
        <p role="alert" className="field-problem">
          {error}
        </p>
      )}
    </div>
  );
}

"use client";

import { useState } from "react";

type Props = {
  id: string;
  label: string;
  hint?: string;
  rows?: number;
  /** The value as last saved. */
  saved: string;
  onSave: (value: string) => Promise<boolean>;
  /** Tells the parent whether there are unsaved edits. */
  onDirty?: (dirty: boolean) => void;
};

/** A textarea with its own save button and a visible saved state. */
export default function NoteField({ id, label, hint, rows = 5, saved, onSave, onDirty }: Props) {
  const [value, setValue] = useState(saved);
  const [state, setState] = useState<"idle" | "saving" | "saved" | "failed">("idle");
  const dirty = value !== saved;

  async function save() {
    setState("saving");
    const ok = await onSave(value);
    setState(ok ? "saved" : "failed");
    if (ok) onDirty?.(false);
  }

  return (
    <div>
      <label htmlFor={id} className="adm-label">
        {label}
      </label>
      {hint && <p className="adm-dim mt-1">{hint}</p>}
      <textarea
        id={id}
        className="adm-input mt-2"
        rows={rows}
        value={value}
        onChange={(e) => {
          setValue(e.target.value);
          setState("idle");
          onDirty?.(e.target.value !== saved);
        }}
      />
      <div className="mt-2 flex items-center gap-3">
        <button
          type="button"
          className="adm-btn"
          onClick={save}
          disabled={state === "saving" || !dirty}
        >
          {state === "saving" ? "Saving" : "Save"}
        </button>
        <span className="adm-dim" aria-live="polite">
          {state === "saved" && !dirty
            ? "Saved."
            : state === "failed"
              ? "Could not save. Try again."
              : dirty
                ? "Not saved yet."
                : ""}
        </span>
      </div>
    </div>
  );
}

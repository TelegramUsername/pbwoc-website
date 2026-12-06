"use client";

import { useRef, useState } from "react";

type Props = {
  /** The words on the button that opens the box. */
  label: string;
  className?: string;
  disabled?: boolean;
  title: string;
  children: React.ReactNode;
  confirmLabel: string;
  /** Runs when the person confirms. A thrown error is shown in the box. */
  onConfirm: () => Promise<void>;
};

/** A button that asks "are you sure" in a small box before doing something. */
export default function Confirm({
  label,
  className = "btn btn-solid",
  disabled,
  title,
  children,
  confirmLabel,
  onConfirm,
}: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [working, setWorking] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function confirm() {
    setWorking(true);
    setError(null);
    try {
      await onConfirm();
      dialog.current?.close();
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : "That did not go through. Try again.");
    }
    setWorking(false);
  }

  return (
    <>
      <button
        type="button"
        className={className}
        disabled={disabled}
        onClick={() => {
          setError(null);
          dialog.current?.showModal();
        }}
      >
        {label}
      </button>
      <dialog ref={dialog} className="confirm" aria-labelledby={undefined}>
        <h2>{title}</h2>
        <div className="confirm-body">{children}</div>
        {error && (
          <p role="alert" className="confirm-error">
            {error}
          </p>
        )}
        <div className="confirm-actions">
          <button type="button" className="btn btn-solid" onClick={confirm} disabled={working}>
            {working ? "One moment" : confirmLabel}
          </button>
          <button
            type="button"
            className="btn btn-line"
            onClick={() => dialog.current?.close()}
            disabled={working}
          >
            Cancel
          </button>
        </div>
      </dialog>
    </>
  );
}

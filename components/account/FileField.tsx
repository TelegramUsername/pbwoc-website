"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { BASE_PATH } from "@/content/site";
import {
  ACCEPTED,
  ACCEPTED_WORDS,
  EXTENSIONS,
  MAX_FILE_BYTES,
  sizeInWords,
  TOO_BIG,
} from "@/lib/file-rules";

type Props = {
  applicationId: string;
  /** Which of the project's documents this is. */
  documentId: string;
  label: string;
  /** The maintainer's own words on what they want in it. */
  description?: string;
  optional?: boolean;
  /** The file already uploaded, if there is one. */
  file: { id: string; name: string; size: number } | null;
};

/** One uploaded document on an application: shows it, replaces it, removes it. */
export default function FileField({
  applicationId,
  documentId,
  label,
  description,
  optional,
  file,
}: Props) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [state, setState] = useState<"idle" | "uploading" | "removing">("idle");
  const [error, setError] = useState<string | null>(null);
  const endpoint = `${BASE_PATH}/api/applications/${applicationId}/files`;

  async function act(request: () => Promise<Response>) {
    setError(null);
    try {
      const response = await request();
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.error ?? "That did not go through. Try again.");
      router.refresh();
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : "That did not go through. Try again.");
    }
    setState("idle");
  }

  function upload(chosen: File | undefined) {
    if (input.current) input.current.value = "";
    if (!chosen) return;
    // Checked here first, so a file that cannot be accepted is never sent.
    if (chosen.size > MAX_FILE_BYTES) return setError(TOO_BIG);
    if (!EXTENSIONS.includes(chosen.name.split(".").pop()?.toLowerCase() ?? "")) {
      return setError(`Upload a ${ACCEPTED_WORDS} file.`);
    }
    const body = new FormData();
    body.set("document", documentId);
    body.set("file", chosen);
    setState("uploading");
    act(() => fetch(endpoint, { method: "POST", body }));
  }

  function remove() {
    setState("removing");
    act(() => fetch(`${endpoint}?document=${documentId}`, { method: "DELETE" }));
  }

  const id = `${documentId}-${applicationId}`;
  const busy = state !== "idle";

  return (
    <div className="file-field">
      <p className="field-label" id={`${id}-label`}>
        {label}
        {optional && <span className="field-opt"> (optional)</span>}
      </p>
      {description && <p className="field-hint">{description}</p>}

      {file ? (
        <p className="file-current">
          <a href={`${BASE_PATH}/api/files/${file.id}`} target="_blank" rel="noopener">
            {file.name}
          </a>
          <span>{sizeInWords(file.size)}</span>
        </p>
      ) : (
        <p className="file-none">{optional ? "Nothing uploaded." : "Not uploaded yet."}</p>
      )}

      <div className="file-actions">
        <input
          ref={input}
          id={id}
          type="file"
          accept={ACCEPTED}
          className="sr-only"
          aria-labelledby={`${id}-label`}
          disabled={busy}
          onChange={(event) => upload(event.target.files?.[0])}
        />
        <label
          htmlFor={id}
          className={file ? "btn btn-line" : "btn btn-solid"}
          data-busy={busy || undefined}
        >
          {state === "uploading" ? "Uploading" : file ? "Replace" : "Choose a file"}
        </label>
        {file && (
          <button type="button" className="dash-quiet" onClick={remove} disabled={busy}>
            {state === "removing" ? "Removing" : "Remove"}
          </button>
        )}
      </div>

      {error && (
        <p role="alert" className="field-problem">
          {error}
        </p>
      )}
    </div>
  );
}

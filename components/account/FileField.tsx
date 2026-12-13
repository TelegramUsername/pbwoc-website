"use client";

import { useRouter } from "next/navigation";
import { useId, useRef, useState } from "react";
import { BASE_PATH } from "@/content/site";
import {
  ACCEPTED,
  ACCEPTED_WORDS,
  EXTENSIONS,
  MAX_FILE_BYTES,
  PICTURE_ACCEPT,
  PICTURE_EXTENSIONS,
  PICTURE_WORDS,
  sizeInWords,
  TOO_BIG,
} from "@/lib/file-rules";

type Props = {
  /** Where the file is sent and removed, as a path on this site. */
  endpoint: string;
  /** Sent along with the file, and on removal, to say which file this is. */
  fields?: Record<string, string>;
  /** For screen readers: what this upload is. */
  label: string;
  /** The file already uploaded, if there is one. */
  file: { id: string; name: string; size: number } | null;
  /** False where the file may be replaced but never left empty. */
  removable?: boolean;
  /** A picture is shown as itself, and only image formats are taken. */
  kind?: "document" | "picture";
};

/** The upload control for one document: shows the file, replaces it, removes it. */
export default function FileField({
  endpoint,
  fields = {},
  label,
  file,
  removable = true,
  kind = "document",
}: Props) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [state, setState] = useState<"idle" | "uploading" | "removing">("idle");
  const [error, setError] = useState<string | null>(null);
  const url = BASE_PATH + endpoint;
  const picture = kind === "picture";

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
    const extension = chosen.name.split(".").pop()?.toLowerCase() ?? "";
    if (!(picture ? PICTURE_EXTENSIONS : EXTENSIONS).includes(extension)) {
      return setError(
        picture ? `Upload a ${PICTURE_WORDS} picture.` : `Upload a ${ACCEPTED_WORDS} file.`,
      );
    }
    const body = new FormData();
    for (const [name, value] of Object.entries(fields)) body.set(name, value);
    body.set("file", chosen);
    setState("uploading");
    act(() => fetch(url, { method: "POST", body }));
  }

  function remove() {
    setState("removing");
    act(() => fetch(`${url}?${new URLSearchParams(fields)}`, { method: "DELETE" }));
  }

  const id = useId();
  const busy = state !== "idle";

  return (
    <div className="file-field">
      <div className="file-actions">
        {file && picture ? (
          // A plain img: it is one small picture, served by this site.
          // eslint-disable-next-line @next/next/no-img-element
          <img
            className="file-picture"
            src={`${BASE_PATH}/api/pictures/${file.id}`}
            alt="Your picture"
            width={72}
            height={72}
          />
        ) : file ? (
          <p className="file-current">
            <a href={`${BASE_PATH}/api/files/${file.id}`} target="_blank" rel="noopener">
              {file.name}
            </a>
            <span>{sizeInWords(file.size)}</span>
          </p>
        ) : (
          <p className="file-none">Not uploaded</p>
        )}
        <input
          ref={input}
          id={id}
          type="file"
          accept={picture ? PICTURE_ACCEPT : ACCEPTED}
          className="sr-only"
          aria-label={`${file ? "Replace" : "Upload"} ${label}`}
          disabled={busy}
          onChange={(event) => upload(event.target.files?.[0])}
        />
        <label
          htmlFor={id}
          className={file ? "btn btn-line" : "btn btn-solid"}
          data-busy={busy || undefined}
        >
          {state === "uploading"
            ? "Uploading"
            : file
              ? "Replace"
              : picture
                ? "Choose a picture"
                : "Choose a file"}
        </label>
        {file && removable && (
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

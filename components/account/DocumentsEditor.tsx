"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { BASE_PATH } from "@/content/site";
import {
  DESCRIPTION_MAX,
  DOCUMENT_PRESETS,
  LABEL_MAX,
  MAX_DOCUMENTS,
  type ProjectDocument,
} from "@/lib/file-rules";

// Letters and digits only, which is all a document's id may contain.
const newId = () => Math.random().toString(36).slice(2, 10);

/**
 * Where a maintainer says what applicants should upload: one to three documents, each
 * named and described in their own words.
 */
export default function DocumentsEditor({
  projectId,
  documents: saved,
}: {
  projectId: string;
  documents: ProjectDocument[];
}) {
  const router = useRouter();
  const [documents, setDocuments] = useState(saved);
  const [state, setState] = useState<"idle" | "saving" | "saved">("idle");
  const [error, setError] = useState<string | null>(null);
  /** Set when saving would delete files applicants have uploaded, until that is confirmed. */
  const [warning, setWarning] = useState<string | null>(null);
  /** Whether the list of ready-made documents is open. */
  const [choosing, setChoosing] = useState(false);
  const dirty = JSON.stringify(documents) !== JSON.stringify(saved);
  const unused = DOCUMENT_PRESETS.filter(
    (preset) => !documents.some((item) => item.id === preset.id),
  );

  function add(document: ProjectDocument) {
    setDocuments((prev) => [...prev, document]);
    setChoosing(false);
    setState("idle");
  }

  function change(id: string, patch: Partial<ProjectDocument>) {
    setDocuments((prev) => prev.map((item) => (item.id === id ? { ...item, ...patch } : item)));
    setState("idle");
    setWarning(null);
  }

  async function save(confirmed = false) {
    setError(null);
    if (documents.some((item) => !item.label.trim()))
      return setError("Give every document a name.");
    setState("saving");
    try {
      const response = await fetch(`${BASE_PATH}/api/projects/${projectId}/documents`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ documents, confirmed }),
      });
      const payload = await response.json().catch(() => ({}));
      if (response.status === 409 && payload.wouldDelete) {
        setWarning(
          `Applicants have already uploaded ${payload.wouldDelete} ${payload.wouldDelete === 1 ? "file" : "files"} for a document you removed. Saving deletes ${payload.wouldDelete === 1 ? "it" : "them"}.`,
        );
        return setState("idle");
      }
      if (!response.ok) throw new Error(payload.error ?? "Could not save that. Try again.");
      setDocuments(payload.documents);
      setWarning(null);
      setState("saved");
      router.refresh();
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : "Could not save that. Try again.");
      setState("idle");
    }
  }

  return (
    <section className="documents">
      <h3 className="dash-subtitle">What applicants upload</h3>
      <p className="dash-muted">
        Ask for up to {MAX_DOCUMENTS} documents and describe each in your own words. Applicants see
        exactly this next to each upload.
      </p>

      <div className="documents-list">
        {documents.map((item, index) => (
          <fieldset key={item.id} className="documents-item">
            <legend className="sr-only">Document {index + 1}</legend>
            <div>
              <label htmlFor={`doc-label-${item.id}`} className="field-label">
                Name
              </label>
              <input
                id={`doc-label-${item.id}`}
                className="input"
                value={item.label}
                maxLength={LABEL_MAX}
                onChange={(e) => change(item.id, { label: e.target.value })}
              />
            </div>
            <div>
              <label htmlFor={`doc-description-${item.id}`} className="field-label">
                What you want in it
              </label>
              <textarea
                id={`doc-description-${item.id}`}
                className="input"
                rows={3}
                value={item.description}
                maxLength={DESCRIPTION_MAX}
                onChange={(e) => change(item.id, { description: e.target.value })}
              />
            </div>
            <div className="documents-row">
              <label className="agree">
                <input
                  type="checkbox"
                  checked={item.required}
                  onChange={(e) => change(item.id, { required: e.target.checked })}
                />
                <span>Required</span>
              </label>
              {documents.length > 1 && (
                <button
                  type="button"
                  className="dash-quiet"
                  onClick={() => {
                    setDocuments((prev) => prev.filter((other) => other.id !== item.id));
                    setState("idle");
                  }}
                >
                  Remove this document
                </button>
              )}
            </div>
          </fieldset>
        ))}
      </div>

      {error && (
        <p role="alert" className="field-problem">
          {error}
        </p>
      )}
      {warning && (
        <p role="alert" className="documents-warning">
          {warning}
        </p>
      )}

      {choosing && (
        <div className="documents-presets">
          <p className="field-label">Add which document?</p>
          <div>
            {unused.map((preset) => (
              <button
                key={preset.id}
                type="button"
                className="btn btn-line"
                onClick={() => add(preset)}
              >
                {preset.label}
              </button>
            ))}
            <button
              type="button"
              className="btn btn-line"
              onClick={() => add({ id: newId(), label: "", description: "", required: false })}
            >
              Something else
            </button>
            <button type="button" className="dash-quiet" onClick={() => setChoosing(false)}>
              Cancel
            </button>
          </div>
          <p className="field-hint">You can reword the name and the description after adding it.</p>
        </div>
      )}

      <div className="documents-actions">
        {documents.length < MAX_DOCUMENTS && !choosing && (
          <button type="button" className="btn btn-line" onClick={() => setChoosing(true)}>
            + Add a document
          </button>
        )}
        {/* Only offered when there is something to save. */}
        {dirty && (
          <button
            type="button"
            className="btn btn-solid"
            disabled={state === "saving"}
            onClick={() => save(Boolean(warning))}
          >
            {state === "saving" ? "Saving" : warning ? "Delete them and save" : "Save changes"}
          </button>
        )}
        <p role="status" className="documents-state">
          {dirty ? "Not saved yet." : state === "saved" ? "Saved." : ""}
        </p>
      </div>
    </section>
  );
}

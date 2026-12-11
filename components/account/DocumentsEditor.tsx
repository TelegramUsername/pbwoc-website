"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { BASE_PATH } from "@/content/site";
import {
  DESCRIPTION_MAX,
  DOCUMENT_PRESETS,
  LABEL_MAX,
  MAX_DOCUMENTS,
  type ProjectDocument,
} from "@/lib/file-rules";
import DocumentRow from "./DocumentRow";

// Letters and digits only, which is all a document's id may contain.
const newId = () => Math.random().toString(36).slice(2, 10);

/** A text box that is as tall as what is written in it, so nothing is edited through a slot. */
function GrowingText(props: React.ComponentProps<"textarea">) {
  const box = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight + 2}px`;
  }, [props.value]);
  return <textarea ref={box} {...props} />;
}

/**
 * Where a maintainer says what applicants should upload: one to three documents, each
 * named, with instructions in their own words. What applicants will see is shown beside
 * it as they type.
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

  // Leaving with unsaved instructions would lose them without a word.
  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  function touched() {
    setState("idle");
    setWarning(null);
    setError(null);
  }

  function change(id: string, patch: Partial<ProjectDocument>) {
    setDocuments((prev) => prev.map((item) => (item.id === id ? { ...item, ...patch } : item)));
    touched();
  }

  function add(document: ProjectDocument) {
    setDocuments((prev) => [...prev, document]);
    setChoosing(false);
    touched();
  }

  async function save(confirmed = false) {
    setError(null);
    if (documents.some((item) => !item.label.trim())) {
      return setError("Give every document a name.");
    }
    setState("saving");
    try {
      const response = await fetch(`${BASE_PATH}/api/projects/${projectId}/documents`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ documents, confirmed }),
      });
      const payload = await response.json().catch(() => ({}));
      if (response.status === 409 && payload.wouldDelete) {
        const n = payload.wouldDelete;
        setWarning(
          `Applicants have already uploaded ${n} ${n === 1 ? "file" : "files"} for a document you removed. Saving deletes ${n === 1 ? "it" : "them"}.`,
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
    <div className="form-editor">
      <section className="form-editor-main">
        <p className="dash-lead">
          Ask applicants for up to {MAX_DOCUMENTS} documents, and tell them in your own words what
          you want in each. Start from what is here and change anything. In the instructions, a
          blank line starts a paragraph, a line starting with - is a list item, and **two
          asterisks** make bold.
        </p>

        {documents.map((item, index) => (
          <fieldset key={item.id} className="doc-edit">
            <legend className="sr-only">Document {index + 1}</legend>
            <div className="doc-edit-top">
              <div className="doc-edit-name">
                <label htmlFor={`doc-label-${item.id}`} className="field-label">
                  Name
                </label>
                <input
                  id={`doc-label-${item.id}`}
                  className="input"
                  value={item.label}
                  maxLength={LABEL_MAX}
                  placeholder="For example, Proposal"
                  onChange={(e) => change(item.id, { label: e.target.value })}
                />
              </div>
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
                    touched();
                  }}
                >
                  Remove
                </button>
              )}
            </div>

            <label htmlFor={`doc-description-${item.id}`} className="field-label">
              Instructions for applicants
            </label>
            <GrowingText
              id={`doc-description-${item.id}`}
              className="input doc-edit-text"
              rows={4}
              value={item.description}
              maxLength={DESCRIPTION_MAX}
              aria-describedby={`doc-help-${item.id}`}
              onChange={(e) => change(item.id, { description: e.target.value })}
            />
            <p id={`doc-help-${item.id}`} className="doc-edit-help">
              {item.description.length} of {DESCRIPTION_MAX} characters
            </p>
          </fieldset>
        ))}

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
            <p className="field-hint">
              Each comes with instructions filled in, which you can reword after adding it.
            </p>
          </div>
        )}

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

        {/* Stays in view while there is something to save, however long the instructions get. */}
        <div className="documents-actions" data-dirty={dirty || undefined}>
          {documents.length < MAX_DOCUMENTS && !choosing && (
            <button type="button" className="btn btn-line" onClick={() => setChoosing(true)}>
              + Add a document
            </button>
          )}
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
          {dirty && (
            <button
              type="button"
              className="dash-quiet"
              onClick={() => {
                setDocuments(saved);
                touched();
              }}
            >
              Discard changes
            </button>
          )}
          <p role="status" className="documents-state">
            {dirty ? "Not saved yet." : state === "saved" ? "Saved." : ""}
          </p>
        </div>
      </section>

      <aside className="form-editor-preview" aria-label="Preview">
        <p className="form-editor-preview-title">What an applicant sees</p>
        <div className="mine-item">
          <div className="doc-rows">
            {documents.map((item) => (
              <DocumentRow
                key={item.id}
                label={item.label}
                description={item.description}
                required={item.required}
                done={false}
              >
                <span className="btn btn-solid doc-row-mock" aria-hidden>
                  Choose a file
                </span>
              </DocumentRow>
            ))}
          </div>
        </div>
      </aside>
    </div>
  );
}

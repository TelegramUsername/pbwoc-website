"use client";

import { useState } from "react";
import { parseRepo, type Row } from "@/lib/barcheck";
import { checkErrorMessage, checkRepo } from "@/lib/barcheck-client";
import { STATUSES, statusTone, type Entry } from "@/lib/statuses";
import { ago, cap } from "./format";
import DecisionEmail from "./DecisionEmail";
import InviteMaintainer from "./InviteMaintainer";
import { KIND_VIEW } from "./kinds";
import NoteField from "./NoteField";

const FIELD_LABELS: Record<string, string> = {
  name: "Name",
  email: "Email",
  secondaryEmail: "Second email",
  projectName: "Project",
  repoUrl: "Repository",
  projectUrl: "Site or deployment",
  maintainers: "Maintainers",
  linkedin: "LinkedIn",
  description: "What is the project",
  expectations: "What they want out of the winter",
  organisation: "Organisation",
  website: "Website",
  message: "Message",
};
function Linked({ text }: { text: string }) {
  // Only http(s) values become links. Everything else stays text.
  return (
    <>
      {text.split(/(\s+)/).map((part, i) =>
        /^https?:\/\/\S+$/.test(part) ? (
          <a key={i} href={part} target="_blank" rel="noreferrer noopener" className="adm-link">
            {part.replace(/^https?:\/\//, "")}
          </a>
        ) : (
          part
        ),
      )}
    </>
  );
}

export type EntryPatch = { status?: string; notes?: string; feedback?: string };

export default function Drawer({
  entry,
  onClose,
  onPatch,
  onSent,
}: {
  entry: Entry;
  onClose: () => void;
  onPatch: (id: string, patch: EntryPatch) => Promise<boolean>;
  onSent: (id: string, decisionSent: NonNullable<Entry["decisionSent"]>) => void;
}) {
  const [feedbackDirty, setFeedbackDirty] = useState(false);
  const [check, setCheck] = useState<Row[] | "loading" | string | null>(null);

  async function runBarCheck() {
    const repo = parseRepo(entry.fields.repoUrl ?? "");
    if (!repo) return setCheck("The repository link is not a GitHub repository.");
    setCheck("loading");
    try {
      // A reviewer pressing "Run again" wants today's answer, not the cached one.
      setCheck(await checkRepo(repo, Array.isArray(check)));
    } catch (err) {
      setCheck(checkErrorMessage(err));
    }
  }

  const f = entry.fields;
  const view = KIND_VIEW[entry.kind];

  return (
    <aside className="adm-drawer" aria-label="Details">
      <div className="adm-drawer-head">
        <div className="min-w-0">
          <h2 className="adm-drawer-title">{view.title(entry)}</h2>
          <p className="adm-dim mt-1">
            Submitted {ago(entry.submittedAt)},{" "}
            {new Date(entry.submittedAt).toLocaleString("en", {
              dateStyle: "medium",
              timeStyle: "short",
            })}
          </p>
        </div>
        <button type="button" className="adm-x" onClick={onClose} aria-label="Close details">
          ✕
        </button>
      </div>

      <div className="adm-drawer-body">
        <div>
          <p className="adm-label">Status</p>
          <div className="adm-seg mt-2">
            {STATUSES[entry.kind].map((s) => (
              <button
                key={s}
                type="button"
                data-on={entry.status === s}
                onClick={() => onPatch(entry.id, { status: s })}
              >
                <i style={{ background: statusTone(entry.kind, s) }} />
                {cap(s)}
              </button>
            ))}
          </div>
        </div>

        <dl className="adm-fields">
          {view.fields
            .filter((key) => f[key])
            .map((key) => (
              <div key={key}>
                <dt>{FIELD_LABELS[key] ?? key}</dt>
                <dd>
                  {key.toLowerCase().includes("email") ? (
                    <a href={`mailto:${f[key]}`} className="adm-link">
                      {f[key]}
                    </a>
                  ) : (
                    <Linked text={f[key]} />
                  )}
                </dd>
              </div>
            ))}
        </dl>

        {entry.kind === "mentor" && (
          <div>
            <div className="flex items-center justify-between gap-4">
              <p className="adm-label">Automatic bar check</p>
              <button
                type="button"
                className="adm-btn"
                onClick={runBarCheck}
                disabled={check === "loading"}
              >
                {check === "loading" ? "Checking" : Array.isArray(check) ? "Run again" : "Run it"}
              </button>
            </div>
            {typeof check === "string" && check !== "loading" && (
              <p className="mt-2 text-[0.875rem] text-danger">{check}</p>
            )}
            {Array.isArray(check) && (
              <ul className="adm-check">
                {check.map((row) => (
                  <li key={row.label} data-status={row.status}>
                    <b>{row.status === "pass" ? "✓" : row.status === "fail" ? "✕" : "?"}</b>
                    <span>
                      {row.label}
                      <small>{row.note}</small>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        {view.decisionEmail && (
          <>
            <NoteField
              id="adm-feedback"
              label="Feedback for the applicant"
              hint="Goes into the decision email exactly as written."
              rows={6}
              saved={entry.feedback}
              onSave={(feedback) => onPatch(entry.id, { feedback })}
              onDirty={setFeedbackDirty}
            />
            <DecisionEmail entry={entry} feedbackDirty={feedbackDirty} onSent={onSent} />
            <InviteMaintainer entry={entry} />
          </>
        )}

        <NoteField
          id="adm-notes"
          label={view.notesLabel}
          hint={view.notesHint}
          rows={4}
          saved={entry.notes}
          onSave={(notes) => onPatch(entry.id, { notes })}
        />
      </div>
    </aside>
  );
}

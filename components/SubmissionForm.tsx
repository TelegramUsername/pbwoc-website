"use client";

import { useMemo, useRef, useState } from "react";
import { EMAIL_PATTERN } from "@/lib/validate";
import ListField from "./ListField";

export type Field = {
  name: string;
  label: string;
  type?: "text" | "email" | "url" | "textarea" | "list";
  /** For "list" fields: the singular noun used on the add and remove buttons. */
  itemName?: string;
  placeholder?: string;
  hint?: string;
  required?: boolean;
  rows?: number;
};

type Props = {
  endpoint: string;
  fields: Field[];
  submitLabel: string;
  successTitle: string;
  successBody: string;
  /**
   * A set of fields that can be filled in more than once, such as one set per project.
   * They are sent as a list under `name`, after the ordinary fields.
   */
  repeat?: { name: string; itemName: string; fields: Field[]; note?: React.ReactNode };
  /** A box that has to be ticked before the form can be sent, shown above the button. */
  agreement?: { name: string; label: React.ReactNode; missing: string };
};

function isFilled(field: Field, value: string) {
  const v = value.trim();
  if (!v) return false;
  if (field.type === "email") return EMAIL_PATTERN.test(v);
  if (field.type === "url") return v.length > 4;
  return v.length > 1;
}

/** What is wrong with an answer, in words for the person filling the form in. */
function problemWith(field: Field, value: string): string | null {
  const v = value.trim();
  if (!v) return field.required ? "This one is needed." : null;
  if (field.type === "email" && !EMAIL_PATTERN.test(v)) {
    return "That email address does not look valid.";
  }
  return field.required && !isFilled(field, v) ? "That looks too short." : null;
}

function Tick({ on }: { on: boolean }) {
  return (
    <svg
      className="field-tick"
      data-on={on ? "true" : "false"}
      viewBox="0 0 16 16"
      fill="none"
      aria-hidden
    >
      <path
        d="M2.5 8.5 6 12l7.5-8"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="square"
      />
    </svg>
  );
}

export default function SubmissionForm({
  endpoint,
  fields,
  submitLabel,
  successTitle,
  successBody,
  repeat,
  agreement,
}: Props) {
  const [state, setState] = useState<"idle" | "sending" | "done">("idle");
  const [error, setError] = useState<string | null>(null);
  const [values, setValues] = useState<Record<string, string>>({});
  const [problems, setProblems] = useState<Record<string, string>>({});

  // Each repeated set keeps the number it was given when added, so removing one from the
  // middle leaves the answers in the others where they are.
  const [sets, setSets] = useState([0]);
  const nextSet = useRef(1);
  const inSet = (set: number, field: Field): Field => ({
    ...field,
    name: `${repeat?.name}.${set}.${field.name}`,
  });

  const allFields = useMemo(
    () => [
      ...fields,
      ...(repeat ? sets.flatMap((set) => repeat.fields.map((field) => inSet(set, field))) : []),
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps -- inSet only reads `repeat`
    [fields, repeat, sets],
  );
  const required = useMemo(() => allFields.filter((f) => f.required), [allFields]);
  const doneCount = required.filter((f) => isFilled(f, values[f.name] ?? "")).length;
  const ratio = required.length ? doneCount / required.length : 0;

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    // Checked here first, so nothing is sent until the form can actually be accepted.
    const found: Record<string, string> = {};
    for (const field of allFields) {
      if (field.type === "list") continue;
      const problem = problemWith(field, values[field.name] ?? "");
      if (problem) found[field.name] = problem;
    }
    setProblems(found);
    const first = Object.keys(found)[0];
    if (first) {
      const count = Object.keys(found).length;
      setError(
        count === 1 ? "One answer above needs a look." : `${count} answers above need a look.`,
      );
      document.getElementById(`field-${first}`)?.focus();
      return;
    }

    const box = agreement && event.currentTarget.elements.namedItem(agreement.name);
    if (agreement && box instanceof HTMLInputElement && !box.checked) {
      setError(agreement.missing);
      box.focus();
      return;
    }
    setState("sending");

    const entries = [...new FormData(event.currentTarget).entries()];
    const data: Record<string, unknown> = Object.fromEntries(
      entries.filter(([name]) => !repeat || !name.startsWith(`${repeat.name}.`)),
    );
    if (repeat) {
      data[repeat.name] = sets.map((set) => {
        const prefix = `${repeat.name}.${set}.`;
        return Object.fromEntries(
          entries
            .filter(([name]) => name.startsWith(prefix))
            .map(([name, value]) => [name.slice(prefix.length), value]),
        );
      });
    }

    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) {
        setError(payload.error ?? "That did not go through. Try again.");
        setState("idle");
        return;
      }
      setState("done");
    } catch {
      setError("Could not reach the server. Check your connection.");
      setState("idle");
    }
  }

  if (state === "done") {
    return (
      <div className="panel sent">
        <h2 className="text-xl font-semibold tracking-[-0.02em] text-white">{successTitle}</h2>
        <p className="mt-4 max-w-[52ch] text-[0.9375rem] leading-relaxed text-mist-2">
          {successBody}
        </p>
      </div>
    );
  }

  function renderField(field: Field) {
    const id = `field-${field.name}`;
    const value = values[field.name] ?? "";
    const problem = problems[field.name];
    const describedBy =
      [field.hint && `${id}-hint`, problem && `${id}-problem`].filter(Boolean).join(" ") ||
      undefined;
    const shared = {
      id,
      name: field.name,
      value,
      required: field.required,
      placeholder: field.placeholder,
      "aria-describedby": describedBy,
      "aria-invalid": problem ? true : undefined,
      className: "input",
      onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
        setValues((prev) => ({ ...prev, [field.name]: e.target.value }));
        if (problem) {
          setProblems((prev) =>
            Object.fromEntries(Object.entries(prev).filter(([name]) => name !== field.name)),
          );
        }
      },
    };

    return (
      <div key={field.name}>
        <label htmlFor={id} className="field-label">
          {field.label}
          {!field.required && <span className="field-opt"> (optional)</span>}
          {field.required && <Tick on={isFilled(field, value)} />}
        </label>
        {field.hint && (
          <p id={`${id}-hint`} className="field-hint">
            {field.hint}
          </p>
        )}
        {field.type === "list" ? (
          <ListField
            id={id}
            name={field.name}
            placeholder={field.placeholder}
            describedBy={field.hint ? `${id}-hint` : undefined}
            itemName={field.itemName ?? "entry"}
          />
        ) : field.type === "textarea" ? (
          <textarea {...shared} rows={field.rows ?? 4} />
        ) : (
          <input {...shared} type={field.type ?? "text"} />
        )}
        {problem && (
          <p id={`${id}-problem`} className="field-problem">
            {problem}
          </p>
        )}
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="grid gap-7" noValidate>
      <div aria-hidden className="absolute left-[-9999px] h-px w-px overflow-hidden">
        <label htmlFor="website_url">Leave this empty</label>
        <input id="website_url" name="website_url" tabIndex={-1} autoComplete="off" />
      </div>

      <div className="sticky top-0 z-10 -mt-2 bg-paper pt-2 pb-3">
        <div className="progress-track">
          <div className="progress-fill" style={{ transform: `scaleX(${ratio})` }} />
        </div>
        <p className="meta mt-2" aria-live="polite">
          {doneCount} of {required.length} required answers done
        </p>
      </div>

      {fields.map(renderField)}

      {repeat &&
        sets.map((set, index) => (
          <fieldset key={set} className="repeat-set">
            <legend>
              {repeat.itemName} {index + 1}
            </legend>
            {sets.length > 1 && (
              <button
                type="button"
                className="repeat-remove"
                onClick={() => setSets((prev) => prev.filter((other) => other !== set))}
              >
                Remove this {repeat.itemName.toLowerCase()}
              </button>
            )}
            {repeat.fields.map((field) => renderField(inSet(set, field)))}
          </fieldset>
        ))}

      {repeat && (
        <div className="repeat-more">
          <button
            type="button"
            className="btn btn-line"
            onClick={() => setSets((prev) => [...prev, nextSet.current++])}
          >
            + Add another {repeat.itemName.toLowerCase()}
          </button>
          {repeat.note && <p className="field-hint">{repeat.note}</p>}
        </div>
      )}

      {agreement && (
        <label className="agree">
          <input type="checkbox" name={agreement.name} required />
          <span>{agreement.label}</span>
        </label>
      )}

      {error && (
        <p role="alert" className="text-[0.9375rem] text-danger-ink">
          {error}
        </p>
      )}

      <div>
        <button type="submit" disabled={state === "sending"} className="btn btn-solid">
          {state === "sending" ? "Sending" : submitLabel}
        </button>
      </div>
    </form>
  );
}

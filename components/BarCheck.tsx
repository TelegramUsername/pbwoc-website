"use client";

import { useState } from "react";

import { CRITERIA, parseRepo, plural, type Row, type Status } from "@/lib/barcheck";
import { checkErrorMessage, checkRepo } from "@/lib/barcheck-client";

const MARK: Record<Status, string> = { pass: "✓", fail: "✕", manual: "?" };

type Props = {
  /** Called when the maintainer wants the checked repository put into the form. */
  onUse: (repo: string) => void;
};

export default function BarCheck({ onUse }: Props) {
  const [input, setInput] = useState("");
  const [state, setState] = useState<"idle" | "loading" | "done">("idle");
  const [repo, setRepo] = useState("");
  const [rows, setRows] = useState<Row[]>([]);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    const parsed = parseRepo(input);
    if (!parsed) {
      setError("That does not look like a GitHub repository. Try owner/name.");
      return;
    }
    setError(null);
    setState("loading");
    setRepo(parsed);
    try {
      setRows(await checkRepo(parsed));
      setState("done");
    } catch (err) {
      setError(checkErrorMessage(err));
      setState("idle");
    }
  }

  const fails = rows.filter((r) => r.status === "fail").length;

  return (
    <div className="review">
      <p className="review-title">Would your project clear the bar?</p>
      <form onSubmit={onSubmit} className="check-form">
        <label htmlFor="bar-repo" className="sr-only">
          GitHub repository
        </label>
        <input
          id="bar-repo"
          className="check-input"
          placeholder="github.com/owner/project"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          autoComplete="off"
          spellCheck={false}
        />
        <button type="submit" className="btn btn-green" disabled={state === "loading"}>
          {state === "loading" ? "Checking" : "Check it"}
        </button>
      </form>

      <ul className="mt-2" aria-live="polite">
        {state === "done"
          ? rows.map((row, i) => (
              <li
                key={`${repo}-${row.label}`}
                className="review-row"
                data-status={row.status}
                style={{ "--i": i } as React.CSSProperties}
              >
                <span className="review-mark" aria-hidden>
                  {MARK[row.status]}
                </span>
                <span>
                  <span className="review-label">{row.label}</span>
                  <span className="review-note">{row.note}</span>
                </span>
              </li>
            ))
          : CRITERIA.map(({ label, looksAt }) => (
              <li
                key={label}
                className="review-row review-row-idle"
                data-loading={state === "loading"}
              >
                <span className="review-mark" aria-hidden />
                <span>
                  <span className="review-label">{label}</span>
                  <span className="review-note">{looksAt}</span>
                </span>
              </li>
            ))}
      </ul>

      {state === "done" ? (
        <div className="review-verdict" style={{ "--i": 7 } as React.CSSProperties}>
          <p>
            {fails === 0
              ? "Nothing failed the automatic checks. A person still reads it."
              : `${plural(fails, "thing")} a reviewer would stop on.`}
          </p>
          <button type="button" className="check-link" onClick={() => onUse(repo)}>
            {fails === 0
              ? "Use this repository in the form"
              : "Use it anyway, and tell us what we got wrong"}
          </button>
        </div>
      ) : error ? (
        <p role="alert" className="review-foot check-error">
          {error}
        </p>
      ) : (
        <p className="review-foot">
          A quick look at public GitHub data. The real review is done by a person.
        </p>
      )}
    </div>
  );
}

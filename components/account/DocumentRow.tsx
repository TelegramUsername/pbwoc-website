import Guidance from "./Guidance";

/**
 * One document a project asks for, as an applicant sees it: its name on the left with the
 * maintainer's instructions folded under it, and what can be done with it on the right.
 * Longer instructions fold: open until a file is there, closed after, to keep the page short.
 */
export default function DocumentRow({
  label,
  description,
  required,
  done,
  startOpen = true,
  children,
}: {
  label: string;
  description: string;
  required: boolean;
  /** Whether a file has been uploaded for it. */
  done: boolean;
  /** Whether longer instructions start unfolded while there is no file yet. */
  startOpen?: boolean;
  /** The upload control, or a stand-in for it in a preview. */
  children: React.ReactNode;
}) {
  return (
    <div className="doc-row" data-done={done || undefined}>
      <div className="doc-row-head">
        <p className="doc-row-name">
          {label || "Untitled document"}
          <span className="doc-row-badge" data-required={required || undefined}>
            {required ? "Required" : "Optional"}
          </span>
        </p>
        <div className="doc-row-control">{children}</div>
      </div>
      {description &&
        (description.length <= 140 && !description.includes("\n") ? (
          <p className="doc-row-note">{description}</p>
        ) : (
          <details className="doc-row-guide" open={!done && startOpen}>
            <summary>What the maintainer wants in it</summary>
            <Guidance text={description} />
          </details>
        ))}
    </div>
  );
}

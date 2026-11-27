import { STATUSES, statusTone, type Entry, type Kind } from "@/lib/statuses";
import { cap } from "./format";

export default function StatusBreakdown({
  kind,
  entries,
  active,
  onPick,
}: {
  kind: Kind;
  entries: Entry[];
  active: string | null;
  onPick: (status: string | null) => void;
}) {
  const counts = STATUSES[kind].map((s) => ({
    status: s,
    n: entries.filter((e) => e.status === s).length,
  }));
  const total = entries.length;

  return (
    <div className="adm-card">
      <h2 className="adm-card-title">Where they stand</h2>
      <div className="adm-stack" aria-hidden>
        {total === 0 ? (
          <span style={{ flex: 1, background: "rgba(255,255,255,0.06)" }} />
        ) : (
          counts
            .filter((c) => c.n)
            .map((c) => (
              <span key={c.status} style={{ flex: c.n, background: statusTone(kind, c.status) }} />
            ))
        )}
      </div>
      <ul className="mt-4 grid gap-1">
        {counts.map((c) => (
          <li key={c.status}>
            <button
              type="button"
              className="adm-legend"
              data-on={active === c.status}
              onClick={() => onPick(active === c.status ? null : c.status)}
            >
              <i style={{ background: statusTone(kind, c.status) }} />
              <span>{cap(c.status)}</span>
              <b>{c.n}</b>
              <em>{total ? `${Math.round((c.n / total) * 100)}%` : "0%"}</em>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

import { statusTone, type Kind } from "@/lib/statuses";
import { cap } from "./format";

export default function StatusPill({ kind, status }: { kind: Kind; status: string }) {
  return (
    <span className="adm-pill">
      <i style={{ background: statusTone(kind, status) }} />
      {cap(status)}
    </span>
  );
}

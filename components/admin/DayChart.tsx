"use client";

import { useMemo, useState } from "react";
import type { Entry } from "@/lib/statuses";
import { DAY } from "./format";

export default function DayChart({ entries }: { entries: Entry[] }) {
  const [hover, setHover] = useState<number | null>(null);
  const days = useMemo(() => {
    const start = new Date();
    start.setHours(0, 0, 0, 0);
    const out = Array.from({ length: 30 }, (_, i) => ({
      date: new Date(start.getTime() - (29 - i) * DAY),
      count: 0,
    }));
    for (const entry of entries) {
      const d = new Date(entry.submittedAt);
      d.setHours(0, 0, 0, 0);
      const index = 29 - Math.round((start.getTime() - d.getTime()) / DAY);
      if (index >= 0 && index < 30) out[index].count++;
    }
    return out;
  }, [entries]);

  const max = Math.max(1, ...days.map((d) => d.count));
  const fmt = (d: Date) => d.toLocaleDateString("en", { day: "numeric", month: "short" });

  return (
    <div className="adm-card">
      <div className="flex items-baseline justify-between gap-4">
        <h2 className="adm-card-title">Registrations per day, last 30 days</h2>
        <span className="adm-dim">peak {max}</span>
      </div>
      <div className="adm-days" onMouseLeave={() => setHover(null)}>
        {days.map((d, i) => (
          <div key={i} className="adm-day" onMouseEnter={() => setHover(i)} data-on={hover === i}>
            <span
              style={{ height: d.count ? `${Math.max(6, (d.count / max) * 100)}%` : "2px" }}
              data-empty={!d.count}
            />
            {hover === i && (
              <div className="adm-tip" data-edge={i > 22 ? "right" : i < 4 ? "left" : undefined}>
                <b>{d.count}</b> on {fmt(d.date)}
              </div>
            )}
          </div>
        ))}
      </div>
      <div className="adm-axis">
        <span>{fmt(days[0].date)}</span>
        <span>{fmt(days[15].date)}</span>
        <span>Today</span>
      </div>
    </div>
  );
}

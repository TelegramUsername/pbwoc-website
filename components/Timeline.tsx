"use client";

import { useEffect, useRef, useState } from "react";
import { STAGES, type Audience } from "@/content/timeline";

const DAY = 86_400_000;
const STARTS = STAGES.map((stage) => new Date(stage.start).getTime());
const ENDS = STAGES.map((stage) => new Date(stage.end).getTime());

/** The stage `now` falls in, or the next one to start if it falls between two. */
function stageAt(now: number): number {
  const next = STARTS.findIndex((start) => now < start);
  if (next === -1) return STAGES.length - 1;
  if (next === 0) return 0;
  return now <= ENDS[next - 1] ? next - 1 : next;
}

/** How far along the track today is, from 0 at the first marker to 1 at the last. */
function progressAt(now: number): number {
  const last = STAGES.length - 1;
  if (now <= STARTS[0]) return 0;
  if (now >= STARTS[last]) return 1;
  const from = STARTS.findLastIndex((start) => now >= start);
  return (from + (now - STARTS[from]) / (STARTS[from + 1] - STARTS[from])) / last;
}

function daysUntil(now: number, then: number) {
  const days = Math.ceil((then - now) / DAY);
  return days === 1 ? "tomorrow" : `in ${days} days`;
}

/** One line saying where the program is today. */
function standing(now: number): string {
  const index = stageAt(now);
  if (now < STARTS[index]) return `Next: ${STAGES[index].title} ${daysUntil(now, STARTS[index])}.`;
  if (now > ENDS[index]) return "This edition has finished.";
  return `Now: ${STAGES[index].title}.`;
}

const FILTERS: { value: Audience | null; label: string }[] = [
  { value: null, label: "Everyone" },
  { value: "maintainers", label: "Maintainers" },
  { value: "contributors", label: "Contributors" },
];

/**
 * The program's stages along a track. Pick a stage to read about it, filter to the ones
 * that involve you, and see where today falls. Dates come from content/timeline.ts.
 */
export default function Timeline() {
  const [selected, setSelected] = useState(0);
  const [audience, setAudience] = useState<Audience | null>(null);
  // Today is only known in the browser. Until then the track shows no progress.
  const [now, setNow] = useState<number | null>(null);
  const markers = useRef<(HTMLButtonElement | null)[]>([]);

  useEffect(() => {
    const today = Date.now();
    setNow(today);
    setSelected(stageAt(today));
  }, []);

  function onKeyDown(event: React.KeyboardEvent) {
    const move = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key];
    if (!move) return;
    event.preventDefault();
    const next = Math.min(STAGES.length - 1, Math.max(0, selected + move));
    setSelected(next);
    markers.current[next]?.focus();
  }

  const progress = now === null ? 0 : progressAt(now);
  const current = now === null ? -1 : stageAt(now);

  return (
    <div className="tl">
      <div className="tl-top">
        <p className="tl-standing" aria-live="polite">
          {now === null ? " " : standing(now)}
        </p>
        <div className="tl-filters" role="group" aria-label="Show stages for">
          {FILTERS.map((filter) => (
            <button
              key={filter.label}
              type="button"
              aria-pressed={audience === filter.value}
              onClick={() => setAudience(filter.value)}
            >
              {filter.label}
            </button>
          ))}
        </div>
      </div>

      <div
        className="tl-track"
        role="tablist"
        aria-label="Program timeline"
        onKeyDown={onKeyDown}
        style={{ "--progress": progress, "--count": STAGES.length } as React.CSSProperties}
      >
        {STAGES.map((item, index) => {
          const state =
            now === null
              ? "ahead"
              : now > ENDS[index]
                ? "done"
                : index === current && now >= STARTS[index]
                  ? "now"
                  : "ahead";
          return (
            <button
              key={item.id}
              ref={(node) => {
                markers.current[index] = node;
              }}
              type="button"
              role="tab"
              id={`tl-tab-${item.id}`}
              aria-selected={index === selected}
              aria-controls={`tl-panel-${item.id}`}
              tabIndex={index === selected ? 0 : -1}
              className="tl-stage"
              data-state={state}
              data-muted={audience !== null && !item.who.includes(audience)}
              onClick={() => setSelected(index)}
            >
              <span className="tl-marker" aria-hidden />
              <span className="tl-when">{item.when}</span>
              <span className="tl-title">{item.title}</span>
            </button>
          );
        })}
      </div>

      {/* Every stage's panel is in the page from the start, so the whole timeline can be
          read without running the script. Only the selected one is shown. */}
      {STAGES.map((item, index) => (
        <div
          key={item.id}
          id={`tl-panel-${item.id}`}
          role="tabpanel"
          aria-labelledby={`tl-tab-${item.id}`}
          className="tl-panel"
          hidden={index !== selected}
        >
          <p className="tl-panel-when">{item.when}</p>
          <h3 className="tl-panel-title">{item.title}</h3>
          <p className="tl-panel-body">{item.body}</p>
          <p className="tl-panel-who">
            {item.who.map((who) => (
              <span key={who}>{who === "maintainers" ? "Maintainers" : "Contributors"}</span>
            ))}
          </p>
        </div>
      ))}
    </div>
  );
}

"use client";

import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import { logout } from "@/app/admin/login/actions";
import { LogoMark } from "@/components/Logo";
import type { Person } from "@/lib/admin-people";
import type { Collection } from "@/lib/monitor";
import { GOAL, KINDS, STATUSES, statusTone, type Entry, type Kind } from "@/lib/statuses";
import DayChart from "./DayChart";
import Drawer, { type EntryPatch } from "./Drawer";
import Outbox from "./Outbox";
import StatusBreakdown from "./StatusBreakdown";
import People from "./People";
import StatusPill from "./StatusPill";
import { DAY, ago, cap } from "./format";
import { KIND_VIEW } from "./kinds";
import { BASE_PATH } from "@/content/site";

export default function Dashboard({
  initial,
  people,
  collection,
  problem,
  discordInvite,
  sendAt,
  mailProblem,
}: {
  initial: Record<Kind, Entry[]>;
  people: Person[];
  collection: Collection;
  discordInvite: string | null;
  /** When the approved decision emails are set to go out, if a time has been set. */
  sendAt: string | null;
  /** What is missing on the server before any email can be sent, if anything. */
  mailProblem: string | null;
  problem: string | null;
}) {
  const [all, setAll] = useState(initial);
  const [tab, setTab] = useState<Kind>("mentor");
  // The accounts are a different kind of list from the three forms, with their own view.
  const [onPeople, setOnPeople] = useState(false);
  // The outbox is a second view of the projects: their decision emails, waiting to go.
  const [onOutbox, setOnOutbox] = useState(false);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<string | null>(null);
  const [newestFirst, setNewestFirst] = useState(true);
  const [selected, setSelected] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  const entries = all[tab];
  const view = KIND_VIEW[tab];

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = entries.filter(
      (e) =>
        (!status || e.status === status) &&
        (!q || Object.values(e.fields).some((v) => v.toLowerCase().includes(q))),
    );
    const ordered = newestFirst ? list : [...list].reverse();
    if (!view.groupByPerson) return ordered;

    // Somebody with several projects registers each one separately. Their entries are
    // brought together, in the place of the first one, so they can be reviewed as a set.
    const byPerson = new Map<string, Entry[]>();
    for (const entry of ordered) {
      const person = entry.fields.email?.toLowerCase() ?? entry.id;
      byPerson.set(person, [...(byPerson.get(person) ?? []), entry]);
    }
    return [...byPerson.values()].flat();
  }, [entries, query, status, newestFirst, view.groupByPerson]);

  /** How many of the rows on screen each person has, for the heading above a set. */
  const perPerson = useMemo(() => {
    const counts = new Map<string, number>();
    for (const entry of visible) {
      const person = entry.fields.email?.toLowerCase() ?? entry.id;
      counts.set(person, (counts.get(person) ?? 0) + 1);
    }
    return counts;
  }, [visible]);

  const current = entries.find((e) => e.id === selected) ?? null;

  async function patch(id: string, change: EntryPatch) {
    const before = all;
    const { approved, ...shown } = change;
    setAll((prev) => ({
      ...prev,
      [tab]: prev[tab].map((e) => (e.id === id ? { ...e, ...shown } : e)),
    }));
    try {
      const response = await fetch(`${BASE_PATH}/api/admin/applications/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind: tab, ...shown, ...(approved !== undefined && { approved }) }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error);
      // The server says whether the email is still approved: an edit withdraws it.
      setAll((prev) => ({
        ...prev,
        [tab]: prev[tab].map((e) =>
          e.id === id
            ? { ...e, approvedAt: result.approvedAt ?? null, ...(approved && { mailError: null }) }
            : e,
        ),
      }));
      return true;
    } catch (error) {
      setAll(before);
      setToast(
        (error instanceof Error && error.message) ||
          "That change did not save. It has been undone.",
      );
      setTimeout(() => setToast(null), 4000);
      return false;
    }
  }

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      const typing = ["INPUT", "TEXTAREA"].includes((event.target as HTMLElement)?.tagName);
      if (event.key === "Escape") {
        if (typing) (event.target as HTMLElement).blur();
        else setSelected(null);
        return;
      }
      if (typing || event.metaKey || event.ctrlKey || onPeople || onOutbox) return;
      if (event.key === "/") {
        event.preventDefault();
        searchRef.current?.focus();
      }
      if (["j", "k", "ArrowDown", "ArrowUp"].includes(event.key) && visible.length) {
        event.preventDefault();
        const index = visible.findIndex((e) => e.id === selected);
        const step = event.key === "j" || event.key === "ArrowDown" ? 1 : -1;
        const next = index === -1 ? 0 : Math.min(visible.length - 1, Math.max(0, index + step));
        setSelected(visible[next].id);
        document.getElementById(`row-${visible[next].id}`)?.scrollIntoView({ block: "nearest" });
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [visible, selected, onPeople, onOutbox]);

  function exportCsv() {
    const keys = Array.from(new Set(entries.flatMap((e) => Object.keys(e.fields))));
    const cell = (v: string) => `"${(v ?? "").replace(/"/g, '""')}"`;
    const lines = [
      ["submittedAt", "status", ...keys, "feedback", "notes", "decisionEmailed"].join(","),
      ...entries.map((e) =>
        [
          e.submittedAt,
          e.status,
          ...keys.map((k) => e.fields[k] ?? ""),
          e.feedback,
          e.notes,
          e.decisionSent?.at ?? "",
        ]
          .map(cell)
          .join(","),
      ),
    ];
    const url = URL.createObjectURL(new Blob([lines.join("\n")], { type: "text/csv" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `pbwoc-${view.noun}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const week = entries.filter(
    (e) => Date.now() - new Date(e.submittedAt).getTime() < 7 * DAY,
  ).length;
  const waiting = entries.filter((e) => e.status === STATUSES[tab][0]).length;
  const yes = GOAL[tab];
  const yesCount = entries.filter((e) => e.status === yes).length;
  const { noun } = view;

  return (
    <div className="adm" data-drawer={current && !onPeople ? "open" : undefined}>
      <header className="adm-top">
        <p className="brand">
          <LogoMark />
          PBWoC admin
        </p>
        <div className="adm-tabs" role="tablist">
          {KINDS.map((k) => (
            <button
              key={k}
              role="tab"
              aria-selected={!onPeople && !onOutbox && tab === k}
              onClick={() => {
                setOnPeople(false);
                setOnOutbox(false);
                setTab(k);
                setStatus(null);
                setSelected(null);
              }}
            >
              {KIND_VIEW[k].tab}
              <span>{all[k].length}</span>
            </button>
          ))}
          <button
            role="tab"
            aria-selected={onOutbox}
            onClick={() => {
              setOnOutbox(true);
              setOnPeople(false);
              setTab("mentor");
              setStatus(null);
              setSelected(null);
            }}
          >
            Outbox
            <span>{all.mentor.filter((e) => e.approvedAt).length}</span>
          </button>
          <button
            role="tab"
            aria-selected={onPeople}
            onClick={() => {
              setOnPeople(true);
              setOnOutbox(false);
              setSelected(null);
            }}
          >
            People
            <span>{people.length}</span>
          </button>
        </div>
        <div className="flex items-center gap-2">
          {!onPeople && (
            <button
              type="button"
              className="adm-btn"
              onClick={exportCsv}
              disabled={!entries.length}
            >
              Export CSV
            </button>
          )}
          <form action={logout}>
            <button type="submit" className="adm-btn">
              Log out
            </button>
          </form>
        </div>
      </header>

      {onPeople && <People initial={people} collection={collection} />}
      {onOutbox && (
        <Outbox
          entries={all.mentor}
          initialSendAt={sendAt}
          mailProblem={mailProblem}
          selected={selected}
          onOpen={setSelected}
          onApprove={(id, approved) => patch(id, { approved })}
          onEntries={(mentor) => setAll((prev) => ({ ...prev, mentor }))}
        />
      )}
      <main className="adm-main" hidden={onPeople || onOutbox}>
        {problem && <p className="adm-problem">{problem}</p>}

        <section className="adm-stats">
          <div>
            <p>Total {noun}</p>
            <b>{entries.length}</b>
          </div>
          <div>
            <p>In the last 7 days</p>
            <b>{week}</b>
          </div>
          <div>
            <p>Waiting on us</p>
            <b>{waiting}</b>
          </div>
          <div>
            <p>{cap(yes)}</p>
            <b>{yesCount}</b>
          </div>
        </section>

        <section className="adm-charts">
          <DayChart entries={entries} />
          <StatusBreakdown kind={tab} entries={entries} active={status} onPick={setStatus} />
        </section>

        <section className="adm-card adm-table-card">
          <div className="adm-toolbar">
            <input
              ref={searchRef}
              className="adm-input adm-search"
              placeholder="Search everything.  Press / to focus"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              aria-label="Search"
            />
            <div className="adm-chips">
              <button type="button" data-on={!status} onClick={() => setStatus(null)}>
                All
              </button>
              {STATUSES[tab].map((s) => (
                <button
                  key={s}
                  type="button"
                  data-on={status === s}
                  onClick={() => setStatus(status === s ? null : s)}
                >
                  <i style={{ background: statusTone(tab, s) }} />
                  {cap(s)}
                </button>
              ))}
            </div>
            <button type="button" className="adm-btn" onClick={() => setNewestFirst((v) => !v)}>
              {newestFirst ? "Newest first" : "Oldest first"}
            </button>
          </div>

          {visible.length === 0 ? (
            <p className="adm-empty">
              {entries.length === 0
                ? `No ${noun} yet. They show up here the moment someone submits the form.`
                : "Nothing matches. Clear the search or the status filter."}
            </p>
          ) : (
            <div className="adm-scroll">
              <table className="adm-table">
                <thead>
                  <tr>
                    <th>{view.heading}</th>
                    <th>Contact</th>
                    <th>Submitted</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {visible.map((e, i) => {
                    const person = e.fields.email?.toLowerCase() ?? e.id;
                    const count = perPerson.get(person) ?? 1;
                    const startsSet =
                      view.groupByPerson &&
                      count > 1 &&
                      visible[i - 1]?.fields.email?.toLowerCase() !== person;
                    return (
                      <Fragment key={e.id}>
                        {startsSet && (
                          <tr className="adm-set">
                            <td colSpan={4}>
                              {e.fields.name}, {count} {noun}
                            </td>
                          </tr>
                        )}
                        <tr
                          id={`row-${e.id}`}
                          data-in-set={view.groupByPerson && count > 1 ? true : undefined}
                          data-on={selected === e.id}
                          onClick={() => setSelected(selected === e.id ? null : e.id)}
                        >
                          <td>
                            <button type="button" className="adm-rowbtn">
                              {view.title(e)}
                            </button>
                            <small className="adm-mono">{view.detail(e)}</small>
                          </td>
                          <td>
                            {e.fields.name}
                            <small>{e.fields.email}</small>
                          </td>
                          <td className="adm-nowrap">{ago(e.submittedAt)}</td>
                          <td>
                            <StatusPill kind={tab} status={e.status} />
                            {e.decisionSent && <small>emailed {ago(e.decisionSent.at)}</small>}
                          </td>
                        </tr>
                      </Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
          <p className="adm-foot">
            {visible.length} of {entries.length} shown. Use j and k to move, Esc to close.
          </p>
        </section>
      </main>

      {/* Keyed by row, so notes and check results never leak from one entry to the next. */}
      {current && !onPeople && (
        <Drawer
          key={current.id}
          entry={current}
          onClose={() => setSelected(null)}
          onPatch={patch}
          discordInvite={discordInvite}
        />
      )}
      {toast && (
        <p className="adm-toast" role="alert">
          {toast}
        </p>
      )}
    </div>
  );
}

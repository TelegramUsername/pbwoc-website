"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { isDecision } from "@/content/emails";
import { BASE_PATH } from "@/content/site";
import type { Entry } from "@/lib/statuses";
import { ago, cap } from "./format";

type Props = {
  /** Every project registration. The outbox is the ones with a decision. */
  entries: Entry[];
  initialSendAt: string | null;
  mailProblem: string | null;
  selected: string | null;
  onOpen: (id: string | null) => void;
  onApprove: (id: string, approved: boolean) => Promise<boolean>;
  /** The rows as the server has them after a run. */
  onEntries: (entries: Entry[]) => void;
};

type State = "sent" | "approved" | "failed" | "blocked" | "draft";

function stateOf(entry: Entry): State {
  if (entry.approvedAt) return "approved";
  if (entry.mailError) return "failed";
  if (entry.decisionSent?.status === entry.status) return "sent";
  if (entry.status === "rejected" && !entry.feedback.trim()) return "blocked";
  return "draft";
}

const LABEL: Record<State, string> = {
  sent: "Sent",
  approved: "Approved, waiting",
  failed: "Did not send",
  blocked: "Needs feedback",
  draft: "Not approved yet",
};
const TONE: Record<State, string | undefined> = {
  sent: "good",
  approved: "look",
  failed: "bad",
  blocked: "bad",
  draft: undefined,
};

/** A date and time as the box for picking one wants it, in the browser's own timezone. */
function forInput(date: Date) {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

const inIndia = (iso: string) =>
  new Date(iso).toLocaleString("en-GB", {
    timeZone: "Asia/Kolkata",
    weekday: "long",
    day: "numeric",
    month: "long",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }) + " India time";

function countdown(ms: number) {
  const s = Math.max(0, Math.ceil(ms / 1000));
  const parts = [
    [Math.floor(s / 86400), "d"],
    [Math.floor((s % 86400) / 3600), "h"],
    [Math.floor((s % 3600) / 60), "m"],
    [s % 60, "s"],
  ] as const;
  const from = parts.findIndex(([n]) => n > 0);
  return parts
    .slice(from === -1 ? 3 : from)
    .map(([n, unit]) => `${n}${unit}`)
    .join(" ");
}

/**
 * The decision emails, all in one list: which are approved, when they go, and the clock
 * counting down to it. At the set second this tab tells the server to send. The server
 * checks the time itself, so a tab with a wrong clock cannot send early.
 */
export default function Outbox({
  entries,
  initialSendAt,
  mailProblem,
  selected,
  onOpen,
  onApprove,
  onEntries,
}: Props) {
  const [sendAt, setSendAt] = useState(initialSendAt);
  const [pick, setPick] = useState(() =>
    forInput(initialSendAt ? new Date(initialSendAt) : new Date(Date.now() + 3_600_000)),
  );
  const [now, setNow] = useState(() => Date.now());
  const [busy, setBusy] = useState(false);
  // The rows whose approval is on its way to the server.
  const [pending, setPending] = useState<string[]>([]);
  const [allProgress, setAllProgress] = useState<string | null>(null);
  const [running, setRunning] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [confirmNow, setConfirmNow] = useState(false);
  const runningRef = useRef(false);

  const decided = entries.filter((entry) => isDecision(entry.status));
  const count = (state: State) => decided.filter((entry) => stateOf(entry) === state).length;
  const ready = decided.filter((entry) => stateOf(entry) === "draft");
  const waiting = count("approved");

  useEffect(() => {
    const tick = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(tick);
  }, []);

  async function schedule(at: string | null) {
    setBusy(true);
    setMessage(null);
    try {
      const response = await fetch(`${BASE_PATH}/api/admin/outbox`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sendAt: at }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error ?? "That did not save.");
      setSendAt(result.sendAt);
      return true;
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "That did not save.");
      return false;
    } finally {
      setBusy(false);
    }
  }

  /** Asks the server to send, a few at a time, until nothing approved is left. */
  const run = useCallback(async () => {
    if (runningRef.current) return;
    runningRef.current = true;
    setRunning(true);
    let sent = 0;
    let failed = 0;
    try {
      for (let round = 0; round < 200; round += 1) {
        const response = await fetch(`${BASE_PATH}/api/admin/outbox/run`, { method: "POST" });
        const result = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(result.error ?? "The run failed.");
        if (result.entries) onEntries(result.entries);
        if (result.problem) throw new Error(result.problem);
        // The server's clock is the one that counts. If it says not yet, ask again shortly.
        if (!result.due) {
          await new Promise((resolve) => setTimeout(resolve, 1000));
          continue;
        }
        sent += result.sent;
        failed += result.failed;
        if (!result.remaining) {
          setSendAt(null);
          break;
        }
      }
      setMessage(
        `${sent} sent${failed ? `, ${failed} did not go through and need approving again` : ""}.`,
      );
    } catch (error) {
      setMessage(
        `${sent ? `${sent} sent, then it stopped. ` : ""}${error instanceof Error ? error.message : "The run failed."}`,
      );
    } finally {
      runningRef.current = false;
      setRunning(false);
    }
  }, [onEntries]);

  // The moment itself: with this tab open, sending starts the second the time comes.
  const due = sendAt !== null && new Date(sendAt).getTime() <= now;
  useEffect(() => {
    if (due && waiting > 0 && !mailProblem) run();
  }, [due, waiting, mailProblem, run]);

  async function approve(id: string, approved: boolean) {
    setPending((ids) => [...ids, id]);
    await onApprove(id, approved);
    setPending((ids) => ids.filter((other) => other !== id));
  }

  async function approveAll() {
    setBusy(true);
    const todo = ready;
    for (const [i, entry] of todo.entries()) {
      setAllProgress(`Approving ${i + 1} of ${todo.length}…`);
      await approve(entry.id, true);
    }
    setAllProgress(null);
    setBusy(false);
  }

  const left = sendAt ? new Date(sendAt).getTime() - now : 0;

  return (
    <main className="adm-main">
      {mailProblem && <p className="adm-problem">{mailProblem}</p>}

      <section className="adm-stats">
        <div>
          <p>Decisions made</p>
          <b>{decided.length}</b>
        </div>
        <div>
          <p>Approved, waiting to go</p>
          <b>{waiting}</b>
        </div>
        <div>
          <p>Sent</p>
          <b>{count("sent")}</b>
        </div>
        <div>
          <p>Need attention</p>
          <b>{count("failed") + count("blocked")}</b>
        </div>
      </section>

      <section className="adm-card adm-send">
        <div>
          <p className="adm-label">When they go</p>
          {running ? (
            <p className="adm-clock">Sending now</p>
          ) : sendAt ? (
            <>
              <p className="adm-clock">{left > 0 ? countdown(left) : "Due"}</p>
              <p className="adm-dim">
                {waiting} approved {waiting === 1 ? "email goes" : "emails go"} out on{" "}
                {inIndia(sendAt)}.
              </p>
            </>
          ) : (
            <>
              <p className="adm-clock adm-clock-off">No time set</p>
              <p className="adm-dim">
                Approved emails wait here until a time is set. Nothing goes out before that.
              </p>
            </>
          )}
        </div>

        <div className="adm-send-controls">
          <label htmlFor="adm-send-at" className="adm-label">
            Send at, in this computer&apos;s time
          </label>
          <div className="adm-send-row">
            <input
              id="adm-send-at"
              type="datetime-local"
              className="adm-input"
              value={pick}
              onChange={(event) => setPick(event.target.value)}
            />
            <button
              type="button"
              className="adm-btn"
              disabled={busy || running || !pick || new Date(pick).getTime() <= now}
              onClick={() => schedule(new Date(pick).toISOString())}
            >
              {sendAt ? "Move the time" : "Set the time"}
            </button>
            {sendAt && (
              <button
                type="button"
                className="adm-btn"
                disabled={busy || running}
                onClick={() => schedule(null)}
              >
                Cancel it
              </button>
            )}
          </div>
          <div className="adm-send-row">
            {confirmNow ? (
              <>
                <button
                  type="button"
                  className="adm-btn adm-btn-danger"
                  disabled={busy || running || !waiting}
                  onClick={async () => {
                    setConfirmNow(false);
                    if (await schedule(new Date().toISOString())) run();
                  }}
                >
                  Yes, send {waiting} now
                </button>
                <button type="button" className="adm-btn" onClick={() => setConfirmNow(false)}>
                  Not yet
                </button>
              </>
            ) : (
              <button
                type="button"
                className="adm-btn"
                disabled={busy || running || !waiting || Boolean(mailProblem)}
                onClick={() => setConfirmNow(true)}
              >
                Send the approved ones now
              </button>
            )}
          </div>
          <p className="adm-dim">
            With this page open in any organiser&apos;s browser, sending starts at that second. If
            nobody has it open, the scheduled job picks it up within a few minutes.
          </p>
          {message && (
            <p className="adm-sent" role="status">
              {message}
            </p>
          )}
        </div>
      </section>

      <section className="adm-card adm-table-card">
        <div className="adm-toolbar">
          <p className="adm-dim" style={{ flex: 1 }}>
            Open a row to read its email in full, write the note and approve it.
          </p>
          <button
            type="button"
            className="adm-btn"
            disabled={busy || running || !ready.length}
            onClick={approveAll}
          >
            {allProgress ?? `Approve all ${ready.length} that are ready`}
          </button>
        </div>
        {decided.length === 0 ? (
          <p className="adm-empty">
            No decisions yet. Mark a project accepted or rejected and its email shows up here.
          </p>
        ) : (
          <div className="adm-scroll">
            <table className="adm-table">
              <thead>
                <tr>
                  <th>Project</th>
                  <th>To</th>
                  <th>Decision</th>
                  <th>Email</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {decided.map((entry) => {
                  const state = stateOf(entry);
                  return (
                    <tr
                      key={entry.id}
                      data-on={selected === entry.id}
                      onClick={() => onOpen(selected === entry.id ? null : entry.id)}
                    >
                      <td>
                        <button type="button" className="adm-rowbtn">
                          {entry.fields.projectName || "Untitled project"}
                        </button>
                        <small>{entry.feedback.trim() ? "Has a note" : "No note"}</small>
                      </td>
                      <td>
                        {entry.fields.name}
                        <small>{entry.fields.email}</small>
                      </td>
                      <td>{cap(entry.status)}</td>
                      <td>
                        <span className="adm-tag" data-tone={TONE[state]}>
                          {LABEL[state]}
                        </span>
                        {state === "sent" && <small>{ago(entry.decisionSent!.at)}</small>}
                        {state === "failed" && <small>{entry.mailError}</small>}
                      </td>
                      <td className="adm-nowrap">
                        {(state === "draft" || state === "approved") && (
                          <button
                            type="button"
                            className="adm-btn"
                            disabled={busy || running || pending.includes(entry.id)}
                            onClick={(event) => {
                              event.stopPropagation();
                              approve(entry.id, state === "draft");
                            }}
                          >
                            {pending.includes(entry.id)
                              ? state === "draft"
                                ? "Approving…"
                                : "Withdrawing…"
                              : state === "draft"
                                ? "Approve"
                                : "Withdraw"}
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <p className="adm-foot">
          {decided.length} decided of {entries.length} registered.
        </p>
      </section>
    </main>
  );
}

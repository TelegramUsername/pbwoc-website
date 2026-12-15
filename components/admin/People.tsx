"use client";

import { useMemo, useState } from "react";
import { BASE_PATH } from "@/content/site";
import type { Flag, Person } from "@/lib/admin-people";
import type { Collection } from "@/lib/monitor";
import { DAY, ago } from "./format";

const FILTERS = [
  { id: "all", label: "All", test: () => true },
  { id: "contributors", label: "Contributors", test: (p: Person) => p.role === "contributor" },
  { id: "maintainers", label: "Maintainers", test: (p: Person) => p.role === "maintainer" },
  {
    id: "look",
    label: "Worth a look",
    test: (p: Person) => !p.flag && !p.blocked && Boolean(p.activity?.signals.length),
  },
  { id: "flagged", label: "Flagged", test: (p: Person) => Boolean(p.flag) },
  { id: "unfinished", label: "Setup unfinished", test: (p: Person) => !p.setupDone },
  { id: "blocked", label: "Blocked", test: (p: Person) => p.blocked },
] as const;

type Change = { flag?: { reason: string } | null; blocked?: boolean };

/** The accounts tab: who has signed up, what they applied to, and flags for maintainers. */
export default function People({
  initial,
  collection,
}: {
  initial: Person[];
  collection: Collection;
}) {
  const [people, setPeople] = useState(initial);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<(typeof FILTERS)[number]["id"]>("all");
  const [selected, setSelected] = useState<string | null>(null);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    const test = FILTERS.find((item) => item.id === filter)!.test;
    return people.filter(
      (p) =>
        test(p) &&
        (!q ||
          [p.name, p.email, p.github, p.country, ...p.domains, ...p.projects]
            .concat(p.applications.map((a) => a.project))
            .some((value) => value?.toLowerCase().includes(q))),
    );
  }, [people, query, filter]);

  const current = people.find((p) => p.uid === selected) ?? null;

  /** Saves a change and returns an error message, or null when it went through. */
  async function change(uid: string, body: Change): Promise<string | null> {
    try {
      const response = await fetch(`${BASE_PATH}/api/admin/people/${encodeURIComponent(uid)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const result = (await response.json().catch(() => ({}))) as {
        error?: string;
        flag?: Flag | null;
      };
      if (!response.ok) return result.error ?? "Could not save. Try again.";
      setPeople((prev) =>
        prev.map((p) =>
          p.uid === uid
            ? {
                ...p,
                ...(result.flag !== undefined ? { flag: result.flag } : {}),
                ...(body.blocked !== undefined ? { blocked: body.blocked } : {}),
              }
            : p,
        ),
      );
      return null;
    } catch {
      return "Could not save. Try again.";
    }
  }

  const count = (id: (typeof FILTERS)[number]["id"]) =>
    people.filter(FILTERS.find((item) => item.id === id)!.test).length;
  const week = people.filter((p) => Date.now() - new Date(p.joinedAt).getTime() < 7 * DAY).length;

  return (
    <>
      <main className="adm-main">
        <section className="adm-stats">
          <div>
            <p>Accounts</p>
            <b>{people.length}</b>
          </div>
          <div>
            <p>Joined in the last 7 days</p>
            <b>{week}</b>
          </div>
          <div>
            <p>Contributors with an application</p>
            <b>{people.filter((p) => p.applications.length).length}</b>
          </div>
          <div>
            <p>Worth a look, flagged</p>
            <b>
              {count("look")}, {count("flagged")}
            </b>
          </div>
        </section>

        <p className={collection && !collection.ok ? "adm-problem" : "adm-dim"}>
          {collection
            ? `Work on the project repositories was last read from GitHub ${ago(collection.at)}. It is read several times a day during the contribution window.`
            : "Work on the project repositories has not been read from GitHub yet. It is read several times a day once the contribution window opens."}
          {collection &&
            !collection.ok &&
            ` That run had problems: ${collection.problems.join(" ")}`}
        </p>

        <section className="adm-card adm-table-card">
          <div className="adm-toolbar">
            <input
              className="adm-input adm-search"
              placeholder="Search by name, email, GitHub or project"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              aria-label="Search people"
            />
            <div className="adm-chips">
              {FILTERS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  data-on={filter === item.id}
                  onClick={() => setFilter(item.id)}
                >
                  {item.label}
                  {item.id !== "all" && <span className="adm-chip-n">{count(item.id)}</span>}
                </button>
              ))}
            </div>
          </div>

          {visible.length === 0 ? (
            <p className="adm-empty">
              {people.length === 0
                ? "Nobody has signed up yet. Accounts show up here at their first sign-in."
                : "Nobody matches. Clear the search or pick another filter."}
            </p>
          ) : (
            <div className="adm-scroll">
              <table className="adm-table">
                <thead>
                  <tr>
                    <th>Person</th>
                    <th>GitHub</th>
                    <th>Taking part as</th>
                    <th>Last seen</th>
                    <th>State</th>
                  </tr>
                </thead>
                <tbody>
                  {visible.map((p) => (
                    <tr
                      key={p.uid}
                      data-on={selected === p.uid}
                      onClick={() => setSelected(selected === p.uid ? null : p.uid)}
                    >
                      <td>
                        <button type="button" className="adm-rowbtn">
                          {p.name}
                        </button>
                        <small>{p.email ?? "No email"}</small>
                      </td>
                      <td>
                        <span className="adm-mono">{p.github ?? "Not connected"}</span>
                        {p.activity && (
                          <small>
                            {p.activity.opened} opened, {p.activity.merged} merged
                          </small>
                        )}
                      </td>
                      <td>
                        {p.role === "maintainer" ? "Maintainer" : "Contributor"}
                        <small>
                          {p.role === "maintainer"
                            ? p.projects.join(", ")
                            : p.applications.length
                              ? p.applications.map((a) => a.project).join(", ")
                              : "No applications"}
                        </small>
                      </td>
                      <td className="adm-nowrap">{ago(p.lastSeenAt)}</td>
                      <td>
                        <State person={p} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <p className="adm-foot">
            {visible.length} of {people.length} shown.
          </p>
        </section>
      </main>

      {current && (
        <PersonDrawer
          key={current.uid}
          person={current}
          onClose={() => setSelected(null)}
          onChange={(body) => change(current.uid, body)}
        />
      )}
    </>
  );
}

function State({ person }: { person: Person }) {
  if (person.blocked)
    return (
      <span className="adm-tag" data-tone="bad">
        Blocked
      </span>
    );
  if (person.flag)
    return (
      <span className="adm-tag" data-tone="warn">
        Flagged
      </span>
    );
  if (person.activity?.signals.length)
    return (
      <span className="adm-tag" data-tone="look">
        Worth a look
      </span>
    );
  if (!person.setupDone) return <span className="adm-tag">Setup unfinished</span>;
  return (
    <span className="adm-tag" data-tone="good">
      Set up
    </span>
  );
}

const file = (id: string) => `${BASE_PATH}/api/files/${id}`;

function PersonDrawer({
  person,
  onClose,
  onChange,
}: {
  person: Person;
  onClose: () => void;
  onChange: (body: Change) => Promise<string | null>;
}) {
  const [reason, setReason] = useState(person.flag?.reason ?? "");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [confirmBlock, setConfirmBlock] = useState(false);

  async function run(body: Change, done: string) {
    setBusy(true);
    setMessage(null);
    const error = await onChange(body);
    setBusy(false);
    setMessage(error ?? done);
    return !error;
  }

  const contributor = person.role === "contributor";

  return (
    <aside className="adm-drawer" aria-label="Person">
      <div className="adm-drawer-head">
        <div className="min-w-0">
          <h2 className="adm-drawer-title">{person.name}</h2>
          <p className="adm-dim mt-1">
            {contributor ? "Contributor" : "Maintainer"}, joined {ago(person.joinedAt)}, last seen{" "}
            {ago(person.lastSeenAt)}
          </p>
        </div>
        <button type="button" className="adm-x" onClick={onClose} aria-label="Close details">
          ✕
        </button>
      </div>

      <div className="adm-drawer-body">
        <dl className="adm-fields">
          <div>
            <dt>Email</dt>
            <dd>
              {person.email ? (
                <a href={`mailto:${person.email}`} className="adm-link">
                  {person.email}
                </a>
              ) : (
                "None"
              )}
              {person.email && !person.emailVerified && " (not confirmed)"}
            </dd>
          </div>
          <div>
            <dt>GitHub</dt>
            <dd>
              {person.github ? (
                <a
                  href={`https://github.com/${person.github}`}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="adm-link"
                >
                  github.com/{person.github}
                </a>
              ) : (
                "Not connected"
              )}
            </dd>
          </div>
          <div>
            <dt>Signs in with</dt>
            <dd>{person.providers.join(", ") || "Unknown"}</dd>
          </div>
          {person.country && (
            <div>
              <dt>Country</dt>
              <dd>{person.country}</dd>
            </div>
          )}
          {person.domains.length > 0 && (
            <div>
              <dt>Preferred work</dt>
              <dd>{person.domains.join(", ")}</dd>
            </div>
          )}
          {person.about && (
            <div>
              <dt>About</dt>
              <dd>{person.about}</dd>
            </div>
          )}
          {person.whyOpenSource && (
            <div>
              <dt>Why open source</dt>
              <dd>{person.whyOpenSource}</dd>
            </div>
          )}
          {(person.linkedin || person.twitter) && (
            <div>
              <dt>Links</dt>
              <dd>
                {[person.linkedin, person.twitter].filter(Boolean).map((link) => (
                  <a
                    key={link}
                    href={link}
                    target="_blank"
                    rel="noreferrer noopener"
                    className="adm-link"
                    style={{ marginRight: "1rem" }}
                  >
                    {link.replace(/^https:\/\/(www\.)?/, "")}
                  </a>
                ))}
              </dd>
            </div>
          )}
          {person.picture && (
            <div>
              <dt>Picture</dt>
              <dd>
                <a
                  href={`${BASE_PATH}/api/pictures/${person.picture}`}
                  target="_blank"
                  rel="noopener"
                  className="adm-link"
                >
                  Open
                </a>
              </dd>
            </div>
          )}
          {person.resume && (
            <div>
              <dt>Résumé</dt>
              <dd>
                <a
                  href={file(person.resume.id)}
                  target="_blank"
                  rel="noopener"
                  className="adm-link"
                >
                  {person.resume.name}
                </a>
              </dd>
            </div>
          )}
          {!contributor && (
            <div>
              <dt>Projects</dt>
              <dd>{person.projects.join(", ") || "None"}</dd>
            </div>
          )}
        </dl>

        {contributor && (
          <div>
            <p className="adm-label">Applications</p>
            {person.applications.length === 0 ? (
              <p className="adm-dim mt-1">Has not applied to a project yet.</p>
            ) : (
              <ul className="adm-apps">
                {person.applications.map((application) => (
                  <li key={application.id}>
                    <b>{application.project}</b>
                    <small>
                      Applied {ago(application.appliedAt)}
                      {application.selected && ", selected by the maintainer"}
                    </small>
                    <span>
                      {application.documents.map((document) =>
                        document.fileId ? (
                          <a
                            key={document.label}
                            href={file(document.fileId)}
                            target="_blank"
                            rel="noopener"
                            className="adm-link"
                          >
                            {document.label}
                          </a>
                        ) : (
                          <i key={document.label}>{document.label}: not uploaded</i>
                        ),
                      )}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        {contributor && (
          <div>
            <p className="adm-label">Work on the project repositories</p>
            {!person.activity ? (
              <p className="adm-dim mt-1">
                {person.github
                  ? "No pull requests or issue requests seen on the projects so far."
                  : "They have not connected a GitHub account, so there is nothing to match."}
              </p>
            ) : (
              <>
                <dl className="adm-counts">
                  {(
                    [
                      ["Opened", person.activity.opened],
                      ["Merged", person.activity.merged],
                      ["Still open", person.activity.open],
                      ["Closed unmerged", person.activity.closedUnmerged],
                      ["Projects", person.activity.projects],
                      ["Issues asked for", person.activity.claims],
                    ] as const
                  ).map(([label, value]) => (
                    <div key={label}>
                      <dt>{label}</dt>
                      <dd>{value}</dd>
                    </div>
                  ))}
                </dl>
                {person.activity.signals.length > 0 && (
                  <div className="adm-signals">
                    <b>Worth a look</b>
                    <ul>
                      {person.activity.signals.map((signal) => (
                        <li key={signal.id + signal.text}>
                          {signal.text}{" "}
                          {signal.links.slice(0, 8).map((link, i) => (
                            <a
                              key={link}
                              href={link}
                              target="_blank"
                              rel="noreferrer noopener"
                              className="adm-link"
                            >
                              {i + 1}
                            </a>
                          ))}
                        </li>
                      ))}
                    </ul>
                    {!person.flag && (
                      <button
                        type="button"
                        className="adm-btn"
                        onClick={() => {
                          setReason(person.activity!.signals.map((s) => s.text).join(" "));
                          setMessage(null);
                        }}
                      >
                        Start the flag reason from these
                      </button>
                    )}
                  </div>
                )}
                <ul className="adm-prs">
                  {person.activity.recent.map((pr) => (
                    <li key={pr.url}>
                      <span
                        className="adm-tag"
                        data-tone={pr.state === "merged" ? "good" : undefined}
                      >
                        {pr.state === "closed"
                          ? "Closed"
                          : pr.state === "merged"
                            ? "Merged"
                            : "Open"}
                      </span>
                      <a
                        href={pr.url}
                        target="_blank"
                        rel="noreferrer noopener"
                        className="adm-link"
                      >
                        {pr.title}
                      </a>
                      <small>
                        {pr.repo}, {ago(pr.at)}
                      </small>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </div>
        )}

        {contributor && (
          <div>
            <label htmlFor="adm-flag" className="adm-label">
              Flag for maintainers
            </label>
            <p className="adm-dim mt-1">
              {person.flag
                ? `Flagged ${ago(person.flag.at)}. Maintainers of every project this person applies to see the reason below, as written.`
                : "Maintainers of every project this person applies to will see the reason, as written. The contributor does not see it."}
            </p>
            <textarea
              id="adm-flag"
              className="adm-input mt-2"
              rows={4}
              maxLength={600}
              placeholder="What you saw, in a sentence or two."
              value={reason}
              onChange={(e) => {
                setReason(e.target.value);
                setMessage(null);
              }}
            />
            <div className="mt-2 flex flex-wrap items-center gap-3">
              <button
                type="button"
                className="adm-btn"
                disabled={
                  busy || reason.trim().length < 10 || reason.trim() === person.flag?.reason
                }
                onClick={() => run({ flag: { reason } }, "Flagged.")}
              >
                {person.flag ? "Update the reason" : "Flag this person"}
              </button>
              {person.flag && (
                <button
                  type="button"
                  className="adm-btn"
                  disabled={busy}
                  onClick={async () => {
                    if (await run({ flag: null }, "Flag cleared.")) setReason("");
                  }}
                >
                  Clear the flag
                </button>
              )}
            </div>
          </div>
        )}

        <div>
          <p className="adm-label">Account</p>
          <p className="adm-dim mt-1">
            {person.blocked
              ? "Blocked. They are signed out everywhere and maintainers no longer see their applications."
              : "Blocking signs them out everywhere and hides their applications from maintainers. It can be undone."}
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-3">
            {person.blocked ? (
              <button
                type="button"
                className="adm-btn"
                disabled={busy}
                onClick={() => run({ blocked: false }, "Unblocked.")}
              >
                Unblock
              </button>
            ) : confirmBlock ? (
              <>
                <button
                  type="button"
                  className="adm-btn adm-btn-danger"
                  disabled={busy}
                  onClick={async () => {
                    await run({ blocked: true }, "Blocked.");
                    setConfirmBlock(false);
                  }}
                >
                  Yes, block {person.name}
                </button>
                <button type="button" className="adm-btn" onClick={() => setConfirmBlock(false)}>
                  Keep the account
                </button>
              </>
            ) : (
              <button type="button" className="adm-btn" onClick={() => setConfirmBlock(true)}>
                Block this account
              </button>
            )}
          </div>
        </div>

        <p className="adm-dim" aria-live="polite">
          {message}
        </p>
      </div>
    </aside>
  );
}

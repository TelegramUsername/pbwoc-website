export type Status = "pass" | "fail" | "manual";
export type Row = { label: string; status: Status; note: string };

/** The six criteria, with what the automatic check looks at for each. */
export const CRITERIA = [
  { label: "People use it", looksAt: "Stars and forks, then we ask you who." },
  { label: "Working deployment or site", looksAt: "A site linked on the repository." },
  { label: "Issues two to three months old", looksAt: "Open issues older than two months." },
  { label: "Outside contributors", looksAt: "How many people have contributed." },
  { label: "Docs", looksAt: "A docs folder at the top level." },
  {
    label: "Contributing guide, conduct, license, privacy",
    looksAt: "The community files GitHub finds.",
  },
];

const LABELS = CRITERIA.map((c) => c.label);

const DAY = 86_400_000;
const API = "https://api.github.com/repos";

export function parseRepo(input: string): string | null {
  const cleaned = input
    .trim()
    .replace(/^https?:\/\//, "")
    .replace(/^(www\.)?github\.com\//, "")
    .replace(/\.git$/, "")
    .replace(/\/+$/, "");
  const match = cleaned.match(/^([\w.-]+)\/([\w.-]+)/);
  return match ? `${match[1]}/${match[2]}` : null;
}

async function getJson(path: string, token?: string) {
  const headers: Record<string, string> = { Accept: "application/vnd.github+json" };
  if (token) headers.Authorization = `Bearer ${token}`;
  const response = await fetch(`${API}/${path}`, { headers, cache: "no-store" });
  if (!response.ok) throw new Error(String(response.status));
  return response.json();
}

export function plural(n: number, word: string) {
  return `${n.toLocaleString("en")} ${word}${n === 1 ? "" : "s"}`;
}

/**
 * Runs the six checks against GitHub's public API. Throws an Error whose message is the
 * HTTP status when GitHub refuses the first request. With a token the allowance is 5,000
 * requests an hour; without one it is 60 per network.
 */
export async function runCheck(repo: string, token?: string): Promise<Row[]> {
  const get = (path: string) => getJson(path, token);
  const info = await get(repo);

  // The rest are independent. One failing should not sink the others.
  const [community, issues, contributors, root] = await Promise.all([
    get(`${repo}/community/profile`).catch(() => null),
    get(`${repo}/issues?state=open&sort=created&direction=asc&per_page=100`).catch(() => null),
    get(`${repo}/contributors?per_page=100`).catch(() => null),
    get(`${repo}/contents`).catch(() => null),
  ]);

  const unknown = (label: string): Row => ({
    label,
    status: "manual",
    note: "Could not check this one. A reviewer will.",
  });
  const rows: Row[] = [];

  rows.push({
    label: LABELS[0],
    status: "manual",
    note: `${plural(info.stargazers_count, "star")}, ${plural(info.forks_count, "fork")}. We will ask who uses it.`,
  });

  if (info.homepage) {
    let host = info.homepage;
    try {
      host = new URL(info.homepage).hostname;
    } catch {}
    rows.push({ label: LABELS[1], status: "pass", note: `Linked: ${host}` });
  } else {
    rows.push({
      label: LABELS[1],
      status: "fail",
      note: "No site linked on the repository.",
    });
  }

  if (Array.isArray(issues)) {
    const real = issues.filter((i: { pull_request?: unknown }) => !i.pull_request);
    const now = Date.now();
    const age = (i: { created_at: string }) => now - new Date(i.created_at).getTime();
    const old = real.filter((i) => age(i) > 60 * DAY).length;
    const fresh = real.filter((i) => age(i) < 14 * DAY).length;
    if (real.length >= 10 && fresh / real.length > 0.5) {
      rows.push({
        label: LABELS[2],
        status: "fail",
        note: `${fresh} of ${real.length} open issues are under two weeks old.`,
      });
    } else if (old < 3) {
      rows.push({
        label: LABELS[2],
        status: "fail",
        note: `Only ${plural(old, "open issue")} older than two months.`,
      });
    } else {
      rows.push({
        label: LABELS[2],
        status: "pass",
        note: `${old}${real.length === 100 ? "+" : ""} open issues older than two months.`,
      });
    }
  } else rows.push(unknown(LABELS[2]));

  if (Array.isArray(contributors)) {
    const n = contributors.length;
    rows.push(
      n >= 3
        ? {
            label: LABELS[3],
            status: "pass",
            note: `${n}${n === 100 ? "+" : ""} contributors.`,
          }
        : { label: LABELS[3], status: "fail", note: `Only ${plural(n, "contributor")} so far.` },
    );
  } else rows.push(unknown(LABELS[3]));

  const names: string[] = Array.isArray(root)
    ? root.map((f: { name: string }) => f.name.toLowerCase())
    : [];
  rows.push(
    names.some((n) => n === "docs" || n === "doc" || n === "documentation")
      ? { label: LABELS[4], status: "pass", note: "Docs folder found." }
      : {
          label: LABELS[4],
          status: "manual",
          note: "No docs folder found. Tell us where they live.",
        },
  );

  if (community?.files) {
    const f = community.files;
    const missing = [
      !f.contributing && "contributing guide",
      !(f.code_of_conduct || f.code_of_conduct_file) && "code of conduct",
      !f.license && "license",
    ].filter(Boolean) as string[];
    const privacy = names.some((n) => n.startsWith("privacy"));
    rows.push(
      missing.length
        ? { label: LABELS[5], status: "fail", note: `Missing: ${missing.join(", ")}.` }
        : {
            label: LABELS[5],
            status: "pass",
            note: privacy
              ? "All four found."
              : "Found all but a privacy policy. Link yours in the form.",
          },
    );
  } else rows.push(unknown(LABELS[5]));

  return rows;
}

// Sample rows for looking at the admin with data in it. Every row is marked `seed: true`.
//   node scripts/seed.mjs         insert
//   node scripts/seed.mjs clear   remove them again
import { MongoClient } from "mongodb";
import { loadEnv } from "./lib.mjs";

const env = loadEnv();
const client = await new MongoClient(env.MONGODB_URI).connect();
const db = client.db(env.MONGODB_DB);
if (process.argv[2] === "clear") {
  for (const c of ["mentor_applications", "sponsor_applications"]) {
    const r = await db.collection(c).deleteMany({ seed: true });
    console.log(c, "removed", r.deletedCount, "left", await db.collection(c).countDocuments());
  }
} else {
  const day = 86400000,
    now = Date.now();
  const projects = [
    ["immich", "immich-app/immich", "accepted", 1],
    ["vestigo", "pointblank-club/vestigo", "shortlisted", 2],
    ["excalidraw", "excalidraw/excalidraw", "accepted", 2],
    ["zed", "zed-industries/zed", "new", 0],
    ["my-todo-app", "someone/my-todo-app", "rejected", 5],
    ["headlamp", "kubernetes-sigs/headlamp", "shortlisted", 6],
    ["nebraska", "flatcar/nebraska", "new", 0],
    ["podman", "containers/podman", "new", 3],
    ["bruno", "usebruno/bruno", "new", 9],
    ["hoppscotch", "hoppscotch/hoppscotch", "rejected", 12],
    ["cal.com", "calcom/cal.com", "accepted", 14],
    ["weekend-hack", "someone/weekend-hack", "rejected", 20],
  ].map(([name, repo, status, ago], i) => ({
    seed: true,
    kind: "mentor",
    status,
    notes: status === "rejected" ? "Sample: issues were all created the week of applying." : "",
    name: `Sample Maintainer ${i + 1}`,
    email: `maintainer${i + 1}@example.com`,
    projectName: name,
    repoUrl: `https://github.com/${repo}`,
    projectUrl: `https://${name.replace(/[^a-z]/g, "")}.example.org`,
    maintainers: `https://github.com/sample-${i + 1}\nhttps://github.com/sample-${i + 20}`,
    description: "Sample row for looking at the admin panel. Not a real registration.",
    expectations: "Sample text: triage the backlog and land a handful of well reviewed features.",
    submittedAt: new Date(now - ago * day - i * 3600000),
  }));
  const sponsors = [
    ["Acme Cloud", "contacted", 1],
    ["Sample Labs", "new", 3],
    ["Example Hosting", "confirmed", 8],
  ].map(([org, status, ago], i) => ({
    seed: true,
    kind: "sponsor",
    status,
    notes: "",
    name: `Sample Person ${i + 1}`,
    organisation: org,
    email: `sponsor${i + 1}@example.org`,
    website: "https://example.org",
    message: "Sample row. Not a real enquiry.",
    submittedAt: new Date(now - ago * day),
  }));
  await db.collection("mentor_applications").insertMany(projects);
  await db.collection("sponsor_applications").insertMany(sponsors);
  console.log("seeded", projects.length, sponsors.length);
}
await client.close();

// Sample accepted projects for a test deployment, so the contributor and maintainer
// dashboards have something in them. Every row is marked `seed: true`.
//   MONGODB_DB=pbwoc_staging node scripts/seed-preview.mjs [maintainer-email]
//   MONGODB_DB=pbwoc_staging node scripts/seed-preview.mjs clear
// It refuses to touch the live database.
import { MongoClient } from "mongodb";
import { loadEnv } from "./lib.mjs";

const env = loadEnv();
if (!env.MONGODB_DB || env.MONGODB_DB === "pbwoc") {
  console.error("Name a staging database: MONGODB_DB=pbwoc_staging node scripts/seed-preview.mjs");
  process.exit(1);
}
const client = await new MongoClient(env.MONGODB_URI).connect();
const registrations = client.db(env.MONGODB_DB).collection("mentor_applications");
const removed = (await registrations.deleteMany({ seed: true })).deletedCount;

if (process.argv[2] !== "clear") {
  // The first two are registered from this address, so signing in with it shows the
  // maintainer's side.
  const mine = process.argv[2] ?? "maintainer@example.com";
  const samples = [
    [
      "Sample: Lantern",
      "example/lantern",
      mine,
      "A self-hosted reading list with full-text search. Around 2,000 people run it.",
      "Importers for other reading apps, and a faster search index.",
    ],
    [
      "Sample: Quill CLI",
      "example/quill",
      mine,
      "A command line tool for writing and publishing static notes.",
      "Better error messages and a plugin system.",
    ],
    [
      "Sample: Tidepool",
      "example/tidepool",
      "someone@example.com",
      "A small job queue backed by SQLite, used inside a few hundred services.",
      "Retries with backoff, and documentation for running it in production.",
    ],
    [
      "Sample: Atlas Maps",
      "example/atlas",
      "someone-else@example.com",
      "Offline map tiles for hiking apps on Android.",
      "Accessibility work and a tile downloader that can resume.",
    ],
  ];
  await registrations.insertMany(
    samples.map(([projectName, repo, email, description, expectations], i) => ({
      kind: "mentor",
      status: "accepted",
      seed: true,
      notes: "",
      agreedToRules: true,
      name: i < 2 ? "Sample Maintainer" : "Another Maintainer",
      email,
      projectName,
      repoUrl: `https://github.com/${repo}`,
      projectUrl: i % 2 ? "" : `https://${repo.split("/")[1]}.example.com`,
      maintainers: `https://github.com/${repo.split("/")[0]}`,
      description,
      expectations,
      submittedAt: new Date(Date.now() - (i + 1) * 86400000),
    })),
  );
  console.log(
    `${env.MONGODB_DB}: replaced ${removed} sample projects with ${samples.length}, two of them registered from ${mine}`,
  );
} else {
  console.log(`${env.MONGODB_DB}: removed ${removed} sample projects`);
}
await client.close();

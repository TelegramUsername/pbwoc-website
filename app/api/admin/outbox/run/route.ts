import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/auth";
import { loadEntries } from "@/lib/admin-data";
import { fromScheduler, runOutbox } from "@/lib/outbox";
import { withinHourlyLimit } from "@/lib/rate-limit";

// A run sends a few emails over SMTP, which can take longer than the default allows.
export const maxDuration = 60;

/**
 * Sends approved decision emails if their time has come. Called by an organiser's open
 * admin tab at the set second, and by the scheduled job as a backup. Before the time it
 * does nothing, whoever calls it.
 */
export async function POST(request: Request) {
  const admin = await isAdmin();
  if (!admin && !fromScheduler(request)) {
    return NextResponse.json({ error: "Not signed in." }, { status: 401 });
  }
  if (admin && !(await withinHourlyLimit(request.headers, "admin-send"))) {
    return NextResponse.json(
      { error: "Too many runs this hour. Try again later." },
      { status: 429 },
    );
  }
  try {
    const result = await runOutbox(admin ? request.headers.get("origin") : null);
    // An organiser's tab gets the rows back, so what it shows is what happened.
    return NextResponse.json(admin ? { ...result, entries: await loadEntries("mentor") } : result);
  } catch (error) {
    console.error("[pbwoc] the outbox run failed", error);
    return NextResponse.json({ error: "The run failed. Nothing more was sent." }, { status: 500 });
  }
}

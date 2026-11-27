import { NextResponse } from "next/server";
import { withinHourlyLimit } from "@/lib/rate-limit";
import { saveSubmission } from "@/lib/submissions";

export async function POST(request: Request) {
  if (!(await withinHourlyLimit(request.headers, "sponsor"))) {
    return NextResponse.json(
      { error: "Too many submissions from this address. Try again in an hour." },
      { status: 429 },
    );
  }

  const body = await request.json().catch(() => null);
  const result = await saveSubmission("sponsor", body);
  if (result.ok) {
    return NextResponse.json({ ok: true });
  }
  return NextResponse.json({ error: result.error }, { status: result.status });
}

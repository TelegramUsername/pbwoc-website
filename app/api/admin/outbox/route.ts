import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/auth";
import { sendTime, setSendTime } from "@/lib/outbox";
import { withinHourlyLimit } from "@/lib/rate-limit";

/** Sets, moves or clears the time at which the approved decision emails go out. */
export async function PUT(request: Request) {
  if (!(await isAdmin())) return NextResponse.json({ error: "Not signed in." }, { status: 401 });
  if (!(await withinHourlyLimit(request.headers, "admin-write"))) {
    return NextResponse.json({ error: "Too many changes. Try again shortly." }, { status: 429 });
  }
  const body = await request.json().catch(() => null);
  if (body?.sendAt === null) {
    await setSendTime(null);
    return NextResponse.json({ sendAt: null });
  }
  const at = typeof body?.sendAt === "string" ? new Date(body.sendAt) : null;
  if (!at || Number.isNaN(at.getTime())) {
    return NextResponse.json({ error: "That is not a time." }, { status: 400 });
  }
  // A time that has passed means "now". A year away is somebody's typing mistake.
  if (at.getTime() > Date.now() + 366 * 86_400_000) {
    return NextResponse.json({ error: "That is more than a year away." }, { status: 400 });
  }
  await setSendTime(at);
  return NextResponse.json({ sendAt: (await sendTime())?.toISOString() ?? null });
}

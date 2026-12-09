import { NextResponse } from "next/server";
import { changePerson } from "@/lib/admin-people";
import { isAdmin } from "@/lib/auth";
import { withinHourlyLimit } from "@/lib/rate-limit";

/** An organiser flags a person for the maintainers, clears the flag, or blocks the account. */
export async function PATCH(request: Request, { params }: { params: Promise<{ uid: string }> }) {
  if (!(await isAdmin())) {
    return NextResponse.json({ error: "Not signed in." }, { status: 401 });
  }
  if (!(await withinHourlyLimit(request.headers, "admin-write"))) {
    return NextResponse.json({ error: "Too many changes. Try again shortly." }, { status: 429 });
  }
  try {
    const result = await changePerson((await params).uid, await request.json().catch(() => null));
    if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status });
    return NextResponse.json(result);
  } catch (err) {
    console.error("[pbwoc] admin could not change a person", err);
    return NextResponse.json({ error: "Could not save." }, { status: 500 });
  }
}

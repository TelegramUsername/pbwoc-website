import { NextResponse, type NextRequest } from "next/server";

export function middleware(request: NextRequest) {
  const headers = new Headers(request.headers);
  // The analytics proxy must not forward our admin session or other site credentials.
  headers.delete("cookie");
  if (!/^Bearer (phc_|phs_|phx_)/.test(headers.get("authorization") || "")) {
    headers.delete("authorization");
  }
  return NextResponse.next({ request: { headers } });
}

export const config = { matcher: "/ingest/:path*" };

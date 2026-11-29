// middleware.ts in WOC app
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

export function middleware(request: NextRequest) {
  const host = request.headers.get("x-forwarded-host") || request.headers.get("host") || "";
  const { pathname } = request.nextUrl;

  const isDirectAccess = host === "woc.pointblank.club" || host === "localhost:3000";

  const response = NextResponse.next();

  if (isDirectAccess) {
    response.headers.set("x-base-path", "");
    return response;
  }

  if (pathname.startsWith("/woc")) {
    const url = request.nextUrl.clone();
    url.pathname = pathname.slice("/woc".length) || "/";
    const rewritten = NextResponse.rewrite(url);
    rewritten.headers.set("x-base-path", "/woc");
    return rewritten;
  }

  response.headers.set("x-base-path", "/woc");
  return response;
}

export const config = {
  matcher: "/((?!_next/static|_next/image|favicon.ico).*)",
};

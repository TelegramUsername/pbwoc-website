"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { ADMIN_COOKIE, newSessionValue, passwordMatches } from "@/lib/auth";
import { withinHourlyLimit } from "@/lib/rate-limit";

type LoginState = { error: string | null };

export async function login(_: LoginState, form: FormData): Promise<LoginState> {
  const candidate = String(form.get("password") ?? "");

  if (!process.env.ADMIN_PASSWORD) {
    return { error: "ADMIN_PASSWORD is not set on the server." };
  }
  // Counted before the password is looked at, so guessing is capped whatever the outcome.
  if (!(await withinHourlyLimit(await headers(), "admin-login"))) {
    return { error: "Too many attempts from this address. Try again in an hour." };
  }
  if (!passwordMatches(candidate)) {
    // Slow down guessing a little.
    await new Promise((r) => setTimeout(r, 700));
    return { error: "That password is not right." };
  }

  (await cookies()).set(ADMIN_COOKIE, newSessionValue()!, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });
  redirect("/admin");
}

export async function logout() {
  (await cookies()).delete(ADMIN_COOKIE);
  redirect("/admin/login");
}

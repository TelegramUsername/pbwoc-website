import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";

export const ADMIN_COOKIE = "pbwoc_admin";

function sessionToken(): string | null {
  const password = process.env.ADMIN_PASSWORD;
  if (!password) return null;
  // Derived from the password, so rotating it signs everyone out.
  return createHmac("sha256", password).update("pbwoc-admin-session-v1").digest("hex");
}

function same(a: string, b: string): boolean {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

export function passwordMatches(candidate: string): boolean {
  const password = process.env.ADMIN_PASSWORD;
  return Boolean(password) && same(candidate, password!);
}

export function newSessionValue(): string | null {
  return sessionToken();
}

export async function isAdmin(): Promise<boolean> {
  const token = sessionToken();
  const value = (await cookies()).get(ADMIN_COOKIE)?.value;
  return Boolean(token && value && same(value, token));
}

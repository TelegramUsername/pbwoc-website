"use client";

import { useSyncExternalStore } from "react";
import Link from "@/components/Link";

// The cookie the server sets beside the session. It says only that someone is signed in,
// which is all the header needs, and reading it keeps every page static.
const signedIn = () => document.cookie.split("; ").includes("pbwoc_signed_in=1");
const never = () => () => {};

/** "Sign in" for visitors, "Dashboard" for people who are signed in. */
export default function AccountLink({
  className,
  onClick,
}: {
  className?: string;
  onClick?: () => void;
}) {
  const inside = useSyncExternalStore(never, signedIn, () => false);
  return (
    <Link href={inside ? "/dashboard" : "/signin"} className={className} onClick={onClick}>
      {inside ? "Dashboard" : "Sign in"}
    </Link>
  );
}

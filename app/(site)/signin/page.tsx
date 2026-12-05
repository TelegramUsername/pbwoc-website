import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import SignIn from "@/components/account/SignIn";
import { safeNext } from "@/lib/account/session";
import { currentUser, profileDone } from "@/lib/account/users";

export const metadata: Metadata = {
  title: "Sign in",
  robots: { index: false, follow: false },
};

export default async function SignInPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const next = safeNext((await searchParams).next);
  const user = await currentUser();
  if (user) redirect(profileDone(user) ? next : `/welcome?next=${encodeURIComponent(next)}`);

  return (
    <div className="wrap auth-page">
      {/* Reads the mode from the address, which needs a boundary while the page streams. */}
      <Suspense>
        <SignIn next={next} />
      </Suspense>
    </div>
  );
}

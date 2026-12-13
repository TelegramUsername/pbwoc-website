import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import SignIn from "@/components/account/SignIn";
import { emailFromInvite } from "@/lib/account/invite";
import { safeNext } from "@/lib/account/session";
import { currentUser, profileDone } from "@/lib/account/users";

export const metadata: Metadata = {
  title: "Sign in",
  robots: { index: false, follow: false },
};

export default async function SignInPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; invite?: string }>;
}) {
  const params = await searchParams;
  // A maintainer's personal link. If it checks out, they are taken to their projects.
  const invitedEmail = params.invite ? await emailFromInvite(params.invite) : null;
  const invite =
    invitedEmail && params.invite ? { token: params.invite, email: invitedEmail } : null;
  const next = safeNext(params.next, invite ? "/dashboard/maintain" : "/dashboard");
  const user = await currentUser();
  // Someone already signed in goes straight on, unless they opened a maintainer's link and
  // are not yet that maintainer: signed in to another account, or with that address still
  // unconfirmed. They are shown the form, and signing in through the link switches them over.
  const mustUseLink =
    invite && (user?.email?.toLowerCase() !== invite.email || !user?.emailVerified);
  if (user && !mustUseLink) {
    redirect(profileDone(user) ? next : `/welcome?next=${encodeURIComponent(next)}`);
  }

  return (
    <div className="wrap auth-page">
      {/* Reads the mode from the address, which needs a boundary while the page streams. */}
      <Suspense>
        <SignIn
          next={next}
          invite={invite}
          expired={Boolean(params.invite && !invite)}
          signedInAs={user?.email ?? null}
        />
      </Suspense>
    </div>
  );
}

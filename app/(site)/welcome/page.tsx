import type { Metadata } from "next";
import { redirect } from "next/navigation";
import ProfileSetup from "@/components/account/ProfileSetup";
import SignOutButton from "@/components/account/SignOutButton";
import WrongLink from "@/components/account/WrongLink";
import { safeNext } from "@/lib/account/session";
import { answersOf, kindOf, profileDone, requireUser } from "@/lib/account/users";

export const metadata: Metadata = {
  title: "Set up your profile",
  robots: { index: false, follow: false },
};

export default async function WelcomePage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const next = safeNext((await searchParams).next);
  const user = await requireUser("/welcome");
  if (profileDone(user)) redirect(next);
  const kind = kindOf(user);

  return (
    <>
      <div className="on-ink dash-hero profile-hero">
        <div className="wrap">
          <p className="page-label">{kind === "maintainer" ? "Maintainer" : "Contributor"}</p>
          <h1>Set up your profile</h1>
          <p className="profile-hero-lead">
            {kind === "maintainer"
              ? "A minute, once. Then you can see who applies to your project."
              : "A few minutes, once. It is what maintainers read when you apply to their project, and you can change it later."}
          </p>
          {/* The only way out before the profile is done: for the wrong account, or a stuck step. */}
          <p className="profile-hero-who">
            Signed in as {user.email ?? user.name}. <SignOutButton quiet />
          </p>
        </div>
      </div>
      <div className="wrap dash">
        <WrongLink user={user} />
        <ProfileSetup
          mode="setup"
          kind={kind}
          answers={answersOf(user)}
          github={user.github?.login ?? null}
          // Only what the upload control needs crosses to the browser.
          resume={
            user.resume
              ? { id: user.resume.id, name: user.resume.name, size: user.resume.size }
              : null
          }
          picture={
            user.picture
              ? { id: user.picture.id, name: user.picture.name, size: user.picture.size }
              : null
          }
          next={next}
        />
      </div>
    </>
  );
}

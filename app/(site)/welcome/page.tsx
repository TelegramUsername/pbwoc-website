import type { Metadata } from "next";
import { redirect } from "next/navigation";
import ProfileForm from "@/components/account/ProfileForm";
import { safeNext } from "@/lib/account/session";
import { profileDone, requireUser } from "@/lib/account/users";

export const metadata: Metadata = {
  title: "Your profile",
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

  return (
    <>
      <div className="on-ink page-hero">
        <div className="wrap">
          <p className="page-label">One step left</p>
          <h1 className="display-xl page-title">Your profile</h1>
          <p className="lede mt-6 max-w-[52ch] text-mist-2">
            You only fill this in once. It is what maintainers see when you apply to their project.
          </p>
        </div>
      </div>
      <div className="wrap py-14 sm:py-20">
        <div className="col-narrow">
          <ProfileForm
            name={user.name}
            country={user.country}
            github={user.github?.login ?? null}
            next={next}
          />
        </div>
      </div>
    </>
  );
}

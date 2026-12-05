import type { Metadata } from "next";
import { redirect } from "next/navigation";
import SignOutButton from "@/components/account/SignOutButton";
import Link from "@/components/Link";
import { dayOf } from "@/content/timeline";
import { maintainedProjects, profileDone, requireUser } from "@/lib/account/users";

export const metadata: Metadata = {
  title: "Dashboard",
  robots: { index: false, follow: false },
};

export default async function DashboardPage() {
  const user = await requireUser("/dashboard");
  if (!profileDone(user)) redirect("/welcome");

  const maintainer = user.roles.includes("maintainer");
  const projects = maintainer ? await maintainedProjects(user) : [];
  const firstName = user.name.split(" ")[0];

  return (
    <>
      <div className="on-ink page-hero">
        <div className="wrap">
          <p className="page-label">{maintainer ? "Maintainer" : "Contributor"}</p>
          <h1 className="display-xl page-title">Hello, {firstName}.</h1>
        </div>
      </div>

      <div className="wrap py-14 sm:py-20">
        <div className="account">
          <section>
            <h2>What happens next</h2>
            {maintainer ? (
              <>
                <p>
                  Your {projects.length === 1 ? "project is" : "projects are"} in:{" "}
                  <b>{projects.join(", ")}</b>.
                </p>
                <p>
                  Selected projects are announced on {dayOf("announced")}, and contributors start
                  working on them the same day. From 1 January you will choose who you mentor here.
                </p>
              </>
            ) : (
              <>
                <p>
                  Selected projects are announced on {dayOf("announced")}. From that day you can
                  look through them here and tell a maintainer why you want to work on their
                  project.
                </p>
                <p>
                  Until then, read <Link href="/contributors">how contributors get in</Link> and the{" "}
                  <Link href="/rules">rules</Link>.
                </p>
              </>
            )}
          </section>

          <section>
            <h2>Your account</h2>
            <dl>
              <div>
                <dt>Name</dt>
                <dd>{user.name}</dd>
              </div>
              <div>
                <dt>Email</dt>
                <dd>
                  {user.email ?? "Not shared by your sign-in"}
                  {user.email && !user.emailVerified && (
                    <small>
                      Not confirmed yet. Use the link we emailed you, then sign in again.
                    </small>
                  )}
                </dd>
              </div>
              <div>
                <dt>GitHub</dt>
                <dd>
                  <a
                    href={`https://github.com/${user.github?.login}`}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    {user.github?.login}
                  </a>
                </dd>
              </div>
              <div>
                <dt>Country</dt>
                <dd>{user.country}</dd>
              </div>
            </dl>
            <SignOutButton />
          </section>
        </div>
      </div>
    </>
  );
}

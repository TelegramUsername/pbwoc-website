import type { Metadata } from "next";
import Link from "@/components/Link";
import PageShell from "@/components/PageShell";
import { ContributorPortrait, MaintainerPortrait } from "@/components/pixel/Portraits";

export const metadata: Metadata = {
  title: "Register",
  description: "Take part in Point Blank Winter of Code as a maintainer or as a contributor.",
};

export default function RegisterPage() {
  return (
    <PageShell
      title="Register"
      lede="Two ways to take part. Pick the one that is you."
      prose={false}
      wide
    >
      <div className="roles">
        <Link href="/apply" className="role">
          <MaintainerPortrait />
          <div className="role-body">
            <h2>Maintainer</h2>
            <p>
              You run an open source project that people use. Register it, and if it clears the bar,
              contributors spend the winter working on it with you.
            </p>
            <span className="btn btn-solid">Register a project</span>
          </div>
        </Link>

        <div className="role role-later">
          <ContributorPortrait />
          <div className="role-body">
            <h2>
              Contributor <span className="role-badge">Coming soon</span>
            </h2>
            <p>
              You want to spend the winter working on a real project with the people who maintain
              it. Applications open once the project list is published.
            </p>
            <Link href="/contribute" className="role-link">
              Tell me when it opens
            </Link>
          </div>
        </div>
      </div>
    </PageShell>
  );
}

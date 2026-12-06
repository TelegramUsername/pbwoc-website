import Link from "@/components/Link";
import PageShell from "@/components/PageShell";
import { ContributorPortrait, MaintainerPortrait } from "@/components/pixel/Portraits";
import { pageMeta } from "@/lib/seo";

export const metadata = pageMeta("/register");

export default function RegisterPage() {
  return (
    <PageShell
      path="/register"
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

        <Link href="/signup" className="role">
          <ContributorPortrait />
          <div className="role-body">
            <h2>Contributor</h2>
            <p>
              You want to work on a real open source project with the people who maintain it. Create
              your account now. Selected projects are announced on 14 December, and you apply to
              them from your dashboard.
            </p>
            <span className="btn btn-solid">Create an account</span>
          </div>
        </Link>
      </div>
    </PageShell>
  );
}

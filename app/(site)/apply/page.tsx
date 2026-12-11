import ApplyForm from "@/components/ApplyForm";
import Link from "@/components/Link";
import PageShell from "@/components/PageShell";
import { dayOf } from "@/content/timeline";
import { registrationOpen } from "@/lib/program";
import { pageMeta } from "@/lib/seo";

export const metadata = pageMeta("/apply");

// Rendered on every visit, so the form is gone the second registration closes and not up
// to an hour later.
export const dynamic = "force-dynamic";

export default function ApplyPage() {
  if (!registrationOpen()) {
    return (
      <PageShell
        path="/apply"
        title="Registration has closed"
        lede={`Maintainer registration for this edition closed on ${dayOf("closes")}. Every project that registered gets a reply from a person.`}
      >
        <section>
          <h2>If you registered a project</h2>
          <p>
            We write to every maintainer, accepted or not. An acceptance email carries your personal
            sign-in link. If you have already used it, <Link href="/signin">sign in</Link> to see
            who applies to your project.
          </p>
        </section>
        <section>
          <h2>If you missed it</h2>
          <p>
            We would still like to hear about your project for a later edition.{" "}
            <Link href="/contact">Write to us</Link>.
          </p>
        </section>
      </PageShell>
    );
  }

  return (
    <PageShell
      path="/apply"
      title="Register a project"
      lede="A person reads every one of these and replies to it. Projects are checked against the bar we published, and Point Blank repositories go through this same form."
      prose={false}
    >
      <p className="form-intro">
        Not sure your project is ready? Read <Link href="/rules">what it has to clear</Link>.
      </p>
      <ApplyForm />
    </PageShell>
  );
}

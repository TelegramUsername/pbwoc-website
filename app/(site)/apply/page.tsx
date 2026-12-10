import Link from "@/components/Link";
import PageShell from "@/components/PageShell";
import { dayOf } from "@/content/timeline";
import { pageMeta } from "@/lib/seo";

export const metadata = pageMeta("/apply");

export default function ApplyPage() {
  return (
    <PageShell
      path="/apply"
      title="Registration has closed"
      lede={`Maintainer registration for this edition closed on ${dayOf("closes")}. Every project that registered gets a reply from a person.`}
    >
      <section>
        <h2>If you registered a project</h2>
        <p>
          We write to every maintainer, accepted or not, at the email address you registered with.
          An acceptance carries your personal sign-in link. If you have already used it,{" "}
          <Link href="/signin">sign in</Link> to set up your project. The selected projects are
          announced on {dayOf("announced")}.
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

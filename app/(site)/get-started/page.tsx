import type { Metadata } from "next";
import Link from "@/components/Link";
import PageShell from "@/components/PageShell";

export const metadata: Metadata = { title: "Get started" };

export default function GetStartedPage() {
  return (
    <PageShell title="Get started" lede="What to do next depends on who you are.">
      <section>
        <h2>You maintain a project</h2>
        <p>
          Read <Link href="/rules">the bar</Link>, check your project against it honestly, then{" "}
          <Link href="/apply">register</Link>. Registration is open now. There is no account to
          create: if your project is selected, we send you credentials.
        </p>
      </section>
      <section>
        <h2>You want to contribute</h2>
        <p>
          Applications are not open yet. They open once the project list is published, and the list
          is published once. <Link href="/contribute">Leave your email</Link> and we will tell you
          the day it is out.
        </p>
      </section>
      <section>
        <h2>You want to support the program</h2>
        <p>
          Contributions go to prizes and gifts for participants.{" "}
          <Link href="/sponsor">Get featured</Link>.
        </p>
      </section>
    </PageShell>
  );
}

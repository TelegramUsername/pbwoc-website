import type { Metadata } from "next";
import Link from "@/components/Link";
import PageShell from "@/components/PageShell";
import Timeline from "@/components/Timeline";

export const metadata: Metadata = { title: "How it works" };

export default function HowItWorksPage() {
  return (
    <PageShell
      title="How it works"
      lede="Two phases. Projects first, contributors second. Nothing about contributors is decided until the projects are worth contributing to."
      banner={<Timeline />}
    >
      <section>
        <h2>Phase one: maintainers and projects</h2>
        <ul>
          <li>
            You <Link href="/apply">register your project</Link>: the repository, the maintainers,
            and what you want out of the winter.
          </li>
          <li>
            A person checks it against <Link href="/rules">the bar</Link>.
          </li>
          <li>
            You hear back either way. If we turn the project down, you get written feedback about
            that project.
          </li>
          <li>
            Accepted projects are published together, once, as the final list. Maintainers of
            accepted projects get their credentials from us directly.
          </li>
        </ul>
      </section>
      <section>
        <h2>Phase two: contributors</h2>
        <p>
          Contributor applications open after the list is final, so you can read every project
          before choosing one. The process follows the Google Summer of Code model for the most
          part.
        </p>
        <p className="note">
          The application format and the contributor rules are being finalised and will be published
          here before applications open.
        </p>
      </section>
      <section>
        <h2>At the end</h2>
        <p>
          No ranking of people or projects. We publish four totals for the program: pull requests
          merged, commits, contributors and mentors.
        </p>
      </section>
    </PageShell>
  );
}

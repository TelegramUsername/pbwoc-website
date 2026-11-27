import type { Metadata } from "next";
import Link from "@/components/Link";
import PageShell from "@/components/PageShell";

export const metadata: Metadata = { title: "Rules" };

export default function RulesPage() {
  return (
    <PageShell
      title="Rules"
      lede="The bar a project has to clear is settled and published here. The rules for contributors and the code of conduct are being written."
    >
      <section>
        <h2>The bar for projects</h2>
        <ul>
          <li>The project has real users, and you can show us who they are.</li>
          <li>
            It has an active website or at least a working deployment that shows what it is. A
            README alone is not enough.
          </li>
          <li>
            It has open issues for contributors to work on, and those issues are at least two to
            three months old.
          </li>
          <li>It has contributors from outside your own circle.</li>
          <li>
            If the project is large enough to need them, it has maintained docs for using it and
            building it.
          </li>
          <li>It has a CONTRIBUTING.md, a code of conduct, a license and a privacy policy.</li>
        </ul>
      </section>
      <section>
        <h2>What gets a project rejected in review</h2>
        <ul>
          <li>Issues created in bulk around the time of applying.</li>
          <li>A repository with no sign that anyone uses it.</li>
        </ul>
        <p>
          These rules apply to Point Blank projects in the same way. Every rejected project gets
          written feedback. <Link href="/apply">Register a project</Link>.
        </p>
      </section>
      <section>
        <h2>Rules for contributors, and the code of conduct</h2>
        <p className="note">
          Not published yet. Both will be on this page before contributor applications open.
        </p>
      </section>
    </PageShell>
  );
}

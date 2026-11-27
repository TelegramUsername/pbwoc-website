import type { Metadata } from "next";
import Link from "@/components/Link";
import PageShell from "@/components/PageShell";

export const metadata: Metadata = { title: "About" };

export default function AboutPage() {
  return (
    <PageShell
      title="About PBWoC"
      lede="Point Blank Winter of Code is a winter open source program that picks its projects carefully and its numbers honestly."
    >
      <section>
        <h2>What it is</h2>
        <p>
          Maintainers bring real projects. Contributors spend the winter working on them with those
          maintainers. This is the first edition and we are running it as a pilot, so it is
          deliberately small.
        </p>
      </section>
      <section>
        <h2>What makes it different</h2>
        <ul>
          <li>Projects are checked by a person against a bar we publish first.</li>
          <li>The project list comes out once and does not change.</li>
          <li>There is no leaderboard and there are no points.</li>
          <li>
            At the end we publish four totals for the whole program: pull requests merged, commits,
            contributors and mentors.
          </li>
          <li>Every project we turn down gets written feedback.</li>
        </ul>
      </section>
      <section>
        <h2>Who runs it</h2>
        <p>
          Point Blank is a student-run open source community at DSCE in Bangalore. Our members
          contribute upstream, maintain projects of their own, and have been through most of the
          programs this one is a reaction to.
        </p>
      </section>
      <section>
        <h2>Where it stands</h2>
        <p>
          Maintainer registration is open. Contributor applications open after the project list is
          final. <Link href="/apply">Register a project</Link> or read{" "}
          <Link href="/how-it-works">how it works</Link>.
        </p>
      </section>
    </PageShell>
  );
}

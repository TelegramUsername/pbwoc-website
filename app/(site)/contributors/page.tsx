import type { Metadata } from "next";
import Link from "@/components/Link";
import PageShell from "@/components/PageShell";

export const metadata: Metadata = {
  title: "For contributors",
  description:
    "Who can take part in Point Blank Winter of Code as a contributor, how to get in, and what you get.",
};

export default function ContributorsPage() {
  return (
    <PageShell
      label="For contributors"
      title="We would rather see one good contribution than ten rushed pull requests."
      sentence
    >
      <section>
        <h2>Who can apply</h2>
        <p>
          Anyone, from anywhere in the world. You must be at least 18 years old by 10th January to
          be selected.
        </p>
        <p>
          PBWoC is for people who want to work on real open source projects, learn from the people
          maintaining them and hopefully become long-term contributors.
        </p>
        <p>
          You don&apos;t need to compete with anyone here. There is no leaderboard, and opening more
          pull requests will not improve your chances.
        </p>
        <p>
          We care about the work you do, how well you understand the project and whether you
          genuinely want to be part of it.
        </p>
      </section>

      <section>
        <h2>How to get in</h2>
        <ol>
          <li>
            <b>Explore the projects from 16 December:</b> Take your time, look around and pick one
            or two projects that you actually find interesting. Don&apos;t just pick something
            because you think it will be easy.
          </li>
          <li>
            <b>Read the contributing guide:</b> Before jumping into an issue, understand how the
            project works. Go through the documentation and spend some time reading the code.
          </li>
          <li>
            <b>Start contributing between 16 and 31 December:</b> You can work on code,
            documentation, tests, reviews or design. We care more about the quality of your
            contribution than the number of pull requests you open.
          </li>
          <li>
            <b>Write a short note to the maintainer:</b> Tell them why you want to work on their
            project and what interests you about it. A few honest lines are enough. It doesn&apos;t
            have to be a formal proposal. And please, write it yourself rather than asking AI to do
            it for you.
          </li>
          <li>
            <b>Wait for the maintainer&apos;s decision:</b> Maintainers will select their
            contributors by 7 January. We will announce the selected contributors on 10th January,
            and the coding period will continue until 10th February.
          </li>
        </ol>
      </section>

      <section>
        <h2>What you get</h2>
        <ul>
          <li>
            Work closely with a maintainer who will guide you, help you set goals and review your
            contributions.
          </li>
          <li>Get honest written feedback from someone who has actually worked with you.</li>
          <li>
            Receive a certificate that mentions what you worked on and shipped, signed by your
            maintainer.
          </li>
          <li>Get PBWoC merchandise and goodies if your maintainer nominates you.</li>
          <li>
            Build experience that you can actually talk about when applying for GSoC, internships or
            jobs.
          </li>
        </ul>
      </section>

      <section>
        <h2>What if you don&apos;t get selected?</h2>
        <p>Don&apos;t let that stop you.</p>
        <p>
          The projects will remain open source even after 31 December. You can still contribute,
          learn and become part of the community.
        </p>
        <p>
          Maintainers notice people who keep showing up and genuinely care about their projects.
          Getting selected for PBWoC isn&apos;t the only way to become part of open source.
        </p>
      </section>

      <section className="page-cta">
        <Link href="/contribute" className="btn btn-solid btn-lg">
          Register as a contributor
        </Link>
      </section>
    </PageShell>
  );
}

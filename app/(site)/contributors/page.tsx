import Link from "@/components/Link";
import PageShell from "@/components/PageShell";
import ProposalGuide from "@/components/ProposalGuide";
import { projectsVisible } from "@/lib/program";
import { pageMeta } from "@/lib/seo";

export const metadata = pageMeta("/contributors");

// The call to action changes the day the projects are announced, so the page is rebuilt every minute.
export const revalidate = 60;

export default function ContributorsPage() {
  return (
    <PageShell
      path="/contributors"
      label="For contributors"
      title="We would rather see one good contribution than ten rushed pull requests."
      sentence
    >
      <section>
        <h2>Who can apply</h2>
        <p>
          Anyone, from anywhere in the world. You must be at least 18 years old by 9th January to be
          selected.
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
            <b>Explore the projects from 14 December:</b> Take your time, look around and pick one
            or two projects that you actually find interesting. Don&apos;t just pick something
            because you think it will be easy.
            <Link href="/projects" className="btn btn-line step-link">
              See the projects
            </Link>
          </li>
          <li>
            <b>Read the contributing guide:</b> Before jumping into an issue, understand how the
            project works. Go through the documentation and spend some time reading the code.
          </li>
          <li>
            <b>Start contributing:</b> You can work on code, documentation, tests, reviews or
            design. We care more about the quality of your contribution than the number of pull
            requests you open. Maintainers will look at what you have done by 31 December.
          </li>
          <li>
            <b>Apply and write your proposal:</b> Sign in, apply to up to three projects from your
            dashboard, and upload a short proposal for each by 31 December. Tell the maintainer why
            you want to work on their project and what you would do. There is more on this below.
          </li>
          <li>
            <b>Wait for the maintainer&apos;s decision:</b> Maintainers will select their
            contributors by 7 January. We will announce the selected contributors on 9th January,
            and the coding period will continue until 10th February.
          </li>
        </ol>
      </section>

      <section id="proposal">
        <h2>Your proposal</h2>
        <ProposalGuide />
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
        {projectsVisible() ? (
          <Link href="/signup" className="btn btn-solid btn-lg">
            Create your account
          </Link>
        ) : (
          <Link href="/contribute" className="btn btn-solid btn-lg">
            Tell me when it opens
          </Link>
        )}
      </section>
    </PageShell>
  );
}

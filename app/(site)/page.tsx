import JsonLd from "@/components/JsonLd";
import Link from "@/components/Link";
import WinterDay from "@/components/pixel/WinterDay";
import Reveal from "@/components/Reveal";
import Timeline from "@/components/Timeline";
import Words from "@/components/Words";
import ProjectLogo from "@/components/account/ProjectLogo";
import { SO_FAR } from "@/content/home";
import { REGISTRATION_CLOSES } from "@/content/timeline";
import { mongoConfigured } from "@/lib/mongo";
import { projectsVisible, registrationOpen } from "@/lib/program";
import { listProjects, type Project } from "@/lib/projects";
import { pageMeta } from "@/lib/seo";
import { programGraph } from "@/lib/structured-data";

export const metadata = pageMeta("/");

const v = (i: number) => ({ "--i": i }) as React.CSSProperties;

// The hero line, the projects and the closing call change with the program's dates, so the
// page is rebuilt every minute and not once.
export const revalidate = 60;

/** How many projects the home page shows before sending people to the full list. */
const SHOWN = 12;

/** The projects, once they are announced. The page still renders if the database is away. */
async function announced(): Promise<Project[]> {
  if (!projectsVisible() || !mongoConfigured()) return [];
  try {
    return await listProjects();
  } catch (error) {
    console.error("[pbwoc] the home page could not read the projects", error);
    return [];
  }
}

export default async function Home() {
  const counted = SO_FAR.projects !== null;
  const open = registrationOpen();
  const projects = await announced();

  return (
    <>
      <JsonLd data={programGraph()} />
      <section className="wrap hero-fit">
        <div className="grid gap-12 lg:grid-cols-[1fr_minmax(0,30rem)] lg:items-center lg:gap-16">
          <div>
            <p className="meta hero-in" style={v(0)}>
              Point Blank Winter of Code 2026
            </p>
            <h1 className="hero-title mt-3">
              <Words text="A winter of code where maintainers matter as much as contributors." />
            </h1>
            <p className="lede hero-in mt-6 text-ink-soft" style={v(12)}>
              We are bringing together a small number of open source projects, their maintainers and
              people who genuinely want to work on them.
            </p>
            <p className="lede hero-in mt-4 text-ink-soft" style={v(13)}>
              No leaderboards. No points for opening pull requests. Just good projects, people who
              care about them, and a chance to do some meaningful work together.
            </p>
            <div className="hero-in mt-7 flex flex-wrap gap-3" style={v(14)}>
              {(registrationOpen() || projectsVisible()) && (
                <Link href="/register" className="btn btn-solid btn-lg">
                  Register
                </Link>
              )}
              <a href="#why" className="btn btn-line btn-lg">
                Why PBWoC
              </a>
            </div>
            <p className="meta hero-in mt-5" style={v(15)}>
              {open
                ? `Maintainer registration is open until ${REGISTRATION_CLOSES}.`
                : projectsVisible()
                  ? "The projects are out. The contribution window runs until 31 December."
                  : "Maintainer registration has closed. The selected projects are announced on 14 December."}
            </p>
          </div>
          <div className="hero-in min-w-0" style={v(6)}>
            <WinterDay />
          </div>
        </div>
      </section>

      <section id="timeline" className="on-ink">
        <Reveal className="wrap py-20 sm:py-24">
          <h2 className="section-title r-wipe">How the winter runs</h2>
          <div className="r-rise mt-10" style={v(1)}>
            <Timeline />
          </div>
        </Reveal>
      </section>

      {projects.length > 0 && (
        <Reveal as="section" id="projects" className="wrap pt-20 sm:pt-24">
          <h2 className="section-title r-wipe">The projects</h2>
          <p className="lede r-rise mt-4 max-w-[52ch]" style={v(1)}>
            {projects.length} open source {projects.length === 1 ? "project is" : "projects are"}{" "}
            taking part this winter. A person read every registration before any of them was listed.
          </p>
          <ul className="home-projects r-rise mt-9" style={v(2)}>
            {projects.slice(0, SHOWN).map((project) => (
              <li key={project.id}>
                <Link href={`/projects#${project.id}`}>
                  <ProjectLogo name={project.name} src={project.logo} />
                  <span>
                    <b>{project.name}</b>
                    <small>{project.description}</small>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
          <div className="r-rise mt-8" style={v(3)}>
            <Link href="/projects" className="btn btn-solid btn-lg">
              {projects.length > SHOWN
                ? `See all ${projects.length} projects`
                : "Read about each one"}
            </Link>
          </div>
        </Reveal>
      )}

      {counted && (
        <Reveal as="section" className="wrap pt-20 sm:pt-24">
          <h2 className="section-title r-wipe">So far</h2>
          <div className="so-far r-rise" style={v(1)}>
            <p>
              <b>{SO_FAR.projects}</b> projects submitted
            </p>
          </div>
          <p className="meta mt-6">We update this number manually every day.</p>
        </Reveal>
      )}

      <Reveal as="section" id="why" className="wrap py-20 sm:py-24">
        <h2 className="section-title r-wipe">Why another winter of code?</h2>
        <div className="story r-rise" style={v(1)}>
          <p className="story-lead">Honestly, because we think something has been missing.</p>
          <p>
            Kharagpur Winter of Code and Hacktoberfest were the reason many of us got started with
            open source. Some of us joined as contributors, while others got the chance to mentor
            people. We have a lot of respect for what these programs did for the community.
          </p>
          <p>
            But over time, things started changing. What was supposed to be about learning and
            contributing slowly became a race to open more pull requests and collect more points.
          </p>
          <p>
            In some open source programs, contributors are ranked on a leaderboard, with points
            attached to issue labels. This often means issues get flooded with &quot;/assign
            me&quot; comments, labels get inflated, and maintainers end up reviewing pull requests
            that nobody has properly looked at. Some organisers have even had to speak up about
            leaderboard spam.
          </p>
          <p>
            Other programs have their own problems, with projects sometimes being accepted with
            little more than a README and a couple of open issues. The focus often ends up being on
            how many commits and pull requests someone made.
          </p>
          <p>
            And somewhere in all this, we started forgetting the people who keep these projects
            alive: the maintainers.
          </p>
          <p>
            They spend their time building software, helping contributors and reviewing code. They
            shouldn&apos;t have to spend even more time dealing with contributions that were made
            just to collect points.
          </p>
          <p>That&apos;s why we wanted to try something different with PBWoC.</p>
          <p>
            Every project will be reviewed by a real person before it gets listed. There will be no
            leaderboard or points. Maintainers will choose the people they want to work with, and
            they will decide who made the biggest difference at the end.
          </p>
          <p>
            We want people to leave with something more valuable than a certificate: experience,
            good feedback and hopefully a project they will continue contributing to.
          </p>
        </div>
      </Reveal>

      <Reveal as="section" id="about" className="wrap pb-20 sm:pb-24">
        <h2 className="section-title r-wipe">Who is behind this?</h2>
        <div className="story r-rise" style={v(1)}>
          <p>
            PBWoC is organised by Point Blank, a student open source community based in Bangalore.
          </p>
          <p>
            78 of our members have had 1,800+ pull requests merged across 200+ open source
            organisations, including LLVM, the Linux kernel, Rust, Swift, GitLab, Mifos and CRIU.
            You can see every one of them at{" "}
            <a href="https://pointblank.club/oss" target="_blank" rel="noreferrer noopener">
              pointblank.club/oss
            </a>
            .
          </p>
          <p>
            35+ of our members have been selected for Google Summer of Code, 10+ for LFX Mentorship,
            and 10+ have been Google Summer of Code mentors. This year we were named Student
            Community of the Year at the{" "}
            <a
              href="https://fossunited.org/indiafoss/awards"
              target="_blank"
              rel="noreferrer noopener"
            >
              FOSS United IndiaFOSS 2026 awards
            </a>
            .
          </p>
          <p>
            Most of us started our open source journeys through programs like these. Some of us have
            also been on the other side, mentoring contributors and maintaining projects.
          </p>
          <p>
            We have seen how exciting these programs can be, but we have also seen what happens when
            the focus shifts away from actual contributions. Maintainers get overwhelmed,
            contributors chase numbers, and the whole experience loses its meaning.
          </p>
          <p>
            We wanted to build something that gets back to what made us interested in open source in
            the first place.
          </p>
          <p>
            PBWoC is open to projects and contributors from anywhere in the world. We are keeping it
            small because we would rather do this well than try to bring in everyone.
          </p>
        </div>
      </Reveal>

      <section className="on-ink">
        <Reveal className="wrap py-24 sm:py-28">
          <h2 className="display-lg r-wipe" style={{ maxWidth: "22ch" }}>
            {open
              ? "Maintaining an open source project? We would love to have you with us."
              : projects.length
                ? "The projects are out. Create your account and apply to the ones you want."
                : "Want to spend the winter on a real project? We will tell you the day it opens."}
          </h2>
          <div className="r-rise mt-9" style={v(2)}>
            {open ? (
              <Link href="/apply" className="btn btn-green btn-lg">
                Register your project
              </Link>
            ) : projects.length ? (
              <Link href="/signup" className="btn btn-green btn-lg">
                Create your account
              </Link>
            ) : (
              <Link href="/contribute" className="btn btn-green btn-lg">
                Tell me when it opens
              </Link>
            )}
          </div>
        </Reveal>
      </section>
    </>
  );
}

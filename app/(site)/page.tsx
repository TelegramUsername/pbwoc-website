import JsonLd from "@/components/JsonLd";
import Link from "@/components/Link";
import WinterDay from "@/components/pixel/WinterDay";
import Reveal from "@/components/Reveal";
import Timeline from "@/components/Timeline";
import Words from "@/components/Words";
import { APART, ROLES, SO_FAR } from "@/content/home";
import { pageMeta } from "@/lib/seo";
import { programGraph } from "@/lib/structured-data";

export const metadata = pageMeta("/");

const v = (i: number) => ({ "--i": i }) as React.CSSProperties;

export default function Home() {
  const counted = SO_FAR.projects !== null && SO_FAR.organisations !== null;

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
              <Words text="Forget contributions that mean nothing beyond a green square on GitHub." />
            </h1>
            <p className="lede hero-in mt-5 text-ink-soft" style={v(12)}>
              This winter, you get to write code that actually solves problems faced by the tech
              community.
            </p>
            <p className="hero-more hero-in" style={v(13)}>
              Point Blank Winter of Code (PBWoC) is a global, online program that brings together
              passionate developers and handpicked open source projects from around the world. You
              get to work on real projects, learn directly from the people building them, and
              collaborate with maintainers who care about your growth.
            </p>
            <p className="hero-more hero-in" style={v(13)}>
              There are no leaderboards based on contributions.{" "}
              <b>This is open source, the way it should be.</b>
            </p>
            <div className="hero-in mt-7 flex flex-wrap gap-3" style={v(14)}>
              <Link href="/register" className="btn btn-solid btn-lg">
                Register
              </Link>
              <a href="#why" className="btn btn-line btn-lg">
                Why PBWoC
              </a>
            </div>
            <p className="meta hero-in mt-5" style={v(15)}>
              Maintainer registration is open until 10 December.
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

      {counted && (
        <Reveal as="section" className="wrap pt-20 sm:pt-24">
          <h2 className="section-title r-wipe">So far</h2>
          <div className="so-far r-rise" style={v(1)}>
            <p>
              <b>{SO_FAR.projects}</b> projects submitted
            </p>
            <p>
              <b>{SO_FAR.organisations}</b> organisations submitted
            </p>
          </div>
          <p className="meta mt-6">We update these numbers manually every day.</p>
        </Reveal>
      )}

      <Reveal as="section" id="apart" className="wrap pt-20 sm:pt-24">
        <h2 className="section-title r-wipe">What sets PBWoC apart</h2>
        <ul className="apart">
          {APART.map((item, i) => (
            <li key={item.title} className="r-rise" style={v(i)}>
              <h3>{item.title}</h3>
              <p>{item.body}</p>
            </li>
          ))}
        </ul>
      </Reveal>

      <Reveal as="section" id="roles" className="wrap pt-20 sm:pt-24">
        <h2 className="section-title r-wipe">Roles</h2>
        <div className="roles-table r-rise" style={v(1)}>
          <div className="roles-head" aria-hidden>
            <span>Role</span>
            <span>Who</span>
            <span>What you get</span>
          </div>
          {ROLES.map((row) => (
            <div key={row.role} className="roles-row">
              <h3>{row.role}</h3>
              <ul aria-label="Who">
                {row.who.map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
              <ul aria-label="What you get">
                {row.gets.map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </Reveal>

      <Reveal as="section" id="why" className="wrap py-20 sm:py-24">
        <h2 className="section-title r-wipe">Why another winter of code?</h2>
        <div className="story r-rise" style={v(1)}>
          <p className="story-lead">Honestly, because we think something has been missing.</p>
          <p>
            Kharagpur Winter of Code and GirlScript Summer of Code were the reason many of us got
            started with open source. Some of us joined as contributors, while others got the chance
            to mentor people. We have a lot of respect for what these programs did for the
            community.
          </p>
          <p>
            But over time, things started changing. What was supposed to be about learning and
            contributing slowly became a race to open more pull requests and collect more points.
          </p>
          <p>
            In GSSoC, contributors are ranked on a leaderboard, with points attached to issue
            labels. This often means issues get flooded with &quot;/assign me&quot; comments, labels
            get inflated, and maintainers end up reviewing pull requests that nobody has properly
            looked at. Even the organisers have had to speak up about leaderboard spam.
          </p>
          <p>
            KWoC had its own problems, with projects sometimes being accepted with little more than
            a README and a couple of open issues. The focus often ended up being on how many commits
            and pull requests someone made.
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
            PBWoC is organised by Point Blank, a student open source community based in Bengaluru.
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
            Community of the Year at the FOSS Awards 2026.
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
          <h2 className="display-lg r-wipe" style={{ maxWidth: "24ch" }}>
            The best open-source projects aren&apos;t built by one person. They&apos;re built by
            communities.
          </h2>
          <p className="lede r-rise mt-7 text-mist-2" style={v(2)}>
            Find yours this winter.
          </p>
          <div className="r-rise mt-9" style={v(3)}>
            <Link href="/register" className="btn btn-green btn-lg">
              Register
            </Link>
          </div>
        </Reveal>
      </section>
    </>
  );
}

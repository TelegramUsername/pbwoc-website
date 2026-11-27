import Link from "@/components/Link";
import Reveal from "@/components/Reveal";
import Words from "@/components/Words";
import WinterDay from "@/components/winter-day/WinterDay";
import { bar, comparison, steps } from "@/content/home";

const v = (i: number) => ({ "--i": i }) as React.CSSProperties;

function Tick() {
  return (
    <svg viewBox="0 0 16 16" fill="none" aria-hidden>
      <path
        d="M2.5 8.5 6 12l7.5-8"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="square"
      />
    </svg>
  );
}

export default function Home() {
  return (
    <>
      <section className="wrap pb-6 pt-14 sm:pt-20">
        <div className="grid gap-12 lg:grid-cols-[1fr_minmax(0,30rem)] lg:items-center lg:gap-16">
          <div className="flex flex-col">
            <h1 className="display-lg">
              <Words text="Most winter of code programs will take anything. This one will not." />
            </h1>
            <p className="lede hero-in mt-8 text-ink-soft" style={v(12)}>
              An open source winter where the projects are real, the reviews are done by people, and
              nobody is counted by how many pull requests they open.
            </p>
            <div className="hero-in mt-9 flex flex-wrap gap-3" style={v(14)}>
              <Link href="/apply" className="btn btn-solid btn-lg">
                I maintain a project
              </Link>
              <Link href="/contribute" className="btn btn-line btn-lg">
                I want to contribute
              </Link>
            </div>
            <p className="meta hero-in mt-8" style={v(15)}>
              Winter 2026. Project registration is open. Contributor applications open once the
              project list is out.
            </p>
          </div>
          <div className="hero-in min-w-0" style={v(6)}>
            <WinterDay />
          </div>
        </div>
      </section>

      <Reveal as="section" id="bar" className="wrap py-16 sm:py-20">
        <div className="grid gap-6 lg:grid-cols-[1fr_auto] lg:items-end">
          <h2 className="section-title r-wipe">What a project has to clear</h2>
          <p className="section-sub r-rise" style={v(1)}>
            Published before applications open, so you can judge your own project before spending
            time on a form.
          </p>
        </div>
        <ul className="bar-grid mt-12">
          {bar.map((item, i) => (
            <li key={item} className="bar-item r-rise" style={v(i)}>
              <span className="chip" style={v(i)}>
                <Tick />
              </span>
              <span>{item}</span>
            </li>
          ))}
        </ul>
      </Reveal>

      <Reveal as="section" id="why" className="wrap pb-20 sm:pb-28">
        <h2 className="section-title r-wipe" style={{ maxWidth: "20ch" }}>
          Reward volume and you get volume.
        </h2>
        <div className="mt-10 grid gap-10 md:grid-cols-2">
          <p className="prose-col r-rise" style={v(1)}>
            GirlScript Summer of Code and Kharagpur Winter of Code brought a lot of students to open
            source, and both are now better known for what goes wrong inside them. GSSoC scores
            every approved pull request on a public leaderboard, so people open pull requests that
            fix a typo and change nothing. KWoC passes anyone with two merged pull requests,
            whatever was in them. In both, the project list keeps changing after the program starts:
            refresh the page and there are two more repositories, and no way to plan. The totals
            published at the end count registrations and merges, the two easiest numbers to
            manufacture.
          </p>
          <p className="prose-col r-rise" style={v(2)}>
            None of that is a rulebook problem. It is an incentive problem. So we are building the
            opposite, and we mean it to be the best winter of code anywhere, not only the best one
            in India. That starts with the projects. Open source earns trust slowly, one careful
            review at a time, and maintainers who have put in years deserve contributors who are
            there for the work. If nobody uses your software, it does not belong on our list, and
            that applies to Point Blank repositories exactly as it applies to yours.
          </p>
        </div>
      </Reveal>

      <Reveal as="div" className="on-ink">
        <div className="wrap grid gap-12 py-20 sm:grid-cols-3 sm:gap-8">
          <div className="r-rise" style={v(0)}>
            <p className="figure figure-green">01</p>
            <p className="figure-note">
              project list, published on a single day and never added to again.
            </p>
          </div>
          <div className="r-rise" style={v(1)}>
            <p className="figure">00</p>
            <p className="figure-note">
              leaderboards, points, ranks or badges. Nothing to farm and nothing to game.
            </p>
          </div>
          <div className="r-rise" style={v(2)}>
            <p className="figure">100%</p>
            <p className="figure-note">
              of applicants get a written reply about their own project, including the ones we turn
              down.
            </p>
          </div>
        </div>
      </Reveal>

      <Reveal as="section" className="wrap py-20 sm:py-28">
        <h2 className="section-title r-wipe">What we do instead</h2>
        <div className="compare mt-12">
          <div className="compare-head">
            <span>Elsewhere</span>
            <span>Here</span>
          </div>
          {comparison.map((row, i) => (
            <div key={row.now} className="compare-row r-rise" style={v(i)}>
              <p className="compare-old" style={v(i)}>
                {row.old}
              </p>
              <p className="compare-new">{row.now}</p>
            </div>
          ))}
        </div>
      </Reveal>

      <Reveal as="section" id="how" className="wrap pb-20 sm:pb-28">
        <h2 className="section-title r-wipe">How the first phase runs</h2>
        <ol className="steps mt-12">
          {steps.map((s, i) => (
            <li key={s.title} className="step-card r-rise" style={v(i)}>
              <span className="step-num">{String(i + 1).padStart(2, "0")}</span>
              <h3>{s.title}</h3>
              <p>{s.body}</p>
            </li>
          ))}
        </ol>
      </Reveal>

      <section className="on-ink">
        <Reveal className="wrap py-24 sm:py-32">
          <h2 className="display-xl r-wipe" style={{ maxWidth: "14ch" }}>
            If your project clears the bar, put it in front of us.
          </h2>
          <p className="lede r-rise mt-8 text-mist-2" style={v(2)}>
            Registration takes a few minutes. We read every application and reply to all of them,
            including the ones we turn down.
          </p>
          <div className="r-rise mt-9 flex flex-wrap gap-3" style={v(3)}>
            <Link href="/apply" className="btn btn-green btn-lg">
              Register a project
            </Link>
            <Link href="/sponsor" className="btn btn-ghost btn-lg">
              Get featured
            </Link>
          </div>
        </Reveal>
      </section>
    </>
  );
}

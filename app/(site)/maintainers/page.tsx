import Link from "@/components/Link";
import PageShell from "@/components/PageShell";
import { REGISTRATION_CLOSES } from "@/content/timeline";
import { registrationOpen } from "@/lib/program";
import { pageMeta } from "@/lib/seo";

export const metadata = pageMeta("/maintainers");

// The call to action changes when registration closes, so the page is rebuilt every minute.
export const revalidate = 60;

export default function MaintainersPage() {
  return (
    <PageShell
      path="/maintainers"
      label="For maintainers"
      title="You have put time into building something. Let's help more people become a part of it."
      sentence
    >
      <section>
        <h2>Why we are doing this</h2>
        <p>
          If you have maintained a project during a program like this, you probably know what we are
          talking about.
        </p>
        <p>Your notifications are full of &quot;/assign me&quot; comments.</p>
        <p>Pull requests come in fixing things that don&apos;t really need fixing.</p>
        <p>Sometimes, people submit code without even taking the time to understand the project.</p>
        <p>
          Some of us have been contributors in these programs. Some of us have mentored people too.
          We know how exciting they can be, and we know how frustrating things can get.
        </p>
        <p>
          The problem isn&apos;t the contributors. Most people join these programs because they
          genuinely want to learn and work on open source. The problem is what these programs
          encourage people to chase.
        </p>
        <p>
          When you give points for pull requests and put people on a leaderboard, people naturally
          start chasing those numbers. Some organisers have had to warn people about leaderboard
          spam. Other programs have accepted projects with very little activity or structure.
        </p>
        <p>We don&apos;t think that&apos;s what open source should be about.</p>
        <p>
          A project doesn&apos;t grow because someone opens ten pull requests in a week. It grows
          when someone understands the code, keeps contributing, helps others and eventually becomes
          someone you can trust with the project.
        </p>
        <p>That&apos;s what we want to encourage through PBWoC.</p>
        <p>
          We are keeping the program small, checking every project before accepting it, and opening
          it to contributors from across the world.
        </p>
      </section>

      <section>
        <h2>What you get</h2>
        <ul>
          <li>
            <b>You choose who works with you:</b> You get to select contributors based on their
            short proposal and who have already spent time exploring and working on your project.
            You won&apos;t be assigned people randomly.
          </li>
          <li>
            <b>Fewer unnecessary pull requests:</b> No leaderboards, no points and no rewards for
            opening more PRs. Our moderators will help deal with obvious spam on your repository
            very strictly.
          </li>
          <li>
            <b>Help when you need it:</b> Our team can help you improve documentation, security
            basics and your contributing guide.
          </li>
          <li>
            <b>More people discovering your project:</b> We will promote every selected project on
            Hacker News, Reddit and LinkedIn. Your project will also have its own public profile on
            our website.
          </li>
          <li>
            <b>A chance to meet other maintainers:</b> You will be invited to our maintainers&apos;
            meetup in Bangalore. There will also be PBWoC merchandise.
          </li>
          <li>
            <b>A report at the end:</b> You will receive a short report covering what happened in
            your repository during the program.
          </li>
        </ul>
      </section>

      <section>
        <h2>How it works</h2>
        <ol>
          <li>
            <b>Register your project:</b> If you maintain more than one project, you can add all of
            them in the same registration.
          </li>
          <li>
            <b>Tell us how people can contribute:</b> You can share a list of ideas, group
            repositories into different levels or simply let contributors explore the project
            themselves. We are happy to go with what works best for you.
          </li>
          <li>
            <b>14th December to 14th January - The Contribution window:</b> Contributors can start
            working on your issues. They will also send you a short note explaining why they want to
            work with your project.
          </li>
          <li>
            <b>15th to 21st January - Choose your contributors:</b> Go through the contributions and
            pick the people you would like to mentor. We will discuss the number of contributors
            with you beforehand, keeping your project and availability in mind.
          </li>
          <li>
            <b>23 January to 24 February - Coding period:</b> Start with a call with each
            contributor and agree on what they will work on. After that, we expect around 4–5 hours
            of your time every week.
          </li>
          <li>
            <b>8th to 14th March - Nominations:</b> You will have a fixed number of nomination
            slots, which we will decide together beforehand. For example, a larger project might get
            more slots than a small one. Pick the people who genuinely made a difference to your
            project, not the people who simply opened the most pull requests. We will send nominated
            contributors a PBWoC jacket and goodies.
          </li>
          <li>
            <b>Share your feedback:</b> Every contributor you mentor should receive a few honest
            lines about their work and whether or not they get nominated. We want everyone to leave
            knowing what they did well and where they can improve.
          </li>
        </ol>
      </section>

      <section>
        <h2>What we ask of you</h2>
        <ul>
          <li>
            Your project should meet our requirements. People should actually use it, and it should
            have proper documentation, a license, a code of conduct and a contributing guide. New
            projects from experienced maintainers are the exception, as explained below.
          </li>
          <li>Please try to reply to contributors within three working days.</li>
          <li>
            Choose and nominate people based on their work, not their college or personal
            connections.
          </li>
          <li>
            If things get busy and you cannot continue mentoring, just let us know early. We will
            work something out.
          </li>
        </ul>
      </section>

      <section>
        <h2>Starting something new</h2>
        <p>
          If you have shipped open source software before, you do not need an existing project to
          take part. Experienced maintainers can register a new project that begins as a blank
          repository and an idea.
        </p>
        <p>
          Tell us what you have built and maintained before, and what you want to build this winter.
          If we accept it, you and your contributors build it up from scratch together.
        </p>
        <p>
          The requirement that people already use the project does not apply here. We look at your
          history as a maintainer instead. The repository still needs a license, a code of conduct
          and a contributing guide before the contribution window opens.
        </p>
      </section>

      {registrationOpen() ? (
        <section className="page-cta">
          <Link href="/apply" className="btn btn-solid btn-lg">
            Register your project
          </Link>
          <p>Registration closes on {REGISTRATION_CLOSES}.</p>
        </section>
      ) : (
        <section className="page-cta">
          <Link href="/signin" className="btn btn-solid btn-lg">
            Sign in
          </Link>
          <p>
            Registration for this edition closed on 11 December. If your project was accepted, sign
            in to see who applies.
          </p>
        </section>
      )}
    </PageShell>
  );
}

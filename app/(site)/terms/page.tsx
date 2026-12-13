import Link from "@/components/Link";
import PageShell from "@/components/PageShell";
import { DISCLAIMER } from "@/content/site";
import { pageMeta } from "@/lib/seo";

export const metadata = pageMeta("/terms");

export default function TermsPage() {
  return (
    <PageShell
      path="/terms"
      title="Terms"
      lede="What the site does with what you give it, and what maintainers agree to when they take part."
    >
      <section>
        <h2>What the forms collect</h2>
        <ul>
          <li>
            Project registration: your name, email addresses, project and repository links,
            maintainer links, LinkedIn if you give it, and your answers about the project.
          </li>
          <li>
            Get featured: your name, organisation, email, links if you give them, and your message.
          </li>
          <li>Contribute: your email, and your name if you give it.</li>
          <li>
            Signing in: the name, email address and profile picture your Google or GitHub account
            shares with us, and your GitHub username. We never see or store your password.
          </li>
          <li>
            Your work on the projects: the pull requests you open on PBWoC project repositories and
            the issues you ask to be given there. This is public on GitHub already. We read it so
            the organisers can see how the contribution window is going, and nothing private.
          </li>
          <li>
            Maintainer profiles: your display name, picture, bio, and LinkedIn and X links if you
            give them. These are public, on the page of your project.
          </li>
          <li>
            Contact: your name, email and message. These are emailed to the organising team and not
            stored on the site.
          </li>
        </ul>
      </section>
      <section>
        <h2>What it is used for</h2>
        <p>
          Reviewing your registration, replying to you, and planning the program. The Point Blank
          organising team reads it.
        </p>
      </section>
      <section id="maintainers">
        <h2>Terms for maintainers</h2>
        <p>
          You accept these when you finish setting up your maintainer profile. They are written to
          be read, so please read them.
        </p>
        <ol>
          <li>
            <b>The project is yours to register.</b> You maintain the project you registered, or you
            have the say of the people who do. It is open source, under a licence that lets others
            contribute.
          </li>
          <li>
            <b>What we show publicly.</b> Your display name, picture, bio, your GitHub link, and
            your LinkedIn and X links if you give them, and what you told us about the project,
            appear on the PBWoC site for anyone to see. You can change them from your account at any
            time.
          </li>
          <li>
            <b>Promotion.</b> With the consent you give at setup, Point Blank may use your picture,
            name and bio, and your project&apos;s name and logo, in posts about PBWoC on our social
            media and website. Write to us and we will stop using them in new posts.
          </li>
          <li>
            <b>Your part during the program.</b> You or the reviewers you named look at pull
            requests and questions from PBWoC contributors within three days where you can, and you
            tell us early if the project can no longer take part.
          </li>
          <li>
            <b>Choosing contributors.</b> You choose by the work people did and how they worked with
            you. You do not ask contributors for money or favours, and you do not turn anyone away
            for who they are.
          </li>
          <li>
            <b>What applicants send you.</b> Résumés, proposals and profiles you see through the
            site are for choosing contributors and nothing else. You do not pass them on, publish
            them or use them to contact people about other things.
          </li>
          <li>
            <b>The code of conduct applies to you too.</b> The{" "}
            <Link href="/rules">rules and code of conduct</Link> cover maintainers as much as
            contributors.
          </li>
          <li>
            <b>The maintainers&apos; Discord invite is private.</b> It gives the maintainer role, so
            you do not share it.
          </li>
          <li>
            <b>Nobody is paid, and nothing is promised.</b> PBWoC is a volunteer program. Point
            Blank does not pay maintainers, does not promise any number or quality of contributions,
            and is not responsible for the code contributors write. Your project&apos;s code and
            everything contributed to it stay under your project&apos;s own licence. Point Blank
            claims no rights over them.
          </li>
          <li>
            <b>Leaving, and being asked to leave.</b> You can withdraw a project by writing to us.
            We may take a project off the list if these terms or the rules are broken, or if nobody
            answers contributors for a long stretch. We will tell you why.
          </li>
          <li>
            <b>Changes.</b> If these terms change during the program, we email you before the change
            applies.
          </li>
        </ol>
      </section>
      <section>
        <h2>Disclaimer</h2>
        <p>{DISCLAIMER}</p>
      </section>
      <section>
        <h2>Still to come</h2>
        <p className="note">
          Terms for contributors and a fuller privacy policy will be added to this page.
        </p>
      </section>
    </PageShell>
  );
}

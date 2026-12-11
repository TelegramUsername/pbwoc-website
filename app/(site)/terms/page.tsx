import PageShell from "@/components/PageShell";
import { DISCLAIMER } from "@/content/site";
import { pageMeta } from "@/lib/seo";

export const metadata = pageMeta("/terms");

export default function TermsPage() {
  return (
    <PageShell
      path="/terms"
      title="Terms"
      lede="The full terms are not written yet. This page says plainly what the site does with what you give it today."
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
      <section>
        <h2>Disclaimer</h2>
        <p>{DISCLAIMER}</p>
      </section>
      <section>
        <h2>Full terms</h2>
        <p className="note">
          Program terms and a privacy policy will be published here before contributor applications
          open.
        </p>
      </section>
    </PageShell>
  );
}

import type { Metadata } from "next";
import PageShell from "@/components/PageShell";
import { CONTACT_EMAIL } from "@/content/site";

export const metadata: Metadata = {
  title: "Rules and code of conduct",
  description: "The rules and code of conduct for everyone taking part in PBWoC.",
};

const sources = [
  [
    "GSoC: Guidance on AI tools",
    "https://developers.google.com/open-source/gsoc/resources/ai_guidance",
  ],
  [
    "GSoC: Handling AI-generated proposals",
    "https://developers.google.com/open-source/gsoc/resources/spam_proposals",
  ],
  [
    "LFX Mentorship: Code of conduct",
    "https://docs.linuxfoundation.org/lfx/mentorship/mentee-guide/code-of-conduct",
  ],
  [
    "LFX Mentorship: Evaluations",
    "https://docs.linuxfoundation.org/lfx/mentorship/mentee-guide/start-the-journey/evaluations",
  ],
  ["LFX Mentorship: Eligibility", "https://docs.linuxfoundation.org/lfx/mentorship/mentees"],
  [
    "Wikimedia at GSoC 2026: What counts as a contribution",
    "https://diff.wikimedia.org/2026/11/18/from-a-rejected-applicant-to-the-mentor-summit-wikimedia-at-google-summer-of-code-2026/",
  ],
  ["Contributor Covenant", "https://www.contributor-covenant.org/"],
];

export default function RulesPage() {
  return (
    <PageShell
      title="Rules and code of conduct"
      lede="These rules apply to everyone participating in PBWoC. Individual projects may also have their own code of conduct and contribution guidelines. Please follow those too. If a project's rules are stricter than ours, follow the project's rules."
    >
      <section>
        <h2>Code of conduct</h2>
        <p>
          We want PBWoC to be a place where people feel comfortable asking questions, sharing ideas
          and working together.
        </p>
        <ul>
          <li>
            Treat everyone with respect. Insults, harassment, threats and personal attacks are not
            acceptable, whether in public or private conversations.
          </li>
          <li>
            It is completely fine to disagree with someone. Just keep the discussion about the work,
            not the person.
          </li>
          <li>
            Everyone should be treated equally, regardless of who they are or where they come from.
          </li>
          <li>
            Try to keep project-related discussions in public channels so others can follow along
            and learn too.
          </li>
          <li>
            If you face any issue or notice someone breaking these rules, report it through the
            project&apos;s code of conduct process or email us at{" "}
            <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>. We will keep reports
            confidential.
          </li>
        </ul>
      </section>

      <section>
        <h2>For contributors</h2>
        <ol>
          <li>
            <b>Read before you contribute.</b> Go through the project&apos;s contributing guide
            before opening your first pull request.
          </li>
          <li>Try to build and run the project locally before you start working on issues.</li>
          <li>
            <b>You don&apos;t need an assignment to get started.</b> You can pick an issue and start
            working on it. However, if someone already has an open pull request for the same issue,
            talk to them before starting your own.
          </li>
          <li>
            <b>Don&apos;t take up too many issues at once.</b> Focus on finishing one thing properly
            before moving on to the next.
          </li>
          <li>
            <b>Use AI responsibly.</b> Every project may have its own rules about AI tools. Follow
            them. If AI tools are allowed, you are still responsible for everything you submit. Make
            sure you understand your code and can explain every part of it.
          </li>
          <li>
            <b>Keep your communication personal.</b> Don&apos;t use AI to write your note to
            maintainers, issue comments or replies to code reviews. We want to hear from you, not a
            generated response.
          </li>
          <li>
            <b>Respect the maintainer&apos;s time.</b> Give maintainers at least three days to
            respond before following up. Please don&apos;t send private messages unless they have
            asked you to.
          </li>
          <li>
            <b>Submit your own work.</b> Copying someone else&apos;s code or pull request is not
            acceptable and can get you removed from the program.
          </li>
          <li>
            <b>One account per person.</b> Please don&apos;t create multiple accounts to
            participate.
          </li>
          <li>
            <b>Age requirement.</b> Selected contributors must be at least 18 years old on 10
            January, when the coding period begins.
          </li>
          <li>
            <b>Your maintainer evaluates your work.</b> To complete the program, you must deliver
            what you agreed upon with your maintainer during your first call. Their evaluation will
            be final.
          </li>
          <li>
            Don&apos;t try to compete with fellow mentees by opening more PRs. In case of any
            dispute on issue assignment, the final decision will be the maintainer&apos;s.
          </li>
        </ol>
      </section>

      <section>
        <h2>For maintainers</h2>
        <ol>
          <li>
            Your project must meet our requirements throughout the program, including having an SPDX
            identified license.
          </li>
          <li>Please keep around 4–5 hours every week for mentoring.</li>
          <li>Try to respond to your contributors within three working days.</li>
          <li>
            Select contributors based on their actual work. If you are considering someone you
            already know personally, please let us know.
          </li>
          <li>
            Please don&apos;t introduce project labels that give contributors points or rewards.
          </li>
          <li>
            Have a clear discussion with every contributor during the first call about what they
            will work on. Make sure to share written feedback with them at the end.
          </li>
          <li>
            Nominate contributors within the number of slots agreed upon with us. Nominations should
            be based on the impact they made. We will review nominations before sending out rewards.
          </li>
          <li>
            If you are unable to continue mentoring for any reason, please let us know as early as
            possible.
          </li>
        </ol>
      </section>

      <section>
        <h2>What happens if someone breaks the rules?</h2>
        <p>We will usually start with a warning and give the person a chance to correct things.</p>
        <p>
          If the behaviour continues, or if the issue is serious enough, we may remove the person
          from this edition of PBWoC and future editions.
        </p>
        <p>
          We will always explain why we took that decision. The final decision will rest with the
          organisers.
        </p>
      </section>

      <section>
        <h2>Sources</h2>
        <p>The rules and guidelines here have been put together with reference to:</p>
        <ul>
          {sources.map(([name, href]) => (
            <li key={href}>
              <a href={href} target="_blank" rel="noreferrer noopener">
                {name}
              </a>
            </li>
          ))}
        </ul>
      </section>
    </PageShell>
  );
}

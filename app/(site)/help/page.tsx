import Link from "@/components/Link";
import JsonLd from "@/components/JsonLd";
import PageShell from "@/components/PageShell";
import { pageMeta } from "@/lib/seo";
import { faqPage } from "@/lib/structured-data";

export const metadata = pageMeta("/help");

const faq = [
  {
    q: "Do I need an account?",
    a: "Contributors do. You sign in with Google or GitHub, fill in a short profile once and connect your GitHub account. Maintainers register a project with the form, and can sign in with the same email once it is accepted.",
  },
  {
    q: "Can I apply as a contributor now?",
    a: "Not yet. Contributor applications open after the project list is final, so that you can read the whole list before choosing.",
  },
  {
    q: "Will more projects be added later?",
    a: "No. The list is published once and it is final.",
  },
  {
    q: "Is there a leaderboard?",
    a: "No leaderboard and no points. At the end we publish four totals for the whole program: pull requests merged, commits, contributors and mentors.",
  },
  {
    q: "Do Point Blank projects get in automatically?",
    a: "No. They are registered through the same form and checked against the same bar.",
  },
  {
    q: "My project was turned down. What now?",
    a: "You get written feedback about your project that says what was missing. Nothing stops you from fixing it and registering for a later edition.",
  },
  {
    q: "My repository is new. Can I register it?",
    a: "Probably not this time. People should actually use the project, and it needs proper documentation, a license, a code of conduct and a contributing guide.",
  },
];

export default function HelpPage() {
  return (
    <PageShell path="/help" title="Help" lede="Short answers to what people ask first.">
      <JsonLd data={faqPage(faq)} />
      <div className="faq">
        {faq.map((item) => (
          <details key={item.q}>
            <summary>{item.q}</summary>
            <p>{item.a}</p>
          </details>
        ))}
      </div>
      <section>
        <h2>Something else?</h2>
        <p>
          <Link href="/contact">Contact us</Link> and a person on the organising team will reply.
        </p>
      </section>
    </PageShell>
  );
}

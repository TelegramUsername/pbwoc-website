import Link from "@/components/Link";
import JsonLd from "@/components/JsonLd";
import PageShell from "@/components/PageShell";
import { dayOf } from "@/content/timeline";
import { pageMeta } from "@/lib/seo";
import { faqPage } from "@/lib/structured-data";

export const metadata = pageMeta("/help");

// Dates come from the timeline, so a change there reaches these answers too.
const closes = dayOf("contributions", "end");
const announced = dayOf("selected");

const faq = [
  {
    q: "Can I still apply?",
    a: `Yes. Applications are open until ${closes}. Sign in, finish your profile, and apply from the Projects tab of your dashboard.`,
  },
  {
    q: "Do I need an account?",
    a: "Contributors do. You sign in with Google, GitHub or an email and password, fill in a short profile once and connect your GitHub account. Maintainers sign in with the email address their project was registered with.",
  },
  {
    q: "How many projects can I apply to?",
    a: `Up to three. You can withdraw from one and apply to another until ${closes}.`,
  },
  {
    q: "What do I have to upload?",
    a: `Whatever each project asks for, which is usually a short proposal. Upload it from the My projects tab of your dashboard by ${closes}. A PDF or a document, up to 1 MB.`,
  },
  {
    q: "How are contributors chosen?",
    a: `Maintainers choose between ${dayOf("selection")} and ${dayOf("selection", "end")}, based on the work they have seen from you on their project: pull requests, reviews, issues, and how you worked with them. A proposal helps, but your contributions count most.`,
  },
  {
    q: "When are selected contributors announced?",
    a: `On ${announced}. The coding period then runs until ${dayOf("coding", "end")}.`,
  },
  {
    q: "Why did the dates change?",
    a: `The last week of December is a holiday for a lot of people, so the contribution window was extended by two weeks, to ${closes}. Every date after it moved two weeks later too.`,
  },
  {
    q: "A project I applied to has left the list. What now?",
    a: "Your application to it is closed and no longer counts towards your three, so you can apply to another project in its place.",
  },
  {
    q: "Is there an age limit?",
    a: `Selected contributors must be at least 18 years old on ${announced}, when the coding period begins.`,
  },
  {
    q: "Will more projects be added?",
    a: "No. The list is final.",
  },
  {
    q: "Is there a leaderboard?",
    a: "No leaderboard and no points. At the end we publish four totals for the whole program: pull requests merged, commits, contributors and mentors.",
  },
  {
    q: "Do Point Blank projects get in automatically?",
    a: "No. They are registered through the same form and checked against the same bar.",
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

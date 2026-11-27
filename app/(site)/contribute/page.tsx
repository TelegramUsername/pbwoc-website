import type { Metadata } from "next";
import Link from "@/components/Link";
import PageShell from "@/components/PageShell";
import SubmissionForm, { type Field } from "@/components/SubmissionForm";

export const metadata: Metadata = {
  title: "Contribute",
  description:
    "Contributor applications for Point Blank Winter of Code open once the project list is published.",
};

const fields: Field[] = [
  {
    name: "email",
    label: "Email",
    type: "email",
    required: true,
    hint: "Used for one thing: telling you when the project list is out and applications open.",
  },
  { name: "name", label: "Your name" },
];

export default function ContributePage() {
  return (
    <PageShell
      title="Contribute"
      lede="Contributor applications are not open yet. They open once the project list is published, and that list is published once. Leave your email and we will tell you the day it is out."
      prose={false}
    >
      <SubmissionForm
        endpoint="/api/notify"
        fields={fields}
        submitLabel="Tell me when it opens"
        successTitle="You are on the list."
        successBody="We will email you when the project list is published and applications open. Nothing before that."
      />
      <p className="form-intro mt-12">
        In the meantime, <Link href="/how-it-works">see how the program runs</Link>.
      </p>
    </PageShell>
  );
}

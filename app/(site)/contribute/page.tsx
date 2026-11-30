import Link from "@/components/Link";
import PageShell from "@/components/PageShell";
import SubmissionForm, { type Field } from "@/components/SubmissionForm";
import { pageMeta } from "@/lib/seo";
import { BASE_PATH } from "@/content/site";

export const metadata = pageMeta("/contribute");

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
      path="/contribute"
      title="Contribute"
      lede="Contributor registration is not open yet. Selected projects are announced on 14 December, and the contribution window runs from then until 31 December. Leave your email and we will tell you the day it opens."
      prose={false}
    >
      <SubmissionForm
        endpoint={`${BASE_PATH}/api/notify`}
        fields={fields}
        submitLabel="Tell me when it opens"
        successTitle="You are on the list."
        successBody="We will email you when the project list is published and applications open. Nothing before that."
      />
      <p className="form-intro mt-12">
        In the meantime, read <Link href="/contributors">how to get in</Link>.
      </p>
    </PageShell>
  );
}

import ApplyForm from "@/components/ApplyForm";
import Link from "@/components/Link";
import PageShell from "@/components/PageShell";
import { pageMeta } from "@/lib/seo";

export const metadata = pageMeta("/apply");

export default function ApplyPage() {
  return (
    <PageShell
      path="/apply"
      title="Register a project"
      lede="A person reads every one of these and replies to it. Projects are checked against the bar we published, and Point Blank repositories go through this same form."
      prose={false}
      wide
    >
      <p className="form-intro">
        Not sure your project is ready? Read <Link href="/rules">what it has to clear</Link>, or run
        the check beside the form.
      </p>
      <ApplyForm />
    </PageShell>
  );
}

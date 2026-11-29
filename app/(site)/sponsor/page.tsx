import PageShell from "@/components/PageShell";
import SubmissionForm, { type Field } from "@/components/SubmissionForm";
import { pageMeta } from "@/lib/seo";
import { BASE_PATH } from "@/content/site";

export const metadata = pageMeta("/sponsor");

const fields: Field[] = [
  { name: "name", label: "Your name", required: true },
  { name: "organisation", label: "Organisation", required: true },
  { name: "email", label: "Email", type: "email", required: true },
  { name: "website", label: "Website", type: "url" },
  { name: "linkedin", label: "LinkedIn", type: "url" },
  {
    name: "message",
    label: "What do you have in mind",
    type: "textarea",
    rows: 5,
    hint: "Tell us what you would like to contribute.",
  },
];

export default function SponsorPage() {
  return (
    <PageShell
      path="/sponsor"
      title="Get featured"
      lede="Contributions go to prizes and gifts for the people doing the work. How good those prizes are depends on what comes in. Leave your details and someone from Point Blank will get in touch."
      prose={false}
    >
      <SubmissionForm
        endpoint={`${BASE_PATH}/api/sponsor`}
        fields={fields}
        submitLabel="Send it over"
        successTitle="Thanks, we have it."
        successBody="Someone from Point Blank will get in touch at the email you gave us to work out the details."
      />
    </PageShell>
  );
}

import PageShell from "@/components/PageShell";
import SubmissionForm, { type Field } from "@/components/SubmissionForm";
import { BASE_PATH, CONTACT_EMAIL } from "@/content/site";
import { mailConfigured } from "@/lib/mail";
import { pageMeta } from "@/lib/seo";

export const metadata = pageMeta("/contact");

const fields: Field[] = [
  { name: "name", label: "Your name", required: true },
  {
    name: "email",
    label: "Email",
    type: "email",
    required: true,
    hint: "So we can write back.",
  },
  {
    name: "topic",
    label: "What is it about",
    placeholder: "My project, sponsoring, press, something else",
  },
  { name: "message", label: "Message", type: "textarea", rows: 6, required: true },
];

// Read per request, so the form appears as soon as the mail settings exist.
export const dynamic = "force-dynamic";

export default function ContactPage() {
  const canSend = mailConfigured();

  return (
    <PageShell
      path="/contact"
      title="Contact"
      lede="Questions about registering a project, supporting the program, or anything the Help page does not cover. A person on the organising team reads every message."
      prose={false}
    >
      <p className="contact-direct">
        {canSend ? "Prefer email? Write to " : "Write to "}
        <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>.
      </p>
      {canSend && (
        <SubmissionForm
          endpoint={`${BASE_PATH}/api/contact`}
          fields={fields}
          submitLabel="Send message"
          successTitle="Message sent."
          successBody="It is in our inbox. Someone from the organising team will reply at the email you gave us."
        />
      )}
    </PageShell>
  );
}

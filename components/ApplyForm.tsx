"use client";

import BarCheck from "@/components/BarCheck";
import Link from "@/components/Link";
import SubmissionForm, { type Field } from "@/components/SubmissionForm";
import { BASE_PATH } from "@/content/site";

const fields: Field[] = [
  { name: "name", label: "Your name", required: true },
  {
    name: "email",
    label: "Email",
    type: "email",
    required: true,
    hint: "We reply to every application at this address, accepted or not.",
  },
  { name: "secondaryEmail", label: "Second email", type: "email" },
  { name: "projectName", label: "Project name", required: true },
  {
    name: "repoUrl",
    label: "Repository link",
    type: "url",
    required: true,
    placeholder: "https://github.com/",
  },
  {
    name: "projectUrl",
    label: "Site or live deployment",
    type: "url",
    hint: "A working deployment counts for a lot more than a README.",
  },
  {
    name: "maintainers",
    label: "Maintainers",
    type: "list",
    itemName: "maintainer",
    placeholder: "https://github.com/username",
    hint: "The GitHub profile of everyone who will actually review pull requests during the program.",
  },
  { name: "linkedin", label: "LinkedIn", type: "url" },
  {
    name: "description",
    label: "What is the project",
    type: "textarea",
    rows: 5,
    required: true,
    hint: "What it does, who uses it, and roughly how many of them there are.",
  },
  {
    name: "expectations",
    label: "What do you want out of this winter",
    type: "textarea",
    rows: 5,
    required: true,
    hint: "The areas you want worked on, and what a good outcome looks like to you by the end.",
  },
];

/** The project registration form, with the repository check beside it. */
export default function ApplyForm() {
  return (
    <SubmissionForm
      endpoint={`${BASE_PATH}/api/apply`}
      fields={fields}
      submitLabel="Submit application"
      agreement={{
        name: "agreedToRules",
        label: (
          <>
            I have read the{" "}
            <Link href="/rules" target="_blank" rel="noopener">
              code of conduct and rules
            </Link>{" "}
            and agree to follow them.
          </>
        ),
        missing: "Read the code of conduct and rules, then tick the box to confirm.",
      }}
      successTitle="Application received."
      successBody="We read these by hand, so give us a little time. You will hear back at the email you gave us whether your project is accepted or not, with feedback either way."
      aside={(fill) => (
        <BarCheck
          onUse={(repo) => {
            fill({ repoUrl: `https://github.com/${repo}`, projectName: repo.split("/")[1] });
            document.getElementById("field-projectName")?.scrollIntoView({ block: "center" });
          }}
        />
      )}
    />
  );
}

"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import Link from "@/components/Link";
import { BASE_PATH } from "@/content/site";
import {
  connectGithub,
  disconnectGithub,
  saveProfile,
  signInProblem,
} from "@/lib/account/firebase";
import {
  ABOUT_MAX,
  CUSTOM_DOMAIN_MAX,
  DOMAINS,
  MAX_DOMAINS,
  missingFrom,
  WHY_MAX,
  type ProfileAnswers,
  type ProfileKind,
} from "@/lib/profile-rules";
import CountryPicker from "./CountryPicker";
import FileField from "./FileField";

type Step = "you" | "work" | "proof" | "confirm";

const STEPS: Record<Step, { title: string; lead: string }> = {
  you: { title: "About you", lead: "Who you are, in your own words." },
  work: {
    title: "You and open source",
    lead: "What brings you here and what you like working on.",
  },
  proof: { title: "Your work", lead: "Where maintainers can see what you have done." },
  confirm: { title: "Confirm", lead: "What we need you to agree to before you start." },
};

/** Maintainers are asked different things on two of the steps, so those read differently. */
const FOR_MAINTAINERS: Partial<typeof STEPS> = {
  you: { title: "About you", lead: "How you appear on your project's page." },
  proof: { title: "Your GitHub", lead: "The account contributors will know you by." },
};

/** Which answers each step holds, so a step can be checked and saved by itself. */
const FIELDS: Record<Step, string[]> = {
  you: ["name", "country", "about", "picture", "linkedin", "twitter"],
  work: ["whyOpenSource", "domains"],
  proof: ["github", "resume"],
  confirm: ["adult", "agreed", "terms", "promo"],
};

type Props = {
  kind: ProfileKind;
  /** "setup" walks through the steps once. "edit" shows everything on one page. */
  mode: "setup" | "edit";
  answers: ProfileAnswers;
  github: string | null;
  resume: { id: string; name: string; size: number } | null;
  /** A maintainer's own picture, shown with their project. */
  picture: { id: string; name: string; size: number } | null;
  /** Where to go once setup is finished. */
  next?: string;
};

/**
 * A person's profile: set up a step at a time after signing up, and edited on one page
 * afterwards. Each step is saved as it is finished, so leaving halfway loses nothing.
 * Maintainers are asked for other things: how they appear on their project's page, their
 * GitHub account, and the terms for maintainers.
 */
export default function ProfileSetup({
  kind,
  mode,
  next = "/dashboard",
  resume,
  picture,
  ...initial
}: Props) {
  const router = useRouter();
  const contributor = kind === "contributor";
  const words = (step: Step) => (!contributor && FOR_MAINTAINERS[step]) || STEPS[step];
  const steps: Step[] = contributor
    ? ["you", "work", "proof", "confirm"]
    : ["you", "proof", "confirm"];

  const [answers, setAnswers] = useState(initial.answers);
  const [github, setGithub] = useState(initial.github);
  const [custom, setCustom] = useState("");
  const [adult, setAdult] = useState(false);
  const [agreed, setAgreed] = useState(false);
  const [terms, setTerms] = useState(false);
  const [promo, setPromo] = useState(false);
  const [state, setState] = useState<"idle" | "connecting" | "saving" | "saved">("idle");
  const [problem, setProblem] = useState<{ field: string; message: string } | null>(null);
  const has = { github: Boolean(github), resume: Boolean(resume), picture: Boolean(picture) };

  /** The first thing missing among one step's answers. */
  function missingIn(step: Step) {
    if (step === "confirm") {
      if (!adult)
        return {
          field: "adult",
          message: "You need to be 18 or older by 23 January to take part.",
        };
      if (!agreed)
        return {
          field: "agreed",
          message: "Read the rules and code of conduct, then tick the box.",
        };
      if (!contributor && !terms)
        return {
          field: "terms",
          message: "Read the terms for maintainers, then tick the box to accept them.",
        };
      if (!contributor && !promo)
        return {
          field: "promo",
          message: "Tick the box to let us use your picture and bio in our social media posts.",
        };
      return null;
    }
    return missingFrom(kind, answers, has, FIELDS[step]);
  }

  // Setup opens on the first step that still needs something.
  const [current, setCurrent] = useState<Step>(
    () => steps.find((step) => step === "confirm" || missingIn(step)) ?? "confirm",
  );
  const at = steps.indexOf(current);

  function set<K extends keyof ProfileAnswers>(key: K, value: ProfileAnswers[K]) {
    setAnswers((prev) => ({ ...prev, [key]: value }));
    if (problem?.field === key) setProblem(null);
    setState("idle");
  }

  function toggleDomain(domain: string) {
    const picked = answers.domains.includes(domain);
    if (!picked && answers.domains.length >= MAX_DOMAINS) {
      return setProblem({ field: "domains", message: `Pick ${MAX_DOMAINS} at most.` });
    }
    set(
      "domains",
      picked ? answers.domains.filter((d) => d !== domain) : [...answers.domains, domain],
    );
  }

  function addCustom() {
    const words = custom.trim().replace(/\s+/g, " ");
    if (words.length < 2 || answers.domains.includes(words)) return;
    toggleDomain(words);
    setCustom("");
  }

  async function connect() {
    setProblem(null);
    setState("connecting");
    try {
      setGithub(await connectGithub());
    } catch (failure) {
      setProblem({
        field: "github",
        message: signInProblem(failure) ?? "That did not go through.",
      });
    }
    setState("idle");
  }

  async function disconnect() {
    setProblem(null);
    setState("connecting");
    try {
      await disconnectGithub();
      setGithub(null);
      router.refresh();
    } catch (failure) {
      setProblem({
        field: "github-change",
        message: failure instanceof Error ? failure.message : "That did not go through.",
      });
    }
    setState("idle");
  }

  function fail(found: { field: string; message: string }) {
    setProblem(found);
    document.getElementById(`profile-${found.field}`)?.focus();
  }

  async function send(body: Record<string, unknown>) {
    setState("saving");
    try {
      await saveProfile(body);
      return true;
    } catch (failure) {
      setProblem({
        field: "form",
        message: failure instanceof Error ? failure.message : "Could not save that. Try again.",
      });
      setState("idle");
      return false;
    }
  }

  async function onward(event: React.FormEvent) {
    event.preventDefault();
    setProblem(null);
    const found = missingIn(current);
    if (found) return fail(found);

    if (current === "confirm") {
      if (await send({ ...answers, adult, agreed, terms, promo, finish: true })) {
        // A full load, so the server renders the next page with the finished profile.
        window.location.assign(BASE_PATH + next);
      }
      return;
    }
    // Only this step's answers are sent: the others may still be half-written.
    const mine = Object.fromEntries(
      FIELDS[current]
        .filter((f) => f in answers)
        .map((f) => [f, answers[f as keyof ProfileAnswers]]),
    );
    if (Object.keys(mine).length && !(await send(mine))) return;
    setState("idle");
    setCurrent(steps[at + 1]);
    window.scrollTo({ top: 0 });
  }

  async function saveAll(event: React.FormEvent) {
    event.preventDefault();
    setProblem(null);
    const found = missingFrom(kind, answers, has);
    if (found) return fail(found);
    if (await send(answers)) {
      setState("saved");
      router.refresh();
    }
  }

  // A complaint about GitHub or the résumé stops being true the moment one arrives, which
  // happens outside this form's own state.
  const settled = (field: string) =>
    (field === "github" && has.github) ||
    (field === "resume" && has.resume) ||
    (field === "picture" && has.picture);
  const issue = (field: string) =>
    problem?.field === field &&
    !settled(field) && (
      <p id={`profile-${field}-problem`} className="field-problem" role="alert">
        {problem.message}
      </p>
    );

  const sections: Record<Step, React.ReactNode> = {
    you: (
      <>
        <div>
          <label htmlFor="profile-name" className="field-label">
            {contributor ? "Your name" : "Display name"}
          </label>
          {!contributor && (
            <p className="field-hint">Shown on your project&apos;s page, as you want it read.</p>
          )}
          <input
            id="profile-name"
            className="input"
            value={answers.name}
            maxLength={120}
            autoComplete="name"
            aria-invalid={problem?.field === "name" || undefined}
            onChange={(e) => set("name", e.target.value)}
          />
          {issue("name")}
        </div>
        <div>
          <label htmlFor="profile-country" className="field-label">
            Country
          </label>
          <CountryPicker
            id="profile-country"
            value={answers.country}
            invalid={problem?.field === "country"}
            onChange={(code) => set("country", code)}
          />
          {issue("country")}
        </div>
        {!contributor && (
          <>
            <div>
              <p className="field-label">Your picture</p>
              <p className="field-hint">
                Shown beside your name on your project&apos;s page. A PNG, JPG or WebP, up to 1 MB.
              </p>
              <div className="profile-resume" id="profile-picture" tabIndex={-1}>
                <FileField
                  endpoint="/api/me/picture"
                  label="your picture"
                  kind="picture"
                  file={picture}
                  removable={mode === "setup"}
                />
              </div>
              {issue("picture")}
            </div>
            <div>
              <label htmlFor="profile-linkedin" className="field-label">
                LinkedIn <span className="field-optional">optional</span>
              </label>
              <input
                id="profile-linkedin"
                className="input"
                inputMode="url"
                placeholder="linkedin.com/in/yourname"
                value={answers.linkedin}
                maxLength={200}
                autoComplete="off"
                aria-invalid={problem?.field === "linkedin" || undefined}
                onChange={(e) => set("linkedin", e.target.value)}
              />
              {issue("linkedin")}
            </div>
            <div>
              <label htmlFor="profile-twitter" className="field-label">
                X (Twitter) <span className="field-optional">optional</span>
              </label>
              <input
                id="profile-twitter"
                className="input"
                placeholder="@yourname"
                value={answers.twitter}
                maxLength={100}
                autoComplete="off"
                aria-invalid={problem?.field === "twitter" || undefined}
                onChange={(e) => set("twitter", e.target.value)}
              />
              {issue("twitter")}
            </div>
          </>
        )}
        <div>
          <label htmlFor="profile-about" className="field-label">
            {contributor ? "About you" : "Short bio"}
          </label>
          <p className="field-hint">
            {contributor
              ? "What you study or do, what you have built, what you are curious about. A few sentences."
              : "Who you are and what you work on, in a few sentences. Shown on your project's page."}
          </p>
          <textarea
            id="profile-about"
            className="input"
            rows={5}
            value={answers.about}
            maxLength={ABOUT_MAX}
            aria-invalid={problem?.field === "about" || undefined}
            onChange={(e) => set("about", e.target.value)}
          />
          <p className="profile-count">
            {answers.about.length} of {ABOUT_MAX}
          </p>
          {issue("about")}
        </div>
      </>
    ),
    work: (
      <>
        <div>
          <label htmlFor="profile-whyOpenSource" className="field-label">
            Why open source?
          </label>
          <p className="field-hint">
            What draws you to it, and what you hope to get out of this winter. There is no right
            answer.
          </p>
          <textarea
            id="profile-whyOpenSource"
            className="input"
            rows={5}
            value={answers.whyOpenSource}
            maxLength={WHY_MAX}
            aria-invalid={problem?.field === "whyOpenSource" || undefined}
            onChange={(e) => set("whyOpenSource", e.target.value)}
          />
          <p className="profile-count">
            {answers.whyOpenSource.length} of {WHY_MAX}
          </p>
          {issue("whyOpenSource")}
        </div>
        <fieldset>
          <legend className="field-label">What do you like working on?</legend>
          <p className="field-hint">
            Pick up to {MAX_DOMAINS}. Maintainers see these beside your name.
          </p>
          <div className="domains">
            {DOMAINS.map((domain, i) => (
              <button
                key={domain.id}
                id={i === 0 ? "profile-domains" : undefined}
                type="button"
                className="domain"
                aria-pressed={answers.domains.includes(domain.id)}
                onClick={() => toggleDomain(domain.id)}
              >
                <b>{domain.label}</b>
                <span>{domain.examples}</span>
              </button>
            ))}
            {answers.domains
              .filter((domain) => !DOMAINS.some((item) => item.id === domain))
              .map((domain) => (
                <button
                  key={domain}
                  type="button"
                  className="domain"
                  aria-pressed
                  onClick={() => toggleDomain(domain)}
                >
                  <b>{domain}</b>
                  <span>Added by you. Press to remove.</span>
                </button>
              ))}
          </div>
          <div className="domain-custom">
            <label htmlFor="profile-custom" className="sr-only">
              Something else you like working on
            </label>
            <input
              id="profile-custom"
              className="input"
              placeholder="Something else, for example Embedded or Game engines"
              value={custom}
              maxLength={CUSTOM_DOMAIN_MAX}
              onChange={(e) => setCustom(e.target.value)}
              onKeyDown={(e) => {
                // Enter adds it, instead of sending the whole step.
                if (e.key === "Enter") {
                  e.preventDefault();
                  addCustom();
                }
              }}
            />
            <button
              type="button"
              className="btn btn-line"
              onClick={addCustom}
              disabled={custom.trim().length < 2}
            >
              Add
            </button>
          </div>
          {issue("domains")}
        </fieldset>
      </>
    ),
    proof: (
      <>
        <div>
          <p className="field-label">GitHub account</p>
          {/* For a maintainer the line above the fields has already said why. */}
          {contributor && (
            <p className="field-hint">
              Maintainers choose contributors by the work they did, so we need to know which GitHub
              account is yours.
            </p>
          )}
          {github ? (
            <p className="account-github">
              Connected as{" "}
              <a href={`https://github.com/${github}`} target="_blank" rel="noopener noreferrer">
                {github}
              </a>
              <button
                type="button"
                className="dash-quiet account-github-change"
                onClick={disconnect}
                disabled={state === "connecting"}
              >
                {state === "connecting" ? "Disconnecting" : "Not this one? Disconnect"}
              </button>
            </p>
          ) : (
            <button
              id="profile-github"
              type="button"
              className="btn btn-line mt-3"
              onClick={connect}
              disabled={state === "connecting"}
            >
              {state === "connecting" ? "Waiting for GitHub" : "Connect GitHub"}
            </button>
          )}
          {issue("github")}
          {issue("github-change")}
        </div>
        {contributor && (
          <div>
            <p className="field-label">Résumé</p>
            <p className="field-hint">
              Uploaded once, and shown to the maintainers of the projects you apply to. A PDF or a
              document, up to 1 MB.
            </p>
            <div className="profile-resume" id="profile-resume" tabIndex={-1}>
              <FileField
                endpoint="/api/me/resume"
                label="résumé"
                file={resume}
                removable={mode === "setup"}
              />
            </div>
            {issue("resume")}
          </div>
        )}
      </>
    ),
    confirm: (
      <div className="grid gap-4">
        <label className="agree">
          <input
            id="profile-adult"
            type="checkbox"
            checked={adult}
            onChange={(e) => setAdult(e.target.checked)}
          />
          <span>I will be 18 or older on 23 January.</span>
        </label>
        {issue("adult")}
        <label className="agree">
          <input
            id="profile-agreed"
            type="checkbox"
            checked={agreed}
            onChange={(e) => setAgreed(e.target.checked)}
          />
          <span>
            I have read the{" "}
            <Link href="/rules" target="_blank" rel="noopener">
              code of conduct and rules
            </Link>{" "}
            and agree to follow them.
          </span>
        </label>
        {issue("agreed")}
        {!contributor && (
          <>
            <label className="agree">
              <input
                id="profile-terms"
                type="checkbox"
                checked={terms}
                onChange={(e) => setTerms(e.target.checked)}
              />
              <span>
                I have read and accept the{" "}
                <Link href="/terms#maintainers" target="_blank" rel="noopener">
                  terms for maintainers
                </Link>
                .
              </span>
            </label>
            {issue("terms")}
            <label className="agree">
              <input
                id="profile-promo"
                type="checkbox"
                checked={promo}
                onChange={(e) => setPromo(e.target.checked)}
              />
              <span>
                I give my consent to use my profile picture and bio for social media promotions.
              </span>
            </label>
            {issue("promo")}
          </>
        )}
      </div>
    ),
  };

  if (mode === "edit") {
    return (
      <form onSubmit={saveAll} className="profile-edit" noValidate>
        {steps
          .filter((step) => step !== "confirm")
          .map((step) => (
            <section key={step} className="profile-card">
              <h2>{words(step).title}</h2>
              <div className="profile-fields">{sections[step]}</div>
            </section>
          ))}
        {issue("form")}
        <div className="documents-actions">
          <button type="submit" className="btn btn-solid" disabled={state === "saving"}>
            {state === "saving" ? "Saving" : "Save profile"}
          </button>
          <p role="status" className="documents-state">
            {state === "saved" ? "Saved." : ""}
          </p>
        </div>
      </form>
    );
  }

  return (
    <div className="profile-setup">
      <ol className="profile-steps" aria-label="Steps">
        {steps.map((step, i) => (
          <li
            key={step}
            data-state={i < at ? "done" : i === at ? "current" : "ahead"}
            aria-current={i === at ? "step" : undefined}
          >
            {i < at ? (
              // Earlier steps can be gone back to. Later ones wait their turn.
              <button type="button" onClick={() => (setProblem(null), setCurrent(step))}>
                {words(step).title}
              </button>
            ) : (
              <span>{words(step).title}</span>
            )}
          </li>
        ))}
      </ol>

      <form onSubmit={onward} className="profile-card" noValidate>
        <p className="profile-progress">
          Step {at + 1} of {steps.length}
        </p>
        <h2>{words(current).title}</h2>
        <p className="profile-lead">{words(current).lead}</p>
        {contributor && (
          <p className="field-hint profile-note">
            Organisers and maintainers read this, and it may be used in evaluating you.
          </p>
        )}
        <div className="profile-fields">{sections[current]}</div>
        {issue("form")}
        <div className="profile-actions">
          {at > 0 && (
            <button
              type="button"
              className="btn btn-line"
              onClick={() => (setProblem(null), setCurrent(steps[at - 1]))}
            >
              Back
            </button>
          )}
          <button
            type="submit"
            className="btn btn-solid"
            // On the last step the button comes alive once every box is ticked.
            disabled={
              state === "saving" || (current === "confirm" && Boolean(missingIn("confirm")))
            }
          >
            {state === "saving" ? "Saving" : current === "confirm" ? "Finish" : "Save and continue"}
          </button>
        </div>
      </form>
    </div>
  );
}

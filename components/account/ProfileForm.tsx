"use client";

import { useState } from "react";
import Link from "@/components/Link";
import { BASE_PATH } from "@/content/site";
import { connectGithub, saveProfile, signInProblem } from "@/lib/account/firebase";

type Props = {
  name: string;
  country: string;
  github: string | null;
  next: string;
};

/** The one-time profile: who you are, your GitHub account, and the two confirmations. */
export default function ProfileForm({ next, ...initial }: Props) {
  const [name, setName] = useState(initial.name);
  const [country, setCountry] = useState(initial.country);
  const [github, setGithub] = useState(initial.github);
  const [adult, setAdult] = useState(false);
  const [agreed, setAgreed] = useState(false);
  const [state, setState] = useState<"idle" | "connecting" | "saving">("idle");
  const [problems, setProblems] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);

  async function connect() {
    setError(null);
    setState("connecting");
    try {
      setGithub(await connectGithub());
      setProblems((prev) =>
        Object.fromEntries(Object.entries(prev).filter(([key]) => key !== "github")),
      );
    } catch (problem) {
      setError(signInProblem(problem));
    }
    setState("idle");
  }

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);

    // Checked here first, so nothing is sent until it can be accepted.
    const found: Record<string, string> = {};
    if (name.trim().length < 2) found.name = "Add your name.";
    if (country.trim().length < 2) found.country = "Add your country.";
    if (!github) found.github = "Connect your GitHub account.";
    if (!adult) found.adult = "You need to be 18 or older by 9 January to take part.";
    if (!agreed) found.agreed = "Read the rules and code of conduct, then tick the box.";
    setProblems(found);
    const first = Object.keys(found)[0];
    if (first) {
      document.getElementById(`profile-${first}`)?.focus();
      return;
    }

    setState("saving");
    try {
      await saveProfile({ name, country, adult, agreed });
      window.location.assign(BASE_PATH + next);
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : "Could not save that. Try again.");
      setState("idle");
    }
  }

  const problem = (key: string) =>
    problems[key] && (
      <p id={`profile-${key}-problem`} className="field-problem">
        {problems[key]}
      </p>
    );

  return (
    <form onSubmit={onSubmit} className="grid gap-7" noValidate>
      <div>
        <label htmlFor="profile-name" className="field-label">
          Your name
        </label>
        <p className="field-hint">As you would like maintainers to see it.</p>
        <input
          id="profile-name"
          className="input"
          value={name}
          maxLength={120}
          autoComplete="name"
          aria-invalid={problems.name ? true : undefined}
          onChange={(e) => setName(e.target.value)}
        />
        {problem("name")}
      </div>

      <div>
        <label htmlFor="profile-country" className="field-label">
          Country
        </label>
        <input
          id="profile-country"
          className="input"
          value={country}
          maxLength={80}
          autoComplete="country-name"
          aria-invalid={problems.country ? true : undefined}
          onChange={(e) => setCountry(e.target.value)}
        />
        {problem("country")}
      </div>

      <div>
        <p className="field-label">GitHub account</p>
        <p className="field-hint">
          Maintainers choose contributors by the work they did, so we need to know which GitHub
          account is yours.
        </p>
        {github ? (
          <p className="account-github">
            Connected as{" "}
            <a href={`https://github.com/${github}`} target="_blank" rel="noopener noreferrer">
              {github}
            </a>
          </p>
        ) : (
          <button
            id="profile-github"
            type="button"
            className="btn btn-line mt-3"
            onClick={connect}
            disabled={state !== "idle"}
          >
            {state === "connecting" ? "Waiting for GitHub" : "Connect GitHub"}
          </button>
        )}
        {problem("github")}
      </div>

      <div className="grid gap-4">
        <label className="agree">
          <input
            id="profile-adult"
            type="checkbox"
            checked={adult}
            onChange={(e) => setAdult(e.target.checked)}
          />
          <span>I will be 18 or older on 9 January.</span>
        </label>
        {problem("adult")}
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
        {problem("agreed")}
      </div>

      {error && (
        <p role="alert" className="text-[0.9375rem] text-danger-ink">
          {error}
        </p>
      )}

      <div>
        <button type="submit" className="btn btn-solid" disabled={state !== "idle"}>
          {state === "saving" ? "Saving" : "Save and continue"}
        </button>
      </div>
    </form>
  );
}

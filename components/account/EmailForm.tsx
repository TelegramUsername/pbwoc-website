"use client";

import { useState } from "react";
import { sendPasswordReset, signInProblem, signInWithEmail } from "@/lib/account/firebase";
import { EMAIL_PATTERN } from "@/lib/validate";

const MIN_PASSWORD = 8;

type Props = {
  /** Which side of the page this form is on. Sign-up creates the account. */
  mode: "signin" | "signup";
  /** A maintainer's sign-in link: the email is the one it was sent to and cannot be changed. */
  invite: { token: string; email: string } | null;
  /** True while any sign-in on the page is under way. */
  locked: boolean;
  onStart: () => void;
  onDone: (result: { profileDone: boolean } | null) => void;
};

/** Signing in or signing up with an email address and a password. */
export default function EmailForm({ mode, invite, locked, onStart, onDone }: Props) {
  const [email, setEmail] = useState(invite?.email ?? "");
  const [password, setPassword] = useState("");
  const [problems, setProblems] = useState<{ email?: string; password?: string }>({});
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [working, setWorking] = useState(false);
  const creating = mode === "signup";

  function emailProblem() {
    return EMAIL_PATTERN.test(email.trim()) ? undefined : "Add your email address.";
  }

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setNotice(null);

    const found = {
      email: emailProblem(),
      password: !password
        ? "Add your password."
        : creating && password.length < MIN_PASSWORD
          ? `Use at least ${MIN_PASSWORD} characters.`
          : undefined,
    };
    setProblems(found);
    if (found.email || found.password) {
      document.getElementById(`${mode}-${found.email ? "email" : "password"}`)?.focus();
      return;
    }

    setWorking(true);
    onStart();
    try {
      onDone(await signInWithEmail(email.trim(), password, creating, invite?.token));
    } catch (problem) {
      setError(signInProblem(problem));
      setWorking(false);
      onDone(null);
    }
  }

  async function reset() {
    setError(null);
    setNotice(null);
    const problem = emailProblem();
    setProblems({ email: problem && "Add your email address first, then press this again." });
    if (problem) return document.getElementById(`${mode}-email`)?.focus();
    try {
      await sendPasswordReset(email.trim());
      setNotice("If that address has an account, a link to choose a new password is on its way.");
    } catch (failure) {
      setError(signInProblem(failure));
    }
  }

  return (
    <form onSubmit={onSubmit} className="auth-email" noValidate>
      <div>
        <label htmlFor={`${mode}-email`} className="field-label">
          Email
        </label>
        <input
          id={`${mode}-email`}
          type="email"
          className="input"
          autoComplete="email"
          readOnly={Boolean(invite)}
          value={email}
          aria-invalid={problems.email ? true : undefined}
          aria-describedby={problems.email ? `${mode}-email-problem` : undefined}
          onChange={(e) => setEmail(e.target.value)}
        />
        {problems.email && (
          <p id={`${mode}-email-problem`} className="field-problem">
            {problems.email}
          </p>
        )}
      </div>

      <div>
        <label htmlFor={`${mode}-password`} className="field-label">
          Password
        </label>
        <input
          id={`${mode}-password`}
          type="password"
          className="input"
          autoComplete={creating ? "new-password" : "current-password"}
          value={password}
          aria-invalid={problems.password ? true : undefined}
          aria-describedby={problems.password ? `${mode}-password-problem` : undefined}
          onChange={(e) => setPassword(e.target.value)}
        />
        {problems.password && (
          <p id={`${mode}-password-problem`} className="field-problem">
            {problems.password}
          </p>
        )}
      </div>

      {error && (
        <p className="auth-error" role="alert">
          {error}
        </p>
      )}
      {notice && (
        <p className="auth-notice" role="status">
          {notice}
        </p>
      )}

      <div className="auth-email-actions">
        <button type="submit" className="btn btn-solid" disabled={locked}>
          {working ? "One moment" : creating ? "Create account" : "Sign in"}
        </button>
        {!creating && (
          <button type="button" className="auth-forgot" onClick={reset} disabled={locked}>
            Forgot your password?
          </button>
        )}
      </div>
    </form>
  );
}

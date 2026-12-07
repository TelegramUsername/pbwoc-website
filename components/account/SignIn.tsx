"use client";

import { useSearchParams } from "next/navigation";
import { useState, type CSSProperties } from "react";
import EmailForm from "@/components/account/EmailForm";
import Link from "@/components/Link";
import { LogoMark } from "@/components/Logo";
import { BASE_PATH } from "@/content/site";
import { signIn, signInConfigured, signInProblem, type Provider } from "@/lib/account/firebase";

type Mode = "signin" | "signup";

const SIDES: Record<Mode, { title: string; lead: string }> = {
  signin: {
    title: "Sign in",
    lead: "Welcome back. Sign in the same way you signed up.",
  },
  signup: {
    title: "Create your account",
    lead: "Sign up with Google, GitHub or your email. After that you fill in a short profile and connect GitHub.",
  },
};

/** What the dark panel says while each side is showing: an invitation to the other one. */
const PANEL: Record<Mode, { title: string; body: string; action: string }> = {
  signin: {
    title: "New to PBWoC?",
    body: "Create an account to apply to projects when the contribution window opens.",
    action: "Create an account",
  },
  signup: {
    title: "Been here before?",
    body: "Sign in to pick up where you left off.",
    action: "Sign in",
  },
};

// Written out rather than randomised, so the server and the browser draw the same snow.
const FLAKES = [
  [5, 3, 11, 0],
  [12, 2, 15, -7],
  [20, 4, 10, -3],
  [28, 2, 13, -10],
  [36, 3, 16, -1],
  [44, 2, 11, -6],
  [52, 4, 14, -12],
  [60, 3, 10, -2],
  [68, 2, 15, -8],
  [76, 3, 12, -4],
  [84, 2, 14, -11],
  [91, 4, 11, -5],
  [96, 3, 16, -9],
].map(([x, size, seconds, delay], i) => ({
  "--x": `${x}%`,
  "--s": `${size}px`,
  "--t": `${seconds}s`,
  "--d": `${delay}s`,
  "--o": size / 7,
  "--rest": `${(i * 41) % 92}%`,
})) as CSSProperties[];

function Mark({ provider }: { provider: Provider }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className="auth-mark">
      {provider === "github" ? (
        <path
          fill="currentColor"
          d="M12 1.5a10.5 10.5 0 0 0-3.32 20.46c.53.1.72-.23.72-.5v-1.96c-2.92.63-3.54-1.24-3.54-1.24-.48-1.21-1.17-1.54-1.17-1.54-.95-.65.07-.64.07-.64 1.06.08 1.61 1.08 1.61 1.08.94 1.6 2.46 1.14 3.06.87.1-.68.37-1.14.67-1.4-2.33-.27-4.78-1.17-4.78-5.19 0-1.15.41-2.08 1.08-2.82-.1-.26-.47-1.33.1-2.78 0 0 .88-.28 2.89 1.08a10 10 0 0 1 5.26 0c2-1.36 2.88-1.08 2.88-1.08.58 1.45.22 2.52.11 2.78.67.74 1.08 1.67 1.08 2.82 0 4.03-2.46 4.92-4.8 5.18.38.33.72.97.72 1.96v2.9c0 .28.19.6.72.5A10.5 10.5 0 0 0 12 1.5Z"
        />
      ) : (
        <path
          fill="currentColor"
          d="M12.18 10.4v3.4h4.74c-.2 1.22-1.43 3.58-4.74 3.58a5.38 5.38 0 0 1 0-10.76c1.7 0 2.83.72 3.48 1.34l2.37-2.28A8.4 8.4 0 0 0 12.18 3.4a8.6 8.6 0 1 0 0 17.2c4.96 0 8.26-3.49 8.26-8.4 0-.56-.06-1-.14-1.8h-8.12Z"
        />
      )}
    </svg>
  );
}

/**
 * Sign-in and sign-up on one page. With provider buttons the two are the same action, so
 * the sides differ in what they say, and a dark panel slides across to cover whichever is
 * not in use.
 */
export default function SignIn({
  next,
  invite,
  expired,
}: {
  next: string;
  /** Set when the page was opened from a maintainer's personal sign-in link. */
  invite: { token: string; email: string } | null;
  /** The address carried a sign-in link that is forged or too old. */
  expired: boolean;
}) {
  // The mode lives in the address, so the back button and shared links carry it.
  const mode: Mode = useSearchParams().get("mode") === "signup" ? "signup" : "signin";
  const [busy, setBusy] = useState<Provider | "email" | null>(null);
  const [error, setError] = useState<string | null>(null);

  function switchTo(to: Mode) {
    const url = new URL(window.location.href);
    if (to === "signup") url.searchParams.set("mode", "signup");
    else url.searchParams.delete("mode");
    window.history.pushState(null, "", url);
    setError(null);
  }

  function finish({ profileDone }: { profileDone: boolean }) {
    const to = profileDone ? next : `/welcome?next=${encodeURIComponent(next)}`;
    // A full load, so the server renders the next page with the new session.
    window.location.assign(BASE_PATH + to);
  }

  async function choose(provider: Provider) {
    setError(null);
    setBusy(provider);
    try {
      finish(await signIn(provider, invite?.token));
    } catch (problem) {
      setError(signInProblem(problem));
      setBusy(null);
    }
  }

  const other: Mode = mode === "signin" ? "signup" : "signin";

  return (
    <div className="auth" data-mode={mode}>
      <p className="sr-only" role="status">
        {SIDES[mode].title}
      </p>

      {(["signin", "signup"] as const).map((side) => (
        <section key={side} className="auth-side" data-side={side} inert={mode !== side}>
          <h1 className="auth-title">{SIDES[side].title}</h1>
          <p className="auth-lead">{SIDES[side].lead}</p>
          {invite && (
            <p className="auth-invited">
              You were invited as a maintainer.{" "}
              {side === "signup" ? "Set a password for" : "Sign in as"} <b>{invite.email}</b>, or
              continue with Google using that address.
            </p>
          )}
          {expired && (
            <p className="auth-invited">
              That sign-in link has expired. Write to us and we will send you a new one.
            </p>
          )}

          <div className="auth-buttons">
            {(["google", "github"] as const).map((provider) => (
              <button
                key={provider}
                type="button"
                className="btn btn-line auth-button"
                disabled={busy !== null || !signInConfigured}
                onClick={() => choose(provider)}
              >
                <Mark provider={provider} />
                {busy === provider
                  ? "Waiting for the sign-in window"
                  : `Continue with ${provider === "google" ? "Google" : "GitHub"}`}
              </button>
            ))}
          </div>

          {!signInConfigured && <p className="auth-error">Sign-in is not set up yet.</p>}
          {error && mode === side && (
            <p className="auth-error" role="alert">
              {error}
            </p>
          )}

          <p className="auth-or">
            <span>or with your email</span>
          </p>
          <EmailForm
            mode={side}
            invite={invite}
            locked={busy !== null || !signInConfigured}
            onStart={() => {
              setError(null);
              setBusy("email");
            }}
            onDone={(result) => (result ? finish(result) : setBusy(null))}
          />

          <p className="auth-small">
            By continuing you agree to follow the{" "}
            <Link href="/rules" target="_blank" rel="noopener">
              rules and code of conduct
            </Link>
            .
          </p>
        </section>
      ))}

      <aside className="auth-panel on-ink">
        <div aria-hidden className="auth-snow">
          {FLAKES.map((flake, i) => (
            <span key={i} style={flake} />
          ))}
        </div>
        <LogoMark height={44} />
        <div className="auth-invites">
          {(["signin", "signup"] as const).map((side) => (
            <div key={side} className="auth-invite" data-for={side} aria-hidden={mode !== side}>
              <p className="auth-invite-title">{PANEL[side].title}</p>
              <p className="auth-invite-body">{PANEL[side].body}</p>
            </div>
          ))}
        </div>
        {/* One button whose words change, so keyboard focus stays put through the switch. */}
        <button type="button" className="btn btn-green" onClick={() => switchTo(other)}>
          {PANEL[mode].action}
        </button>
      </aside>
    </div>
  );
}

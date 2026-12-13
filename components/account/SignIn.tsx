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

/**
 * Each provider's own mark, drawn as its brand guidelines give it: Google's "G" in its four
 * colours on a white button, GitHub's mark in white on a dark one. Neither is recoloured.
 */
function Mark({ provider }: { provider: Provider }) {
  if (provider === "github") {
    return (
      <svg viewBox="0 0 16 16" aria-hidden className="auth-mark">
        <path
          fill="#fff"
          d="M8 0c4.42 0 8 3.58 8 8a8.013 8.013 0 0 1-5.45 7.59c-.4.08-.55-.17-.55-.38 0-.27.01-1.13.01-2.2 0-.75-.25-1.23-.54-1.48 1.78-.2 3.65-.88 3.65-3.95 0-.88-.31-1.59-.82-2.15.08-.2.36-1.02-.08-2.12 0 0-.67-.22-2.2.82-.64-.18-1.32-.27-2-.27-.68 0-1.36.09-2 .27-1.53-1.03-2.2-.82-2.2-.82-.44 1.1-.16 1.92-.08 2.12-.51.56-.82 1.28-.82 2.15 0 3.06 1.86 3.75 3.64 3.95-.23.2-.44.55-.51 1.07-.46.21-1.61.55-2.33-.66-.15-.24-.6-.83-1.23-.82-.67.01-.27.38.01.53.34.19.73.9.82 1.13.16.45.68 1.31 2.69.94 0 .67.01 1.3.01 1.49 0 .21-.15.45-.55.38A7.995 7.995 0 0 1 0 8c0-4.42 3.58-8 8-8Z"
        />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 18 18" aria-hidden className="auth-mark">
      <path
        fill="#4285F4"
        d="M17.64 9.2c0-.637-.057-1.251-.164-1.84H9v3.481h4.844c-.209 1.125-.843 2.078-1.796 2.717v2.258h2.908c1.702-1.567 2.684-3.874 2.684-6.615Z"
      />
      <path
        fill="#34A853"
        d="M9 18c2.43 0 4.467-.806 5.956-2.18l-2.908-2.259c-.806.54-1.837.86-3.048.86-2.344 0-4.328-1.584-5.036-3.711H.957v2.332A8.997 8.997 0 0 0 9 18Z"
      />
      <path
        fill="#FBBC05"
        d="M3.964 10.71A5.41 5.41 0 0 1 3.682 9c0-.593.102-1.17.282-1.71V4.958H.957A8.996 8.996 0 0 0 0 9c0 1.452.348 2.827.957 4.042l3.007-2.332Z"
      />
      <path
        fill="#EA4335"
        d="M9 3.58c1.321 0 2.508.454 3.44 1.345l2.582-2.58C13.463.891 11.426 0 9 0A8.997 8.997 0 0 0 .957 4.958L3.964 7.29C4.672 5.163 6.656 3.58 9 3.58Z"
      />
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
  signedInAs = null,
}: {
  next: string;
  /** Set when the page was opened from a maintainer's personal sign-in link. */
  invite: { token: string; email: string } | null;
  /** The address carried a sign-in link that is forged or too old. */
  expired: boolean;
  /** The account this browser is already signed in to, when a link for another one was opened. */
  signedInAs?: string | null;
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
              {signedInAs && signedInAs.toLowerCase() !== invite.email && (
                <>
                  {" "}
                  You are signed in as {signedInAs} at the moment. Signing in here switches you to
                  the maintainer account.
                </>
              )}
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
                className="auth-button"
                data-provider={provider}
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

import { BASE_PATH } from "@/content/site";

export type Provider = "google" | "github";

const config = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
};

export const signInConfigured = Boolean(config.apiKey && config.authDomain && config.projectId);

// Firebase is only needed once somebody presses a sign-in button, so it is loaded then
// and stays out of every other page.
async function firebase() {
  const [{ getApp, getApps, initializeApp }, auth] = await Promise.all([
    import("firebase/app"),
    import("firebase/auth"),
  ]);
  const app = getApps().length ? getApp() : initializeApp(config);
  return { auth, instance: auth.getAuth(app) };
}

/** Firebase's error codes, in words for the person signing in. */
export function signInProblem(error: unknown): string | null {
  const code = (error as { code?: string })?.code ?? "";
  if (code === "auth/popup-closed-by-user" || code === "auth/cancelled-popup-request") {
    return "Sign-in was cancelled.";
  }
  if (code === "auth/popup-blocked") {
    return "Your browser blocked the sign-in window. Allow pop-ups for this site, then try again.";
  }
  if (code === "auth/account-exists-with-different-credential") {
    return "That email already has an account with the other sign-in option. Use that one, then connect this from your profile.";
  }
  if (code === "auth/credential-already-in-use") {
    return "That GitHub account is already connected to another PBWoC account.";
  }
  if (code === "auth/network-request-failed") {
    return "Could not reach the sign-in service. Check your connection.";
  }
  return error instanceof Error && !code ? error.message : "Sign-in did not go through. Try again.";
}

async function send(path: string, method: string, body?: unknown) {
  const response = await fetch(`${BASE_PATH}${path}`, {
    method,
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(payload.error ?? "That did not go through. Try again.");
  return payload;
}

/**
 * Opens the provider's sign-in window, then swaps what Firebase hands back for our own
 * session cookie. Says whether the one-time profile has been filled in.
 */
export async function signIn(provider: Provider): Promise<{ profileDone: boolean }> {
  const { auth, instance } = await firebase();
  const source =
    provider === "google" ? new auth.GoogleAuthProvider() : new auth.GithubAuthProvider();
  const result = await auth.signInWithPopup(instance, source);
  const githubToken =
    provider === "github"
      ? auth.GithubAuthProvider.credentialFromResult(result)?.accessToken
      : undefined;
  return send("/api/session", "POST", { idToken: await result.user.getIdToken(), githubToken });
}

/** Connects a GitHub account to the person already signed in. Returns the username. */
export async function connectGithub(): Promise<string> {
  const { auth, instance } = await firebase();
  // Firebase restores who is signed in a moment after the page loads.
  await instance.authStateReady();
  // The session cookie can outlive Firebase's own memory of the sign-in.
  if (!instance.currentUser) throw new Error("Sign in again to connect GitHub.");
  const result = await auth.linkWithPopup(instance.currentUser, new auth.GithubAuthProvider());
  const token = auth.GithubAuthProvider.credentialFromResult(result)?.accessToken;
  return (await send("/api/me/github", "POST", { token })).github;
}

export async function signOut() {
  const { auth, instance } = await firebase();
  await Promise.allSettled([auth.signOut(instance), send("/api/session", "DELETE")]);
}

export const saveProfile = (profile: unknown) => send("/api/me", "PATCH", profile);

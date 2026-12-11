import { send } from "./api";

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
  if (
    code === "auth/invalid-credential" ||
    code === "auth/wrong-password" ||
    code === "auth/user-not-found"
  ) {
    return "That email and password do not match an account.";
  }
  if (code === "auth/email-already-in-use") {
    return "That email already has an account. Sign in instead.";
  }
  if (code === "auth/invalid-email") return "That email address does not look valid.";
  if (code === "auth/weak-password") return "Use a longer password.";
  if (code === "auth/too-many-requests") {
    return "Too many attempts. Wait a few minutes, or reset your password.";
  }
  if (code === "auth/user-disabled") return "This account has been blocked.";
  if (code === "auth/operation-not-allowed") return "Signing in with email is not switched on yet.";
  if (code === "auth/network-request-failed") {
    return "Could not reach the sign-in service. Check your connection.";
  }
  return error instanceof Error && !code ? error.message : "Sign-in did not go through. Try again.";
}

/**
 * Opens the provider's sign-in window, then swaps what Firebase hands back for our own
 * session cookie. Says whether the one-time profile has been filled in.
 */
export async function signIn(
  provider: Provider,
  invite?: string,
): Promise<{ profileDone: boolean }> {
  const { auth, instance } = await firebase();
  const source =
    provider === "google" ? new auth.GoogleAuthProvider() : new auth.GithubAuthProvider();
  const result = await auth.signInWithPopup(instance, source);
  const githubToken =
    provider === "github"
      ? auth.GithubAuthProvider.credentialFromResult(result)?.accessToken
      : undefined;
  return send("/api/session", "POST", {
    idToken: await result.user.getIdToken(),
    githubToken,
    invite,
  });
}

/**
 * Signs in with an email and password, or creates the account when `create` is set. A new
 * account is sent a link to confirm the address.
 */
export async function signInWithEmail(
  email: string,
  password: string,
  create: boolean,
  invite?: string,
): Promise<{ profileDone: boolean }> {
  const { auth, instance } = await firebase();
  const result = create
    ? await auth.createUserWithEmailAndPassword(instance, email, password)
    : await auth.signInWithEmailAndPassword(instance, email, password);
  // Not waited for: a slow or failed email must not hold up signing in.
  if (create) auth.sendEmailVerification(result.user).catch(() => {});
  return send("/api/session", "POST", { idToken: await result.user.getIdToken(), invite });
}

/** Emails a link to choose a new password. Says nothing about whether the address exists. */
export async function sendPasswordReset(email: string) {
  const { auth, instance } = await firebase();
  await auth.sendPasswordResetEmail(instance, email).catch((error) => {
    // An unknown address is not reported, so this cannot be used to look accounts up.
    if ((error as { code?: string }).code !== "auth/user-not-found") throw error;
  });
}

/** Connects a GitHub account to the person already signed in. Returns the username. */
export async function connectGithub(): Promise<string> {
  const { auth, instance } = await firebase();
  // Firebase restores who is signed in a moment after the page loads.
  await instance.authStateReady();
  // The session cookie can outlive Firebase's own memory of the sign-in.
  if (!instance.currentUser) throw new Error("Sign in again to connect GitHub.");
  let token: string | undefined;
  try {
    const result = await auth.linkWithPopup(instance.currentUser, new auth.GithubAuthProvider());
    token = auth.GithubAuthProvider.credentialFromResult(result)?.accessToken;
  } catch (error) {
    // Firebase will not attach a GitHub account whose email, or which itself, belongs to a
    // different sign-in of its own. That is its bookkeeping, not ours: all we need is for
    // GitHub to say whose account this is, and the refusal still carries GitHub's token.
    // Whether the account may be connected is then decided by our own server.
    const code = (error as { code?: string }).code;
    if (code === "auth/credential-already-in-use" || code === "auth/email-already-in-use") {
      token = auth.GithubAuthProvider.credentialFromError(error as never)?.accessToken;
    }
    if (!token) throw error;
  }
  return (await send("/api/me/github", "POST", { token })).github;
}

export async function signOut() {
  const { auth, instance } = await firebase();
  await Promise.allSettled([auth.signOut(instance), send("/api/session", "DELETE")]);
}

export const saveProfile = (profile: unknown) => send("/api/me", "PATCH", profile);

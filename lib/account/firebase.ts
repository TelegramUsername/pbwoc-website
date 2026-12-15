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
  if (error instanceof Error && !code) return error.message;
  // The code goes with it, so that someone who writes to us about it tells us what it was.
  return `Sign-in did not go through. Try again. (${code})`;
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
  let made = create;
  const result = await (create
    ? auth.createUserWithEmailAndPassword(instance, email, password).catch(async (error) => {
        // Someone who comes back through their sign-in link lands on "sign up" again. If the
        // password is the one they chose the first time, that is simply signing in.
        if ((error as { code?: string }).code !== "auth/email-already-in-use") throw error;
        made = false;
        return auth.signInWithEmailAndPassword(instance, email, password).catch(() => {
          throw error;
        });
      })
    : auth.signInWithEmailAndPassword(instance, email, password));
  // Not waited for: a slow or failed email must not hold up signing in.
  if (made) auth.sendEmailVerification(result.user).catch(() => {});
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

/** Set once Firebase has refused to attach a GitHub account, so the next press goes the other way. */
let attachRefused = false;

/**
 * Asks GitHub who somebody is, without attaching anything to the account they are signed
 * in to here. It signs in to a second, throwaway copy of Firebase, takes GitHub's token
 * from the answer, and signs straight out again. Firebase refusing the sign-in because the
 * email belongs to another account still hands the token back, which is all that is needed.
 */
async function githubTokenAlone(): Promise<string | undefined> {
  const [{ getApps, initializeApp }, auth] = await Promise.all([
    import("firebase/app"),
    import("firebase/auth"),
  ]);
  const spare = getApps().find((app) => app.name === "github") ?? initializeApp(config, "github");
  const instance = auth.getAuth(spare);
  let token: string | undefined;
  try {
    const result = await auth.signInWithPopup(instance, new auth.GithubAuthProvider());
    token = auth.GithubAuthProvider.credentialFromResult(result)?.accessToken;
    // A Firebase account made only by this look is not left behind.
    if (auth.getAdditionalUserInfo(result)?.isNewUser) await result.user.delete().catch(() => {});
  } catch (error) {
    token = auth.GithubAuthProvider.credentialFromError(error as never)?.accessToken;
    if (!token) throw error;
  } finally {
    await auth.signOut(instance).catch(() => {});
  }
  return token;
}

/**
 * Connects a GitHub account to the person already signed in. Returns the username.
 *
 * All the site needs is for GitHub to say whose account it is: our own server checks the
 * token and decides whether the account may be connected. Attaching GitHub to the Firebase
 * sign-in as well is a convenience, so that "Continue with GitHub" later finds the same
 * account. It is only tried for an account whose email Firebase has confirmed. Every
 * other account, and anyone Firebase turns down, goes to asking GitHub alone.
 */
export async function connectGithub(): Promise<string> {
  const { auth, instance } = await firebase();
  // Firebase restores who is signed in a moment after the page loads.
  await instance.authStateReady();
  let token: string | undefined;
  // Our own session can outlive Firebase's memory of the sign-in, in this browser or because
  // the person signed in on another one. There is then nothing to attach GitHub to, and no
  // need: asking GitHub alone is enough.
  if (attachRefused || !instance.currentUser?.emailVerified) {
    token = await githubTokenAlone();
  } else {
    try {
      const result = await auth.linkWithPopup(instance.currentUser, new auth.GithubAuthProvider());
      token = auth.GithubAuthProvider.credentialFromResult(result)?.accessToken;
    } catch (error) {
      // A refusal after GitHub has answered still carries GitHub's token.
      token = auth.GithubAuthProvider.credentialFromError(error as never)?.accessToken;
      if (!token) {
        const code = (error as { code?: string }).code ?? "";
        if (/popup-closed|cancelled-popup|popup-blocked|network-request-failed/.test(code)) {
          throw error;
        }
        // The window has been used up, and a second one needs a press of its own.
        attachRefused = true;
        throw new Error(
          "That did not attach. Press Connect GitHub once more and it will go through.",
        );
      }
    }
  }
  if (!token) throw new Error("GitHub did not answer. Press Connect GitHub again.");
  return (await send("/api/me/github", "POST", { token })).github;
}

/**
 * Disconnects the GitHub account from this PBWoC account. If Firebase also has it attached
 * to the sign-in, and there is another way left to sign in, it is taken off there too, so
 * it can be attached to a different account later.
 */
export async function disconnectGithub(): Promise<void> {
  await send("/api/me/github", "DELETE");
  const { auth, instance } = await firebase();
  await instance.authStateReady();
  const user = instance.currentUser;
  const linked = user?.providerData.map((provider) => provider.providerId) ?? [];
  if (user && linked.includes("github.com") && linked.length > 1) {
    await auth.unlink(user, "github.com").catch(() => {});
  }
}

export async function signOut() {
  const { auth, instance } = await firebase();
  await Promise.allSettled([auth.signOut(instance), send("/api/session", "DELETE")]);
}

export const saveProfile = (profile: unknown) => send("/api/me", "PATCH", profile);

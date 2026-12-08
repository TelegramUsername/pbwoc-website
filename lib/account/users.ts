import { redirect } from "next/navigation";
import { cache } from "react";
import { db, mongoConfigured } from "@/lib/mongo";
import { projectsOf } from "@/lib/projects";
import { sessionUid } from "./session";
import type { Identity } from "./token";

export type Role = "contributor" | "maintainer";

export type User = {
  _id: string;
  email: string | null;
  /**
   * Whether the address is known to be theirs. Google and GitHub confirm it; a password
   * alone does not, unless they signed in through a link we emailed to that address.
   */
  emailVerified: boolean;
  confirmedByLink?: boolean;
  name: string;
  photo: string | null;
  providers: string[];
  github: { id: number; login: string } | null;
  roles: Role[];
  country: string;
  /** Confirmed being 18 or older by the day selected contributors are announced. */
  adult: boolean;
  agreedToRulesAt: Date | null;
  profileDoneAt: Date | null;
  /** Set by an organiser. A blocked account is treated as signed out everywhere. */
  blocked?: boolean;
  createdAt: Date;
  lastSeenAt: Date;
};

let indexed: Promise<unknown> | null = null;

async function users() {
  const collection = (await db()).collection<User>("users");
  // One PBWoC account per GitHub account. Sparse, because not everyone has connected one yet.
  indexed ??= collection.createIndex({ "github.id": 1 }, { unique: true, sparse: true });
  await indexed;
  return collection;
}

/**
 * Someone whose confirmed email is on an accepted project registration is a maintainer.
 * Everyone else is a contributor. Nobody is both: a maintainer does not apply to projects.
 */
async function rolesFor(email: string | null): Promise<Role[]> {
  return (await projectsOf(email)).length ? ["maintainer"] : ["contributor"];
}

export const isMaintainer = (user: User) => user.roles.includes("maintainer");

/**
 * Creates the account at first sign-in, and refreshes what the provider tells us after that.
 * `cameByLink` is set when they arrived through their personal sign-in link.
 */
export async function rememberSignIn(identity: Identity, cameByLink = false): Promise<User> {
  const collection = await users();
  const now = new Date();
  // Once a personal sign-in link has confirmed an address, it stays confirmed for that account.
  const before = await collection.findOne(
    { _id: identity.uid },
    { projection: { confirmedByLink: 1 } },
  );
  const confirmedByLink = cameByLink || Boolean(before?.confirmedByLink);
  const emailVerified = identity.emailVerified || confirmedByLink;
  const user = await collection.findOneAndUpdate(
    { _id: identity.uid },
    {
      $set: {
        email: identity.email,
        emailVerified,
        confirmedByLink,
        photo: identity.photo,
        providers: identity.providers,
        roles: await rolesFor(emailVerified ? identity.email : null),
        lastSeenAt: now,
      },
      $setOnInsert: {
        name: (identity.name ?? "").trim().slice(0, 120),
        github: null,
        country: "",
        adult: false,
        agreedToRulesAt: null,
        profileDoneAt: null,
        createdAt: now,
      },
    },
    { upsert: true, returnDocument: "after" },
  );
  return user!;
}

/** The signed-in person, or null. A blocked or deleted account counts as signed out. */
export const currentUser = cache(async (): Promise<User | null> => {
  if (!mongoConfigured()) return null;
  const uid = await sessionUid();
  if (!uid) return null;
  const user = await (await users()).findOne({ _id: uid });
  return user && !user.blocked ? user : null;
});

/** For the signed-in pages: the person, with their profile filled in. */
export async function requireMember(here: string): Promise<User> {
  const user = await requireUser(here);
  if (!profileDone(user)) redirect(`/welcome?next=${encodeURIComponent(here)}`);
  return user;
}

/** For pages: the signed-in person, or off to sign in and back here afterwards. */
export async function requireUser(here: string): Promise<User> {
  const user = await currentUser();
  if (!user) redirect(`/signin?next=${encodeURIComponent(here)}`);
  return user;
}

export const profileDone = (user: User) => Boolean(user.profileDoneAt);

export type ProfileResult = { ok: true } | { ok: false; status: number; error: string };

const text = (value: unknown, max: number) =>
  typeof value === "string" ? value.trim().replace(/\s+/g, " ").slice(0, max) : "";

/**
 * Saves the one-time profile. Only these answers can be set from a request: roles, the
 * GitHub account and everything else are decided on the server.
 */
export async function saveProfile(user: User, body: unknown): Promise<ProfileResult> {
  const raw = typeof body === "object" && body !== null ? (body as Record<string, unknown>) : {};
  const name = text(raw.name, 120);
  const country = text(raw.country, 80);

  if (name.length < 2) return { ok: false, status: 400, error: "Add your name." };
  if (country.length < 2) return { ok: false, status: 400, error: "Add your country." };
  if (raw.adult !== true) {
    return {
      ok: false,
      status: 400,
      error: "You need to be 18 or older by 9 January to take part.",
    };
  }
  if (raw.agreed !== true && !user.agreedToRulesAt) {
    return {
      ok: false,
      status: 400,
      error: "Read the code of conduct and rules, then tick the box to confirm.",
    };
  }
  if (!user.github) {
    return { ok: false, status: 400, error: "Connect your GitHub account first." };
  }

  const now = new Date();
  await (
    await users()
  ).updateOne(
    { _id: user._id },
    {
      $set: {
        name,
        country,
        adult: true,
        agreedToRulesAt: user.agreedToRulesAt ?? now,
        profileDoneAt: user.profileDoneAt ?? now,
      },
    },
  );
  return { ok: true };
}

/**
 * Stores the GitHub account behind an access token. GitHub is asked who the token belongs
 * to, so the username never comes from the browser's word. The token itself is not kept.
 */
export async function connectGithub(user: User, accessToken: unknown): Promise<ProfileResult> {
  if (typeof accessToken !== "string" || !/^[\w-]{20,255}$/.test(accessToken)) {
    return {
      ok: false,
      status: 400,
      error: "That did not come back from GitHub properly. Try again.",
    };
  }
  const response = await fetch("https://api.github.com/user", {
    headers: { Authorization: `Bearer ${accessToken}`, Accept: "application/vnd.github+json" },
    cache: "no-store",
  }).catch(() => null);
  if (!response?.ok) {
    return { ok: false, status: 400, error: "GitHub did not confirm that account. Try again." };
  }
  const account = (await response.json()) as { id?: unknown; login?: unknown };
  if (typeof account.id !== "number" || typeof account.login !== "string") {
    return { ok: false, status: 502, error: "GitHub sent back something unexpected. Try again." };
  }

  try {
    await (
      await users()
    ).updateOne({ _id: user._id }, { $set: { github: { id: account.id, login: account.login } } });
  } catch (error) {
    // The unique index: this GitHub account already belongs to another PBWoC account.
    if ((error as { code?: number }).code === 11000) {
      return {
        ok: false,
        status: 409,
        error: `The GitHub account ${account.login} is already connected to another PBWoC account.`,
      };
    }
    throw error;
  }
  return { ok: true };
}

/** What the browser is allowed to know about the signed-in person. */
export const publicProfile = (user: User) => ({
  name: user.name,
  email: user.email,
  emailVerified: user.emailVerified,
  photo: user.photo,
  github: user.github?.login ?? null,
  roles: user.roles,
  country: user.country,
  profileDone: profileDone(user),
});

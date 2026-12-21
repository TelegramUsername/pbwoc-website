import { redirect } from "next/navigation";
import { cache } from "react";
import { db, mongoConfigured } from "@/lib/mongo";
import { isCountry } from "@/lib/countries";
import type { StoredFile } from "@/lib/file-rules";
import { deleteFile, saveFile } from "@/lib/files";
import {
  ABOUT_MAX,
  CUSTOM_DOMAIN_MAX,
  DOMAINS,
  MAX_DOMAINS,
  linkedinOf,
  missingFrom,
  twitterOf,
  WHY_MAX,
  type ProfileAnswers,
  type ProfileKind,
} from "@/lib/profile-rules";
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
  /** A two-letter country code. */
  country: string;
  /** A few lines about the person, in their own words. Contributors only. */
  about: string;
  whyOpenSource: string;
  /** Preferred kinds of work: ids from the list, or their own words. */
  domains: string[];
  /** Uploaded once, and shown to the maintainers of every project they apply to. */
  resume: StoredFile | null;
  /** Maintainers only, and public: shown with their project. */
  picture?: StoredFile | null;
  linkedin?: string;
  twitter?: string;
  /** Confirmed being 18 or older by the day selected contributors are announced. */
  adult: boolean;
  agreedToRulesAt: Date | null;
  /** When a maintainer accepted the terms for maintainers. */
  maintainerTermsAt?: Date | null;
  /** When a maintainer agreed to their picture and bio being used in our social media posts. */
  promoConsentAt?: Date | null;
  profileDoneAt: Date | null;
  /** Set by an organiser, with the reason. Shown to the maintainers of projects they apply to. */
  flag?: { reason: string; at: Date };
  /**
   * Set when this account last signed in through a maintainer's link that was sent to a
   * different address. It explains to them why they are not seeing their project.
   */
  linkWasFor?: string | null;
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
        about: "",
        whyOpenSource: "",
        domains: [],
        resume: null,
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

/** Remembers, or forgets, that this account came in on a link meant for another address. */
export async function noteLinkFor(uid: string, email: string | null) {
  await (
    await users()
  ).updateOne(
    { _id: uid },
    email ? { $set: { linkWasFor: email } } : { $unset: { linkWasFor: "" } },
  );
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

export type ProfileResult = { ok: true } | { ok: false; status: number; error: string };

const line = (value: unknown, max: number) =>
  typeof value === "string" ? value.trim().replace(/\s+/g, " ").slice(0, max) : "";

/** For answers of a few sentences: line breaks stay, runs of blank lines do not. */
const lines = (value: unknown, max: number) =>
  typeof value === "string"
    ? value
        .replace(/\r\n?/g, "\n")
        .replace(/[ \t]+/g, " ")
        .replace(/\n{3,}/g, "\n\n")
        .trim()
        .slice(0, max)
    : "";

function domainsFrom(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const known = new Set<string>(DOMAINS.map((item) => item.id));
  const picked = value
    .map((item) => line(item, CUSTOM_DOMAIN_MAX))
    // An id from the list as it is, anything else as the words the person typed.
    .filter((item) => item && (known.has(item) || item.length >= 2));
  return [...new Set(picked)].slice(0, MAX_DOMAINS);
}

export const kindOf = (user: User): ProfileKind =>
  isMaintainer(user) ? "maintainer" : "contributor";

/**
 * Whether the profile is set up: finished once, and still holding everything setup asks
 * for. An account from before a question was added is sent through setup again for it.
 */
export const profileDone = (user: User) =>
  Boolean(user.profileDoneAt) &&
  (kindOf(user) !== "maintainer" ||
    (Boolean(user.maintainerTermsAt) && Boolean(user.promoConsentAt))) &&
  !missingFrom(kindOf(user), answersOf(user), has(user));

/** A person's answers as stored, with blanks for anything an older account does not have. */
export const answersOf = (user: User): ProfileAnswers => ({
  name: user.name ?? "",
  country: user.country ?? "",
  about: user.about ?? "",
  whyOpenSource: user.whyOpenSource ?? "",
  domains: user.domains ?? [],
  linkedin: user.linkedin ?? "",
  twitter: user.twitter ?? "",
});

/** What a person already has that setup asks for but that is not typed into the form. */
const has = (user: User) => ({
  github: Boolean(user.github),
  resume: Boolean(user.resume),
  picture: Boolean(user.picture),
});

/**
 * Saves profile answers. Any subset can be sent, so the setup can be saved a step at a
 * time and the profile edited later. Only these answers can be set from a request: roles,
 * the GitHub account, the résumé and everything else are decided on the server.
 *
 * `finish` completes the setup, and is refused until nothing required is missing and the
 * confirmations are given. A maintainer also has to accept the terms for maintainers.
 */
export async function saveProfile(user: User, body: unknown): Promise<ProfileResult> {
  const raw = typeof body === "object" && body !== null ? (body as Record<string, unknown>) : {};
  const changes: Partial<ProfileAnswers> = {};
  if ("name" in raw) changes.name = line(raw.name, 120);
  // A two-letter code from the list of countries. Anything else counts as no answer.
  if ("country" in raw) changes.country = isCountry(raw.country) ? raw.country : "";
  if ("about" in raw) changes.about = lines(raw.about, ABOUT_MAX);
  if ("whyOpenSource" in raw) changes.whyOpenSource = lines(raw.whyOpenSource, WHY_MAX);
  if ("domains" in raw) changes.domains = domainsFrom(raw.domains);
  // Stored as full addresses. Anything that is not a profile counts as no answer.
  if ("linkedin" in raw) changes.linkedin = linkedinOf(raw.linkedin);
  if ("twitter" in raw) changes.twitter = twitterOf(raw.twitter);

  for (const [field, tidy, what] of [
    ["linkedin", linkedinOf, "a LinkedIn profile"],
    ["twitter", twitterOf, "an X handle"],
  ] as const) {
    if (typeof raw[field] === "string" && raw[field].trim() && !tidy(raw[field])) {
      return { ok: false, status: 400, error: `That is not ${what}. Fix it or leave it empty.` };
    }
  }

  const answers = { ...answersOf(user), ...changes };
  const done: Partial<User> = {};

  // Once the profile is set up, an edit may not leave it short of what setup required.
  if (raw.finish === true || profileDone(user)) {
    const missing = missingFrom(kindOf(user), answers, has(user));
    if (missing) return { ok: false, status: 400, error: missing.message };
  }
  if (raw.finish === true && !profileDone(user)) {
    if (raw.adult !== true) {
      return {
        ok: false,
        status: 400,
        error: "You need to be 18 or older by 23 January to take part.",
      };
    }
    if (raw.agreed !== true) {
      return {
        ok: false,
        status: 400,
        error: "Read the code of conduct and rules, then tick the box to confirm.",
      };
    }
    if (kindOf(user) === "maintainer" && raw.terms !== true) {
      return {
        ok: false,
        status: 400,
        error: "Read the terms for maintainers, then tick the box to accept them.",
      };
    }
    if (kindOf(user) === "maintainer" && raw.promo !== true) {
      return {
        ok: false,
        status: 400,
        error: "Tick the box to let us use your picture and bio in our social media posts.",
      };
    }
    const now = new Date();
    Object.assign(done, {
      ...(kindOf(user) === "maintainer" && {
        maintainerTermsAt: user.maintainerTermsAt ?? now,
        promoConsentAt: user.promoConsentAt ?? now,
      }),
      adult: true,
      agreedToRulesAt: user.agreedToRulesAt ?? now,
      profileDoneAt: user.profileDoneAt ?? now,
    });
  }

  await (await users()).updateOne({ _id: user._id }, { $set: { ...changes, ...done } });
  return { ok: true };
}

/** Uploads the person's résumé, replacing any earlier one. */
export async function attachResume(
  user: User,
  upload: unknown,
): Promise<ProfileResult | { ok: true; file: StoredFile }> {
  if (!(upload instanceof File))
    return { ok: false, status: 400, error: "Choose a file to upload." };
  const saved = await saveFile(upload, {
    uid: user._id,
    applicationId: "profile",
    document: "resume",
  });
  if (!saved.ok) return saved;
  await (await users()).updateOne({ _id: user._id }, { $set: { resume: saved.file } });
  // Only once the new one is in place, so a failed upload never loses the old file.
  await deleteFile(user.resume?.id);
  return { ok: true, file: saved.file };
}

/** Uploads the person's picture, replacing any earlier one. It is public once uploaded. */
export async function attachPicture(
  user: User,
  upload: unknown,
): Promise<ProfileResult | { ok: true; file: StoredFile }> {
  if (!(upload instanceof File))
    return { ok: false, status: 400, error: "Choose a picture to upload." };
  const saved = await saveFile(
    upload,
    { uid: user._id, applicationId: "profile", document: "picture" },
    "picture",
  );
  if (!saved.ok) return saved;
  await (await users()).updateOne({ _id: user._id }, { $set: { picture: saved.file } });
  await deleteFile(user.picture?.id);
  return { ok: true, file: saved.file };
}

export async function removePicture(user: User): Promise<ProfileResult> {
  // A finished maintainer profile has to keep a picture; it can be replaced, not removed.
  if (profileDone(user) && kindOf(user) === "maintainer") {
    return {
      ok: false,
      status: 409,
      error: "Your profile needs a picture. Upload a new one to replace it.",
    };
  }
  await (await users()).updateOne({ _id: user._id }, { $set: { picture: null } });
  await deleteFile(user.picture?.id);
  return { ok: true };
}

export async function removeResume(user: User): Promise<ProfileResult> {
  // A finished contributor profile has to keep a résumé; it can be replaced, not removed.
  if (profileDone(user) && kindOf(user) === "contributor") {
    return {
      ok: false,
      status: 409,
      error: "Your profile needs a résumé. Upload a new one to replace it.",
    };
  }
  await (await users()).updateOne({ _id: user._id }, { $set: { resume: null } });
  await deleteFile(user.resume?.id);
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

  const collection = await users();
  const github = { id: account.id, login: account.login };
  try {
    await collection.updateOne({ _id: user._id }, { $set: { github } });
  } catch (error) {
    // The unique index: this GitHub account already belongs to another PBWoC account.
    if ((error as { code?: number }).code === 11000) {
      // Very often that other account is the same person's: made by pressing "Continue with
      // GitHub" once, then left. They have just shown GitHub that the account is theirs, so
      // if the other one was never used for anything, it is handed over and not refused.
      const holder = await collection.findOne({ "github.id": account.id, _id: { $ne: user._id } });
      if (holder && (await unused(holder))) {
        await collection.updateOne({ _id: holder._id }, { $set: { github: null } });
        try {
          await collection.updateOne({ _id: user._id }, { $set: { github } });
          return { ok: true };
        } catch (second) {
          // Put back what was there, and fall through to the refusal.
          await collection.updateOne({ _id: holder._id }, { $set: { github } }).catch(() => {});
          if ((second as { code?: number }).code !== 11000) throw second;
        }
      }
      return {
        ok: false,
        status: 409,
        error: `The GitHub account ${account.login} is already connected to another PBWoC account. If that one is yours, sign out and sign in to it with GitHub. If not, write to us.`,
      };
    }
    throw error;
  }
  return { ok: true };
}

/**
 * Whether an account has done nothing that its GitHub account matters to: it maintains no
 * project and has applied to none.
 */
async function unused(user: User): Promise<boolean> {
  if (isMaintainer(user)) return false;
  const applied = await (await db()).collection("applications").countDocuments({ uid: user._id });
  return applied === 0;
}

/**
 * Takes the GitHub account off, for someone who connected the wrong one. A contributor who
 * has applied to a project cannot: maintainers are reading their work under that account,
 * and it may not change underneath them. Setup then asks for a GitHub account again.
 */
export async function disconnectGithub(user: User): Promise<ProfileResult> {
  if (!user.github) return { ok: true };
  if (!isMaintainer(user) && !(await unused(user))) {
    return {
      ok: false,
      status: 409,
      error:
        "You have applied to a project with this GitHub account, so it cannot be changed now. Withdraw your applications first, or write to us.",
    };
  }
  await (await users()).updateOne({ _id: user._id }, { $set: { github: null } });
  return { ok: true };
}

/** What the browser is allowed to know about the signed-in person. */
export const publicProfile = (user: User) => ({
  ...answersOf(user),
  email: user.email,
  emailVerified: Boolean(user.emailVerified),
  photo: user.photo,
  github: user.github?.login ?? null,
  roles: user.roles,
  resume: user.resume ? { name: user.resume.name, size: user.resume.size } : null,
  picture: user.picture?.id ?? null,
  profileDone: profileDone(user),
});

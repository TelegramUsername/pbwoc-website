import { db, mongoConfigured } from "./mongo";
import { withinHourlyLimit, type Bucket } from "./rate-limit";
import { COLLECTIONS, STATUSES, type Kind } from "./statuses";
import { EMAIL_PATTERN } from "./validate";

export type SubmissionResult = { ok: true } | { ok: false; status: number; error: string };

/** Fields we accept per form. Anything else in the body is dropped. */
type Schema = {
  required: string[];
  optional: string[];
  mustAgree?: string;
  /** The key that may hold a list, when one submission can register several things. */
  many?: string;
};

const schemas: Record<Kind, Schema> = {
  mentor: {
    // The checkbox confirming the code of conduct and rules have been read.
    mustAgree: "agreedToRules",
    many: "projects",
    required: ["name", "email", "projectName", "repoUrl", "description", "expectations"],
    optional: ["maintainers", "linkedin", "projectUrl", "secondaryEmail"],
  },
  sponsor: {
    required: ["name", "email", "organisation"],
    optional: ["website", "linkedin", "message"],
  },
  notify: {
    required: ["email"],
    optional: ["name"],
  },
};

const MAX_FIELD = 4000;
/** No limit is intended on projects per person. This only keeps one request a sane size. */
const MAX_ITEMS = 200;

function clean(value: unknown): string {
  return typeof value === "string" ? value.trim().slice(0, MAX_FIELD) : "";
}

/** The whole of a form endpoint: read the request, save it, and answer. */
export async function answerSubmission(request: Request, kind: Kind, bucket: Bucket) {
  const body = await request.json().catch(() => null);
  const result = await saveSubmission(kind, body, () => withinHourlyLimit(request.headers, bucket));
  return result.ok
    ? Response.json({ ok: true })
    : Response.json({ error: result.error }, { status: result.status });
}

/**
 * `withinLimit` is asked only once the submission is known to be valid, so a form sent
 * with a mistake in it does not use up the sender's allowance for the hour.
 */
export async function saveSubmission(
  kind: Kind,
  body: unknown,
  withinLimit: () => Promise<boolean> = async () => true,
): Promise<SubmissionResult> {
  if (typeof body !== "object" || body === null) {
    return { ok: false, status: 400, error: "Invalid request body." };
  }
  const raw = body as Record<string, unknown>;

  // Honeypot. Real people leave it empty, most bots fill it.
  if (clean(raw.website_url)) {
    return { ok: true };
  }

  const schema = schemas[kind];

  // A registration can carry several projects. Each becomes its own entry, with the
  // answers about the person repeated on it.
  const several = schema.many ? raw[schema.many] : undefined;
  if (Array.isArray(several) && (several.length === 0 || several.length > MAX_ITEMS)) {
    return { ok: false, status: 400, error: `Send between 1 and ${MAX_ITEMS} at a time.` };
  }
  const bodies: Record<string, unknown>[] = Array.isArray(several)
    ? several.map((item) => ({ ...raw, ...(typeof item === "object" ? item : null) }))
    : [raw];

  const docs: Record<string, string>[] = [];
  for (const [index, one] of bodies.entries()) {
    const which = bodies.length > 1 ? `Project ${index + 1}: ` : "";
    const doc: Record<string, string> = {};
    for (const field of schema.required) {
      const value = clean(one[field]);
      if (!value) {
        return { ok: false, status: 400, error: `${which}Missing required field: ${field}` };
      }
      doc[field] = value;
    }
    for (const field of schema.optional) {
      const value = clean(one[field]);
      if (value) doc[field] = value;
    }
    if (!EMAIL_PATTERN.test(doc.email)) {
      return { ok: false, status: 400, error: "That email address does not look valid." };
    }
    docs.push(doc);
  }

  if (schema.mustAgree && raw[schema.mustAgree] !== "on") {
    return {
      ok: false,
      status: 400,
      error: "Read the code of conduct and rules, then tick the box to confirm.",
    };
  }

  if (!(await withinLimit())) {
    return {
      ok: false,
      status: 429,
      error: "Too many submissions from this address. Try again in an hour.",
    };
  }

  if (!mongoConfigured()) {
    return {
      ok: false,
      status: 503,
      error: "Submissions are not wired up yet. Try again shortly.",
    };
  }

  try {
    const collection = (await db()).collection(COLLECTIONS[kind]);
    const entries = docs.map((doc) => ({
      ...doc,
      ...(schema.mustAgree && { [schema.mustAgree]: true }),
      kind,
      status: STATUSES[kind][0],
      notes: "",
      submittedAt: new Date(),
    }));
    if (kind === "notify") {
      // One row per address, however many times it is entered.
      const email = docs[0].email.toLowerCase();
      await collection.updateOne(
        { email },
        { $setOnInsert: { ...entries[0], email } },
        { upsert: true },
      );
    } else {
      await collection.insertMany(entries);
    }
    return { ok: true };
  } catch (err) {
    console.error(`[pbwoc] failed to save ${kind} submission`, err);
    return { ok: false, status: 500, error: "Could not save that. Try again." };
  }
}

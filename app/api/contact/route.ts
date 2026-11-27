import { NextResponse } from "next/server";
import { mailConfigured, sendContactMessage } from "@/lib/mail";
import { isRepeat, withinHourlyLimit } from "@/lib/rate-limit";
import { EMAIL_PATTERN } from "@/lib/validate";

const text = (value: unknown, max: number) =>
  typeof value === "string" ? value.trim().slice(0, max) : "";

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  if (typeof body !== "object" || body === null) {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  // Honeypot. Real people leave it empty, most bots fill it.
  if (text(body.website_url, 10)) return NextResponse.json({ ok: true });

  const name = text(body.name, 120);
  const email = text(body.email, 200);
  const topic = text(body.topic, 140);
  const message = text(body.message, 5000);

  if (!name || !message) {
    return NextResponse.json(
      { error: "Your name and a message are both needed." },
      { status: 400 },
    );
  }
  if (!EMAIL_PATTERN.test(email)) {
    return NextResponse.json({ error: "That email address does not look valid." }, { status: 400 });
  }
  if (!mailConfigured()) {
    return NextResponse.json({ error: "The form cannot send mail yet." }, { status: 503 });
  }
  if (!(await withinHourlyLimit(request.headers, "contact"))) {
    return NextResponse.json(
      { error: "That is a lot of messages in one hour. Try again later, or email us directly." },
      { status: 429 },
    );
  }

  // The same message from the same person, again. Say yes, send nothing: a double click
  // or a resubmit should not put a second copy in the inbox.
  if (await isRepeat("contact", `${email.toLowerCase()}\n${message}`)) {
    return NextResponse.json({ ok: true });
  }

  try {
    await sendContactMessage({ name, email, topic, message });
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[pbwoc] contact mail failed", err);
    return NextResponse.json(
      { error: "Could not send that. Email us directly instead." },
      { status: 502 },
    );
  }
}

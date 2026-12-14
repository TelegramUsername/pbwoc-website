import { STAGES } from "@/content/timeline";
import { registrationOpen } from "@/lib/program";

export const dynamic = "force-dynamic";

/**
 * What time the server thinks it is, and what the registration gate makes of it. For
 * checking, on the real deployment, that the form will close at the second it should:
 * `?at=` takes any time and says whether the server has passed it, compared the same way.
 */
export function GET(request: Request) {
  const now = Date.now();
  const closes = new Date(STAGES.find((stage) => stage.id === "closes")!.end).getTime();
  const at = new URL(request.url).searchParams.get("at");
  const asked = at ? new Date(at).getTime() : NaN;
  // How this request looked on arrival, for finding out what the layers in front change.
  const seen = Object.fromEntries(
    ["host", "origin", "x-forwarded-host", "sec-fetch-site", "sec-fetch-mode"].map((name) => [
      name,
      request.headers.get(name),
    ]),
  );
  return Response.json(
    {
      // Which commit this deployment was built from, where the host says.
      build: (process.env.VERCEL_GIT_COMMIT_SHA ?? process.env.COMMIT_REF)?.slice(0, 7) ?? null,
      now: new Date(now).toISOString(),
      nowInIndia: new Date(now).toLocaleString("en-GB", { timeZone: "Asia/Kolkata" }),
      registrationOpen: registrationOpen(),
      ...(new URL(request.url).searchParams.has("seen") && { seen }),
      closesAt: new Date(closes).toISOString(),
      secondsUntilClose: Math.round((closes - now) / 1000),
      ...(Number.isFinite(asked) && {
        asked: { at: new Date(asked).toISOString(), passed: now > asked },
      }),
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}

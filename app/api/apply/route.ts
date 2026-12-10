import { dayOf } from "@/content/timeline";
import { registrationOpen } from "@/lib/program";
import { answerSubmission } from "@/lib/submissions";

export function POST(request: Request) {
  if (!registrationOpen()) {
    return Response.json(
      { error: `Maintainer registration closed on ${dayOf("closes")}.` },
      { status: 403 },
    );
  }
  return answerSubmission(request, "mentor", "apply");
}

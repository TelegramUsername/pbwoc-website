import { answerSubmission } from "@/lib/submissions";

export const POST = (request: Request) => answerSubmission(request, "notify", "notify");

// src/app/api/feedback/route.ts
import { apiHandler } from "@/lib/api-handler";
import { requireUser } from "@/lib/authz";
import { ok } from "@/lib/httpResponses";
import { listFeedbackThreadsForUser } from "@/features/feedback/server/feedbackService";

async function GET_impl() {
  const { user } = await requireUser();

  const threads = await listFeedbackThreadsForUser({
    userId: user.id,
    role: user.role ?? null,
  });

  return ok(threads);
}

export const GET = apiHandler(GET_impl);

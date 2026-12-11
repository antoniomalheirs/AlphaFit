// src/app/api/feedback/threads/route.ts
import { apiHandler } from "@/lib/api-handler";
import { requireUser } from "@/lib/authz";
import { badRequest, ok } from "@/lib/httpResponses";
import { listFeedbackThreadsForUser } from "@/features/feedback/server/feedbackService";
import { parseOffsetPagination } from "@/lib/offsetPagination";

async function GET_impl(req: Request) {
  const { user } = await requireUser();
  const searchParams = new URL(req.url).searchParams;
  const pagination = parseOffsetPagination(searchParams, 50);
  if (!pagination) return badRequest("limit deve ser de 1 a 100 e skip deve estar entre 0 e 10000");
  const { limit, skip } = pagination;

  const threads = await listFeedbackThreadsForUser({
    userId: user.id,
    role: user.role ?? null,
    limit,
    skip,
  });

  return ok(threads);
}

export const GET = apiHandler(GET_impl);

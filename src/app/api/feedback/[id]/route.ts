import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { apiHandler } from "@/lib/api-handler";
import { assertSameOrigin } from "@/lib/csrf";
import { parseBody } from "@/lib/api-utils";
import { requireUser } from "@/lib/authz";
import { ok, notFound, forbidden } from "@/lib/httpResponses";
import {
  getFeedbackThreadWithMessages,
  createFeedbackMessage,
} from "@/features/feedback/server/feedbackService";

type RouteContext = { params: Promise<{ id: string }> };

async function assertThreadAccess(
  threadId: number,
  user: { id: string; role: string }
): Promise<Response | null> {
  if (user.role === "ADMIN") return null;

  const thread = await prisma.feedbackThread.findUnique({
    where: { id: threadId },
    select: {
      trainerId: true,
      client: { select: { authUserId: true, ownerId: true } },
    },
  });

  if (!thread) return null;

  if (user.role === "PROVIDER") {
    if (thread.trainerId !== user.id && thread.client?.ownerId !== user.id) {
      return forbidden("Forbidden");
    }
    return null;
  }

  if (user.role === "CLIENT") {
    if (thread.client?.authUserId !== user.id) {
      return forbidden("Forbidden");
    }
    return null;
  }

  return forbidden("Forbidden");
}


// GET: carrega a thread + mensagens
async function GET_impl(req: Request, { params }: RouteContext) {
  const { user } = await requireUser();

  const { id } = await params;
  const threadId = Number(id);
  if (!Number.isFinite(threadId) || threadId <= 0) return notFound("Thread not found");
  const accessErr = await assertThreadAccess(threadId, { id: user.id, role: user.role });
  if (accessErr) return accessErr;

  const rawCursor = new URL(req.url).searchParams.get("beforeMessageId");
  const beforeMessageId = rawCursor === null ? undefined : Number(rawCursor);
  if (beforeMessageId !== undefined && (!Number.isSafeInteger(beforeMessageId) || beforeMessageId <= 0)) {
    return notFound("Thread not found");
  }
  const thread = await getFeedbackThreadWithMessages(threadId, { beforeMessageId });
  if (!thread) return notFound("Thread not found");

  return ok(thread);
}

const messageSchema = z.object({
  content: z.string().trim().min(1).max(4000),
});

// POST: cria mensagem na thread
async function POST_impl(req: Request, { params }: RouteContext) {
  const originErr = assertSameOrigin(req);
  if (originErr) return originErr;

  const { user } = await requireUser();

  const { id } = await params;
  const threadId = Number(id);
  if (!Number.isFinite(threadId) || threadId <= 0) return notFound("Thread not found");
  const accessErr = await assertThreadAccess(threadId, { id: user.id, role: user.role });
  if (accessErr) return accessErr;

  const parsed = await parseBody(req, messageSchema);
  if (parsed.errorResponse) return parsed.errorResponse;

  const isFromClient = user.role === "CLIENT";

  const message = await createFeedbackMessage({
    threadId,
    authorId: user.id,
    content: parsed.data.content,
    isFromClient,
  });

  return ok(message);
}

export const GET = apiHandler(GET_impl);
export const POST = apiHandler(POST_impl);

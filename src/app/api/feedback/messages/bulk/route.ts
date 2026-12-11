import { prisma } from "@/lib/prisma";
import { apiHandler } from "@/lib/api-handler";
import { badRequest, notFound, ok } from "@/lib/httpResponses";
import { requireUser } from "@/lib/authz";
import { createRequestContext } from "@/lib/requestContext";
import { parseOffsetPagination } from "@/lib/offsetPagination";

async function GET_impl(req: Request) {
  const { user } = await requireUser();
  const ctx = createRequestContext(req);
  const rawThreadIds = new URL(req.url).searchParams.get("threadIds");
  if (!rawThreadIds) return badRequest("threadIds é obrigatório");

  const threadIds = [...new Set(rawThreadIds.split(",").map(value => Number(value)))];
  if (threadIds.length === 0 || threadIds.length > 100 || threadIds.some(id => !Number.isInteger(id) || id <= 0)) {
    return badRequest("threadIds deve conter até 100 IDs válidos");
  }
  const params = new URL(req.url).searchParams;
  const pagination = parseOffsetPagination(params, 100);
  if (!pagination) return badRequest("limit deve ser de 1 a 100 e skip deve estar entre 0 e 10000");
  const { limit, skip } = pagination;

  const accessWhere = {
    id: { in: threadIds },
    ...(user.role === "PROVIDER"
      ? { OR: [{ trainerId: user.id }, { client: { ownerId: user.id } }] }
      : user.role === "CLIENT"
        ? { client: { authUserId: user.id } }
        : user.role === "ADMIN"
          ? {}
          : { id: -1 }),
  };

  const threads = await prisma.feedbackThread.findMany({
    where: accessWhere,
    select: {
      id: true,
      messages: {
        orderBy: { createdAt: "asc" },
        take: limit,
        skip,
        select: {
          id: true,
          content: true,
          createdAt: true,
          isFromClient: true,
          author: { select: { name: true } },
        },
      },
    },
  });
  if (threads.length !== threadIds.length) return notFound("Threads não encontradas");

  return ok(threads.map(thread => ({
    threadId: thread.id,
    messages: thread.messages.map(({ author, ...message }) => ({
      ...message,
      authorName: author?.name ?? null,
    })),
  })), {
    requestId: ctx.requestId,
  });
}

export const GET = apiHandler(GET_impl);

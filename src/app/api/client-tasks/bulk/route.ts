import { prisma } from "@/lib/prisma";
import { apiHandler } from "@/lib/api-handler";
import { badRequest, ok } from "@/lib/httpResponses";
import { requireUser } from "@/lib/authz";
import { parseDailyDone } from "@/lib/schemas";
import { createRequestContext } from "@/lib/requestContext";
import { parseOffsetPagination } from "@/lib/offsetPagination";

async function GET_impl(req: Request) {
  const { user } = await requireUser(["ADMIN", "PROVIDER"]);
  const ctx = createRequestContext(req);
  const rawClientIds = new URL(req.url).searchParams.get("clientIds");
  if (!rawClientIds) return badRequest("clientIds é obrigatório");

  const clientIds = [...new Set(rawClientIds.split(",").map(value => Number(value)))];
  if (clientIds.length === 0 || clientIds.length > 100 || clientIds.some(id => !Number.isInteger(id) || id <= 0)) {
    return badRequest("clientIds deve conter até 100 IDs válidos");
  }
  const params = new URL(req.url).searchParams;
  const pagination = parseOffsetPagination(params, 100);
  if (!pagination) return badRequest("limit deve ser de 1 a 100 e skip deve estar entre 0 e 10000");
  const { limit, skip } = pagination;

  const tasks = await prisma.clientTask.findMany({
    where: {
      clientId: { in: clientIds },
      ...(user.role === "PROVIDER" ? {
        ownerId: user.id,
        client: { ownerId: user.id },
      } : {}),
    },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: limit,
    skip,
    select: {
      id: true,
      title: true,
      description: true,
      done: true,
      daysOfWeek: true,
      dailyDone: true,
      clientId: true,
      ownerId: true,
      trainingType: true,
      createdAt: true,
    },
  });

  return ok(tasks.map(task => ({ ...task, dailyDone: parseDailyDone(task.dailyDone) })), {
    requestId: ctx.requestId,
  });
}

export const GET = apiHandler(GET_impl);

import { prisma } from "@/lib/prisma";
import { apiHandler } from "@/lib/api-handler";
import { requireUser } from "@/lib/authz";
import { badRequest, ok } from "@/lib/httpResponses";
import { normalizeTrainingType } from "@/lib/trainingTypes";
import { parseDailyDone, parseDaysOfWeek } from "@/lib/schemas";
import { parseOffsetPagination } from "@/lib/offsetPagination";

async function GET_impl(req: Request) {
  const { user } = await requireUser(["CLIENT"]);
  const client = await prisma.client.findFirst({
    where: { authUserId: user.id },
    select: { id: true },
  });
  if (!client) return ok([]);

  const params = new URL(req.url).searchParams;
  const pagination = parseOffsetPagination(params, 100);
  if (!pagination) return badRequest("limit deve ser de 1 a 100 e skip deve estar entre 0 e 10000");
  const { limit, skip } = pagination;

  const tasks = await prisma.clientTask.findMany({
    where: { clientId: client.id },
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    take: limit,
    skip,
    select: {
      id: true,
      title: true,
      description: true,
      done: true,
      createdAt: true,
      clientId: true,
      ownerId: true,
      daysOfWeek: true,
      trainingType: true,
      dailyDone: true,
    },
  });

  return ok(tasks.map(task => ({
    ...task,
    createdAt: task.createdAt.toISOString(),
    daysOfWeek: parseDaysOfWeek(task.daysOfWeek),
    trainingType: normalizeTrainingType(task.trainingType),
    dailyDone: parseDailyDone(task.dailyDone),
  })));
}

export const GET = apiHandler(GET_impl);

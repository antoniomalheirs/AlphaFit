import { prisma } from "@/lib/prisma";
import { apiHandler } from "@/lib/api-handler";
import { badRequest, ok } from "@/lib/httpResponses";
import { requireUser } from "@/lib/authz";
import { createRequestContext } from "@/lib/requestContext";
import { OFFLINE_ASSESSMENT_HISTORY_PER_CLIENT } from "@/features/assessments/constants";
import { parseOffsetPagination } from "@/lib/offsetPagination";

const ASSESSMENT_QUERY_CONCURRENCY = 4;

async function mapWithConcurrency<T, R>(
  items: T[],
  concurrency: number,
  mapper: (item: T) => Promise<R>,
): Promise<R[]> {
  const results = new Array<R>(items.length);
  let nextIndex = 0;
  const workerCount = Math.min(concurrency, items.length);

  await Promise.all(Array.from({ length: workerCount }, async () => {
    while (nextIndex < items.length) {
      const index = nextIndex++;
      results[index] = await mapper(items[index]);
    }
  }));

  return results;
}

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
  const perClientLimitRaw = params.get("perClientLimit");
  if (perClientLimitRaw !== null) {
    const perClientLimit = Number(perClientLimitRaw);
    if (!Number.isSafeInteger(perClientLimit) || perClientLimit < 1 || perClientLimit > OFFLINE_ASSESSMENT_HISTORY_PER_CLIENT) {
      return badRequest(`perClientLimit deve estar entre 1 e ${OFFLINE_ASSESSMENT_HISTORY_PER_CLIENT}`);
    }

    const itemsByClient = await mapWithConcurrency(clientIds, ASSESSMENT_QUERY_CONCURRENCY, (clientId) =>
      prisma.clientAssessment.findMany({
        where: {
          clientId,
          ...(user.role === "PROVIDER" ? { client: { ownerId: user.id } } : {}),
        },
        orderBy: [{ assessmentDate: "desc" }, { id: "desc" }],
        take: perClientLimit,
        select: {
          id: true,
          clientId: true,
          providerId: true,
          assessmentDate: true,
          weightKg: true,
          heightCm: true,
          bodyFatPct: true,
          bmi: true,
          notes: true,
          chestCm: true,
          waistCm: true,
          hipCm: true,
          thighCm: true,
          armCm: true,
          createdAt: true,
          updatedAt: true,
        },
      })
    );
    const items = itemsByClient.flat().sort((a, b) =>
      b.assessmentDate.getTime() - a.assessmentDate.getTime() || b.id - a.id
    );

    return ok(items.map(item => ({ ...item, bodyFatPercent: item.bodyFatPct })), {
      requestId: ctx.requestId,
    });
  }

  const pagination = parseOffsetPagination(params, 100);
  if (!pagination) return badRequest("limit deve ser de 1 a 100 e skip deve estar entre 0 e 10000");
  const { limit, skip } = pagination;

  const items = await prisma.clientAssessment.findMany({
    where: {
      clientId: { in: clientIds },
      ...(user.role === "PROVIDER" ? { client: { ownerId: user.id } } : {}),
    },
    orderBy: [{ assessmentDate: "desc" }, { id: "desc" }],
    take: limit,
    skip,
    select: {
      id: true,
      clientId: true,
      providerId: true,
      assessmentDate: true,
      weightKg: true,
      heightCm: true,
      bodyFatPct: true,
      bmi: true,
      notes: true,
      chestCm: true,
      waistCm: true,
      hipCm: true,
      thighCm: true,
      armCm: true,
      createdAt: true,
      updatedAt: true,
    },
  });

  return ok(items.map(item => ({ ...item, bodyFatPercent: item.bodyFatPct })), {
    requestId: ctx.requestId,
  });
}

export const GET = apiHandler(GET_impl);

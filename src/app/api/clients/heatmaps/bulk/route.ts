import { apiHandler } from "@/lib/api-handler";
import { badRequest, notFound, ok } from "@/lib/httpResponses";
import { requireUser } from "@/lib/authz";
import { createRequestContext } from "@/lib/requestContext";
import { getHeatmapSnapshotsForClients } from "@/features/analytics/heatmapCalculator";
import { guardHeatmapRead, toHeatmapCapacityResponse } from "@/lib/heatmapRequestGuard";

async function GET_impl(req: Request) {
  const { user } = await requireUser(["PROVIDER"]);
  const rateLimitError = await guardHeatmapRead(req, user.id);
  if (rateLimitError) return rateLimitError;
  const ctx = createRequestContext(req);
  const rawClientIds = new URL(req.url).searchParams.get("clientIds");
  if (!rawClientIds) return badRequest("clientIds é obrigatório");

  const clientIds = [...new Set(rawClientIds.split(",").map(value => Number(value)))];
  if (clientIds.length === 0 || clientIds.length > 100 || clientIds.some(id => !Number.isInteger(id) || id <= 0)) {
    return badRequest("clientIds deve conter até 100 IDs válidos");
  }

  let snapshots: Awaited<ReturnType<typeof getHeatmapSnapshotsForClients>>;
  try {
    snapshots = await getHeatmapSnapshotsForClients({ clientIds, ownerId: user.id });
  } catch (error) {
    const capacityResponse = toHeatmapCapacityResponse(error);
    if (capacityResponse) return capacityResponse;
    throw error;
  }
  if (snapshots.length !== clientIds.length) return notFound("Clientes não encontrados");

  return ok(snapshots, { requestId: ctx.requestId });
}

export const GET = apiHandler(GET_impl);

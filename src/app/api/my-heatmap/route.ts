// src/app/api/my-heatmap/route.ts
import { apiHandler } from "@/lib/api-handler";
import { requireUser } from "@/lib/authz";
import { ok } from "@/lib/httpResponses";
import { prisma } from "@/lib/prisma";
import { getHeatmapSnapshotForClient, parseHeatmapRange } from "@/features/analytics/heatmapCalculator";
import { badRequest } from "@/lib/httpResponses";
import { guardHeatmapRead, toHeatmapCapacityResponse } from "@/lib/heatmapRequestGuard";

/**
 * GET /api/my-heatmap
 * Returns heatmap data for the currently logged-in CLIENT user.
 * This enforces access rules: CLIENTs can only see their own heatmap.
 */
async function GET_impl(req: Request) {
    const { user } = await requireUser(["CLIENT"]);
    const rateLimitError = await guardHeatmapRead(req, user.id);
    if (rateLimitError) return rateLimitError;

    // Find the client record for this auth user
    const client = await prisma.client.findFirst({
        where: { authUserId: user.id },
        select: { id: true },
    });

    if (!client) {
        return ok({
            muscleActivity: {},
            completionStats: { total: 0, completed: 0, percentage: 0 },
            period: { start: new Date().toISOString(), end: new Date().toISOString() },
        });
    }

    // Parse range parameter from URL
    const url = new URL(req.url);
    const rangeParam = url.searchParams.get("range");
    const rangeDays = parseHeatmapRange(rangeParam);
    if (rangeDays === null) {
        return badRequest("O intervalo deve ser um número inteiro entre 1 e 365 dias.");
    }

    // Get heatmap snapshot for this client
    try {
        const snapshot = await getHeatmapSnapshotForClient({
            clientId: client.id,
            rangeDays,
        });
        return ok(snapshot);
    } catch (error) {
        const capacityResponse = toHeatmapCapacityResponse(error);
        if (capacityResponse) return capacityResponse;
        throw error;
    }
}

export const GET = apiHandler(GET_impl);

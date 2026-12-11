// src/app/api/provider/heatmap/route.ts
// Provider's own heatmap - aggregates data across ALL their clients
import { apiHandler } from "@/lib/api-handler";
import { requireUser } from "@/lib/authz";
import { ok } from "@/lib/httpResponses";
import { getHeatmapSnapshotForUser, parseHeatmapRange } from "@/features/analytics/heatmapCalculator";
import { badRequest } from "@/lib/httpResponses";
import { guardHeatmapRead, toHeatmapCapacityResponse } from "@/lib/heatmapRequestGuard";

/**
 * GET /api/provider/heatmap
 * Returns aggregated heatmap data for the currently logged-in PROVIDER user.
 * Shows all tasks created by this provider across all their clients.
 */
async function GET_impl(req: Request) {
    const { user } = await requireUser(["PROVIDER", "ADMIN"]);
    const rateLimitError = await guardHeatmapRead(req, user.id);
    if (rateLimitError) return rateLimitError;

    // Parse range parameter from URL
    const url = new URL(req.url);
    const rangeParam = url.searchParams.get("range");
    const rangeDays = parseHeatmapRange(rangeParam);
    if (rangeDays === null) {
        return badRequest("O intervalo deve ser um número inteiro entre 1 e 365 dias.");
    }

    // Get heatmap snapshot for provider (aggregated across all their clients)
    try {
        const snapshot = await getHeatmapSnapshotForUser({
            userId: user.id,
            role: user.role,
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

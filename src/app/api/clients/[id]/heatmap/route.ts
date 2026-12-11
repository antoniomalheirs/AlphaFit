// src/app/api/clients/[id]/heatmap/route.ts
import { apiHandler } from "@/lib/api-handler";
import { requireUser } from "@/lib/authz";
import { ok, jsonError } from "@/lib/httpResponses";
import { getHeatmapSnapshotForClient, parseHeatmapRange } from "@/features/analytics/heatmapCalculator";
import { prisma } from "@/lib/prisma";
import { guardHeatmapRead, toHeatmapCapacityResponse } from "@/lib/heatmapRequestGuard";

export const GET = apiHandler(async (req: Request) => {
    const { user } = await requireUser(["PROVIDER", "ADMIN"]);
    const rateLimitError = await guardHeatmapRead(req, user.id);
    if (rateLimitError) return rateLimitError;

    // Extrai o ID do cliente da URL
    const url = new URL(req.url);
    const idStr = url.pathname.split("/").at(-2); // /api/clients/[id]/heatmap
    const clientId = Number(idStr);

    if (!clientId || isNaN(clientId)) {
        return jsonError({
            code: "invalid_client_id",
            message: "ID do cliente inválido",
            status: 400,
        });
    }

    // Verifica se o cliente pertence ao provider
    const client = await prisma.client.findFirst({
        where: {
            id: clientId,
            ...(user.role === "ADMIN" ? {} : { ownerId: user.id }),
        },
        select: { id: true, name: true },
    });

    if (!client) {
        return jsonError({
            code: "client_not_found",
            message: "Cliente não encontrado ou não pertence a você",
            status: 404,
        });
    }

    // Parâmetro de range
    const rangeParam = url.searchParams.get("range");
    const rangeDays = parseHeatmapRange(rangeParam);
    if (rangeDays === null) {
        return jsonError({
            code: "invalid_heatmap_range",
            message: "O intervalo deve ser um número inteiro entre 1 e 365 dias.",
            status: 400,
        });
    }

    try {
        const snapshot = await getHeatmapSnapshotForClient({
            clientId,
            client,
            rangeDays,
        });
        return ok(snapshot);
    } catch (error) {
        const capacityResponse = toHeatmapCapacityResponse(error);
        if (capacityResponse) return capacityResponse;
        throw error;
    }
});

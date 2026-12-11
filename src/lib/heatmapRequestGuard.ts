import { createHash } from "node:crypto";
import { jsonError } from "@/lib/httpResponses";
import { buildRateLimitKey, checkRateLimit, rateLimitHeaders } from "@/lib/rateLimit";
import { HeatmapCapacityError } from "@/features/analytics/heatmapCalculator";

export function toHeatmapCapacityResponse(error: unknown): Response | null {
  if (!(error instanceof HeatmapCapacityError)) return null;
  return jsonError({
    code: "heatmap_capacity_exceeded",
    message: error.message + " Reduza o período e tente novamente.",
    status: 422,
  });
}

export async function guardHeatmapRead(request: Request, userId: string): Promise<Response | null> {
  const [ipLimit, userLimit] = await Promise.all([
    checkRateLimit({
      key: buildRateLimitKey("heatmap", request),
      limit: 20,
      windowMs: 60_000,
    }),
    checkRateLimit({
      key: `heatmap:user:${createHash("sha256").update(userId).digest("hex").slice(0, 32)}`,
      limit: 20,
      windowMs: 60_000,
    }),
  ]);
  const exceeded = [ipLimit, userLimit].find((result) => !result.ok);
  if (!exceeded) return null;

  return jsonError({
    code: "rate_limited",
    message: "Muitas consultas de heatmap. Aguarde antes de tentar novamente.",
    status: 429,
    headers: rateLimitHeaders(exceeded),
  });
}

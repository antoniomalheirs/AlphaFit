import { apiGet } from "@/lib/apiClient";
import type { HeatmapSnapshot } from "./heatmapCalculator";

export async function listClientHeatmaps(clientIds: number[]): Promise<Array<{
  clientId: number;
  snapshot: HeatmapSnapshot;
}>> {
  const uniqueIds = [...new Set(clientIds)];
  const batches: number[][] = [];
  for (let index = 0; index < uniqueIds.length; index += 100) {
    batches.push(uniqueIds.slice(index, index + 100));
  }

  const results = await Promise.all(batches.map(ids => {
    const params = new URLSearchParams({ clientIds: ids.join(",") });
    return apiGet<Array<{ clientId: number; snapshot: HeatmapSnapshot }>>(
      `/api/clients/heatmaps/bulk?${params.toString()}`
    );
  }));
  return results.flat();
}

// src/app/api/metrics/route.ts
// Prometheus metrics endpoint for Grafana/monitoring

import { NextRequest, NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { getMetrics, getMetricsContentType } from "@/lib/metrics";
import { requireUser } from "@/lib/authz";

// Secret key for metrics endpoint (prevents unauthorized access)
const METRICS_SECRET = process.env.METRICS_SECRET_KEY;

/**
 * GET /api/metrics
 * 
 * Returns Prometheus-formatted metrics.
 * Protected by secret key (or ADMIN session in non-production) to prevent public access to system metrics.
 */
export async function GET(req: NextRequest) {
    const keyFromHeader = req.headers.get("x-metrics-key");

    if (METRICS_SECRET) {
        const provided = Buffer.from(keyFromHeader ?? "");
        const expected = Buffer.from(METRICS_SECRET);
        if (provided.length !== expected.length || !timingSafeEqual(provided, expected)) {
            return NextResponse.json(
                { error: "Unauthorized" },
                { status: 401 }
            );
        }
    } else if (process.env.NODE_ENV === "production") {
        return NextResponse.json(
            { error: "Metrics endpoint not configured" },
            { status: 503 }
        );
    } else {
        // In staging/dev without METRICS_SECRET_KEY, require ADMIN session
        try {
            await requireUser(["ADMIN"]);
        } catch (res) {
            if (res instanceof Response) return res;
            return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
        }
    }

    try {
        const metrics = await getMetrics();

        return new NextResponse(metrics, {
            status: 200,
            headers: {
                "Content-Type": getMetricsContentType(),
                "Cache-Control": "no-cache, no-store, must-revalidate",
            },
        });
    } catch (error) {
        console.error("[Metrics] Error collecting metrics:", error);
        return NextResponse.json(
            { error: "Failed to collect metrics" },
            { status: 500 }
        );
    }
}

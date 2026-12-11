// src/app/api/csp-report/route.ts
import { NextRequest, NextResponse } from "next/server";
import { logInfo, logWarn } from "@/lib/logger";
import * as Sentry from "@sentry/nextjs";
import { buildRateLimitKey, checkRateLimit, getClientIp } from "@/lib/rateLimit";

const MAX_REPORT_BYTES = 16 * 1024;
const MAX_FIELD_LENGTH = 512;

async function readBoundedBody(request: Request): Promise<string | null> {
    const declaredLength = Number(request.headers.get("content-length"));
    if (Number.isFinite(declaredLength) && declaredLength > MAX_REPORT_BYTES) return null;
    if (!request.body) return "";

    const reader = request.body.getReader();
    const chunks: Uint8Array[] = [];
    let total = 0;
    try {
        while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            total += value.byteLength;
            if (total > MAX_REPORT_BYTES) {
                await reader.cancel();
                return null;
            }
            chunks.push(value);
        }
    } finally {
        reader.releaseLock();
    }

    const body = new Uint8Array(total);
    let offset = 0;
    for (const chunk of chunks) {
        body.set(chunk, offset);
        offset += chunk.byteLength;
    }
    return new TextDecoder().decode(body);
}

function boundedString(value: unknown): string | undefined {
    return typeof value === "string" ? value.slice(0, MAX_FIELD_LENGTH) : undefined;
}

/**
 * CSP Violation Report Endpoint
 * 
 * Receives Content-Security-Policy violation reports from browsers.
 * Reports are logged and optionally sent to Sentry for monitoring.
 * 
 * Browser sends a JSON payload like:
 * {
 *   "csp-report": {
 *     "document-uri": "https://example.com/page",
 *     "violated-directive": "script-src",
 *     "blocked-uri": "https://evil.com/bad.js",
 *     "original-policy": "script-src 'self'",
 *     ...
 *   }
 * }
 */

interface CSPReport {
    "document-uri"?: string;
    "violated-directive"?: string;
    "effective-directive"?: string;
    "original-policy"?: string;
    "blocked-uri"?: string;
    "line-number"?: number;
    "column-number"?: number;
    "source-file"?: string;
    "status-code"?: number;
    disposition?: string;
}

interface CSPReportPayload {
    "csp-report"?: CSPReport;
}

export async function POST(request: NextRequest) {
    try {
        const limit = await checkRateLimit({
            key: buildRateLimitKey("csp-report", request),
            limit: 30,
            windowMs: 60_000,
        });
        if (!limit.ok) return new NextResponse(null, { status: 204 });

        const rawBody = await readBoundedBody(request);
        if (rawBody === null) return NextResponse.json({ error: "Report too large" }, { status: 413 });
        const payload: CSPReportPayload = JSON.parse(rawBody);
        const report = payload["csp-report"];

        if (!report) {
            return NextResponse.json({ error: "Invalid CSP report" }, { status: 400 });
        }

        // Extract useful information
        const violationInfo = {
            documentUri: boundedString(report["document-uri"]),
            violatedDirective: boundedString(report["violated-directive"]),
            effectiveDirective: boundedString(report["effective-directive"]),
            blockedUri: boundedString(report["blocked-uri"]),
            sourceFile: boundedString(report["source-file"]),
            lineNumber: typeof report["line-number"] === "number" ? report["line-number"] : undefined,
            disposition: boundedString(report.disposition),
            ip: getClientIp(request),
            userAgent: request.headers.get("user-agent")?.slice(0, MAX_FIELD_LENGTH) || "unknown",
            timestamp: new Date().toISOString(),
        };

        // Log the violation
        logWarn("csp.violation", violationInfo);

        // Send to Sentry as a breadcrumb/event for monitoring
        if (process.env.SENTRY_DSN || process.env.NEXT_PUBLIC_SENTRY_DSN) {
            Sentry.addBreadcrumb({
                category: "csp",
                message: `CSP Violation: ${violationInfo.violatedDirective ?? "unknown"} blocked ${violationInfo.blockedUri ?? "unknown"}`,
                level: "warning",
                data: violationInfo,
            });

        }

        logInfo("csp.report.received", {
            directive: violationInfo.violatedDirective,
            blocked: violationInfo.blockedUri,
        });

        // Return 204 No Content (standard response for report endpoints)
        return new NextResponse(null, { status: 204 });
    } catch (error) {
        // Silently handle malformed reports
        logWarn("csp.report.parse_error", { error: String(error) });
        return new NextResponse(null, { status: 204 });
    }
}

// CSP reports should not be cached
export const dynamic = "force-dynamic";

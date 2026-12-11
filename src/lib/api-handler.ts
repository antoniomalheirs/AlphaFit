// src/lib/api-handler.ts
import { NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { logError, flushLogs } from "./logger";
import { recordHttpRequest, recordError } from "./metrics";
import { z } from "zod";

// Custom error class for API errors with status codes
export class AppError extends Error {
    public readonly statusCode: number;
    public readonly isOperational: boolean;
    public readonly code: string;

    constructor(code: string, message: string, statusCode = 500, isOperational = true) {
        super(message);
        this.code = code;
        this.statusCode = statusCode;
        this.isOperational = isOperational;
        Error.captureStackTrace(this, this.constructor);
    }
}

// Generic handler type so both `Request` and `NextRequest` (which extends `Request`)
// are supported. This avoids strictFunctionTypes incompatibilities when wrapping
// route handlers that prefer `NextRequest`.
export type ApiHandler<R extends Request = Request, A extends unknown[] = unknown[]> = (
    req: R,
    ...args: A
) => Promise<Response | NextResponse>;

/**
 * Extract route path from request URL for metrics
 */
function extractRoute(req: Request): string {
    try {
        const url = new URL(req.url);
        // Remove query params and normalize
        let path = url.pathname;

        // Replace dynamic segments with placeholders for better grouping
        // e.g., /api/clients/123 -> /api/clients/:id
        path = path.replace(/\/\d+/g, "/:id");
        path = path.replace(/\/[a-f0-9-]{36}/g, "/:uuid"); // UUIDs
        path = path.replace(/\/c[a-z0-9]{20,}(?=\/|$)/gi, "/:cuid"); // Prisma CUIDs

        return path;
    } catch {
        return "/unknown";
    }
}

export function apiHandler<R extends Request, A extends unknown[]>(handler: ApiHandler<R, A>): ApiHandler<R, A> {
    return async (req: R, ...args: A) => {
        const startTime = Date.now();
        const method = req.method || "UNKNOWN";
        const route = extractRoute(req);
        let statusCode = 200;

        try {
            const response = await handler(req, ...args);
            statusCode = response.status;

            // Record successful request metrics
            recordHttpRequest(method, route, statusCode, Date.now() - startTime);

            return response;
        } catch (err: unknown) {
            const requestId = req.headers.get("x-request-id") || req.headers.get("X-Request-Id") || randomUUID();
            const duration = Date.now() - startTime;

            // 0. Handlers may throw a Response directly (ex: requireUser() uses this)
            // In this case, just return it as-is.
            if (err instanceof Response) {
                statusCode = err.status;
                recordHttpRequest(method, route, statusCode, duration);

                // Ensure request id header exists when possible
                try {
                    const headers = new Headers(err.headers);
                    if (!headers.get("X-Request-Id")) headers.set("X-Request-Id", requestId);
                    return new NextResponse(err.body, {
                        status: err.status,
                        statusText: err.statusText,
                        headers
                    });
                } catch {
                    return err;
                }
            }

            // 1. Zod Validation Errors
            if (err instanceof z.ZodError) {
                statusCode = 400;
                logError("api.validation_error", { requestId, issues: err.issues });
                recordHttpRequest(method, route, statusCode, duration);
                recordError("validation", route);

                return NextResponse.json(
                    {
                        error: "Validation Error",
                        details: err.issues,
                        requestId
                    },
                    { status: 400, headers: { "X-Request-Id": requestId } }
                );
            }

            // 2. Operational Errors (AppError)
            if (err instanceof AppError) {
                statusCode = err.statusCode;

                // Log warnings for 4xx, errors for 5xx
                if (err.statusCode >= 500) {
                    logError("api.error", { requestId, code: err.code, message: err.message, stack: err.stack });
                    recordError("app_error", route);
                } else {
                    recordError("client_error", route);
                }

                recordHttpRequest(method, route, statusCode, duration);

                return NextResponse.json(
                    { error: err.message, code: err.code, requestId },
                    { status: err.statusCode, headers: { "X-Request-Id": requestId } }
                );
            }

            // 3. Unknown / Crash Errors
            statusCode = 500;
            const errObj = err instanceof Error ? err : new Error(String(err));
            logError("api.crash", { requestId, message: errObj.message, stack: errObj.stack });
            recordHttpRequest(method, route, statusCode, duration);
            recordError("crash", route);

            // Flush logs to Logtail before response (important for serverless)
            await flushLogs();

            return NextResponse.json(
                { error: "Internal Server Error", requestId },
                { status: 500, headers: { "X-Request-Id": requestId } }
            );
        }
    };
}

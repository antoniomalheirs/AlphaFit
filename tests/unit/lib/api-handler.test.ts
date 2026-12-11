import { describe, it, expect, vi, beforeEach } from "vitest";
import { apiHandler, AppError } from "@/lib/api-handler";
import { z } from "zod";
import { NextResponse } from "next/server";

// Mock logger to prevent console spam
vi.mock("@/lib/logger", () => ({
    logError: vi.fn(),
    logWarn: vi.fn(),
    flushLogs: vi.fn(),
}));

describe("apiHandler", () => {
    // Helper to create a basic request
    const createReq = () => new Request("http://localhost:3000/api/test");

    beforeEach(() => {
        vi.clearAllMocks();
    });

    it("should return the response from the handler on success", async () => {
        const handler = apiHandler(async () => {
            return NextResponse.json({ success: true });
        });

        const res = await handler(createReq());
        const data = await res.json();

        expect(res.status).toBe(200);
        expect(data).toEqual({ success: true });
    });

    it("should handle AppError correctly", async () => {
        // AppError(code, message, statusCode)
        const handler = apiHandler(async () => {
            throw new AppError("TEST_ERROR", "Something went wrong", 409);
        });

        const res = await handler(createReq());
        const data = await res.json();

        expect(res.status).toBe(409);
        expect(data.error).toBe("Something went wrong");
        expect(res.headers.get("X-Request-Id")).toBeDefined();
    });

    it("should handle ZodError correctly (Validation Error)", async () => {
        const schema = z.object({
            name: z.string().min(5),
        });

        const handler = apiHandler(async () => {
            // Simulate validation failure
            schema.parse({ name: "Bob" }); // Too short
            return NextResponse.json({ ok: true });
        });

        const res = await handler(createReq());
        const data = await res.json();

        expect(res.status).toBe(400);
        expect(data.error).toBe("Validation Error");
        expect(data.details).toBeDefined();
        // Zod error message varies by version, usually check 'contains' keyword
        const msg = data.details[0].message;
        expect(msg).toMatch(/Too small|at least 5/);
    });

    it("should handle direct Response throw (e.g. Redirects)", async () => {
        const handler = apiHandler(async () => {
            // Simulate throwing a redirect response
            throw NextResponse.redirect(new URL("/login", "http://localhost:3000"));
        });

        const res = await handler(createReq());

        expect(res.status).toBe(307); // Default redirect status
        expect(res.headers.get("Location")).toBe("http://localhost:3000/login");
        // Should ensure X-Request-Id is attached even on redirects
        expect(res.headers.get("X-Request-Id")).toBeDefined();
    });

    it("should handle unknown errors as 500 Internal Server Error", async () => {
        const handler = apiHandler(async () => {
            throw new Error("Unexpected crash");
        });

        const res = (await handler(createReq())) as NextResponse;
        const data = await res.json();

        expect(res.status).toBe(500);
        expect(data.error).toBe("Internal Server Error");
    });

    it("should use existing X-Request-Id if provided", async () => {
        const handler = apiHandler(async () => {
            throw new AppError("TEST_ERR", "test error", 400);
        });

        const req = new Request("http://localhost/api", {
            headers: { "X-Request-Id": "custom-id-123" }
        });

        const res = await handler(req);
        // Cast to any to access headers comfortably if TS complains
        expect(res.headers.get("X-Request-Id")).toBe("custom-id-123");
    });
});

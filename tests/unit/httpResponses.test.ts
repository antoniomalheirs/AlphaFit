// tests/unit/httpResponses.test.ts
import { describe, it, expect } from "vitest";
import {
    jsonSuccess,
    jsonError,
    ok,
    created,
    noContent,
    badRequest,
    unauthorized,
    forbidden,
    notFound,
    methodNotAllowed,
    conflict,
    tooManyRequests,
    serverError,
} from "@/lib/httpResponses";

describe("httpResponses", () => {
    describe("jsonSuccess", () => {
        it("should return success response with default status 200", async () => {
            const data = { message: "Success" };
            const response = jsonSuccess(data);
            const json = await response.json();

            expect(response.status).toBe(200);
            expect(json).toEqual({
                ok: true,
                data: { message: "Success" },
                requestId: undefined,
            });
        });

        it("should include requestId when provided", async () => {
            const response = jsonSuccess({ test: true }, { requestId: "req-123" });
            const json = await response.json();

            expect(json.requestId).toBe("req-123");
        });

        it("should support custom status", async () => {
            const response = jsonSuccess({ data: "test" }, { status: 201 });
            expect(response.status).toBe(201);
        });
    });

    describe("jsonError", () => {
        it("should return error response with correct structure", async () => {
            const response = jsonError({ code: "TEST_ERROR", message: "Test error" });
            const json = await response.json();

            expect(response.status).toBe(400);
            expect(json).toEqual({
                ok: false,
                error: {
                    code: "TEST_ERROR",
                    message: "Test error",
                    details: undefined,
                },
                requestId: undefined,
            });
        });

        it("should support legacy string signature", async () => {
            const response = jsonError("Error message", 500);
            const json = await response.json();

            expect(response.status).toBe(500);
            expect(json.error.code).toBe("ERROR");
            expect(json.error.message).toBe("Error message");
        });

        it("should include details when provided", async () => {
            const response = jsonError({
                code: "VALIDATION",
                message: "Invalid input",
                details: { field: "email" },
            });
            const json = await response.json();

            expect(json.error.details).toEqual({ field: "email" });
        });
    });

    describe("ok", () => {
        it("should return 200 status", async () => {
            const response = ok({ success: true });
            expect(response.status).toBe(200);
        });
    });

    describe("created", () => {
        it("should return 201 status", async () => {
            const response = created({ id: 1 });
            expect(response.status).toBe(201);
        });
    });

    describe("noContent", () => {
        it("should return 204 with no body", () => {
            const response = noContent();
            expect(response.status).toBe(204);
            expect(response.body).toBeNull();
        });
    });

    describe("badRequest", () => {
        it("should return 400 with BAD_REQUEST code", async () => {
            const response = badRequest("Invalid data");
            const json = await response.json();

            expect(response.status).toBe(400);
            expect(json.error.code).toBe("BAD_REQUEST");
            expect(json.error.message).toBe("Invalid data");
        });
    });

    describe("unauthorized", () => {
        it("should return 401 with UNAUTHORIZED code", async () => {
            const response = unauthorized();
            const json = await response.json();

            expect(response.status).toBe(401);
            expect(json.error.code).toBe("UNAUTHORIZED");
        });
    });

    describe("forbidden", () => {
        it("should return 403 with FORBIDDEN code", async () => {
            const response = forbidden("Access denied");
            const json = await response.json();

            expect(response.status).toBe(403);
            expect(json.error.code).toBe("FORBIDDEN");
            expect(json.error.message).toBe("Access denied");
        });
    });

    describe("notFound", () => {
        it("should return 404 with NOT_FOUND code", async () => {
            const response = notFound("Resource not found");
            const json = await response.json();

            expect(response.status).toBe(404);
            expect(json.error.code).toBe("NOT_FOUND");
        });
    });

    describe("methodNotAllowed", () => {
        it("should return 405 with METHOD_NOT_ALLOWED code", async () => {
            const response = methodNotAllowed();
            const json = await response.json();

            expect(response.status).toBe(405);
            expect(json.error.code).toBe("METHOD_NOT_ALLOWED");
        });
    });

    describe("conflict", () => {
        it("should return 409 with CONFLICT code", async () => {
            const response = conflict("Duplicate entry");
            const json = await response.json();

            expect(response.status).toBe(409);
            expect(json.error.code).toBe("CONFLICT");
        });
    });

    describe("tooManyRequests", () => {
        it("should return 429 with RATE_LIMIT code", async () => {
            const response = tooManyRequests();
            const json = await response.json();

            expect(response.status).toBe(429);
            expect(json.error.code).toBe("RATE_LIMIT");
        });
    });

    describe("serverError", () => {
        it("should return 500 with INTERNAL_ERROR code", async () => {
            const response = serverError("Something went wrong");
            const json = await response.json();

            expect(response.status).toBe(500);
            expect(json.error.code).toBe("INTERNAL_ERROR");
            expect(json.error.message).toBe("Something went wrong");
        });
    });
});

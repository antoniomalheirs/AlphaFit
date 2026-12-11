import { describe, it, expect } from "vitest";
import {
    jsonSuccess,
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
    serverError
} from "@/lib/httpResponses";

describe("API Utilities", () => {
    describe("HTTP Response formatting", () => {
        it("should create 200 OK response with jsonSuccess", async () => {
            const data = { message: "Success", userId: "123" };
            const response = jsonSuccess(data);

            expect(response.status).toBe(200);
            const json = await response.json();
            expect(json.ok).toBe(true);
            expect(json.data).toEqual(data);
        });

        it("should create 201 Created response", async () => {
            const data = { id: "new-123", created: true };
            const response = created(data);

            expect(response.status).toBe(201);
            const json = await response.json();
            expect(json.ok).toBe(true);
            expect(json.data).toEqual(data);
        });

        it("should include response data in JSON", async () => {
            const data = { test: "value" };
            const response = ok(data);

            const json = await response.json();
            expect(json.ok).toBe(true);
            expect(json.data).toEqual(data);
        });

        it("should create 204 No Content", () => {
            const response = noContent();
            expect(response.status).toBe(204);
        });
    });

    describe("Error response formatting", () => {
        it("should create 400 Bad Request", async () => {
            const response = badRequest("Invalid input");

            expect(response.status).toBe(400);
            const json = await response.json();
            expect(json.ok).toBe(false);
            expect(json.error.code).toBe("BAD_REQUEST");
        });

        it("should create 401 Unauthorized", async () => {
            const response = unauthorized();

            expect(response.status).toBe(401);
            const json = await response.json();
            expect(json.error.code).toBe("UNAUTHORIZED");
        });

        it("should create 403 Forbidden", async () => {
            const response = forbidden();

            expect(response.status).toBe(403);
            const json = await response.json();
            expect(json.error.code).toBe("FORBIDDEN");
        });

        it("should create 404 Not Found", async () => {
            const response = notFound();

            expect(response.status).toBe(404);
            const json = await response.json();
            expect(json.error.code).toBe("NOT_FOUND");
        });

        it("should create 500 Internal Server Error", async () => {
            const response = serverError();

            expect(response.status).toBe(500);
            const json = await response.json();
            expect(json.error.code).toBe("INTERNAL_ERROR");
        });

        it("should include error message in response", async () => {
            const message = "Test error message";
            const response = badRequest(message);

            const json = await response.json();
            expect(json.error.message).toBe(message);
        });

        it("should create 405 Method Not Allowed", async () => {
            const response = methodNotAllowed();

            expect(response.status).toBe(405);
            const json = await response.json();
            expect(json.error.code).toBe("METHOD_NOT_ALLOWED");
        });

        it("should create 409 Conflict", async () => {
            const response = conflict("Resource already exists");

            expect(response.status).toBe(409);
            const json = await response.json();
            expect(json.error.code).toBe("CONFLICT");
        });

        it("should create 429 Too Many Requests", async () => {
            const response = tooManyRequests();

            expect(response.status).toBe(429);
            const json = await response.json();
            expect(json.error.code).toBe("RATE_LIMIT");
        });
    });

    describe("Response structure", () => {
        it("should have consistent success structure", async () => {
            const response = ok({ value: 123 });
            const json = await response.json();

            expect(json).toHaveProperty("ok");
            expect(json).toHaveProperty("data");
            expect(json.ok).toBe(true);
        });

        it("should have consistent error structure", async () => {
            const response = badRequest("Test");
            const json = await response.json();

            expect(json).toHaveProperty("ok");
            expect(json).toHaveProperty("error");
            expect(json.ok).toBe(false);
            expect(json.error).toHaveProperty("code");
        });

        it("should include error details when provided", async () => {
            const details = { field: "email", reason: "invalid format" };
            const response = badRequest("Validation failed", details);

            const json = await response.json();
            expect(json.error).toHaveProperty("details");
        });
    });

    describe("Request body parsing", () => {
        it("should parse valid JSON body", async () => {
            const body = { name: "Test", value: 123 };
            const request = new Request("http://test.com", {
                method: "POST",
                body: JSON.stringify(body),
                headers: { "Content-Type": "application/json" }
            });

            const parsed = await request.json();
            expect(parsed).toEqual(body);
        });

        it("should handle empty body", async () => {
            const request = new Request("http://test.com", {
                method: "POST",
                body: "",
                headers: { "Content-Type": "application/json" }
            });

            await expect(request.json()).rejects.toThrow();
        });

        it("should handle malformed JSON", async () => {
            const request = new Request("http://test.com", {
                method: "POST",
                body: "{invalid json}",
                headers: { "Content-Type": "application/json" }
            });

            await expect(request.json()).rejects.toThrow();
        });

        it("should handle missing Content-Type", async () => {
            const body = { test: "value" };
            const request = new Request("http://test.com", {
                method: "POST",
                body: JSON.stringify(body)
            });

            const parsed = await request.json();
            expect(parsed).toEqual(body);
        });
    });

    describe("Query parameter parsing", () => {
        it("should parse query parameters from URL", () => {
            const url = new URL("http://test.com?page=1&limit=10&search=test");

            expect(url.searchParams.get("page")).toBe("1");
            expect(url.searchParams.get("limit")).toBe("10");
            expect(url.searchParams.get("search")).toBe("test");
        });

        it("should handle missing query parameters", () => {
            const url = new URL("http://test.com");

            expect(url.searchParams.get("page")).toBeNull();
        });

        it("should handle URL-encoded values", () => {
            const url = new URL("http://test.com?name=John%20Doe&email=user%40test.com");

            expect(url.searchParams.get("name")).toBe("John Doe");
            expect(url.searchParams.get("email")).toBe("user@test.com");
        });

        it("should handle multiple values for same parameter", () => {
            const url = new URL("http://test.com?tag=a&tag=b&tag=c");

            expect(url.searchParams.getAll("tag")).toEqual(["a", "b", "c"]);
        });

        it("should convert query params to numbers", () => {
            const url = new URL("http://test.com?page=5&limit=20");

            const page = parseInt(url.searchParams.get("page") || "1");
            const limit = parseInt(url.searchParams.get("limit") || "10");

            expect(page).toBe(5);
            expect(limit).toBe(20);
        });

        it("should handle boolean query parameters", () => {
            const url = new URL("http://test.com?active=true&deleted=false");

            const active = url.searchParams.get("active") === "true";
            const deleted = url.searchParams.get("deleted") === "true";

            expect(active).toBe(true);
            expect(deleted).toBe(false);
        });
    });

    describe("Headers handling", () => {
        it("should set Content-Type header", async () => {
            const response = ok({ test: "value" });

            // NextResponse sets content-type automatically
            expect(response.headers.get("Content-Type")).toBeTruthy();
        });

        it("should read request headers", () => {
            const request = new Request("http://test.com", {
                headers: {
                    "Authorization": "Bearer token123",
                    "X-Custom-Header": "custom-value"
                }
            });

            expect(request.headers.get("Authorization")).toBe("Bearer token123");
            expect(request.headers.get("X-Custom-Header")).toBe("custom-value");
        });

        it("should handle case-insensitive headers", () => {
            const request = new Request("http://test.com", {
                headers: { "content-type": "application/json" }
            });

            expect(request.headers.get("Content-Type")).toBe("application/json");
            expect(request.headers.get("content-type")).toBe("application/json");
        });
    });

    describe("Error response details", () => {
        it("should include error details in response", async () => {
            const details = {
                field: "email",
                message: "Invalid email format",
                code: "VALIDATION_ERROR"
            };

            const response = badRequest("Validation failed", details);
            const json = await response.json();

            expect(json.error.details).toEqual(details);
        });

        it("should format validation errors", () => {
            const errors = [
                { field: "name", message: "Required" },
                { field: "email", message: "Invalid format" }
            ];

            expect(errors).toHaveLength(2);
            expect(errors[0].field).toBe("name");
        });
    });

    describe("Edge cases", () => {
        it("should handle very large JSON payloads", async () => {
            const largeArray = Array.from({ length: 10000 }, (_, i) => ({
                id: i,
                value: `item-${i}`
            }));

            const request = new Request("http://test.com", {
                method: "POST",
                body: JSON.stringify(largeArray)
            });

            const parsed = await request.json();
            expect(parsed).toHaveLength(10000);
        });

        it("should handle special characters in JSON", async () => {
            const data = {
                name: "José & María",
                description: "Test with 'quotes' and \"double\" quotes",
                emoji: "🎯💪"
            };

            const request = new Request("http://test.com", {
                method: "POST",
                body: JSON.stringify(data)
            });

            const parsed = await request.json();
            expect(parsed.emoji).toBe("🎯💪");
        });

        it("should handle nested objects", async () => {
            const nested = {
                user: {
                    profile: {
                        name: "Test",
                        settings: {
                            theme: "dark",
                            notifications: true
                        }
                    }
                }
            };

            const request = new Request("http://test.com", {
                method: "POST",
                body: JSON.stringify(nested)
            });

            const parsed = await request.json();
            expect(parsed.user.profile.settings.theme).toBe("dark");
        });

        it("should handle null and undefined values", () => {
            const data = {
                name: "Test",
                value: null,
                optional: undefined
            };

            const json = JSON.stringify(data);
            const parsed = JSON.parse(json);

            expect(parsed.value).toBeNull();
            expect(parsed.optional).toBeUndefined();
        });
    });
});

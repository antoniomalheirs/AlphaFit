// tests/unit/telemetry.test.ts
import { describe, it, expect, beforeEach } from "vitest";
import { startSpan } from "@/lib/telemetry";

describe("telemetry", () => {
    beforeEach(() => {
        // Clear any previous state
    });

    describe("startSpan", () => {
        it("should create a span with name", () => {
            const span = startSpan("test.operation");

            expect(span).toBeDefined();
            expect(span.end).toBeInstanceOf(Function);
        });

        it("should accept metadata", () => {
            const span = startSpan("test.operation", { userId: "123", action: "create" });

            expect(span).toBeDefined();
        });

        it("should have end method", () => {
            const span = startSpan("test.operation");

            expect(() => span.end("ok")).not.toThrow();
        });

        it("should accept end status", () => {
            const span = startSpan("test.operation");

            expect(() => span.end("error", { message: "Failed" })).not.toThrow();
        });

        it("should handle nested spans", () => {
            const outerSpan = startSpan("outer.operation");
            const innerSpan = startSpan("inner.operation");

            expect(() => {
                innerSpan.end("ok");
                outerSpan.end("ok");
            }).not.toThrow();
        });

        it("should handle multiple metadata fields", () => {
            const span = startSpan("complex.operation", {
                userId: "user-123",
                organizationId: "org-456",
                operationType: "update",
                resourceCount: 5,
            });

            expect(span).toBeDefined();
            span.end("ok", { processed: 5, failed: 0 });
        });
    });
});

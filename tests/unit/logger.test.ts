// tests/unit/logger.test.ts
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { logEvent, logError, logInfo, logWarn } from "@/lib/logger";

describe("logger", () => {
    const originalConsole = { ...console };

    beforeEach(() => {
        console.log = vi.fn();
        console.warn = vi.fn();
        console.error = vi.fn();
    });

    afterEach(() => {
        console.log = originalConsole.log;
        console.warn = originalConsole.warn;
        console.error = originalConsole.error;
    });

    describe("logEvent", () => {
        it("should log info events to console.log", () => {
            logEvent("info", "test.event", { data: "test" });

            expect(console.log).toHaveBeenCalledWith(
                expect.stringContaining("test.event")
            );
        });

        it("should log warn events to console.warn", () => {
            logEvent("warn", "warning.event");

            expect(console.warn).toHaveBeenCalled();
        });

        it("should log error events to console.error", () => {
            logEvent("error", "error.event");

            expect(console.error).toHaveBeenCalled();
        });

        it("should include timestamp", () => {
            logEvent("info", "test.event");

            const call = (console.log as any).mock.calls[0][0];
            const parsed = JSON.parse(call);
            expect(parsed.timestamp).toBeDefined();
        });

        it("should redact password values", () => {
            logEvent("info", "test.event", { password: "mypassword123" });

            const call = (console.log as any).mock.calls[0][0];
            const parsed = JSON.parse(call);
            expect(parsed.password).toBe("[REDACTED]");
        });

        it("should include metadata", () => {
            logEvent("info", "test.event", { userId: "123", action: "login" });

            const call = (console.log as any).mock.calls[0][0];
            const parsed = JSON.parse(call);
            expect(parsed.userId).toBe("123");
            expect(parsed.action).toBe("login");
        });
    });

    describe("logError", () => {
        it("should call logEvent with error level", () => {
            logError("error.happened", { code: 500 });

            expect(console.error).toHaveBeenCalled();
            const call = (console.error as any).mock.calls[0][0];
            const parsed = JSON.parse(call);
            expect(parsed.level).toBe("error");
            expect(parsed.event).toBe("error.happened");
        });
    });

    describe("logInfo", () => {
        it("should call logEvent with info level", () => {
            logInfo("info.message");

            expect(console.log).toHaveBeenCalled();
            const call = (console.log as any).mock.calls[0][0];
            const parsed = JSON.parse(call);
            expect(parsed.level).toBe("info");
        });
    });

    describe("logWarn", () => {
        it("should call logEvent with warn level", () => {
            logWarn("warning.message");

            expect(console.warn).toHaveBeenCalled();
            const call = (console.warn as any).mock.calls[0][0];
            const parsed = JSON.parse(call);
            expect(parsed.level).toBe("warn");
        });
    });
});

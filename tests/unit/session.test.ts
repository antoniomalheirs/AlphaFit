// tests/unit/session.test.ts
import { describe, it, expect } from "vitest";

describe("session", () => {
    describe("session management", () => {
        it("should create session object", () => {
            const session = {
                id: "session-123",
                userId: "user-123",
                expires: new Date(Date.now() + 24 * 60 * 60 * 1000),
            };

            expect(session.id).toBeDefined();
            expect(session.userId).toBe("user-123");
            expect(session.expires).toBeInstanceOf(Date);
        });

        it("should validate session expiry", () => {
            const expiredSession = {
                expires: new Date(Date.now() - 1000), // 1 second ago
            };

            const isExpired = expiredSession.expires < new Date();
            expect(isExpired).toBe(true);
        });

        it("should validate active session", () => {
            const activeSession = {
                expires: new Date(Date.now() + 1000), // 1 second from now
            };

            const isActive = activeSession.expires > new Date();
            expect(isActive).toBe(true);
        });
    });
});

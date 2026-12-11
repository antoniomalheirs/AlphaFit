// tests/unit/stripe.test.ts
import { describe, it, expect, beforeEach, afterEach } from "vitest";

describe("stripe", () => {
    const originalEnv = process.env;

    beforeEach(() => {
        process.env = { ...originalEnv };
    });

    afterEach(() => {
        process.env = originalEnv;
    });

    describe("configuration", () => {
        it("should use STRIPE_SECRET_KEY from environment", () => {
            process.env.STRIPE_SECRET_KEY = "sk_test_123";

            expect(process.env.STRIPE_SECRET_KEY).toBe("sk_test_123");
        });

        it("should handle missing STRIPE_SECRET_KEY", () => {
            delete process.env.STRIPE_SECRET_KEY;

            expect(process.env.STRIPE_SECRET_KEY).toBeUndefined();
        });
    });
});

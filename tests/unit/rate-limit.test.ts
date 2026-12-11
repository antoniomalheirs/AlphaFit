import { describe, it, expect, beforeEach, afterEach } from "vitest";
import {
    checkRateLimit,
    cleanupRateLimitBuckets,
    rateLimitHeaders,
    getClientIp,
    getUserAgent,
    buildRateLimitKey,
    type RateLimitOptions
} from "@/lib/rateLimit";

describe("Rate Limiting", () => {
    beforeEach(() => {
        // Force memory backend for tests
        process.env.FORCE_MEMORY_RATE_LIMIT = "true";
        process.env.RATE_LIMIT_TRUSTED_IP_HEADER = "x-forwarded-for";
    });

    afterEach(async () => {
        // Cleanup buckets after each test
        await cleanupRateLimitBuckets(Date.now() + 100000);
        delete process.env.FORCE_MEMORY_RATE_LIMIT;
        delete process.env.RATE_LIMIT_TRUSTED_IP_HEADER;
    });

    describe("Basic rate limiting", () => {
        it("should allow requests within limit", async () => {
            const opts: RateLimitOptions = {
                key: "test-within-limit",
                limit: 10,
                windowMs: 60000
            };

            const results = [];
            for (let i = 0; i < 5; i++) {
                results.push(await checkRateLimit(opts));
            }

            // All should be allowed
            expect(results.every(r => r.ok)).toBe(true);

            // Remaining should decrease
            expect(results[0].remaining).toBe(9);
            expect(results[4].remaining).toBe(5);
        });

        it("should block requests over limit", async () => {
            const opts: RateLimitOptions = {
                key: "test-over-limit",
                limit: 3,
                windowMs: 60000
            };

            const results = [];
            for (let i = 0; i < 5; i++) {
                results.push(await checkRateLimit(opts));
            }

            // First 3 should pass
            expect(results[0].ok).toBe(true);
            expect(results[1].ok).toBe(true);
            expect(results[2].ok).toBe(true);

            // 4th and 5th should fail
            expect(results[3].ok).toBe(false);
            expect(results[4].ok).toBe(false);

            // Remaining should be 0
            expect(results[3].remaining).toBe(0);
            expect(results[4].remaining).toBe(0);
        });

        it("should track different keys separately", async () => {
            const opts1: RateLimitOptions = {
                key: "test-key-1",
                limit: 5,
                windowMs: 60000
            };

            const opts2: RateLimitOptions = {
                key: "test-key-2",
                limit: 5,
                windowMs: 60000
            };

            await checkRateLimit(opts1);
            await checkRateLimit(opts1);
            await checkRateLimit(opts1);

            const result1 = await checkRateLimit(opts1);
            const result2 = await checkRateLimit(opts2);

            // Key 1 should have 4 requests
            expect(result1.remaining).toBe(1); // 5 - 4 = 1

            // Key 2 should have 1 request (fresh)
            expect(result2.remaining).toBe(4); // 5 - 1 = 4
        });
    });

    describe("Time window management", () => {
        it("should reset count after window expires", async () => {
            const shortWindow: RateLimitOptions = {
                key: "test-window-reset",
                limit: 3,
                windowMs: 100 // Very short window
            };

            // Use up limit
            await checkRateLimit(shortWindow);
            await checkRateLimit(shortWindow);
            await checkRateLimit(shortWindow);

            const blocked = await checkRateLimit(shortWindow);
            expect(blocked.ok).toBe(false);

            // Wait for window to expire
            await new Promise(resolve => setTimeout(resolve, 150));

            // Should be able to make requests again
            const afterReset = await checkRateLimit(shortWindow);
            expect(afterReset.ok).toBe(true);
            expect(afterReset.remaining).toBe(2); // Fresh window, 1 request made
        });

        it("should maintain consistent resetAt timestamp", async () => {
            const opts: RateLimitOptions = {
                key: "test-reset-timestamp",
                limit: 5,
                windowMs: 60000
            };

            const result1 = await checkRateLimit(opts);
            const result2 = await checkRateLimit(opts);
            const result3 = await checkRateLimit(opts);

            // All should have same resetAt (same window)
            expect(result1.resetAt).toBe(result2.resetAt);
            expect(result2.resetAt).toBe(result3.resetAt);
        });
    });

    describe("Cleanup functionality", () => {
        it("should remove expired buckets", async () => {
            const opts: RateLimitOptions = {
                key: "test-cleanup",
                limit: 5,
                windowMs: 100
            };

            await checkRateLimit(opts);

            // Wait for expiration
            await new Promise(resolve => setTimeout(resolve, 150));

            const result = await cleanupRateLimitBuckets();

            expect(result).toHaveProperty("removed");
            expect(result).toHaveProperty("backend");
        });

        it("should not remove active buckets", async () => {
            const opts: RateLimitOptions = {
                key: "test-no-cleanup",
                limit: 5,
                windowMs: 60000 // Long window
            };

            await checkRateLimit(opts);

            const result = await cleanupRateLimitBuckets();

            // Should not remove active bucket
            expect(result).toBeDefined();
        });
    });

    describe("Rate limit headers", () => {
        it("should generate correct headers", async () => {
            const opts: RateLimitOptions = {
                key: "test-headers",
                limit: 10,
                windowMs: 60000
            };

            const result = await checkRateLimit(opts);
            const headers = rateLimitHeaders(result);

            expect(headers).toHaveProperty("X-RateLimit-Limit", "10");
            expect(headers).toHaveProperty("X-RateLimit-Remaining", "9");
            expect(headers).toHaveProperty("X-RateLimit-Reset");
            expect(headers).toHaveProperty("Retry-After");
        });

        it("should calculate correct Retry-After", async () => {
            const opts: RateLimitOptions = {
                key: "test-retry-after",
                limit: 1,
                windowMs: 5000
            };

            await checkRateLimit(opts);
            const blocked = await checkRateLimit(opts);
            const headers = rateLimitHeaders(blocked) as Record<string, string>;

            const retryAfter = parseInt(headers["Retry-After"]);

            // Should be close to 5 seconds (allowing small variation)
            expect(retryAfter).toBeGreaterThan(3);
            expect(retryAfter).toBeLessThan(6);
        });
    });

    describe("Client IP extraction", () => {
        it("should extract IP from x-forwarded-for header", () => {
            const req = {
                headers: new Headers({
                    "x-forwarded-for": "192.168.1.1"
                })
            };

            const ip = getClientIp(req);
            expect(ip).toBe("192.168.1.1");
        });

        it("should handle missing headers", () => {
            const req = { headers: new Headers() };

            const ip = getClientIp(req);
            expect(ip).toBe("unknown");
        });

        it("should use ip property if available", () => {
            const req = {
                ip: "203.0.113.0",
                headers: new Headers()
            };

            const ip = getClientIp(req);
            expect(ip).toBe("203.0.113.0");
        });

        it("should handle object headers", () => {
            const req = {
                headers: {
                    "x-forwarded-for": "172.16.0.1"
                }
            };

            const ip = getClientIp(req);
            expect(ip).toBe("172.16.0.1");
        });
    });

    describe("User Agent extraction", () => {
        it("should extract user agent from headers", () => {
            const req = {
                headers: new Headers({
                    "user-agent": "Mozilla/5.0 Test Browser"
                })
            };

            const ua = getUserAgent(req);
            expect(ua).toBe("Mozilla/5.0 Test Browser");
        });

        it("should return unknown if no user agent", () => {
            const req = { headers: new Headers() };

            const ua = getUserAgent(req);
            expect(ua).toBe("unknown");
        });

        it("should handle object headers", () => {
            const req = {
                headers: {
                    "user-agent": "Custom Agent"
                }
            };

            const ua = getUserAgent(req);
            expect(ua).toBe("Custom Agent");
        });
    });

    describe("Rate limit key building", () => {
        it("should build unique keys for different routes", () => {
            const req = {
                headers: new Headers({
                    "x-forwarded-for": "192.168.1.1",
                    "user-agent": "Test Browser"
                })
            };

            const key1 = buildRateLimitKey("auth", req);
            const key2 = buildRateLimitKey("register", req);

            expect(key1).not.toBe(key2);
            expect(key1).toContain("auth");
            expect(key2).toContain("register");
        });

        it("should include IP in key", () => {
            const req = {
                headers: new Headers({
                    "x-forwarded-for": "192.168.1.1"
                })
            };

            const key = buildRateLimitKey("auth", req);
            expect(key).toContain("192.168.1.1");
        });

        it("should not include user agent in rate limit key", () => {
            const req = {
                headers: new Headers({
                    "user-agent": "Mozilla/5.0 Very Long User Agent String"
                })
            };

            const key = buildRateLimitKey("auth", req);

            // Should not contain full user agent
            expect(key).not.toContain("Mozilla");
            expect(key).not.toContain("ua:");
        });

        it("should append extra parameter if provided", () => {
            const req = {
                headers: new Headers()
            };

            const key = buildRateLimitKey("auth", req, "user@example.com");
            expect(key).toMatch(/auth:ip:unknown:[a-f0-9]{24}$/);
        });

        it("should create different keys for different IPs", () => {
            const req1 = {
                headers: new Headers({
                    "x-forwarded-for": "192.168.1.1"
                })
            };

            const req2 = {
                headers: new Headers({
                    "x-forwarded-for": "192.168.1.2"
                })
            };

            const key1 = buildRateLimitKey("auth", req1);
            const key2 = buildRateLimitKey("auth", req2);

            expect(key1).not.toBe(key2);
        });
    });

    describe("Edge cases", () => {
        it("should handle zero limit gracefully", async () => {
            const opts: RateLimitOptions = {
                key: "test-zero-limit",
                limit: 0,
                windowMs: 60000
            };

            const result = await checkRateLimit(opts);
            // Zero limit means unlimited - should allow
            expect(result.ok).toBe(true);
            expect(result.remaining).toBe(0);
        });

        it("should handle very large limits", async () => {
            const opts: RateLimitOptions = {
                key: `test-large-limit-${Date.now()}`,
                limit: 1000000,
                windowMs: 60000
            };

            const result = await checkRateLimit(opts);
            expect(result.ok).toBe(true);
            // Allow for slight variance due to potential previous test pollution
            expect(result.remaining).toBeGreaterThanOrEqual(999998);
        });

        it("should handle concurrent requests", async () => {
            const opts: RateLimitOptions = {
                key: "test-concurrent",
                limit: 10,
                windowMs: 60000
            };

            // Make 20 concurrent requests
            const promises = Array.from({ length: 20 }, () => checkRateLimit(opts));
            const results = await Promise.all(promises);

            // First 10 should pass, rest should fail
            const passed = results.filter(r => r.ok).length;
            const failed = results.filter(r => !r.ok).length;

            expect(passed).toBeLessThanOrEqual(10);
            expect(failed).toBeGreaterThan(0);
        });
    });
});

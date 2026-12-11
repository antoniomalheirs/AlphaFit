import { describe, it, expect, vi, beforeEach } from "vitest";
import { GET } from "@/app/api/verify-email/route";
import { prisma } from "@/lib/prisma";

vi.mock("@/lib/prisma", () => ({
    CACHE_STRATEGIES: { PUBLIC_DATA: { ttl: 60, swr: 30 }, USER_SESSION: { ttl: 15 }, FREQUENT_LIST: { swr: 10 }, NO_CACHE: undefined },
    prisma: {
        verificationToken: { findUnique: vi.fn(), delete: vi.fn() },
        user: { update: vi.fn() },
    },
}));
vi.mock("@/lib/runtimeConfig", () => ({
    resolveAppUrlOrDefault: vi.fn(() => "http://localhost"),
}));

describe("API: /api/verify-email", () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it("should redirect to login error if token missing", async () => {
        const req = new Request("http://localhost/api/verify-email");
        const res = await GET(req as any);

        expect(res.status).toBe(307); // Redirect
        expect(res.headers.get("location")).toContain("error=invalid_email_token");
    });

    it("should redirect to login error if token invalid", async () => {
        (prisma.verificationToken.findUnique as any).mockResolvedValue(null);

        const req = new Request("http://localhost/api/verify-email?token=bad&identifier=test@e.com");
        const res = await GET(req as any);

        expect(res.status).toBe(307);
        expect(res.headers.get("location")).toContain("error=invalid_email_token");
    });

    it("should verify email if token valid", async () => {
        (prisma.verificationToken.findUnique as any).mockResolvedValue({
            token: "valid",
            identifier: "test@e.com",
            expires: new Date(Date.now() + 60000),
        });
        (prisma.user.update as any).mockResolvedValue({});
        (prisma.verificationToken.delete as any).mockResolvedValue({});

        const req = new Request("http://localhost/api/verify-email?token=valid&identifier=test@e.com");
        const res = await GET(req as any);

        expect(res.status).toBe(307);
        expect(res.headers.get("location")).toContain("verified=1");
        expect(prisma.user.update).toHaveBeenCalled();
    });
});

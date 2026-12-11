import { describe, it, expect, vi, beforeEach } from "vitest";
import { POST } from "@/app/api/me/email/verify/route";
import { prisma } from "@/lib/prisma";
import * as authz from "@/lib/authz";
import * as csrf from "@/lib/csrf";
import * as email from "@/lib/email";

vi.mock("@/lib/prisma", () => {
    const mockPrisma = {
        user: { findUnique: vi.fn() },
        verificationToken: { deleteMany: vi.fn(), create: vi.fn() },
    };
    return {
        CACHE_STRATEGIES: { PUBLIC_DATA: { ttl: 60, swr: 30 }, USER_SESSION: { ttl: 15 }, FREQUENT_LIST: { swr: 10 }, NO_CACHE: undefined },
        prisma: mockPrisma,
        prismaBase: mockPrisma,
    };
});
vi.mock("@/lib/authz");
vi.mock("@/lib/csrf");
vi.mock("@/lib/email");
vi.mock("@/lib/runtimeConfig", async (importOriginal) => {
    const actual = await importOriginal();
    return {
        ...(actual as any),
        resolveAppUrlOrDefault: vi.fn(() => "http://localhost"),
    };
});

describe("API: /api/me/email/verify", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        (authz.requireUser as any).mockResolvedValue({ user: { id: "u-1" } });
        (csrf.assertSameOrigin as any).mockReturnValue(null);
    });

    it("should send verification email", async () => {
        (prisma.user.findUnique as any).mockResolvedValue({
            id: "u-1",
            email: "user@example.com",
            emailVerified: null,
            name: "User",
        });
        (prisma.verificationToken.deleteMany as any).mockResolvedValue({});
        (prisma.verificationToken.create as any).mockResolvedValue({});
        (email.sendEmailVerificationEmail as any).mockResolvedValue(undefined);

        const req = new Request("http://localhost/api/me/email/verify", { method: "POST" });
        const res = await POST(req);

        expect(res.status).toBe(204);
        expect(email.sendEmailVerificationEmail).toHaveBeenCalled();
    });

    it("should return 400 if already verified", async () => {
        (prisma.user.findUnique as any).mockResolvedValue({
            id: "u-1",
            email: "user@example.com",
            emailVerified: new Date(),
        });

        const req = new Request("http://localhost/api/me/email/verify", { method: "POST" });
        const res = await POST(req);

        expect(res.status).toBe(400);
    });
});

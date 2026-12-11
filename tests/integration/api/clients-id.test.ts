import { describe, it, expect, vi, beforeEach } from "vitest";
import { GET, PUT, DELETE } from "@/app/api/clients/[id]/route";
import { prisma } from "@/lib/prisma";
import * as authz from "@/lib/authz";
import * as csrf from "@/lib/csrf";
import * as rateLimit from "@/lib/rateLimit";
import * as clientService from "@/features/clients/server/clientService";

vi.mock("@/lib/prisma", () => {
    const mockPrisma = { client: { findFirst: vi.fn() } };
    return {
        CACHE_STRATEGIES: { PUBLIC_DATA: { ttl: 60, swr: 30 }, USER_SESSION: { ttl: 15 }, FREQUENT_LIST: { swr: 10 }, NO_CACHE: undefined },
        prisma: mockPrisma,
        prismaBase: mockPrisma,
    };
});
vi.mock("@/lib/authz");
vi.mock("@/lib/csrf");
vi.mock("@/lib/rateLimit");
vi.mock("@/features/clients/server/clientService");
vi.mock("@/lib/audit", () => ({ recordAuditLog: vi.fn() }));

describe("API: /api/clients/[id]", () => {
    const mockUser = { id: "provider-1", role: "PROVIDER" };
    const ctx = { params: Promise.resolve({ id: "1" }) };

    beforeEach(() => {
        vi.clearAllMocks();
        (authz.requireDbUser as any).mockResolvedValue({ user: mockUser });
        (authz.requireProviderOrAdmin as any).mockReturnValue(undefined);
        (csrf.assertSameOrigin as any).mockReturnValue(null);
        (rateLimit.checkRateLimit as any).mockResolvedValue({ ok: true });
        (rateLimit.buildRateLimitKey as any).mockReturnValue("key");
        (rateLimit.rateLimitHeaders as any).mockReturnValue({});
    });

    describe("GET", () => {
        it("should return client if owned", async () => {
            (prisma.client.findFirst as any).mockResolvedValue({ id: 1, name: "Client" });
            const req = new Request("http://localhost/api/clients/1");
            const res = await GET(req, ctx);
            expect(res.status).toBe(200);
        });

        it("should return 404 if not owned", async () => {
            (prisma.client.findFirst as any).mockResolvedValue(null);
            const req = new Request("http://localhost/api/clients/999");
            const res = await GET(req, ctx);
            expect(res.status).toBe(404);
        });
    });

    describe("PUT", () => {
        it("should update client", async () => {
            (prisma.client.findFirst as any).mockResolvedValue({ id: 1 });
            (clientService.updateClientWithLoginSync as any).mockResolvedValue({ id: 1, name: "Updated" });

            const req = new Request("http://localhost/api/clients/1", {
                method: "PUT",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ name: "Updated" }),
            });
            const res = await PUT(req, ctx);
            expect(res.status).toBe(200);
        });
    });

    describe("DELETE", () => {
        it("should delete client", async () => {
            (prisma.client.findFirst as any).mockResolvedValue({ id: 1 });
            (clientService.deleteClientAndAuthUser as any).mockResolvedValue(undefined);

            const req = new Request("http://localhost/api/clients/1", { method: "DELETE" });
            const res = await DELETE(req, ctx);
            expect(res.status).toBe(200);
        });
    });
});

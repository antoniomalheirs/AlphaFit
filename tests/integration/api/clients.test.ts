import { describe, it, expect, vi, beforeEach } from "vitest";
import { GET, POST } from "@/app/api/clients/route";
import * as authz from "@/lib/authz";
import * as csrf from "@/lib/csrf";
import * as rateLimit from "@/lib/rateLimit";
import * as clientService from "@/features/clients/server/clientService";

vi.mock("@/lib/authz");
vi.mock("@/lib/csrf");
vi.mock("@/lib/rateLimit");
vi.mock("@/features/clients/server/clientService");
vi.mock("@/lib/audit", () => ({ recordAuditLog: vi.fn() }));

describe("API: /api/clients", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        (authz.requireUser as any).mockResolvedValue({
            user: { id: "provider-1", role: "PROVIDER" },
        });
        (csrf.assertSameOrigin as any).mockReturnValue(null);
        (rateLimit.checkRateLimit as any).mockResolvedValue({ ok: true });
        (rateLimit.buildRateLimitKey as any).mockReturnValue("key");
        (rateLimit.rateLimitHeaders as any).mockReturnValue({});
    });

    describe("GET", () => {
        it("should return list of clients", async () => {
            const mockClients = [{ id: 1, name: "Client A" }];
            (clientService.listClientsWithStatsForOwner as any).mockResolvedValue(mockClients);

            const req = new Request("http://localhost/api/clients");
            const res = await GET(req);

            expect(res.status).toBe(200);
            const json = await res.json();
            expect(json.data).toEqual(mockClients);
        });

        it("should pass limit param to service", async () => {
            (clientService.listClientsWithStatsForOwner as any).mockResolvedValue([]);

            const req = new Request("http://localhost/api/clients?limit=5");
            await GET(req);

            expect(clientService.listClientsWithStatsForOwner).toHaveBeenCalledWith(
                expect.objectContaining({ limit: 5 })
            );
        });
    });

    describe("POST", () => {
        it("should create client successfully", async () => {
            const newClient = { id: 99, name: "New Client" };
            (clientService.createClientWithOptionalLogin as any).mockResolvedValue(newClient);

            const req = new Request("http://localhost/api/clients", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ name: "New Client" }),
            });

            const res = await POST(req);
            expect(res.status).toBe(201);

            const json = await res.json();
            expect(json.data.name).toBe("New Client");
        });

        it("should return 429 if rate limited", async () => {
            (rateLimit.checkRateLimit as any).mockResolvedValue({ ok: false });

            const req = new Request("http://localhost/api/clients", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ name: "Test" }),
            });

            const res = await POST(req);
            expect(res.status).toBe(429);
        });
    });
});

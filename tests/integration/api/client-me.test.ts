import { describe, it, expect, vi, beforeEach } from "vitest";
import { GET } from "@/app/api/client/me/route";
import * as authz from "@/lib/authz";
import * as clientPortalService from "@/features/clients/server/clientService";

vi.mock("@/lib/authz");
vi.mock("@/features/clients/server/clientService");

describe("API: /api/client/me", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        (authz.requireUser as any).mockResolvedValue({
            user: { id: "client-1", role: "CLIENT" },
        });
    });

    it("should return client user data", async () => {
        const dbUser = { id: "client-1", name: "Client User", clients: [] };
        (clientPortalService.getClientUserWithClients as any).mockResolvedValue(dbUser);

        const req = new Request("http://localhost/api/client/me");
        const res = await GET(req);

        expect(res.status).toBe(200);
        const json = await res.json();
        expect(json.data.user.id).toBe("client-1");
    });

    it("should return 404 if user not found", async () => {
        (clientPortalService.getClientUserWithClients as any).mockResolvedValue(null);

        const req = new Request("http://localhost/api/client/me");
        const res = await GET(req);

        expect(res.status).toBe(404);
    });
});

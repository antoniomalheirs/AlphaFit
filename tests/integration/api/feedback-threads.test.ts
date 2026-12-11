import { describe, it, expect, vi, beforeEach } from "vitest";
import { GET } from "@/app/api/feedback/threads/route";
import * as authz from "@/lib/authz";
import * as feedbackService from "@/features/feedback/server/feedbackService";

vi.mock("@/lib/authz");
vi.mock("@/features/feedback/server/feedbackService");

describe("API: /api/feedback/threads", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        (authz.requireUser as any).mockResolvedValue({
            user: { id: "u-1", role: "CLIENT" },
        });
    });

    it("should return threads for user", async () => {
        const threads = [{ id: 1 }, { id: 2 }];
        (feedbackService.listFeedbackThreadsForUser as any).mockResolvedValue(threads);

        const req = new Request("http://localhost/api/feedback/threads");
        const res = await GET(req);

        expect(res.status).toBe(200);
        const json = await res.json();
        expect(json.data).toEqual(threads);
    });
});

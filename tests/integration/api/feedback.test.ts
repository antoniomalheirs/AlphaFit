import { describe, it, expect, vi, beforeEach } from "vitest";
import { GET } from "@/app/api/feedback/route";
import * as authz from "@/lib/authz";
import * as feedbackService from "@/features/feedback/server/feedbackService";

vi.mock("@/lib/authz");
vi.mock("@/features/feedback/server/feedbackService");

describe("API: /api/feedback", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        (authz.requireUser as any).mockResolvedValue({
            user: { id: "user-1", role: "CLIENT" },
        });
    });

    describe("GET", () => {
        it("should return feedback threads for user", async () => {
            const threads = [{ id: 1, clientId: 10 }];
            (feedbackService.listFeedbackThreadsForUser as any).mockResolvedValue(threads);

            const req = new Request("http://localhost/api/feedback");
            const res = await GET(req);

            expect(res.status).toBe(200);
            const json = await res.json();
            expect(json.data).toEqual(threads);

            expect(feedbackService.listFeedbackThreadsForUser).toHaveBeenCalledWith({
                userId: "user-1",
                role: "CLIENT",
            });
        });
    });
});

import { NextRequest } from "next/server";
import { apiHandler } from "@/lib/api-handler";
import { runJob } from "@/lib/cron-utils";
import { logInfo } from "@/lib/logger";
import { processPendingSessionGamificationRewards } from "@/features/training-sessions/server/trainingSessionService";

async function GET_impl(req: NextRequest) {
    return runJob(req, "gamification-rewards", async () => {
        const result = await processPendingSessionGamificationRewards();
        logInfo("gamification.rewards.retry", result);
        if (result.failed > 0) {
            throw new Error(`${result.failed} reward(s) failed; they remain queued for retry`);
        }
    });
}

export const GET = apiHandler(GET_impl);

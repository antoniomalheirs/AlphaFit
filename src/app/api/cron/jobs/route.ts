import { NextRequest } from "next/server";
import { apiHandler } from "@/lib/api-handler";
import { runJob } from "@/lib/cron-utils";
import { ensureMaintenanceJobs, runDueJobsOnce } from "@/lib/jobs";
import { logInfo } from "@/lib/logger";

async function GET_impl(req: NextRequest) {
    return runJob(req, "background-jobs", async () => {
        const maintenance = await ensureMaintenanceJobs();
        if ("error" in maintenance) throw new Error("Maintenance jobs could not be scheduled");
        const result = await runDueJobsOnce(25);
        logInfo("jobs.cron_cycle", { processed: result.processed });
    });
}

export const GET = apiHandler(GET_impl);

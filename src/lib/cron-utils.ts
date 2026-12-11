import { NextRequest, NextResponse } from "next/server";
import { logError, logInfo } from "@/lib/logger";

export async function verifyCronRequest(req: NextRequest) {
    const cronSecret = process.env.CRON_SECRET ?? process.env.Crontab_TOKEN;
    if (!cronSecret) return false;

    const authHeader = req.headers.get("authorization");
    if (authHeader !== `Bearer ${cronSecret}`) {
        return false;
    }
    return true;
}

export type JobHandler = () => Promise<void>;

export async function runJob(
    req: NextRequest,
    jobName: string,
    handler: JobHandler
) {
    // 1. Authenticate
    // In Vercel Cron, the header is "Authorization: Bearer <CRON_SECRET>"
    // if configured in vercel.json.
    // We can also check CRON_SECRET manually for external triggers.
    if (!process.env.CRON_SECRET && !process.env.Crontab_TOKEN) {
        logError("cron.secret_missing", { jobName });
        return NextResponse.json({ error: "Service unavailable" }, { status: 503 });
    }

    if (!(await verifyCronRequest(req))) {
        logError("cron.unauthorized", { jobName });
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const start = Date.now();
    logInfo("cron.start", { jobName });

    try {
        await handler();

        logInfo("cron.success", {
            jobName,
            duration: Date.now() - start
        });

        return NextResponse.json({ success: true, job: jobName });
    } catch (error) {
        logError("cron.failed", {
            jobName,
            duration: Date.now() - start,
            error: (error as Error).message
        });

        return NextResponse.json(
            { error: "Internal Server Error", job: jobName },
            { status: 500 }
        );
    }
}

// src/app/api/my-assessments/route.ts
import { apiHandler } from "@/lib/api-handler";
import { requireUser } from "@/lib/authz";
import { badRequest, ok } from "@/lib/httpResponses";
import { prisma } from "@/lib/prisma";

const MAX_ASSESSMENT_SKIP = 1_000_000;

/**
 * GET /api/my-assessments
 * Returns assessments for the currently logged-in CLIENT user.
 * This enforces access rules: CLIENTs can only see their own assessments.
 */
async function GET_impl(req: Request) {
    const { user } = await requireUser(["CLIENT"]);

    // Find the client record for this auth user
    const client = await prisma.client.findFirst({
        where: { authUserId: user.id },
        select: { id: true },
    });

    if (!client) {
        return ok([]);
    }

    // Fetch assessments for this client
    const params = new URL(req.url).searchParams;
    const requestedLimit = Number(params.get("limit") ?? 100);
    const requestedSkip = Number(params.get("skip") ?? 0);
    const limit = Number.isSafeInteger(requestedLimit) && requestedLimit > 0 ? Math.min(requestedLimit, 100) : 100;
    if (!Number.isSafeInteger(requestedSkip) || requestedSkip < 0 || requestedSkip > MAX_ASSESSMENT_SKIP) {
        return badRequest(`skip deve estar entre 0 e ${MAX_ASSESSMENT_SKIP}`);
    }
    const skip = requestedSkip;

    const assessments = await prisma.clientAssessment.findMany({
        where: { clientId: client.id },
        orderBy: [{ assessmentDate: "desc" }, { id: "desc" }],
        take: limit,
        skip,
    });

    // Format response with compat field
    const payload = assessments.map((a) => ({
        id: a.id,
        clientId: a.clientId,
        providerId: a.providerId,
        assessmentDate: a.assessmentDate.toISOString(),
        weightKg: a.weightKg,
        heightCm: a.heightCm,
        bodyFatPct: a.bodyFatPct,
        bodyFatPercent: a.bodyFatPct, // compat
        bmi: a.bmi,
        notes: a.notes,
        chestCm: a.chestCm,
        waistCm: a.waistCm,
        hipCm: a.hipCm,
        thighCm: a.thighCm,
        armCm: a.armCm,
        createdAt: a.createdAt.toISOString(),
        updatedAt: a.updatedAt.toISOString(),
    }));

    return ok(payload);
}

export const GET = apiHandler(GET_impl);

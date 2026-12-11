// src/app/api/feedback/badge/route.ts
import { apiHandler } from "@/lib/api-handler";
import { requireUser } from "@/lib/authz";
import { getPrismaClient, prisma, withFallback } from "@/lib/prisma";
import { ok } from "@/lib/httpResponses";

/**
 * GET /api/feedback/badge
 * Retorna a contagem de conversas cuja última mensagem aguarda resposta do usuário.
 */
async function GET_impl() {
    const { user } = await requireUser();
    const userId = user.id;
    const isClient = user.role === "CLIENT";
    const queryUnreadCount = (client: Pick<typeof prisma, "$queryRaw">) => client.$queryRaw<Array<{ count: bigint | number }>>`
        SELECT COUNT(*) AS "count"
        FROM "FeedbackThread" AS thread
        INNER JOIN "Client" AS client ON client."id" = thread."clientId"
        INNER JOIN LATERAL (
            SELECT message."isFromClient"
            FROM "FeedbackMessage" AS message
            WHERE message."threadId" = thread."id"
            ORDER BY message."createdAt" DESC, message."id" DESC
            LIMIT 1
        ) AS latest ON TRUE
        WHERE (
            (${isClient} = TRUE AND client."authUserId" = ${userId} AND latest."isFromClient" = FALSE)
            OR
            (${isClient} = FALSE AND thread."trainerId" = ${userId} AND latest."isFromClient" = TRUE)
        )
    `;
    const counts = await withFallback(
        () => queryUnreadCount(prisma),
        () => queryUnreadCount(getPrismaClient()),
    );
    const unreadCount = Number(counts[0]?.count ?? 0);

    return ok({ count: unreadCount });
}

export const GET = apiHandler(GET_impl);

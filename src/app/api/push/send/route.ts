// src/app/api/push/send/route.ts
// API para enviar push notification (uso interno/admin)

import type { NextRequest } from 'next/server';
import { z } from 'zod';
import { apiHandler } from '@/lib/api-handler';
import { requireUser } from '@/lib/authz';
import { prisma } from '@/lib/prisma';
import { sendPushToUser, NotificationPayload } from '@/lib/pushNotifications';
import { recordAuditLog } from '@/lib/audit';
import { assertSameOrigin } from '@/lib/csrf';
import { parseBody } from '@/lib/api-utils';
import { buildRateLimitKey, checkRateLimit, rateLimitHeaders } from '@/lib/rateLimit';
import { ok, tooManyRequests, forbidden } from '@/lib/httpResponses';
import { isSafeNotificationPath } from '@/lib/notificationUrl';

const sendSchema = z.object({
    userId: z.string(),
    title: z.string().min(1).max(100),
    body: z.string().min(1).max(500),
    url: z.string().max(2048).refine(isSafeNotificationPath, {
        message: 'A URL da notificação deve ser um caminho interno do aplicativo.',
    }).optional(),
    tag: z.string().optional(),
});

async function POST_impl(request: NextRequest) {
    // CSRF protection
    const csrfError = assertSameOrigin(request);
    if (csrfError) return csrfError;

    // Role check - Only PROVIDER or ADMIN can send push notifications
    const { user } = await requireUser(["PROVIDER", "ADMIN"]);

    // Rate limiting: 5 sends per minute per user (prevent spam)
    const rl = await checkRateLimit({
        key: buildRateLimitKey('push-send', request, user.id),
        limit: 5,
        windowMs: 60_000,
    });

    if (!rl.ok) {
        return tooManyRequests('Limite de envio atingido. Aguarde um pouco.');
    }

    // Parseia e valida body
    const parsed = await parseBody(request, sendSchema, { route: '/api/push/send' });
    if (parsed.errorResponse) return parsed.errorResponse;

    const data = parsed.data;

    // Authorization: PROVIDER can only send push notifications to their own clients (or themselves)
    if (user.role !== "ADMIN" && data.userId !== user.id) {
        const targetClient = await prisma.client.findFirst({
            where: {
                ownerId: user.id,
                authUserId: data.userId,
            },
            select: { id: true },
        });
        if (!targetClient) {
            return forbidden('Você não tem permissão para enviar notificações para este usuário.');
        }
    }

    const payload: NotificationPayload = {
        title: data.title,
        body: data.body,
        url: data.url,
        tag: data.tag,
    };

    const sendResult = await sendPushToUser(data.userId, payload);

    // Audit log
    await recordAuditLog({
        action: 'PUSH_NOTIFICATION_SENT',
        actorId: user.id,
        targetType: 'User',
        targetId: data.userId,
        metadata: {
            title: data.title,
            sent: sendResult.sent,
            failed: sendResult.failed,
        },
    });

    return ok({
        success: true,
        ...sendResult,
    }, { headers: rateLimitHeaders(rl) });
}

export const POST = apiHandler(POST_impl);

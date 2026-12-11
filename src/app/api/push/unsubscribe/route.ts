// src/app/api/push/unsubscribe/route.ts
// API para remover subscription de push notification

import type { NextRequest } from 'next/server';
import { z } from 'zod';
import { apiHandler } from '@/lib/api-handler';
import { requireUser } from '@/lib/authz';
import { prisma } from '@/lib/prisma';
import { recordAuditLog } from '@/lib/audit';
import { assertSameOrigin } from '@/lib/csrf';
import { parseBody } from '@/lib/api-utils';
import { buildRateLimitKey, checkRateLimit, rateLimitHeaders } from '@/lib/rateLimit';
import { ok, tooManyRequests } from '@/lib/httpResponses';
import { isAllowedWebPushEndpoint } from '@/lib/webPushEndpoint';

const unsubscribeSchema = z.object({
    endpoint: z.string().min(1).max(8192),
    type: z.enum(['web', 'expo', 'fcm']).optional().default('web'),
}).superRefine((data, context) => {
    if (data.type === 'web' && !isAllowedWebPushEndpoint(data.endpoint)) {
        context.addIssue({ code: z.ZodIssueCode.custom, path: ['endpoint'], message: 'Endpoint Web Push inválido.' });
    }
    if (data.type === 'expo' && !/^(?:Exponent|Expo)PushToken\[[^\]\r\n]{8,512}\]$/.test(data.endpoint)) {
        context.addIssue({ code: z.ZodIssueCode.custom, path: ['endpoint'], message: 'Token Expo inválido.' });
    }
    if (data.type === 'fcm' && data.endpoint.length < 20) {
        context.addIssue({ code: z.ZodIssueCode.custom, path: ['endpoint'], message: 'Token FCM inválido.' });
    }
});

async function POST_impl(request: NextRequest) {
    // CSRF protection
    const csrfError = assertSameOrigin(request);
    if (csrfError) return csrfError;

    // Verifica autenticação
    const { user } = await requireUser();

    // Rate limiting: 10 unsubscribes per minute per user
    const rl = await checkRateLimit({
        key: buildRateLimitKey('push-unsubscribe', request, user.id),
        limit: 10,
        windowMs: 60_000,
    });

    if (!rl.ok) {
        return tooManyRequests('Muitas tentativas. Tente novamente em instantes.');
    }

    // Parseia e valida body
    const parsed = await parseBody(request, unsubscribeSchema, { route: '/api/push/unsubscribe' });
    if (parsed.errorResponse) return parsed.errorResponse;

    const { endpoint, type } = parsed.data;
    const prefix = type === 'expo' ? 'expo:' : type === 'fcm' ? 'fcm:' : '';
    const storedEndpoint = prefix && !endpoint.startsWith(prefix)
        ? `${prefix}${endpoint}`
        : endpoint;

    // Remove subscription do usuário
    const deleted = await prisma.pushSubscription.deleteMany({
        where: {
            userId: user.id,
            endpoint: storedEndpoint,
        },
    });

    // Audit log
    if (deleted.count > 0) {
        await recordAuditLog({
            action: 'PUSH_SUBSCRIPTION_DELETED',
            actorId: user.id,
            targetType: 'PushSubscription',
            metadata: { type },
        });
    }

    return ok({
        success: true,
        deleted: deleted.count,
        type,
    }, { headers: rateLimitHeaders(rl) });
}

export const POST = apiHandler(POST_impl);

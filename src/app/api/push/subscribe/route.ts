// src/app/api/push/subscribe/route.ts
// API para salvar subscription de push notification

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

// Schema de validação da subscription - suporta Web Push e Expo/FCM tokens
// Web Push: { endpoint: URL, keys: { p256dh, auth } }
// Expo: { endpoint: ExponentPushToken[xxx], type: 'expo', platform, deviceName }
// FCM: { endpoint: fcmToken, type: 'fcm', platform, deviceName }
const subscriptionSchema = z.object({
    endpoint: z.string().min(1), // URL for web push, token string for mobile
    expirationTime: z.number().nullable().optional(),
    // Keys are required for Web Push, optional for mobile (Expo/FCM)
    keys: z.object({
        p256dh: z.string().min(1),
        auth: z.string().min(1),
    }).optional(),
    // Mobile-specific fields
    type: z.enum(['web', 'expo', 'fcm']).optional().default('web'),
    platform: z.enum(['android', 'ios', 'web']).optional(),
    deviceName: z.string().optional(),
}).superRefine((data, context) => {
    const isExpo = data.type === 'expo' || data.endpoint.startsWith('ExponentPushToken');
    const isFcm = data.type === 'fcm';
    if (!isExpo && !isFcm) {
        if (!isAllowedWebPushEndpoint(data.endpoint)) {
            context.addIssue({ code: z.ZodIssueCode.custom, path: ['endpoint'], message: 'Endpoint Web Push inválido.' });
        }
        if (!data.keys?.p256dh || !data.keys.auth) {
            context.addIssue({ code: z.ZodIssueCode.custom, path: ['keys'], message: 'Chaves Web Push são obrigatórias.' });
        }
    }
});

async function POST_impl(request: NextRequest) {
    // CSRF protection
    const csrfError = assertSameOrigin(request);
    if (csrfError) return csrfError;

    // Verifica autenticação
    const { user } = await requireUser();

    // Rate limiting: 10 subscriptions per minute per user
    const rl = await checkRateLimit({
        key: buildRateLimitKey('push-subscribe', request, user.id),
        limit: 10,
        windowMs: 60_000,
    });

    if (!rl.ok) {
        return tooManyRequests('Muitas tentativas. Tente novamente em instantes.');
    }

    // Parseia e valida body
    const parsed = await parseBody(request, subscriptionSchema, { route: '/api/push/subscribe' });
    if (parsed.errorResponse) return parsed.errorResponse;

    const data = parsed.data;
    const userAgent = request.headers.get('user-agent') || data.deviceName || undefined;

    // For mobile tokens (Expo/FCM), prefix the endpoint for easy identification
    // and use empty strings for keys since they're not used
    const isExpo = data.type === 'expo' || data.endpoint.startsWith('ExponentPushToken');
    const isFcm = data.type === 'fcm';

    // Store the endpoint with type prefix for mobile tokens
    let storedEndpoint = data.endpoint;
    if (isExpo && !data.endpoint.startsWith('expo:')) {
        storedEndpoint = `expo:${data.endpoint}`;
    } else if (isFcm && !data.endpoint.startsWith('fcm:')) {
        storedEndpoint = `fcm:${data.endpoint}`;
    }

    // Web Push requires keys, mobile tokens don't
    const p256dh = data.keys?.p256dh || '_mobile_token_';
    const auth = data.keys?.auth || '_mobile_token_';

    // Upsert - atualiza se já existe, cria se não
    const subscription = await prisma.pushSubscription.upsert({
        where: { endpoint: storedEndpoint },
        update: {
            p256dh,
            auth,
            userAgent,
            userId: user.id,
        },
        create: {
            userId: user.id,
            endpoint: storedEndpoint,
            p256dh,
            auth,
            userAgent,
        },
    });

    // Audit log
    await recordAuditLog({
        action: 'PUSH_SUBSCRIPTION_CREATED',
        actorId: user.id,
        targetType: 'PushSubscription',
        targetId: subscription.id,
        metadata: {
            userAgent,
            type: isExpo ? 'expo' : isFcm ? 'fcm' : 'web',
            platform: data.platform,
            endpoint: data.endpoint.substring(0, 50) + '...',
        },
    });

    return ok({
        success: true,
        subscriptionId: subscription.id,
        type: isExpo ? 'expo' : isFcm ? 'fcm' : 'web',
    }, { headers: rateLimitHeaders(rl) });
}

export const POST = apiHandler(POST_impl);

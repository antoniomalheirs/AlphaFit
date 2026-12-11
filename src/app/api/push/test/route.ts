// src/app/api/push/test/route.ts
// API de teste para enviar uma notificação push para o próprio usuário

import type { NextRequest } from 'next/server';
import { apiHandler } from '@/lib/api-handler';
import { requireUser } from '@/lib/authz';
import { assertSameOrigin } from '@/lib/csrf';
import { checkRateLimit, buildRateLimitKey, rateLimitHeaders } from '@/lib/rateLimit';
import { sendPushToUser, isPushConfigured } from '@/lib/pushNotifications';
import { ok, serverError, tooManyRequests } from '@/lib/httpResponses';

async function POST_impl(request: NextRequest) {
    const csrfError = assertSameOrigin(request);
    if (csrfError) return csrfError;

    // Verifica autenticação (envia apenas para o próprio usuário)
    const { user } = await requireUser();

    const rl = await checkRateLimit({
        key: buildRateLimitKey('push-subscribe', request, user.id),
        limit: 5,
        windowMs: 60_000,
    });
    if (!rl.ok) {
        return tooManyRequests('Muitas tentativas de teste. Aguarde um minuto.');
    }

    // Verifica se VAPID está configurado
    if (!isPushConfigured()) {
        return serverError('Push notifications não configurado. Verifique as VAPID keys no .env');
    }

    // Envia notificação de teste para o próprio usuário
    const result = await sendPushToUser(user.id, {
        title: '🎉 Teste de Notificação!',
        body: 'Se você está vendo isso, push notifications está funcionando!',
        url: '/profile',
        tag: 'test-notification',
    });

    if (result.sent === 0 && result.failed === 0) {
        return ok({
            success: false,
            message: 'Nenhuma subscription encontrada. Ative as notificações push primeiro.',
            result,
        }, { headers: rateLimitHeaders(rl) });
    }

    return ok({
        success: result.sent > 0,
        message: `Notificação enviada! ${result.sent} sucesso, ${result.failed} falhas.`,
        result,
    }, { headers: rateLimitHeaders(rl) });
}

export const POST = apiHandler(POST_impl);

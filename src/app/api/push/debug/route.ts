// src/app/api/push/debug/route.ts
// Endpoint de debug para verificar subscriptions de push

import { apiHandler } from '@/lib/api-handler';
import { requireUser } from '@/lib/authz';
import { prisma } from '@/lib/prisma';
import { ok, forbidden } from '@/lib/httpResponses';

async function GET_impl() {
    // 🔒 SECURITY: Bloqueia em produção - endpoint apenas para debug
    if (process.env.NODE_ENV === 'production') {
        return forbidden('Endpoint desabilitado em produção');
    }

    // Verifica autenticação
    const { user } = await requireUser();

    // Busca todas as subscriptions do usuário
    const subscriptions = await prisma.pushSubscription.findMany({
        where: { userId: user.id },
        select: {
            id: true,
            endpoint: true,
            userAgent: true,
            createdAt: true,
        },
    });

    // Categoriza: Web Push vs FCM
    const webPush = subscriptions.filter(s => !s.endpoint.startsWith('fcm:'));
    const fcm = subscriptions.filter(s => s.endpoint.startsWith('fcm:'));

    // Verifica configuração do servidor
    const hasVapidKeys = !!(process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY);
    const hasFirebaseConfig = !!(process.env.project_id && process.env.client_email && process.env.private_key);

    return ok({
        userId: user.id,
        totalSubscriptions: subscriptions.length,
        webPush: {
            count: webPush.length,
            devices: webPush.map(s => ({
                id: s.id,
                userAgent: s.userAgent,
                createdAt: s.createdAt,
            })),
        },
        fcm: {
            count: fcm.length,
            devices: fcm.map(s => ({
                id: s.id,
                tokenPreview: s.endpoint.substring(0, 20) + '...',
                userAgent: s.userAgent,
                createdAt: s.createdAt,
            })),
        },
        serverConfig: {
            vapidKeysConfigured: hasVapidKeys,
            firebaseConfigured: hasFirebaseConfig,
        },
    });
}

export const GET = apiHandler(GET_impl);

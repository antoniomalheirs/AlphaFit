// src/app/api/push/fcm-register/route.ts
// API para salvar tokens FCM (Firebase Cloud Messaging) para push nativo Android

import type { NextRequest } from 'next/server';
import { z } from 'zod';
import { apiHandler } from '@/lib/api-handler';
import { requireUser } from '@/lib/authz';
import { prisma } from '@/lib/prisma';
import { recordAuditLog } from '@/lib/audit';
import { parseBody } from '@/lib/api-utils';
import { createRequestContext } from '@/lib/requestContext';
import { ok } from '@/lib/httpResponses';

const fcmRegisterSchema = z.object({
    token: z.string().min(1, 'Token FCM inválido'),
});

async function POST_impl(request: NextRequest) {
    const ctx = createRequestContext(request);

    // Verifica autenticação
    const { user } = await requireUser();

    // Parseia e valida body
    const parsed = await parseBody(request, fcmRegisterSchema, { route: '/api/push/fcm-register' });
    if (parsed.errorResponse) return parsed.errorResponse;

    const { token } = parsed.data;

    // Verifica se o token já existe para este usuário
    const existing = await prisma.pushSubscription.findFirst({
        where: {
            userId: user.id,
            endpoint: `fcm:${token}`, // Usa prefixo fcm: para diferenciar de Web Push
        },
    });

    if (existing) {
        return ok({
            success: true,
            message: 'Token FCM já registrado',
            id: existing.id,
        });
    }

    // Salva o novo token
    const subscription = await prisma.pushSubscription.create({
        data: {
            userId: user.id,
            endpoint: `fcm:${token}`,
            p256dh: '', // Não usado para FCM
            auth: '', // Não usado para FCM
            userAgent: ctx.userAgent || 'Android App',
        },
    });

    await recordAuditLog({
        action: 'PUSH_FCM_REGISTER',
        actorId: user.id,
        targetType: 'PUSH_SUBSCRIPTION',
        targetId: subscription.id,
        requestId: ctx.requestId,
        ip: ctx.ip,
        userAgent: ctx.userAgent,
    });

    return ok({
        success: true,
        message: 'Token FCM registrado com sucesso',
        id: subscription.id,
    });
}

export const POST = apiHandler(POST_impl);

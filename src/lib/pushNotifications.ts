// src/lib/pushNotifications.ts
// Utilitário para enviar push notifications do servidor

import webpush from 'web-push';
import { prisma } from '@/lib/prisma';
import { isAllowedWebPushEndpoint } from '@/lib/webPushEndpoint';
import { logError, logWarn } from '@/lib/logger';

// Configurar VAPID apenas se as chaves existirem
const vapidSubject = process.env.VAPID_SUBJECT || 'mailto:contato@alphafit.com';
const vapidPublicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
const vapidPrivateKey = process.env.VAPID_PRIVATE_KEY;

if (vapidPublicKey && vapidPrivateKey) {
    webpush.setVapidDetails(vapidSubject, vapidPublicKey, vapidPrivateKey);
}

/**
 * Payload de notificação push
 */
export interface NotificationPayload {
    title: string;
    body: string;
    url?: string;
    tag?: string;
    icon?: string;
    requireInteraction?: boolean;
    actions?: Array<{ action: string; title: string; icon?: string }>;
}

/**
 * Resultado do envio de notificações
 */
export interface SendResult {
    sent: number;
    failed: number;
    errors: string[];
}

/**
 * Verifica se o push está configurado corretamente
 */
export function isPushConfigured(): boolean {
    return !!(vapidPublicKey && vapidPrivateKey);
}

/**
 * Envia push notification para um usuário específico
 * Tenta enviar para todas as subscriptions do usuário (múltiplos dispositivos)
 * Suporta tanto Web Push quanto FCM (tokens com prefixo "fcm:")
 */
export async function sendPushToUser(
    userId: string,
    payload: NotificationPayload
): Promise<SendResult> {
    const subscriptions = await prisma.pushSubscription.findMany({
        where: { userId },
    });

    if (subscriptions.length === 0) {
        return { sent: 0, failed: 0, errors: [] };
    }

    let sent = 0;
    let failed = 0;
    const errors: string[] = [];

    for (const sub of subscriptions) {
        try {
            // Check if it's an Expo Push Token
            if (sub.endpoint.startsWith('expo:')) {
                const expoToken = sub.endpoint.replace('expo:', '');
                const expoResult = await sendExpoPushNotification(expoToken, payload);
                if (expoResult) {
                    sent++;
                } else {
                    failed++;
                    errors.push(`Expo ${sub.id}: falha no envio`);
                }
            }
            // Verifica se é token FCM (Android nativo)
            else if (sub.endpoint.startsWith('fcm:')) {
                const fcmToken = sub.endpoint.replace('fcm:', '');
                const fcmResult = await sendFCMNotification(fcmToken, payload);
                if (fcmResult) {
                    sent++;
                } else {
                    failed++;
                    errors.push(`FCM ${sub.id}: falha no envio`);
                }
            } else {
                // Web Push tradicional
                if (!isAllowedWebPushEndpoint(sub.endpoint)) {
                    failed++;
                    errors.push(`Sub ${sub.id}: endpoint Web Push inválido`);
                    continue;
                }
                if (!isPushConfigured()) {
                    errors.push(`Sub ${sub.id}: VAPID não configurado`);
                    failed++;
                    continue;
                }

                await webpush.sendNotification(
                    {
                        endpoint: sub.endpoint,
                        keys: {
                            p256dh: sub.p256dh,
                            auth: sub.auth,
                        },
                    },
                    JSON.stringify(payload),
                    {
                        TTL: 60 * 60 * 24, // 24 horas
                        urgency: 'normal',
                    }
                );
                sent++;
            }
        } catch (error: unknown) {
            const statusCode = (error as { statusCode?: number }).statusCode;
            // Se subscription expirou ou é inválida, remove do banco
            if (statusCode === 410 || statusCode === 404) {
                logWarn('push.subscription.expired', { provider: sub.endpoint.startsWith('expo:') ? 'expo' : 'web' });
                await prisma.pushSubscription.delete({ where: { id: sub.id } }).catch(() => { });
            }

            errors.push(`Falha no envio da subscription (${statusCode || 'sem status'}).`);
            failed++;
        }
    }

    return { sent, failed, errors };
}

/**
 * Envia notificação via Expo Push API
 * https://docs.expo.dev/push-notifications/sending-notifications/
 */
import { Expo } from 'expo-server-sdk';

const expo = new Expo();

async function sendExpoPushNotification(
    token: string,
    payload: NotificationPayload
): Promise<boolean> {
    try {
        if (!Expo.isExpoPushToken(token)) {
            logWarn('push.expo.invalid_token');
            return false;
        }

        const messages = [{
            to: token,
            sound: 'default' as const,
            title: payload.title,
            body: payload.body,
            data: { url: payload.url || '/' },
        }];

        const chunks = expo.chunkPushNotifications(messages);
        const tickets = [];

        for (const chunk of chunks) {
            try {
                const ticketChunk = await expo.sendPushNotificationsAsync(chunk);
                tickets.push(...ticketChunk);
            } catch {
                logError('push.expo.chunk_failed');
            }
        }

        // Check if there are errors in the tickets
        let success = true;
        for (const ticket of tickets) {
            if (ticket.status === 'ok') {
                // Do not log device tokens or push ticket payloads.
            } else {
                logError('push.expo.ticket_failed', { code: ticket.details?.error || 'unknown' });
                success = false;
                if (ticket.details && ticket.details.error === 'DeviceNotRegistered') {
                    // Caller can handle cleanup based on return false, logic already exists in sendPushToUser
                    logWarn('push.expo.device_not_registered');
                }
            }
        }

        return success;
    } catch {
        logError('push.expo.send_failed');
        return false;
    }
}

/**
 * Envia notificação via FCM HTTP v1 API
 * Usa Firebase Admin SDK (método moderno - requer Service Account)
 */
async function sendFCMNotification(
    token: string,
    payload: NotificationPayload
): Promise<boolean> {
    try {
        // Importa dinamicamente para evitar erros se firebase-admin não estiver configurado
        const { sendFCMMessage, isFirebaseConfigured } = await import('./firebase-admin');

        if (!isFirebaseConfigured()) {
            console.warn('[FCM] Firebase Admin não configurado. Configure project_id, client_email e private_key no .env');
            return false;
        }

        return await sendFCMMessage(
            token,
            payload.title,
            payload.body,
            { url: payload.url || '/' }
        );
    } catch {
        logError('push.fcm.send_failed');
        return false;
    }
}

/**
 * Envia push notification para múltiplos usuários
 */
export async function sendPushToUsers(
    userIds: string[],
    payload: NotificationPayload
): Promise<SendResult> {
    let totalSent = 0;
    let totalFailed = 0;
    const allErrors: string[] = [];

    for (const userId of userIds) {
        const result = await sendPushToUser(userId, payload);
        totalSent += result.sent;
        totalFailed += result.failed;
        allErrors.push(...result.errors);
    }

    return { sent: totalSent, failed: totalFailed, errors: allErrors };
}

/**
 * Envia push para todos os usuários com um determinado role
 */
export async function sendPushToRole(
    role: 'PROVIDER' | 'CLIENT' | 'ADMIN',
    payload: NotificationPayload
): Promise<SendResult> {
    const users = await prisma.user.findMany({
        where: { role },
        select: { id: true },
    });

    return sendPushToUsers(users.map(u => u.id), payload);
}

// ==========================================
// Funções de conveniência para tipos comuns
// ==========================================

/**
 * Notifica sobre nova mensagem de feedback
 */
export async function notifyNewFeedbackMessage(
    recipientUserId: string,
    senderName: string,
    messagePreview: string,
    threadId: number
): Promise<SendResult> {
    return sendPushToUser(recipientUserId, {
        title: `💬 Nova mensagem de ${senderName}`,
        body: messagePreview.substring(0, 100) + (messagePreview.length > 100 ? '...' : ''),
        url: `/feedback/${threadId}`,
        tag: `feedback-${threadId}`,
    });
}

/**
 * Notifica cliente sobre nova tarefa atribuída
 */
export async function notifyNewTask(
    clientUserId: string,
    taskTitle: string,
    taskId: number
): Promise<SendResult> {
    return sendPushToUser(clientUserId, {
        title: '💪 Novo treino disponível!',
        body: taskTitle,
        url: `/client-tasks/${taskId}`,
        tag: 'new-task',
    });
}

/**
 * Notifica treinador sobre cliente que completou treino
 */
export async function notifyTrainingCompleted(
    trainerUserId: string,
    clientName: string,
    taskTitle: string
): Promise<SendResult> {
    return sendPushToUser(trainerUserId, {
        title: '🎉 Treino Completado!',
        body: `${clientName} completou: ${taskTitle}`,
        url: '/clients',
        tag: 'training-completed',
    });
}

/**
 * Lembrete de treino para o cliente
 */
export async function notifyTrainingReminder(
    clientUserId: string,
    taskTitle: string
): Promise<SendResult> {
    return sendPushToUser(clientUserId, {
        title: '⏰ Hora de treinar!',
        body: `Não esqueça do seu treino: ${taskTitle}`,
        url: '/client-tasks',
        tag: 'training-reminder',
        requireInteraction: true,
    });
}

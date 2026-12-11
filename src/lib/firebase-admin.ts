// src/lib/firebase-admin.ts
// Firebase Admin SDK para enviar notificações via FCM HTTP v1 API

import { cert, getApps, initializeApp, type App } from 'firebase-admin/app';
import { getMessaging, type Message } from 'firebase-admin/messaging';

// Singleton para evitar múltiplas inicializações
let firebaseApp: App | null = null;

/**
 * Inicializa o Firebase Admin SDK
 * Usa variáveis de ambiente para credenciais da Service Account
 * 
 * Variáveis esperadas no .env:
 * - project_id
 * - client_email
 * - private_key
 */
function initializeFirebase(): App | null {
    if (firebaseApp) {
        return firebaseApp;
    }

    // Reuse the default app during hot reloads and across server modules.
    const existingApp = getApps()[0];
    if (existingApp) {
        firebaseApp = existingApp;
        return firebaseApp;
    }

    try {
        // Verifica se as credenciais estão configuradas
        // Usa os nomes de variáveis do service account JSON
        const projectId = process.env.project_id;
        const clientEmail = process.env.client_email;
        const privateKey = process.env.private_key;

        if (!projectId || !clientEmail || !privateKey) {
            console.warn('[Firebase] Credenciais não configuradas. Configure project_id, client_email e private_key no .env');
            return null;
        }

        // Inicializa com credenciais da Service Account
        firebaseApp = initializeApp({
            credential: cert({
                projectId,
                clientEmail,
                // A private key vem com \n escapados, precisa converter
                privateKey: privateKey.replace(/\\n/g, '\n'),
            }),
        });

        console.log('[Firebase] Admin SDK inicializado com sucesso');
        return firebaseApp;
    } catch (error) {
        console.error('[Firebase] Erro ao inicializar:', error);
        return null;
    }
}

/**
 * Envia notificação push via FCM HTTP v1 API
 */
export async function sendFCMMessage(
    token: string,
    title: string,
    body: string,
    data?: Record<string, string>
): Promise<boolean> {
    const app = initializeFirebase();

    if (!app) {
        console.warn('[FCM] Firebase não inicializado, pulando envio');
        return false;
    }

    try {
        const message: Message = {
            token,
            notification: {
                title,
                body,
            },
            android: {
                notification: {
                    icon: 'ic_notification',
                    color: '#10b981', // Verde AlphaFit
                    sound: 'default',
                    clickAction: 'FLUTTER_NOTIFICATION_CLICK',
                },
                priority: 'high',
            },
            data: data || {},
        };

        const response = await getMessaging(app).send(message);
        console.log('[FCM] Mensagem enviada com sucesso:', response);
        return true;
    } catch (error: unknown) {
        const err = error as { message?: string; code?: string };
        console.error('[FCM] Erro ao enviar mensagem:', err?.message || error);

        // Se o token for inválido, retorna false para que seja removido
        if (err?.code === 'messaging/registration-token-not-registered' ||
            err?.code === 'messaging/invalid-registration-token') {
            console.log('[FCM] Token inválido, deve ser removido');
        }

        return false;
    }
}

/**
 * Verifica se o Firebase está configurado
 */
export function isFirebaseConfigured(): boolean {
    return !!(
        process.env.project_id &&
        process.env.client_email &&
        process.env.private_key
    );
}

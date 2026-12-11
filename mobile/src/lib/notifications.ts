import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import Constants from 'expo-constants';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import api from './api';

const LAST_PUSH_TOKEN_KEY = 'alphafit:last-expo-push-token';

export type PushRegistrationFailureReason =
    | 'unsupported_device'
    | 'permission_denied'
    | 'firebase_missing'
    | 'network_error'
    | 'unavailable';

export type PushRegistrationResult = {
    token?: string;
    reason?: PushRegistrationFailureReason;
};

// Configure how notifications are handled when app is in foreground
Notifications.setNotificationHandler({
    handleNotification: async () => ({
        shouldShowAlert: true,
        shouldPlaySound: true,
        shouldSetBadge: true,
        shouldShowBanner: true,
        shouldShowList: true,
        priority: Notifications.AndroidNotificationPriority.MAX,
    }),
});

/**
 * Register for push notifications and sync token with backend (with structured failure reason)
 */
export async function registerForPushNotificationsDetailed(
    requestPermission = false
): Promise<PushRegistrationResult> {
    // Android requires notification channel
    if (Platform.OS === 'android') {
        await Notifications.setNotificationChannelAsync('default', {
            name: 'Notificações',
            description: 'Notificações gerais do app',
            importance: Notifications.AndroidImportance.MAX,
            vibrationPattern: [0, 250, 250, 250],
            lightColor: '#22c55e',
            enableVibrate: true,
            enableLights: true,
            showBadge: true,
        });

        // Create additional channels for different notification types
        await Notifications.setNotificationChannelAsync('tasks', {
            name: 'Tarefas',
            description: 'Notificações de treinos e tarefas',
            importance: Notifications.AndroidImportance.HIGH,
            vibrationPattern: [0, 250, 250, 250],
            lightColor: '#3b82f6',
        });

        await Notifications.setNotificationChannelAsync('messages', {
            name: 'Mensagens',
            description: 'Notificações de chat e feedback',
            importance: Notifications.AndroidImportance.HIGH,
            vibrationPattern: [0, 100, 100, 100],
            lightColor: '#8b5cf6',
        });
    }

    if (!Device.isDevice) {
        return { reason: 'unsupported_device' };
    }

    // Check existing permissions
    const { status: existingStatus } = await Notifications.getPermissionsAsync();
    let finalStatus = existingStatus;

    // Native permission is requested only after the user opts in from settings.
    if (existingStatus !== 'granted') {
        if (!requestPermission) return { reason: 'permission_denied' };
        const { status } = await Notifications.requestPermissionsAsync();
        finalStatus = status;
    }

    if (finalStatus !== 'granted') {
        return { reason: 'permission_denied' };
    }

    // Get Expo push token
    try {
        const projectId = Constants?.expoConfig?.extra?.eas?.projectId ?? Constants?.easConfig?.projectId;
        if (!projectId) {
            return { reason: 'unavailable' };
        }

        const tokenData = await Notifications.getExpoPushTokenAsync({
            projectId,
        });
        const token = tokenData.data;

        await AsyncStorage.setItem(LAST_PUSH_TOKEN_KEY, token).catch(() => undefined);

        // Sync token with backend
        await syncTokenWithBackend(token);
        return { token };
    } catch (err: any) {
        const message = String(err?.message || '').toLowerCase();
        if (
            message.includes('firebaseapp') ||
            message.includes('fcm') ||
            message.includes('google-services') ||
            message.includes('default firebase')
        ) {
            return { reason: 'firebase_missing' };
        }
        if (
            err?.isAxiosError ||
            message.includes('network') ||
            message.includes('timeout') ||
            err?.response
        ) {
            return { reason: 'network_error' };
        }
        return { reason: 'unavailable' };
    }
}

/**
 * Register for push notifications and sync token with backend
 */
export async function registerForPushNotificationsAsync(requestPermission = false): Promise<string | undefined> {
    const result = await registerForPushNotificationsDetailed(requestPermission);
    return result.token;
}

/**
 * Send push token to backend for server-side notifications
 */
async function syncTokenWithBackend(token: string): Promise<void> {
    await api.post('/push/subscribe', {
        endpoint: token,
        type: 'expo',
        platform: Platform.OS,
        deviceName: Device.deviceName || 'Unknown Device',
    });
}

/**
 * Unsubscribe from push notifications
 */
export async function unregisterPushNotifications(): Promise<void> {
    let token = await AsyncStorage.getItem(LAST_PUSH_TOKEN_KEY).catch(() => null);
    if (!token) {
        const projectId = Constants?.expoConfig?.extra?.eas?.projectId ?? Constants?.easConfig?.projectId;
        if (!projectId) throw new Error('EAS_PROJECT_ID_NOT_CONFIGURED');
        const tokenData = await Notifications.getExpoPushTokenAsync({ projectId });
        token = tokenData.data;
    }
    await api.post('/push/unsubscribe', { endpoint: token, type: 'expo' }, { timeout: 4000 });
    await AsyncStorage.removeItem(LAST_PUSH_TOKEN_KEY).catch(() => undefined);
}

/**
 * Setup notification listeners
 * Call this in your root component
 */
export function setupNotificationListeners(
    onNotificationReceived?: (notification: Notifications.Notification) => void,
    onNotificationResponse?: (response: Notifications.NotificationResponse) => void
) {
    // Listener for notifications received while app is in foreground
    const receivedSubscription = Notifications.addNotificationReceivedListener(notification => {

        onNotificationReceived?.(notification);
    });

    // Listener for user interaction with notifications
    const responseSubscription = Notifications.addNotificationResponseReceivedListener(response => {

        onNotificationResponse?.(response);
    });

    return () => {
        receivedSubscription.remove();
        responseSubscription.remove();
    };
}

export async function consumeLastNotificationResponse(): Promise<Notifications.NotificationResponse | null> {
    const response = await Notifications.getLastNotificationResponseAsync();
    if (response) await Notifications.clearLastNotificationResponseAsync();
    return response;
}

/**
 * Schedule a local notification (for testing)
 */
export async function scheduleLocalNotification(
    title: string,
    body: string,
    data?: Record<string, unknown>,
    delaySeconds: number = 1
): Promise<string> {
    return await Notifications.scheduleNotificationAsync({
        content: {
            title,
            body,
            data,
            sound: true,
        },
        trigger: {
            type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
            seconds: delaySeconds,
        },
    });
}

/**
 * Send a test notification immediately  
 */
export async function sendTestNotification(): Promise<void> {
    await scheduleLocalNotification(
        '🔔 Teste de Notificação',
        'As notificações estão funcionando!',
        { test: true }
    );
}

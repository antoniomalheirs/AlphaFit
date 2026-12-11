// public/push-sw.js
// Service Worker dedicado para Web Push (sem precache de chunks, funciona em dev e fallback)

const APP_NAME = 'AlphaFit';
const ICON_PATH = '/AppIcon.ico';
const BADGE_PATH = '/AppIconSec.ico';

self.addEventListener('install', () => {
    self.skipWaiting();
});

self.addEventListener('activate', (event) => {
    event.waitUntil(self.clients.claim());
});

self.addEventListener('push', (event) => {
    let data = {};
    try {
        data = event.data?.json() ?? {};
    } catch {
        data = {
            title: APP_NAME,
            body: event.data?.text() || 'Nova notificação',
        };
    }

    const options = {
        body: data.body || 'Nova notificação do AlphaFit',
        icon: data.icon || ICON_PATH,
        badge: BADGE_PATH,
        vibrate: [200, 100, 200],
        tag: data.tag || 'alphafit-notification',
        renotify: true,
        requireInteraction: data.requireInteraction ?? false,
        silent: false,
        data: {
            url: data.url || '/',
            timestamp: Date.now(),
        },
        actions: data.actions || [],
    };

    event.waitUntil(
        self.registration.showNotification(data.title || APP_NAME, options)
    );
});

self.addEventListener('notificationclick', (event) => {
    event.notification.close();

    const requestedUrl = event.notification.data?.url;
    const safePath =
        typeof requestedUrl === 'string' &&
        requestedUrl.startsWith('/') &&
        !requestedUrl.startsWith('//') &&
        !requestedUrl.includes('\\') &&
        !/[\u0000-\u001f\u007f]/.test(requestedUrl)
            ? requestedUrl
            : '/';
    const resolvedUrl = new URL(safePath, self.location.origin);
    const fullUrl =
        resolvedUrl.origin === self.location.origin
            ? resolvedUrl.href
            : self.location.origin + '/';

    event.waitUntil(
        self.clients
            .matchAll({
                type: 'window',
                includeUncontrolled: true,
            })
            .then((clientList) => {
                for (const client of clientList) {
                    if (client.url.includes(self.location.origin) && 'focus' in client) {
                        return client.focus().then(() => {
                            if ('navigate' in client) {
                                return client.navigate(fullUrl);
                            }
                        });
                    }
                }
                return self.clients.openWindow(fullUrl);
            })
    );
});

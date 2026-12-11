// worker/index.js
// Custom Service Worker para Push Notifications
// Este arquivo será injetado no SW gerado pelo next-pwa

const APP_NAME = 'AlphaFit';
const ICON_PATH = '/AppIcon.ico';
const BADGE_PATH = '/AppIconSec.ico';

// ==========================================
// SERVICE WORKER UPDATE HANDLING
// ==========================================

// Handle SKIP_WAITING message from client
self.addEventListener('message', (event) => {
    if (event.data && event.data.type === 'SKIP_WAITING') {
        console.log('[SW] SKIP_WAITING message received, activating new SW...');
        self.skipWaiting();
    }
});

// Activate immediately and claim all clients
self.addEventListener('activate', (event) => {
    console.log('[SW] Activated, claiming clients...');
    event.waitUntil(
        Promise.all([
            caches.delete('api-cache'),
            caches.delete('pages-cache'),
            caches.delete('start-url'),
            caches.delete('image-cache'),
            self.clients.claim(),
        ])
    );
});

// ==========================================
// PUSH NOTIFICATIONS
// ==========================================

// Evento: recebe push do servidor
self.addEventListener('push', (event) => {
    let data = {};
    try {
        data = event.data?.json() ?? {};
    } catch {
        data = {
            title: APP_NAME,
            body: event.data?.text() || 'Nova notificação'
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

// Evento: usuário clica na notificação
self.addEventListener('notificationclick', (event) => {
    event.notification.close();

    const requestedUrl = event.notification.data?.url;
    const safePath = typeof requestedUrl === 'string' &&
        requestedUrl.startsWith('/') &&
        !requestedUrl.startsWith('//') &&
        !requestedUrl.includes('\\') &&
        !/[\u0000-\u001f\u007f]/.test(requestedUrl)
        ? requestedUrl
        : '/';
    const resolvedUrl = new URL(safePath, self.location.origin);
    const fullUrl = resolvedUrl.origin === self.location.origin
        ? resolvedUrl.href
        : self.location.origin + '/';

    if (event.action) {
        console.log('[SW] Ação clicada:', event.action);
    }

    event.waitUntil(
        self.clients.matchAll({
            type: 'window',
            includeUncontrolled: true
        }).then((clientList) => {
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

// Evento: notificação fechada
self.addEventListener('notificationclose', (event) => {
    console.log('[SW] Notificação fechada:', event.notification.tag);
});

// Evento: subscription mudou
self.addEventListener('pushsubscriptionchange', (event) => {
    console.log('[SW] Subscription mudou, re-inscrevendo...');

    event.waitUntil(
        self.registration.pushManager.subscribe({
            userVisibleOnly: true,
        }).then((subscription) => {
            return fetch('/api/push/subscribe', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(subscription.toJSON()),
            });
        })
    );
});

// ==========================================
// BACKGROUND SYNC FOR OFFLINE MUTATIONS
// ==========================================

// Handle background sync event - triggered when connection is restored
self.addEventListener('sync', (event) => {
    console.log('[SW] Background sync event:', event.tag);

    if (event.tag === 'offline-mutations') {
        event.waitUntil(processMutationQueueInSW());
    }
});

// Process mutation queue in Service Worker context
async function processMutationQueueInSW() {
    console.log('[SW] 🔄 Processing offline mutation queue...');

    try {
        // Open IndexedDB directly in SW (can't use Dexie here easily)
        const db = await openIndexedDB();
        if (!db) {
            console.log('[SW] IndexedDB not available');
            return;
        }

        const mutations = await getPendingMutationsFromDB(db);
        console.log(`[SW] Found ${mutations.length} pending mutations`);

        let processed = 0;
        let failed = 0;

        for (const mutation of mutations) {
            try {
                const response = await fetch(mutation.endpoint, {
                    method: mutation.method,
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(mutation.payload),
                });

                if (response.ok) {
                    await updateMutationInDB(db, mutation.id, 'COMPLETED');
                    processed++;
                    console.log(`[SW] ✅ Mutation synced: ${mutation.type}`);
                } else {
                    await updateMutationInDB(db, mutation.id, 'FAILED', mutation.retryCount + 1);
                    failed++;
                }
            } catch (err) {
                await updateMutationInDB(db, mutation.id, 'FAILED', mutation.retryCount + 1);
                failed++;
                console.error(`[SW] ❌ Mutation error: ${mutation.type}`, err);
            }
        }

        // Clean up completed mutations
        await clearCompletedMutationsFromDB(db);
        db.close();

        console.log(`[SW] 📊 Queue processed: ${processed} synced, ${failed} failed`);

        // Notify clients about sync completion
        const clients = await self.clients.matchAll();
        clients.forEach(client => {
            client.postMessage({
                type: 'SYNC_COMPLETED',
                data: { processed, failed }
            });
        });

    } catch (err) {
        console.error('[SW] Error processing queue:', err);
    }
}

// IndexedDB helpers for Service Worker
function openIndexedDB() {
    return new Promise((resolve) => {
        const request = indexedDB.open('AlphaFitOfflineDB', 9);
        request.onerror = () => resolve(null);
        request.onsuccess = () => resolve(request.result);
    });
}

function getPendingMutationsFromDB(db) {
    return new Promise((resolve) => {
        try {
            const tx = db.transaction('mutationQueue', 'readonly');
            const store = tx.objectStore('mutationQueue');
            const request = store.getAll();
            request.onsuccess = () => {
                const all = request.result || [];
                const pending = all.filter(m =>
                    (m.status === 'PENDING' || m.status === 'FAILED') &&
                    m.retryCount < m.maxRetries
                );
                resolve(pending);
            };
            request.onerror = () => resolve([]);
        } catch {
            resolve([]);
        }
    });
}

function updateMutationInDB(db, id, status, retryCount = null) {
    return new Promise((resolve) => {
        try {
            const tx = db.transaction('mutationQueue', 'readwrite');
            const store = tx.objectStore('mutationQueue');
            const getReq = store.get(id);
            getReq.onsuccess = () => {
                const mutation = getReq.result;
                if (mutation) {
                    mutation.status = status;
                    mutation.lastAttempt = new Date();
                    if (retryCount !== null) mutation.retryCount = retryCount;
                    store.put(mutation);
                }
                resolve();
            };
            getReq.onerror = () => resolve();
        } catch {
            resolve();
        }
    });
}

function clearCompletedMutationsFromDB(db) {
    return new Promise((resolve) => {
        try {
            const tx = db.transaction('mutationQueue', 'readwrite');
            const store = tx.objectStore('mutationQueue');
            const request = store.getAll();
            request.onsuccess = () => {
                const all = request.result || [];
                all.filter(m => m.status === 'COMPLETED').forEach(m => store.delete(m.id));
                resolve();
            };
            request.onerror = () => resolve();
        } catch {
            resolve();
        }
    });
}

console.log('[SW] Custom worker carregado (Push + Auto-Update + Background Sync)');


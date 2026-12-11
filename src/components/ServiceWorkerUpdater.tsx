// src/components/ServiceWorkerUpdater.tsx
"use client";

import { useEffect } from 'react';

/**
 * Component that checks for Service Worker updates and forces reload when available.
 * This ensures users always get the latest SW version without needing "Update on reload".
 */
export default function ServiceWorkerUpdater() {
    useEffect(() => {
        if (typeof window === 'undefined' || !('serviceWorker' in navigator)) {
            return;
        }

        // A PWA is disabled in dev, but a browser may still have a production
        // worker registered for localhost from an earlier run. That worker can
        // intercept the dev server and serve stale documents or failed fetches.
        if (process.env.NODE_ENV === 'development') {
            let cancelled = false;

            void navigator.serviceWorker.getRegistrations().then(async (registrations) => {
                const staleRegistrations = registrations.filter((reg) => {
                    const scriptUrl =
                        reg.active?.scriptURL ||
                        reg.installing?.scriptURL ||
                        reg.waiting?.scriptURL ||
                        '';
                    return !scriptUrl.endsWith('/push-sw.js');
                });
                if (cancelled || staleRegistrations.length === 0) return;

                await Promise.all(staleRegistrations.map((registration) => registration.unregister()));

                // The current document remains controlled until navigation.
                // Reload once so the next request goes straight to next dev.
                const controllerUrl = navigator.serviceWorker.controller?.scriptURL || '';
                if (!cancelled && controllerUrl && !controllerUrl.endsWith('/push-sw.js')) {
                    window.location.reload();
                }
            }).catch((error) => {
                console.warn('[SW Updater] Could not remove the development service worker:', error);
            });

            return () => {
                cancelled = true;
            };
        }

        let refreshing = false;
        let interval: ReturnType<typeof setInterval> | undefined;
        let registration: ServiceWorkerRegistration | null = null;

        const checkForUpdates = async () => {
            try {
                if (!registration) {
                    return;
                }

                await registration?.update();
            } catch {
                // Silently fail - the app may be offline.
            }
        };

        const onUpdateFound = () => {
            const newWorker = registration?.installing;
            if (!newWorker) return;

            newWorker.addEventListener('statechange', () => {
                if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
                    newWorker.postMessage({ type: 'SKIP_WAITING' });
                }
            });
        };

        const onControllerChange = () => {
            if (refreshing) return;
            refreshing = true;
            window.location.reload();
        };

        void navigator.serviceWorker.getRegistration().then((currentRegistration) => {
            registration = currentRegistration ?? null;
            if (!registration) return;

            registration.addEventListener('updatefound', onUpdateFound);
            void checkForUpdates();
            interval = setInterval(checkForUpdates, 60000);
        }).catch((error) => {
            console.error('[SW Updater] Error:', error);
        });

        navigator.serviceWorker.addEventListener('controllerchange', onControllerChange);

        return () => {
            if (interval) clearInterval(interval);
            registration?.removeEventListener('updatefound', onUpdateFound);
            navigator.serviceWorker.removeEventListener('controllerchange', onControllerChange);
        };
    }, []);

    return null; // This component doesn't render anything
}

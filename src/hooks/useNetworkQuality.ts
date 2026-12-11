// src/hooks/useNetworkQuality.ts
// Hook for detecting network quality and connection status

"use client";

import { useState, useEffect, useCallback } from 'react';

export type NetworkQuality = 'excellent' | 'good' | 'slow' | 'offline';

export interface NetworkInfo {
    quality: NetworkQuality;
    effectiveType: string | null; // '4g', '3g', '2g', 'slow-2g'
    downlink: number | null; // Mbps
    rtt: number | null; // Round trip time in ms
    saveData: boolean;
    isOnline: boolean;
}

interface NavigatorConnection extends EventTarget {
    effectiveType?: '4g' | '3g' | '2g' | 'slow-2g';
    downlink?: number;
    rtt?: number;
    saveData?: boolean;
}

declare global {
    interface Navigator {
        connection?: NavigatorConnection;
        mozConnection?: NavigatorConnection;
        webkitConnection?: NavigatorConnection;
    }
}

function getConnection(): NavigatorConnection | null {
    if (typeof navigator === 'undefined') return null;
    return navigator.connection || navigator.mozConnection || navigator.webkitConnection || null;
}

function determineQuality(connection: NavigatorConnection | null, isOnline: boolean): NetworkQuality {
    if (!isOnline) return 'offline';

    if (!connection) {
        // No connection API, assume good if online
        return 'good';
    }

    const effectiveType = connection.effectiveType;
    const rtt = connection.rtt;
    const downlink = connection.downlink;

    // Check by effective type first
    if (effectiveType === 'slow-2g' || effectiveType === '2g') {
        return 'slow';
    }
    if (effectiveType === '3g') {
        // 3G can be slow or good depending on metrics
        if (rtt && rtt > 500) return 'slow';
        if (downlink && downlink < 1) return 'slow';
        return 'good';
    }
    if (effectiveType === '4g') {
        // 4G is usually good, but check for issues
        if (rtt && rtt > 300) return 'good';
        if (downlink && downlink > 5) return 'excellent';
        return 'good';
    }

    // Fallback to RTT/downlink analysis
    if (rtt && rtt > 1000) return 'slow';
    if (downlink && downlink < 0.5) return 'slow';
    if (downlink && downlink > 10) return 'excellent';

    return 'good';
}

export function useNetworkQuality(): NetworkInfo {
    const [networkInfo, setNetworkInfo] = useState<NetworkInfo>(() => {
        const connection = getConnection();
        const isOnline = typeof navigator !== 'undefined' ? navigator.onLine : true;

        return {
            quality: determineQuality(connection, isOnline),
            effectiveType: connection?.effectiveType ?? null,
            downlink: connection?.downlink ?? null,
            rtt: connection?.rtt ?? null,
            saveData: connection?.saveData ?? false,
            isOnline,
        };
    });

    const updateNetworkInfo = useCallback(() => {
        const connection = getConnection();
        const isOnline = navigator.onLine;

        setNetworkInfo({
            quality: determineQuality(connection, isOnline),
            effectiveType: connection?.effectiveType ?? null,
            downlink: connection?.downlink ?? null,
            rtt: connection?.rtt ?? null,
            saveData: connection?.saveData ?? false,
            isOnline,
        });
    }, []);

    useEffect(() => {
        if (typeof window === 'undefined') return;

        const connection = getConnection();

        // Listen for connection changes
        if (connection) {
            connection.addEventListener('change', updateNetworkInfo);
        }

        // Listen for online/offline
        window.addEventListener('online', updateNetworkInfo);
        window.addEventListener('offline', updateNetworkInfo);

        return () => {
            if (connection) {
                connection.removeEventListener('change', updateNetworkInfo);
            }
            window.removeEventListener('online', updateNetworkInfo);
            window.removeEventListener('offline', updateNetworkInfo);
        };
    }, [updateNetworkInfo]);

    return networkInfo;
}

/**
 * Get sync interval based on network quality
 * Better network = more frequent sync
 */
export function getSyncIntervalByQuality(quality: NetworkQuality): number {
    switch (quality) {
        case 'excellent':
            return 3 * 60 * 1000; // 3 minutes
        case 'good':
            return 5 * 60 * 1000; // 5 minutes
        case 'slow':
            return 10 * 60 * 1000; // 10 minutes (save bandwidth)
        case 'offline':
            return 0; // Don't sync
    }
}

/**
 * Check if we should delay non-critical syncs on slow networks
 */
export function shouldDelaySyncOnSlowNetwork(quality: NetworkQuality): boolean {
    return quality === 'slow';
}

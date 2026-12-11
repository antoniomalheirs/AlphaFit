// mobile/src/hooks/useNetworkQuality.ts
import { useState, useEffect, useCallback } from 'react';
import NetInfo, { NetInfoState, NetInfoStateType } from '@react-native-community/netinfo';

export type NetworkQuality = 'excellent' | 'good' | 'slow' | 'offline';

export interface NetworkInfo {
    quality: NetworkQuality;
    type: string | null; // 'wifi', 'cellular', etc
    isConnected: boolean;
    isInternetReachable: boolean | null;
    details: NetInfoState | null;
}

function determineQuality(state: NetInfoState): NetworkQuality {
    if (!state.isConnected) return 'offline';
    if (state.isInternetReachable === false) return 'offline';

    // WiFi is usually excellent
    if (state.type === NetInfoStateType.wifi) {
        return 'excellent';
    }

    // Cellular depends on generation
    if (state.type === NetInfoStateType.cellular) {
        const cellularGeneration = (state.details as any)?.cellularGeneration;
        switch (cellularGeneration) {
            case '5g':
            case '4g':
                return 'excellent';
            case '3g':
                return 'good';
            case '2g':
                return 'slow';
            default:
                return 'good';
        }
    }

    // Ethernet, bluetooth, etc
    if (state.isConnected) return 'good';

    return 'offline';
}

/**
 * Hook for detecting network quality and connection status
 * Uses @react-native-community/netinfo
 */
export function useNetworkQuality(): NetworkInfo {
    const [networkInfo, setNetworkInfo] = useState<NetworkInfo>({
        quality: 'good',
        type: null,
        isConnected: true,
        isInternetReachable: null,
        details: null,
    });

    const updateNetworkInfo = useCallback((state: NetInfoState) => {
        setNetworkInfo({
            quality: determineQuality(state),
            type: state.type,
            isConnected: state.isConnected ?? false,
            isInternetReachable: state.isInternetReachable,
            details: state,
        });
    }, []);

    useEffect(() => {
        // Get initial state
        NetInfo.fetch().then(updateNetworkInfo);

        // Subscribe to changes
        const unsubscribe = NetInfo.addEventListener(updateNetworkInfo);

        return () => {
            unsubscribe();
        };
    }, [updateNetworkInfo]);

    return networkInfo;
}

/**
 * Simple online status hook
 */
export function useOnlineStatus(): boolean {
    const { isConnected, isInternetReachable } = useNetworkQuality();
    return isConnected && isInternetReachable !== false;
}

export default useNetworkQuality;

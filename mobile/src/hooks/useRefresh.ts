// mobile/src/hooks/useRefresh.ts
import { useState, useCallback } from 'react';

/**
 * Hook for pull-to-refresh functionality
 * Works with ScrollView/FlatList RefreshControl
 * 
 * Usage:
 * const { refreshing, onRefresh } = useRefresh(async () => {
 *   await fetchData();
 * });
 * 
 * <ScrollView refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}>
 */
export function useRefresh(refreshFn: () => Promise<void>) {
    const [refreshing, setRefreshing] = useState(false);

    const onRefresh = useCallback(async () => {
        setRefreshing(true);
        try {
            await refreshFn();
        } catch (error) {
        } finally {
            setRefreshing(false);
        }
    }, [refreshFn]);

    return { refreshing, onRefresh };
}

export default useRefresh;

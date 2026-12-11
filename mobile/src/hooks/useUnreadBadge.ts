// mobile/src/hooks/useUnreadBadge.ts
import { useState, useEffect, useCallback } from 'react';
import api from '../lib/api';

type UnreadData = {
    unread: number;
    lastChecked: Date;
};

/**
 * Hook for tracking unread feedback/chat messages
 * Polls API periodically for unread count
 */
export function useUnreadBadge(pollingInterval = 60000) {
    const [data, setData] = useState<UnreadData>({
        unread: 0,
        lastChecked: new Date(),
    });
    const [loading, setLoading] = useState(true);

    const fetchUnread = useCallback(async () => {
        try {
            const res = await api.get('/feedback/unread-count');
            const count = res.data?.count ?? res.data?.unread ?? 0;
            setData({
                unread: count,
                lastChecked: new Date(),
            });
        } catch (e) {
        } finally {
            setLoading(false);
        }
    }, []);

    // Initial fetch
    useEffect(() => {
        fetchUnread();
    }, [fetchUnread]);

    // Polling
    useEffect(() => {
        if (pollingInterval <= 0) return;

        const interval = setInterval(fetchUnread, pollingInterval);
        return () => clearInterval(interval);
    }, [fetchUnread, pollingInterval]);

    // Manual refresh
    const refresh = useCallback(() => {
        setLoading(true);
        fetchUnread();
    }, [fetchUnread]);

    // Mark as read (call when opening chat)
    const markAsRead = useCallback(async () => {
        try {
            await api.post('/feedback/mark-read');
            setData(prev => ({ ...prev, unread: 0 }));
        } catch (e) {
        }
    }, []);

    return {
        unread: data.unread,
        hasUnread: data.unread > 0,
        lastChecked: data.lastChecked,
        loading,
        refresh,
        markAsRead,
    };
}

export default useUnreadBadge;

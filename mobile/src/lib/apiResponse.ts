/**
 * Unwraps the API response envelope and returns the list from array or paginated responses.
 * Supports legacy arrays and the current `{ items, nextCursor }` list contract.
 */
export function extractApiPage<T>(responseData: unknown): { items: T[]; nextCursor: string | null } {
    const envelope = responseData && typeof responseData === 'object'
        ? responseData as Record<string, unknown>
        : null;
    const payload = envelope && 'data' in envelope ? envelope.data : responseData;

    if (Array.isArray(payload)) return { items: payload as T[], nextCursor: null };
    if (!payload || typeof payload !== 'object') return { items: [], nextCursor: null };

    const page = payload as Record<string, unknown>;
    const items = Array.isArray(page.items)
        ? page.items
        : Array.isArray(page.tasks)
            ? page.tasks
            : Array.isArray(page.clients)
                ? page.clients
                : [];
    return {
        items: items as T[],
        nextCursor: typeof page.nextCursor === 'string' && page.nextCursor.length > 0
            ? page.nextCursor
            : null,
    };
}

export function extractApiList<T>(responseData: unknown): T[] {
    return extractApiPage<T>(responseData).items;
}

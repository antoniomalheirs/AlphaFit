// src/lib/prismaLogger.ts
// Utility for logging Prisma queries to detect N+1 problems in development

const isDev = process.env.NODE_ENV !== 'production';

// Track queries per request for N+1 detection
type QueryLog = {
    model: string;
    operation: string;
    duration: number;
    args?: unknown;
};

const requestQueryLogs = new Map<string, QueryLog[]>();

/**
 * Starts tracking queries for a specific request ID
 */
export function startQueryTracking(requestId: string): void {
    if (!isDev) return;
    requestQueryLogs.set(requestId, []);
}

/**
 * Logs a query for a specific request
 */
export function logQuery(
    requestId: string,
    model: string,
    operation: string,
    duration: number,
    args?: unknown
): void {
    if (!isDev) return;

    const logs = requestQueryLogs.get(requestId);
    if (logs) {
        logs.push({ model, operation, duration, args });
    }
}

/**
 * Ends query tracking and reports potential N+1 issues
 */
export function endQueryTracking(requestId: string): void {
    if (!isDev) return;

    const logs = requestQueryLogs.get(requestId);
    if (!logs || logs.length === 0) {
        requestQueryLogs.delete(requestId);
        return;
    }

    // Detect N+1 patterns: same model+operation repeated many times
    const operationCounts = new Map<string, number>();
    let totalDuration = 0;

    for (const log of logs) {
        const key = `${log.model}.${log.operation}`;
        operationCounts.set(key, (operationCounts.get(key) || 0) + 1);
        totalDuration += log.duration;
    }

    // Report potential N+1 issues (same query executed 5+ times)
    const n1Issues: string[] = [];
    operationCounts.forEach((count, key) => {
        if (count >= 5) {
            n1Issues.push(`⚠️  ${key} executed ${count} times`);
        }
    });

    // Log summary if there are issues or many queries
    if (n1Issues.length > 0 || logs.length > 10) {
        console.log('\n📊 [Prisma Query Report]');
        console.log(`   Request: ${requestId}`);
        console.log(`   Total queries: ${logs.length}`);
        console.log(`   Total duration: ${totalDuration.toFixed(2)}ms`);

        if (n1Issues.length > 0) {
            console.log('\n🔴 Potential N+1 Issues:');
            n1Issues.forEach(issue => console.log(`   ${issue}`));
        }

        // Show top 5 slowest queries
        const slowest = [...logs].sort((a, b) => b.duration - a.duration).slice(0, 5);
        if (slowest.some(q => q.duration > 50)) {
            console.log('\n🐢 Slowest queries:');
            slowest.forEach(q => {
                if (q.duration > 50) {
                    console.log(`   ${q.model}.${q.operation}: ${q.duration.toFixed(2)}ms`);
                }
            });
        }
        console.log('');
    }

    requestQueryLogs.delete(requestId);
}

/**
 * Creates a Prisma middleware for query logging
 * Usage: prisma.$use(createQueryLogger(requestId))
 */
export function createQueryLogger(requestId: string) {
    return async (params: {
        model?: string;
        action: string;
        args: unknown;
        runInTransaction: boolean;
    }, next: (params: unknown) => Promise<unknown>) => {
        const start = performance.now();
        const result = await next(params);
        const duration = performance.now() - start;

        logQuery(
            requestId,
            params.model || 'unknown',
            params.action,
            duration,
            params.args
        );

        // Log slow queries immediately (>100ms)
        if (isDev && duration > 100) {
            console.log(`🐌 Slow query: ${params.model}.${params.action} (${duration.toFixed(2)}ms)`);
        }

        return result;
    };
}

/**
 * Simple inline query counter for debugging
 * Usage: const counter = createQueryCounter(); ... console.log(counter.report());
 */
export function createQueryCounter() {
    const queries: { model: string; action: string; duration: number }[] = [];

    return {
        log: (model: string, action: string, duration: number) => {
            queries.push({ model, action, duration });
        },
        report: () => {
            const total = queries.reduce((sum, q) => sum + q.duration, 0);
            const counts = new Map<string, number>();
            queries.forEach(q => {
                const key = `${q.model}.${q.action}`;
                counts.set(key, (counts.get(key) || 0) + 1);
            });

            return {
                totalQueries: queries.length,
                totalDuration: total,
                breakdown: Object.fromEntries(counts),
                potentialN1: [...counts.entries()].filter(([, count]) => count >= 5),
            };
        },
    };
}

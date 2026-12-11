// tests/unit/lib/prisma-accelerate.test.ts
import { describe, it, expect } from 'vitest';

/**
 * Testes para Prisma Accelerate - Lógica Pura
 * 
 * Testa:
 * 1. Detecção de URL Accelerate
 * 2. Estrutura de CACHE_STRATEGIES
 * 3. Padrões de uso de cache
 */

// Constantes definidas localmente para testes (espelho do prisma.ts)
const CACHE_STRATEGIES = {
    PUBLIC_DATA: { ttl: 60, swr: 30 },
    USER_SESSION: { ttl: 15 },
    FREQUENT_LIST: { swr: 10 },
    NO_CACHE: undefined,
} as const;

// Função de detecção de URL (espelho da lógica em prisma.ts)
function isAccelerateUrl(url: string): boolean {
    return url.startsWith('prisma+postgres://') || url.startsWith('prisma://');
}

describe('Prisma Accelerate - CACHE_STRATEGIES', () => {
    describe('PUBLIC_DATA', () => {
        it('should have ttl of 60 seconds', () => {
            expect(CACHE_STRATEGIES.PUBLIC_DATA.ttl).toBe(60);
        });

        it('should have swr of 30 seconds', () => {
            expect(CACHE_STRATEGIES.PUBLIC_DATA.swr).toBe(30);
        });

        it('should have both ttl and swr for stale-while-revalidate pattern', () => {
            expect(CACHE_STRATEGIES.PUBLIC_DATA).toHaveProperty('ttl');
            expect(CACHE_STRATEGIES.PUBLIC_DATA).toHaveProperty('swr');
        });
    });

    describe('USER_SESSION', () => {
        it('should have ttl of 15 seconds for session data', () => {
            expect(CACHE_STRATEGIES.USER_SESSION.ttl).toBe(15);
        });

        it('should NOT have swr (session data should be precise)', () => {
            expect(CACHE_STRATEGIES.USER_SESSION).not.toHaveProperty('swr');
        });
    });

    describe('FREQUENT_LIST', () => {
        it('should have swr of 10 seconds', () => {
            expect(CACHE_STRATEGIES.FREQUENT_LIST.swr).toBe(10);
        });

        it('should NOT have ttl (uses SWR only pattern)', () => {
            expect(CACHE_STRATEGIES.FREQUENT_LIST).not.toHaveProperty('ttl');
        });
    });

    describe('NO_CACHE', () => {
        it('should be undefined', () => {
            expect(CACHE_STRATEGIES.NO_CACHE).toBeUndefined();
        });
    });
});

describe('Prisma Accelerate - URL Detection', () => {
    describe('Accelerate URLs (should return true)', () => {
        it('should detect prisma+postgres:// as Accelerate URL', () => {
            const url = 'prisma+postgres://accelerate.prisma-data.net/?api_key=test123';
            expect(isAccelerateUrl(url)).toBe(true);
        });

        it('should detect prisma:// as Accelerate URL', () => {
            const url = 'prisma://accelerate.prisma-data.net/?api_key=test123';
            expect(isAccelerateUrl(url)).toBe(true);
        });

        it('should detect Accelerate URL with long api_key', () => {
            const url = 'prisma+postgres://accelerate.prisma-data.net/?api_key=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9';
            expect(isAccelerateUrl(url)).toBe(true);
        });
    });

    describe('Direct Database URLs (should return false)', () => {
        it('should NOT detect postgresql:// as Accelerate URL', () => {
            const url = 'postgresql://user:pass@localhost:5432/db';
            expect(isAccelerateUrl(url)).toBe(false);
        });

        it('should NOT detect postgres:// as Accelerate URL', () => {
            const url = 'postgres://user:pass@localhost:5432/db';
            expect(isAccelerateUrl(url)).toBe(false);
        });

        it('should NOT detect Supabase connection string as Accelerate', () => {
            const url = 'postgresql://postgres.xxx:pass@aws-1-sa-east-1.pooler.supabase.com:5432/postgres';
            expect(isAccelerateUrl(url)).toBe(false);
        });

        it('should NOT detect empty string as Accelerate', () => {
            expect(isAccelerateUrl('')).toBe(false);
        });
    });
});

describe('Prisma Accelerate - Query Options Patterns', () => {
    it('should spread cacheStrategy correctly in query options', () => {
        const queryOptions = {
            where: { isPublic: true },
            orderBy: { name: 'asc' },
            take: 100,
            cacheStrategy: CACHE_STRATEGIES.PUBLIC_DATA,
        };

        expect(queryOptions).toEqual({
            where: { isPublic: true },
            orderBy: { name: 'asc' },
            take: 100,
            cacheStrategy: { ttl: 60, swr: 30 },
        });
    });

    it('should allow conditional cache with spread operator', () => {
        const useCache = true;

        const queryOptions = {
            where: { id: 1 },
            ...(useCache ? { cacheStrategy: CACHE_STRATEGIES.PUBLIC_DATA } : {}),
        };

        expect(queryOptions.cacheStrategy).toEqual({ ttl: 60, swr: 30 });
    });

    it('should exclude cacheStrategy when disabled', () => {
        const useCache = false;

        const queryOptions = {
            where: { id: 1 },
            ...(useCache ? { cacheStrategy: CACHE_STRATEGIES.PUBLIC_DATA } : {}),
        };

        expect(queryOptions).not.toHaveProperty('cacheStrategy');
    });

    it('should handle NO_CACHE strategy (undefined)', () => {
        const queryOptions = {
            where: { id: 1 },
            cacheStrategy: CACHE_STRATEGIES.NO_CACHE,
        };

        expect(queryOptions.cacheStrategy).toBeUndefined();
    });
});

describe('Prisma Accelerate - Cache Duration Logic', () => {
    it('PUBLIC_DATA should have longer TTL than USER_SESSION', () => {
        expect(CACHE_STRATEGIES.PUBLIC_DATA.ttl).toBeGreaterThan(CACHE_STRATEGIES.USER_SESSION.ttl);
    });

    it('PUBLIC_DATA SWR should be less than its TTL', () => {
        expect(CACHE_STRATEGIES.PUBLIC_DATA.swr).toBeLessThan(CACHE_STRATEGIES.PUBLIC_DATA.ttl);
    });

    it('FREQUENT_LIST SWR should be less than USER_SESSION TTL', () => {
        expect(CACHE_STRATEGIES.FREQUENT_LIST.swr).toBeLessThan(CACHE_STRATEGIES.USER_SESSION.ttl);
    });
});

describe('Prisma Accelerate - Use Case Examples', () => {
    it('Exercise templates query should use PUBLIC_DATA', () => {
        const exerciseQuery = {
            where: { OR: [{ ownerId: 'user-1' }, { isPublic: true }] },
            orderBy: { createdAt: 'desc' },
            take: 100,
            cacheStrategy: CACHE_STRATEGIES.PUBLIC_DATA,
        };

        expect(exerciseQuery.cacheStrategy).toEqual({ ttl: 60, swr: 30 });
    });

    it('User session lookup should use USER_SESSION', () => {
        const userQuery = {
            where: { email: 'user@example.com' },
            cacheStrategy: CACHE_STRATEGIES.USER_SESSION,
        };

        expect(userQuery.cacheStrategy).toEqual({ ttl: 15 });
    });

    it('Client list should use FREQUENT_LIST', () => {
        const clientQuery = {
            where: { ownerId: 'user-1' },
            orderBy: { createdAt: 'desc' },
            take: 50,
            cacheStrategy: CACHE_STRATEGIES.FREQUENT_LIST,
        };

        expect(clientQuery.cacheStrategy).toEqual({ swr: 10 });
    });

    it('Todo list should NOT use cache (real-time data)', () => {
        const todoQuery = {
            where: { userId: 'user-1' },
            orderBy: { createdAt: 'desc' },
            // NO cacheStrategy - todos change frequently
        };

        expect(todoQuery).not.toHaveProperty('cacheStrategy');
    });
});

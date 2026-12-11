// src/lib/prisma.ts
import { PrismaClient } from '../generated/prisma/client';
import { withAccelerate } from '@prisma/extension-accelerate';

type GlobalWithPrisma = typeof globalThis & {
    prisma?: PrismaClient;
    prismaBase?: PrismaClient;
    prismaDirectFallback?: PrismaClient;
    accelerateFallbackActive?: boolean;
    pgPools?: Record<string, unknown>;
};

const globalForPrisma = globalThis as GlobalWithPrisma;

/**
 * Detecta se a URL é do Prisma Accelerate
 */
function isAccelerateUrl(url: string): boolean {
    return url.startsWith('prisma+postgres://') || url.startsWith('prisma://');
}

/**
 * Detecta erros de quota/limite do Accelerate
 */
function isAccelerateQuotaError(error: unknown): boolean {
    if (!error || typeof error !== 'object') return false;

    const errorObj = error as Record<string, unknown>;
    const message = String(errorObj.message || errorObj.error || '').toLowerCase();
    const code = String(errorObj.code || '');

    // Erros comuns de quota do Prisma Accelerate
    const quotaPatterns = [
        'quota exceeded',
        'rate limit',
        'too many requests',
        'limit exceeded',
        'monthly limit',
        'request limit',
        'usage limit',
        '429',
        'throttle',
        'planlimitreached',  // Prisma Accelerate plan limit
        'hold on your account',
    ];

    // Check code directly (P6003 is the Accelerate limit error)
    if (code === 'P6003') return true;

    return quotaPatterns.some(pattern =>
        message.includes(pattern) || code.toLowerCase().includes(pattern)
    );
}

function isReadOnlyPrismaOperation(operation: string): boolean {
    return [
        'aggregate',
        'count',
        'findFirst',
        'findFirstOrThrow',
        'findMany',
        'findUnique',
        'findUniqueOrThrow',
        'groupBy',
    ].includes(operation);
}

function isLocalPgUrl(connectionString: string): boolean {
    return (
        (connectionString.includes('localhost') || connectionString.includes('127.0.0.1')) &&
        !connectionString.includes('sslmode=require')
    );
}

/**
 * Cria ou reutiliza um Pool PostgreSQL compartilhado para conexão direta (DIRECT_URL)
 */
function createPgPool(connectionString: string, applicationName: string) {
    if (!globalForPrisma.pgPools) {
        globalForPrisma.pgPools = {};
    }
    if (globalForPrisma.pgPools[connectionString]) {
        return globalForPrisma.pgPools[connectionString];
    }

    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const pg = require('pg');
    const pool = new pg.Pool({
        connectionString,
        max: 5,                          // 5 conexões compartilhadas por processo
        min: 0,                          // Não manter conexões ociosas
        idleTimeoutMillis: 5000,         // Liberar conexão ociosa após 5s
        connectionTimeoutMillis: 15000,  // Timeout de 15s para conectar
        application_name: applicationName,
        ...(isLocalPgUrl(connectionString)
            ? {}
            : {
                ssl: {
                    rejectUnauthorized: true,
                    ...(process.env.DATABASE_SSL_CA ? { ca: process.env.DATABASE_SSL_CA } : {}),
                },
            }),
    });

    pool.on('error', (err: Error) => {
        console.error(`[Prisma Pool:${applicationName}] Erro de conexão:`, err.message);
    });

    globalForPrisma.pgPools[connectionString] = pool;
    return pool;
}

/**
 * Cria cliente de conexão direta (fallback / direto)
 */
function createDirectPrismaClient(): PrismaClient {
    const databaseUrl = process.env.DATABASE_URL || '';
    const directUrl = process.env.DIRECT_URL || (!isAccelerateUrl(databaseUrl) ? databaseUrl : '');

    if (!directUrl) {
        throw new Error('DIRECT_URL é obrigatória para fallback do Prisma Accelerate');
    }

    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { PrismaPg } = require('@prisma/adapter-pg');
    const pool = createPgPool(directUrl, 'prisma-fallback');
    const adapter = new PrismaPg(pool);

    // Extension para remover cacheStrategy de queries (não suportado em modo Direct)
    return new PrismaClient({ adapter }).$extends({
        query: {
            $allModels: {
                async $allOperations({ args, query }) {
                    // Remove cacheStrategy se presente (não suportado sem Accelerate)
                    if (args && typeof args === 'object' && 'cacheStrategy' in args) {
                        const cleanArgs = { ...args };
                        delete (cleanArgs as Record<string, unknown>).cacheStrategy;
                        return query(cleanArgs);
                    }
                    return query(args);
                },
            },
        },
    }) as unknown as PrismaClient;
}

/**
 * Cria um cliente Prisma BASE (sem extensões)
 * Usado pelo PrismaAdapter do NextAuth que é incompatível com extensões.
 * Usa DIRECT_URL para conexão direta e estável com PostgreSQL.
 */
function createBasePrismaClient(): PrismaClient {
    const directUrl = process.env.DIRECT_URL;
    const databaseUrl = process.env.DATABASE_URL || '';

    const connectionUrl = directUrl || (!isAccelerateUrl(databaseUrl) ? databaseUrl : '');

    if (!connectionUrl) {
        console.warn('[PrismaBase] ⚠️ DIRECT_URL não configurada, usando Accelerate como fallback');
        return new PrismaClient({
            accelerateUrl: databaseUrl,
        });
    }

    console.log('[PrismaBase] ✅ Conectado via DIRECT_URL');

    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { PrismaPg } = require('@prisma/adapter-pg');
    const pool = createPgPool(connectionUrl, 'prisma-base');

    return new PrismaClient({ adapter: new PrismaPg(pool) });
}

/**
 * Cria o PrismaClient principal usando DIRECT_URL (PostgreSQL direto via @prisma/adapter-pg)
 */
function createAcceleratedPrismaClient(): PrismaClient {
    const directUrl = process.env.DIRECT_URL;
    const databaseUrl = process.env.DATABASE_URL || '';

    if (isAccelerateUrl(databaseUrl)) {
        if (!directUrl) {
            console.warn('[PrismaFallback] DIRECT_URL não configurada; fallback direto ficará indisponível.');
        }

        const client = new PrismaClient({
            accelerateUrl: databaseUrl,
        }).$extends(withAccelerate());

        return client.$extends({
            query: {
                $allModels: {
                    async $allOperations({ model, operation, args, query }) {
                        const runDirectOperation = () => {
                            const fallbackClient = getPrismaClient();
                            const delegateName = model.charAt(0).toLowerCase() + model.slice(1);
                            const delegate = Reflect.get(fallbackClient, delegateName);
                            const fallbackQuery = Reflect.get(delegate, operation);

                            if (typeof fallbackQuery !== 'function') {
                                throw new Error(`Operação Prisma não disponível no fallback: ${model}.${operation}`);
                            }

                            return Reflect.apply(fallbackQuery, delegate, [args]);
                        };

                        if (isFallbackActive()) {
                            return runDirectOperation();
                        }

                        try {
                            return await query(args);
                        } catch (error) {
                            if (!isAccelerateQuotaError(error)) throw error;

                            activateDirectFallback();

                            // Queries de leitura podem ser repetidas com segurança.
                            // Para escritas, repetimos apenas o erro de quota explícito do Accelerate.
                            const errorCode = error && typeof error === 'object'
                                ? String((error as { code?: unknown }).code || '')
                                : '';
                            if (isReadOnlyPrismaOperation(operation) || errorCode === 'P6003') {
                                return runDirectOperation();
                            }

                            throw error;
                        }
                    },
                },
            },
        }) as unknown as PrismaClient;
    }

    const connectionUrl = directUrl || (!isAccelerateUrl(databaseUrl) ? databaseUrl : '');

    if (!connectionUrl) {
        throw new Error('DIRECT_URL ou DATABASE_URL não configurada');
    }

    console.log('⚡ Prisma: Conectado via DIRECT_URL');

    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { PrismaPg } = require('@prisma/adapter-pg');
    const pool = createPgPool(connectionUrl, 'prisma-main');
    const adapter = new PrismaPg(pool);

    // Extension para remover cacheStrategy de queries (não suportado em modo Direct)
    return new PrismaClient({ adapter }).$extends({
        query: {
            $allModels: {
                async $allOperations({ args, query }) {
                    // Remove cacheStrategy se presente (não suportado sem Accelerate)
                    if (args && typeof args === 'object' && 'cacheStrategy' in args) {
                        const cleanArgs = { ...args };
                        delete (cleanArgs as Record<string, unknown>).cacheStrategy;
                        return query(cleanArgs);
                    }
                    return query(args);
                },
            },
        },
    }) as unknown as PrismaClient;
}

// Cliente BASE para PrismaAdapter (NextAuth) - SEM extensões
export const prismaBase = globalForPrisma.prismaBase ?? createBasePrismaClient();

// Cliente principal para queries da aplicação - COM Accelerate quando disponível
const acceleratedClient = globalForPrisma.prisma ?? createAcceleratedPrismaClient();

// Cliente de fallback direto (criado sob demanda)
let directFallbackClient: PrismaClient | null = globalForPrisma.prismaDirectFallback ?? null;

/**
 * Ativa o fallback para conexão direta
 * Chamado automaticamente quando Accelerate quota é excedida
 */
export function activateDirectFallback(): void {
    if (!globalForPrisma.accelerateFallbackActive) {
        if (!directFallbackClient) {
            directFallbackClient = createDirectPrismaClient();
            globalForPrisma.prismaDirectFallback = directFallbackClient;
        }

        console.warn('⚠️ ACCELERATE QUOTA EXCEDIDA - Ativando fallback para DIRECT_URL');
        globalForPrisma.accelerateFallbackActive = true;
    }
}

/**
 * Desativa o fallback e volta para Accelerate
 */
export function deactivateDirectFallback(): void {
    console.log('✅ Reativando Prisma Accelerate');
    globalForPrisma.accelerateFallbackActive = false;
}

/**
 * Verifica se o fallback está ativo
 */
export function isFallbackActive(): boolean {
    return globalForPrisma.accelerateFallbackActive ?? false;
}

/**
 * Wrapper que executa query com fallback automático
 * Use para queries críticas que não podem falhar por quota
 */
export async function withFallback<T>(
    accelerateQuery: () => Promise<T>,
    directQuery?: () => Promise<T>
): Promise<T> {
    // Se fallback já está ativo, usar direto
    if (globalForPrisma.accelerateFallbackActive && directQuery) {
        return directQuery();
    }

    try {
        return await accelerateQuery();
    } catch (error) {
        if (isAccelerateQuotaError(error)) {
            activateDirectFallback();

            // Se temos query alternativa, usar
            if (directQuery) {
                console.log('🔄 Executando query via DIRECT_URL...');
                return directQuery();
            }

            // Se não temos query alternativa, re-throw para tratamento externo
            throw new Error(
                'Accelerate quota excedida e query direta não fornecida. ' +
                'Use getPrismaClient() para obter cliente com fallback automático.'
            );
        }

        // Outros erros, re-throw
        throw error;
    }
}

/**
 * Retorna o cliente Prisma adequado (Accelerate ou Direct fallback)
 * Este é o método recomendado para obter o cliente em produção
 */
export function getPrismaClient(): PrismaClient {
    if (globalForPrisma.accelerateFallbackActive) {
        if (!directFallbackClient) {
            directFallbackClient = globalForPrisma.prismaDirectFallback ?? createDirectPrismaClient();
            globalForPrisma.prismaDirectFallback = directFallbackClient;
        }
        return directFallbackClient;
    }
    return acceleratedClient;
}

// Export do cliente principal (para backwards compatibility)
export const prisma = acceleratedClient;

// Evita múltiplas instâncias em dev (hot reload)
if (process.env.NODE_ENV !== "production") {
    globalForPrisma.prisma = acceleratedClient;
    globalForPrisma.prismaBase = prismaBase;
}

/**
 * Cache Strategies para Prisma Accelerate
 * Use em queries: cacheStrategy: CACHE_STRATEGIES.PUBLIC_DATA
 * 
 * NOTA: Em modo Direct (sem Accelerate), cacheStrategy é automaticamente removido.
 */
export const CACHE_STRATEGIES = {
    /** Dados públicos raramente mudam - 60s TTL, 30s SWR */
    PUBLIC_DATA: { ttl: 60, swr: 30 },

    /** Sessão do usuário - 15s TTL */
    USER_SESSION: { ttl: 15 },

    /** Listas frequentes - só SWR 10s */
    FREQUENT_LIST: { swr: 10 },

    /** Sem cache */
    NO_CACHE: undefined,
} as const;

/**
 * Middleware para detecção automática de quota
 * Adicione ao seu middleware.ts ou use em API routes
 */
export function handlePrismaError(error: unknown): never {
    if (isAccelerateQuotaError(error)) {
        activateDirectFallback();
        console.error('❌ Prisma Accelerate quota excedida. Fallback ativado para próximas requisições.');
    }
    throw error;
}

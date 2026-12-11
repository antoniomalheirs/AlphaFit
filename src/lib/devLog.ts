// src/lib/devLog.ts
// Wrapper para logs que só aparecem em development

const isDev = process.env.NODE_ENV === 'development';

/**
 * Log que só aparece em development - para debug
 */
export const devLog = (...args: unknown[]) => {
    if (isDev) {
        console.log('[Dev]', ...args);
    }
};

/**
 * Log com prefixo - só em dev
 */
export const devLogPrefix = (prefix: string, ...args: unknown[]) => {
    if (isDev) {
        console.log(`[${prefix}]`, ...args);
    }
};

/**
 * Warning que só aparece em development
 */
export const devWarn = (...args: unknown[]) => {
    if (isDev) {
        console.warn('[Dev]', ...args);
    }
};

/**
 * Warning com prefixo - só em dev
 */
export const devWarnPrefix = (prefix: string, ...args: unknown[]) => {
    if (isDev) {
        console.warn(`[${prefix}]`, ...args);
    }
};

// Exporta também como objeto para facilitar uso
export const devLogger = {
    log: devLog,
    logPrefix: devLogPrefix,
    warn: devWarn,
    warnPrefix: devWarnPrefix,
};

export default devLogger;

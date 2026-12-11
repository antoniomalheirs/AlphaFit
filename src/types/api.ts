// src/types/api.ts
// Tipos compartilhados para respostas de API

/**
 * Tipos de resposta padrão da API.
 * Usado para desembrulhar respostas que podem vir em formato { item: T } ou T diretamente.
 */
export type SingleResponse<T> = { item: T } | T;
export type ListResponse<T> = { items: T[] } | T[];

/**
 * Helper para extrair o item de uma SingleResponse
 */
export function unwrapSingle<T>(response: SingleResponse<T>): T {
    if (response && typeof response === "object" && "item" in response) {
        return (response as { item: T }).item;
    }
    return response as T;
}

/**
 * Helper para extrair os items de uma ListResponse
 */
export function unwrapList<T>(response: ListResponse<T>): T[] {
    if (response && typeof response === "object" && "items" in response && Array.isArray((response as { items: T[] }).items)) {
        return (response as { items: T[] }).items;
    }
    return Array.isArray(response) ? response : [];
}

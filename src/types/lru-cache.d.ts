declare module "lru-cache" {
  export interface LRUCacheOptions {
    max?: number;
    ttl?: number;
    maxSize?: number;
    sizeCalculation?: (value: unknown, key: unknown) => number;
    allowStale?: boolean;
    updateAgeOnGet?: boolean;
  }

  export class LRUCache<K = string, V = unknown> {
    constructor(options?: LRUCacheOptions);
    get(key: K): V | undefined;
    set(key: K, value: V, options?: { ttl?: number; size?: number }): this;
    has(key: K): boolean;
    delete(key: K): boolean;
    clear(): void;
  }
}

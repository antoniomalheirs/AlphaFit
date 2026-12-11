import axios from 'axios';
import NetInfo from '@react-native-community/netinfo';
import { Alert } from 'react-native';
import { API_CACHE_TTL_MS, readScopedCache, writeScopedCache } from './cache';
import { API_BASE_URL, getApiConfigurationError } from './runtimeConfig';
import {
    expireLocalSession,
    getSessionUserId,
    getStoredAuthToken,
} from './sessionStore';

const api = axios.create({
    baseURL: API_BASE_URL || undefined,
    timeout: 10000,
});

type CacheAwareConfig = {
    url?: string;
    params?: unknown;
    method?: string;
    headers?: Record<string, any>;
    _alphafitCacheOwnerId?: string;
    _alphafitHadToken?: boolean;
};

function shouldCacheGet(url: string): boolean {
    const path = url.split('?')[0].toLowerCase();
    return ![
        '/me/sessions',
        '/stripe',
        '/subscription',
        '/billing',
        '/push',
        '/notifications',
        '/mobile/subscription',
        '/mobile/login',
        '/auth',
    ].some(prefix => path === prefix || path.startsWith(`${prefix}/`));
}

function getCacheLogicalKey(config: CacheAwareConfig): string {
    return `api:${config.url || ''}:${JSON.stringify(config.params || {})}`;
}

api.interceptors.request.use(async (config: any) => {
    const configurationError = getApiConfigurationError();
    if (configurationError) return Promise.reject(new Error(configurationError));

    try {
        const token = await getStoredAuthToken();
        if (token) {
            config.headers = config.headers || {};
            config.headers.Authorization = `Bearer ${token}`;
            config._alphafitHadToken = true;
            config._alphafitCacheOwnerId = await getSessionUserId() || undefined;
        }

        const state = await NetInfo.fetch();
        if (state.isConnected === false && config.method?.toLowerCase() !== 'get') {
            return Promise.reject(new Error('OFFLINE_WRITE_BLOCKED'));
        }
    } catch (error) {
        return Promise.reject(error);
    }

    return config;
});

api.interceptors.response.use(
    async response => {
        const config = response.config as CacheAwareConfig;
        const url = config.url || '';
        const ownerId = config._alphafitCacheOwnerId;

        if (
            config.method?.toLowerCase() === 'get' &&
            ownerId &&
            response.data !== undefined &&
            shouldCacheGet(url)
        ) {
            if (await getSessionUserId() === ownerId) {
                await writeScopedCache(
                    ownerId,
                    getCacheLogicalKey(config),
                    response.data,
                    API_CACHE_TTL_MS,
                ).catch(() => undefined);
            }
        }
        return response;
    },
    async error => {
        const config = error.config as CacheAwareConfig | undefined;
        if (!config) return Promise.reject(error);

        if (error.response?.status === 401 && config._alphafitHadToken) {
            await expireLocalSession();
            return Promise.reject(error);
        }

        const isNetworkError =
            !error.response ||
            error.message === 'Network Error' ||
            error.message === 'OFFLINE_WRITE_BLOCKED' ||
            error.code === 'ECONNABORTED';

        if (error.message === 'OFFLINE_WRITE_BLOCKED') {
            Alert.alert('Sem conexão', 'Você precisa estar online para salvar alterações.');
            return Promise.reject(error);
        }

        const url = config.url || '';
        const ownerId = config._alphafitCacheOwnerId;
        if (
            isNetworkError &&
            config.method?.toLowerCase() === 'get' &&
            ownerId &&
            shouldCacheGet(url)
        ) {
            try {
                const currentOwnerId = await getSessionUserId();
                const cached = currentOwnerId === ownerId
                    ? await readScopedCache(ownerId, getCacheLogicalKey(config))
                    : null;
                if (cached !== null && await getSessionUserId() === ownerId) {
                    return {
                        data: cached,
                        status: 200,
                        statusText: 'OK',
                    headers: { 'x-alphafit-cache': 'stale' },
                        config: error.config,
                        request: {},
                    };
                }
            } catch {
                // An unavailable cache must not replace the network error.
            }
        }

        return Promise.reject(error);
    },
);

export default api;

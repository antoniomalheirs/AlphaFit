const API_BASE_URL = (process.env.EXPO_PUBLIC_API_URL || '').trim().replace(/\/+$/, '');
const APP_BASE_URL = (process.env.EXPO_PUBLIC_APP_URL || '').trim().replace(/\/+$/, '');

function validateBaseUrl(value: string, label: string): string | null {
    if (!value) return `${label}_NOT_CONFIGURED`;

    const match = value.match(/^(https?):\/\/([^/?#]+)(\/[^?#]*)?$/i);
    if (!match || match[2].includes('@')) return `${label}_INVALID`;

    const protocol = match[1].toLowerCase();
    if (!__DEV__ && protocol !== 'https') return `${label}_HTTPS_REQUIRED`;

    return null;
}

export function getApiConfigurationError(): string | null {
    const baseUrlError = validateBaseUrl(API_BASE_URL, 'API_URL');
    if (baseUrlError) return baseUrlError;

    const apiPath = API_BASE_URL.match(/^https?:\/\/[^/?#]+(\/[^?#]*)?$/i)?.[1] || '';
    if (!apiPath.replace(/\/+$/, '').toLowerCase().endsWith('/api')) {
        return 'API_URL_MUST_END_IN_API';
    }

    return null;
}

export function getAppUrl(pathname: string): string | null {
    if (validateBaseUrl(APP_BASE_URL, 'APP_URL')) return null;

    const path = pathname.startsWith('/') ? pathname : `/${pathname}`;
    return `${APP_BASE_URL}${path}`;
}

export { API_BASE_URL };

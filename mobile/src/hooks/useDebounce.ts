// mobile/src/hooks/useDebounce.ts
import { useEffect, useState } from 'react';

/**
 * Debounce hook - delays updating a value until after delay ms
 * Useful for search inputs, form validation, etc.
 * 
 * Usage:
 * const debouncedSearch = useDebounce(searchTerm, 300);
 */
export function useDebounce<T>(value: T, delay: number): T {
    const [debouncedValue, setDebouncedValue] = useState<T>(value);

    useEffect(() => {
        const timer = setTimeout(() => {
            setDebouncedValue(value);
        }, delay);

        return () => {
            clearTimeout(timer);
        };
    }, [value, delay]);

    return debouncedValue;
}

export default useDebounce;

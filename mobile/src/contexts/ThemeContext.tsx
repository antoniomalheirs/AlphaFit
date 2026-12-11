import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { useColorScheme, useWindowDimensions } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { themes, darkTheme, lightTheme } from '../lib/theme';

type ThemeType = 'light' | 'dark' | 'system';

interface ThemeContextData {
    theme: typeof darkTheme;
    themeType: ThemeType;
    isDark: boolean;
    setThemeType: (type: ThemeType) => Promise<void>;
    toggleTheme: () => void;
}

const ThemeContext = createContext<ThemeContextData>({} as ThemeContextData);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
    const systemColorScheme = useColorScheme();
    const { width } = useWindowDimensions();
    const [themeType, setThemeTypeState] = useState<ThemeType>('system');

    // Determine active theme based on type + system
    const activeThemeType = themeType === 'system'
        ? (systemColorScheme === 'dark' ? 'dark' : 'light')
        : themeType;

    const baseTheme = activeThemeType === 'dark' ? darkTheme : lightTheme;
    const theme = useMemo(() => {
        const spacingScale = width <= 480 ? 0.8 : width < 760 ? 0.9 : 1;
        const typeScale = width <= 480 ? 0.88 : width < 760 ? 0.95 : 1;
        if (spacingScale === 1 && typeScale === 1) return baseTheme;

        const scaleSpacing = (value: number) => Math.round(value * spacingScale * 2) / 2;
        const scaleType = (value: number, min: number) => Math.max(min, Math.round(value * typeScale));

        return {
            ...baseTheme,
            spacing: {
                s: scaleSpacing(baseTheme.spacing.s),
                m: scaleSpacing(baseTheme.spacing.m),
                l: scaleSpacing(baseTheme.spacing.l),
                xl: scaleSpacing(baseTheme.spacing.xl),
            },
            typography: {
                ...baseTheme.typography,
                h1: { ...baseTheme.typography.h1, fontSize: scaleType(baseTheme.typography.h1.fontSize, 26), lineHeight: scaleType(baseTheme.typography.h1.lineHeight, 30) },
                h2: { ...baseTheme.typography.h2, fontSize: scaleType(baseTheme.typography.h2.fontSize, 20), lineHeight: scaleType(baseTheme.typography.h2.lineHeight, 26) },
                body: { ...baseTheme.typography.body, fontSize: scaleType(baseTheme.typography.body.fontSize, 14), lineHeight: scaleType(baseTheme.typography.body.lineHeight, 20) },
                label: { ...baseTheme.typography.label, fontSize: scaleType(baseTheme.typography.label.fontSize, 12) },
                button: { ...baseTheme.typography.button, fontSize: scaleType(baseTheme.typography.button.fontSize, 14) },
            },
        } as typeof darkTheme;
    }, [baseTheme, width]);
    const isDark = activeThemeType === 'dark';

    useEffect(() => {
        loadThemePreference();
    }, []);

    const loadThemePreference = async () => {
        try {
            const savedTheme = await AsyncStorage.getItem('@theme_preference');
            if (savedTheme && ['light', 'dark', 'system'].includes(savedTheme)) {
                setThemeTypeState(savedTheme as ThemeType);
            }
        } catch (error) {
        }
    };

    const setThemeType = async (type: ThemeType) => {
        setThemeTypeState(type);
        try {
            await AsyncStorage.setItem('@theme_preference', type);
        } catch (error) {
        }
    };

    const toggleTheme = () => {
        const nextTheme = isDark ? 'light' : 'dark';
        setThemeType(nextTheme);
    };

    return (
        <ThemeContext.Provider value={{ theme, themeType, isDark, setThemeType, toggleTheme }}>
            {children}
        </ThemeContext.Provider>
    );
}

export function useTheme() {
    const context = useContext(ThemeContext);
    if (!context) {
        throw new Error('useTheme must be used within a ThemeProvider');
    }
    return context;
}

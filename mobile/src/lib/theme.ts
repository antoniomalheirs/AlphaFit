// Brand Colors (Matches globals.css :root[data-theme="dark"])
const darkColors = {
    background: '#0a0f1a',
    surface: '#141b2d',
    surfaceMuted: '#1e293b',
    border: '#334155',
    primary: '#22c55e', // Green-500
    primaryDark: '#166534',
    primaryForeground: '#ecfdf5',
    foreground: '#f1f5f9',
    muted: '#94a3b8',
    danger: '#f87171',
    warning: '#fbbf24',
    success: '#22c55e',
    neutral900: '#0f172a',
    neutral800: '#1e293b',
    neutral700: '#334155',
};

// Light Colors (New definition)
const lightColors = {
    background: '#ffffff',
    surface: '#f8fafc', // Slate-50
    surfaceMuted: '#e2e8f0', // Slate-200
    border: '#cbd5e1', // Slate-300
    primary: '#22c55e', // Green-500 (Same brand color)
    primaryDark: '#166534',
    primaryForeground: '#ffffff',
    foreground: '#0f172a', // Slate-900
    muted: '#64748b', // Slate-500
    danger: '#ef4444', // Red-500
    warning: '#f59e0b', // Amber-500
    success: '#22c55e',
    neutral900: '#f8fafc', // Inverted for light mode logic if needed, but usually kept static. Let's map to light equivalents.
    neutral800: '#f1f5f9',
    neutral700: '#e2e8f0',
};

const sharedValues = {
    borderRadius: {
        sm: 4,
        md: 8,
        lg: 12,
        xl: 16,
        full: 9999,
    },
    spacing: {
        s: 8,
        m: 16,
        l: 24,
        xl: 32,
    },
    typography: {
        h1: { fontSize: 32, fontWeight: '700', letterSpacing: -1, lineHeight: 40 },
        h2: { fontSize: 24, fontWeight: '600', letterSpacing: -0.5, lineHeight: 32 },
        body: { fontSize: 16, lineHeight: 24 },
        label: { fontSize: 14, fontWeight: '500', color: '#94a3b8' },
        button: { fontSize: 16, fontWeight: '600', letterSpacing: 0.5 },
    }
} as const;

export const darkTheme = {
    colors: darkColors,
    ...sharedValues
};

export const lightTheme = {
    colors: lightColors,
    ...sharedValues
};

export const themes = {
    light: lightTheme,
    dark: darkTheme
};

// export const theme = darkTheme;


// mobile/src/components/PasswordStrengthMeter.tsx
import React, { useMemo } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useTheme } from '../contexts/ThemeContext';

type Props = {
    password: string;
};

type StrengthLevel = 'none' | 'weak' | 'fair' | 'good' | 'strong';

const STRENGTH_CONFIG: Record<StrengthLevel, { label: string; color: string; bars: number }> = {
    none: { label: '', color: '#6b7280', bars: 0 },
    weak: { label: 'Fraca', color: '#ef4444', bars: 1 },
    fair: { label: 'Razoável', color: '#f59e0b', bars: 2 },
    good: { label: 'Boa', color: '#22c55e', bars: 3 },
    strong: { label: 'Forte', color: '#10b981', bars: 4 },
};

function calculateStrength(password: string): StrengthLevel {
    if (!password) return 'none';

    let score = 0;

    // Length checks
    if (password.length >= 8) score++;
    if (password.length >= 12) score++;

    // Character type checks
    if (/[a-z]/.test(password)) score++;
    if (/[A-Z]/.test(password)) score++;
    if (/[0-9]/.test(password)) score++;
    if (/[^a-zA-Z0-9]/.test(password)) score++;

    if (score <= 2) return 'weak';
    if (score <= 3) return 'fair';
    if (score <= 5) return 'good';
    return 'strong';
}

/**
 * Password strength meter with visual bars
 * Shows strength level and requirements feedback
 */
export default function PasswordStrengthMeter({ password }: Props) {
    const { theme } = useTheme();
    const styles = getStyles(theme);

    const strength = useMemo(() => calculateStrength(password), [password]);
    const config = STRENGTH_CONFIG[strength];

    const requirements = useMemo(() => [
        { met: password.length >= 8, label: 'Mínimo 8 caracteres' },
        { met: /[a-z]/.test(password), label: 'Letra minúscula' },
        { met: /[A-Z]/.test(password), label: 'Letra maiúscula' },
        { met: /[0-9]/.test(password), label: 'Número' },
        { met: /[^a-zA-Z0-9]/.test(password), label: 'Caractere especial' },
    ], [password]);

    if (!password) return null;

    return (
        <View style={styles.container}>
            {/* Strength Bars */}
            <View style={styles.barsRow}>
                {[1, 2, 3, 4].map(i => (
                    <View
                        key={i}
                        style={[
                            styles.bar,
                            { backgroundColor: i <= config.bars ? config.color : theme.colors.border },
                        ]}
                    />
                ))}
                <Text style={[styles.label, { color: config.color }]}>{config.label}</Text>
            </View>

            {/* Requirements Checklist */}
            <View style={styles.requirements}>
                {requirements.map((req, i) => (
                    <View key={i} style={styles.requirementRow}>
                        <Feather
                            name={req.met ? 'check-circle' : 'circle'}
                            size={12}
                            color={req.met ? '#22c55e' : theme.colors.muted}
                        />
                        <Text style={[
                            styles.requirementText,
                            { color: req.met ? '#22c55e' : theme.colors.muted }
                        ]}>
                            {req.label}
                        </Text>
                    </View>
                ))}
            </View>
        </View>
    );
}

const getStyles = (theme: any) => StyleSheet.create({
    container: {
        marginTop: 8,
    },
    barsRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
    },
    bar: {
        flex: 1,
        height: 4,
        borderRadius: 2,
    },
    label: {
        fontSize: 11,
        fontWeight: '600',
        marginLeft: 8,
        width: 60,
    },
    requirements: {
        marginTop: 12,
        gap: 6,
    },
    requirementRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
    },
    requirementText: {
        fontSize: 11,
    },
});

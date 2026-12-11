// mobile/src/components/exercise-types/ExerciseTypeSelector.tsx
import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { useTheme } from '../../contexts/ThemeContext';
import {
    type ExerciseType,
    EXERCISE_TYPES,
    EXERCISE_TYPE_LABELS,
    EXERCISE_TYPE_EMOJI,
    EXERCISE_TYPE_COLORS,
} from '../../lib/exerciseTypes';

type Props = {
    value: ExerciseType;
    onChange: (type: ExerciseType) => void;
    disabled?: boolean;
};

export default function ExerciseTypeSelector({ value, onChange, disabled }: Props) {
    const { theme } = useTheme();
    const styles = getStyles(theme);

    return (
        <View style={styles.container}>
            <Text style={styles.label}>Tipo de Exercício</Text>
            <View style={styles.buttonsContainer}>
                {EXERCISE_TYPES.map((type) => {
                    const isActive = value === type;
                    const label = EXERCISE_TYPE_LABELS[type];
                    const emoji = EXERCISE_TYPE_EMOJI[type];
                    const color = EXERCISE_TYPE_COLORS[type];

                    return (
                        <TouchableOpacity
                            key={type}
                            disabled={disabled}
                            onPress={() => onChange(type)}
                            style={[
                                styles.button,
                                isActive && { backgroundColor: color + '20', borderColor: color },
                                disabled && styles.buttonDisabled,
                            ]}
                            activeOpacity={0.7}
                        >
                            <Text style={styles.emoji}>{emoji}</Text>
                            <Text style={[
                                styles.buttonText,
                                isActive && { color: color, fontWeight: '700' }
                            ]}>
                                {label}
                            </Text>
                        </TouchableOpacity>
                    );
                })}
            </View>
        </View>
    );
}

const getStyles = (theme: any) => StyleSheet.create({
    container: {
        gap: 6,
    },
    label: {
        fontSize: 11,
        color: theme.colors.muted,
        fontWeight: '500',
    },
    buttonsContainer: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 8,
    },
    button: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        paddingHorizontal: 12,
        paddingVertical: 10,
        borderRadius: 10,
        borderWidth: 1,
        borderColor: theme.colors.border,
        backgroundColor: theme.colors.surface,
    },
    buttonDisabled: {
        opacity: 0.5,
    },
    emoji: {
        fontSize: 14,
    },
    buttonText: {
        fontSize: 12,
        fontWeight: '500',
        color: theme.colors.muted,
    },
});

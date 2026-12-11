// mobile/src/components/exercise-types/PyramidConfigForm.tsx
import React, { useState, useEffect } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useTheme } from '../../contexts/ThemeContext';
import {
    type PyramidConfig,
    createDefaultPyramidConfig,
} from '../../lib/exerciseTypes';

type Props = {
    config: PyramidConfig | null;
    onChange: (config: PyramidConfig) => void;
};

const DIRECTION_OPTIONS = [
    { value: "ascending" as const, label: "Crescente 📈", desc: "Peso sobe até o pico" },
    { value: "descending" as const, label: "Decrescente 📉", desc: "Peso desce progressivamente" },
    { value: "full" as const, label: "Completa 🔺", desc: "Sobe e depois desce" },
];

/**
 * Normaliza o config recebido para garantir que seja válido
 */
function normalizePyramidConfig(config: unknown): PyramidConfig {
    const defaultConfig = createDefaultPyramidConfig();

    if (!config) return defaultConfig;

    let parsed = config;
    if (typeof config === "string") {
        try {
            parsed = JSON.parse(config);
        } catch {
            return defaultConfig;
        }
    }

    if (typeof parsed !== "object" || parsed === null) return defaultConfig;

    const obj = parsed as Record<string, unknown>;

    const direction = obj.direction;
    const validDirection = (direction === "ascending" || direction === "descending" || direction === "full")
        ? direction
        : "full";

    let sets = defaultConfig.sets;
    if (Array.isArray(obj.sets) && obj.sets.length > 0) {
        const validSets = obj.sets
            .filter((s): s is { weight?: unknown; reps?: unknown } =>
                typeof s === "object" && s !== null
            )
            .map((s) => ({
                weight: typeof s.weight === "number" ? s.weight : 50,
                reps: typeof s.reps === "number" ? s.reps : 10,
            }));

        if (validSets.length > 0) {
            sets = validSets;
        }
    }

    return { direction: validDirection, sets };
}

export default function PyramidConfigForm({ config, onChange }: Props) {
    const { theme } = useTheme();
    const styles = getStyles(theme);

    const [localConfig, setLocalConfig] = useState<PyramidConfig>(() =>
        normalizePyramidConfig(config)
    );

    useEffect(() => {
        const normalized = normalizePyramidConfig(config);
        setLocalConfig(normalized);
    }, [config]);

    const updateConfig = <K extends keyof PyramidConfig>(
        key: K,
        value: PyramidConfig[K]
    ) => {
        const updated = { ...localConfig, [key]: value };
        setLocalConfig(updated);
        onChange(updated);
    };

    const updateSet = (index: number, field: "weight" | "reps", value: number) => {
        const currentSets = localConfig.sets ?? [];
        const newSets = [...currentSets];
        newSets[index] = { ...newSets[index], [field]: value };
        updateConfig("sets", newSets);
    };

    const addSet = () => {
        const currentSets = localConfig.sets ?? [];
        const lastSet = currentSets[currentSets.length - 1];
        const newSets = [
            ...currentSets,
            { weight: lastSet?.weight ?? 50, reps: lastSet?.reps ?? 10 },
        ];
        updateConfig("sets", newSets);
    };

    const removeSet = (index: number) => {
        const currentSets = localConfig.sets ?? [];
        if (currentSets.length <= 2) return;
        const newSets = currentSets.filter((_, i) => i !== index);
        updateConfig("sets", newSets);
    };

    const allSets = localConfig.sets ?? [];
    const maxWeight = allSets.length > 0 ? Math.max(...allSets.map((s) => s.weight)) : 50;

    return (
        <View style={styles.container}>
            <View style={styles.header}>
                <Text style={styles.headerEmoji}>🔺</Text>
                <Text style={styles.headerTitle}>Configuração da Pirâmide</Text>
            </View>

            {/* Tipo de pirâmide */}
            <View style={styles.section}>
                <Text style={styles.label}>Tipo de Pirâmide</Text>
                <View style={styles.directionContainer}>
                    {DIRECTION_OPTIONS.map((opt) => (
                        <TouchableOpacity
                            key={opt.value}
                            onPress={() => updateConfig("direction", opt.value)}
                            style={[
                                styles.directionButton,
                                localConfig.direction === opt.value && styles.directionButtonActive,
                            ]}
                        >
                            <Text style={[
                                styles.directionLabel,
                                localConfig.direction === opt.value && styles.directionLabelActive,
                            ]}>
                                {opt.label}
                            </Text>
                            <Text style={styles.directionDesc}>{opt.desc}</Text>
                        </TouchableOpacity>
                    ))}
                </View>
            </View>

            {/* Configuração de cada série */}
            <View style={styles.section}>
                <View style={styles.sectionHeader}>
                    <Text style={styles.label}>Séries ({allSets.length})</Text>
                    <TouchableOpacity onPress={addSet} style={styles.addButton}>
                        <Feather name="plus" size={12} color={theme.colors.primary} />
                        <Text style={styles.addButtonText}>Adicionar</Text>
                    </TouchableOpacity>
                </View>

                {allSets.map((set, index) => (
                    <View key={index} style={styles.setRow}>
                        <View style={styles.setNumber}>
                            <Text style={styles.setNumberText}>{index + 1}</Text>
                        </View>

                        <View style={styles.inputGroup}>
                            <TextInput
                                style={styles.setInput}
                                keyboardType="numeric"
                                value={String(set.weight)}
                                onChangeText={(text) =>
                                    updateSet(index, "weight", Number(text) || 0)
                                }
                            />
                            <Text style={styles.unit}>kg</Text>
                        </View>

                        <View style={styles.inputGroup}>
                            <TextInput
                                style={styles.setInput}
                                keyboardType="numeric"
                                value={String(set.reps)}
                                onChangeText={(text) =>
                                    updateSet(index, "reps", Number(text) || 1)
                                }
                            />
                            <Text style={styles.unit}>reps</Text>
                        </View>

                        {allSets.length > 2 && (
                            <TouchableOpacity onPress={() => removeSet(index)} accessibilityRole="button" accessibilityLabel="Remover série">
                                <Feather name="x" size={16} color={theme.colors.danger} />
                            </TouchableOpacity>
                        )}
                    </View>
                ))}
            </View>

            {/* Visualização da pirâmide */}
            <View style={styles.previewBox}>
                <Text style={styles.previewLabel}>Visualização:</Text>
                <View style={styles.pyramidViz}>
                    {allSets.map((set, i) => {
                        const height = maxWeight > 0 ? (set.weight / maxWeight) * 60 : 30;
                        return (
                            <View key={i} style={styles.pyramidBar}>
                                <View
                                    style={[
                                        styles.pyramidFill,
                                        { height: Math.max(height, 8) }
                                    ]}
                                />
                                <Text style={styles.pyramidLabel}>{set.weight}kg</Text>
                            </View>
                        );
                    })}
                </View>
            </View>
        </View>
    );
}

const getStyles = (theme: any) => StyleSheet.create({
    container: {
        backgroundColor: theme.colors.surfaceMuted + '30',
        borderRadius: 16,
        borderWidth: 1,
        borderColor: theme.colors.border,
        padding: 16,
        gap: 16,
    },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
    },
    headerEmoji: {
        fontSize: 18,
    },
    headerTitle: {
        fontSize: 14,
        fontWeight: '700',
        color: theme.colors.foreground,
    },
    section: {
        gap: 8,
    },
    sectionHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
    },
    label: {
        fontSize: 11,
        color: theme.colors.muted,
        fontWeight: '500',
    },
    directionContainer: {
        gap: 8,
    },
    directionButton: {
        paddingHorizontal: 12,
        paddingVertical: 10,
        borderRadius: 10,
        borderWidth: 1,
        borderColor: theme.colors.border,
        backgroundColor: theme.colors.surface,
    },
    directionButtonActive: {
        backgroundColor: '#3b82f620',
        borderColor: '#3b82f6',
    },
    directionLabel: {
        fontSize: 12,
        fontWeight: '500',
        color: theme.colors.muted,
    },
    directionLabelActive: {
        color: '#3b82f6',
        fontWeight: '700',
    },
    directionDesc: {
        fontSize: 10,
        color: theme.colors.muted,
        opacity: 0.7,
        marginTop: 2,
    },
    addButton: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
        backgroundColor: theme.colors.primary + '20',
        paddingHorizontal: 10,
        paddingVertical: 4,
        borderRadius: 6,
    },
    addButtonText: {
        fontSize: 10,
        fontWeight: '600',
        color: theme.colors.primary,
    },
    setRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        backgroundColor: theme.colors.surface,
        borderRadius: 10,
        borderWidth: 1,
        borderColor: theme.colors.border,
        padding: 10,
    },
    setNumber: {
        width: 24,
        height: 24,
        borderRadius: 12,
        backgroundColor: theme.colors.primary + '20',
        alignItems: 'center',
        justifyContent: 'center',
    },
    setNumberText: {
        fontSize: 10,
        fontWeight: '700',
        color: theme.colors.primary,
    },
    inputGroup: {
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
    },
    setInput: {
        flex: 1,
        backgroundColor: theme.colors.surfaceMuted,
        borderWidth: 1,
        borderColor: theme.colors.border,
        borderRadius: 6,
        paddingHorizontal: 8,
        paddingVertical: 4,
        fontSize: 12,
        color: theme.colors.foreground,
        textAlign: 'center',
    },
    unit: {
        fontSize: 10,
        color: theme.colors.muted,
    },
    previewBox: {
        backgroundColor: '#3b82f615',
        borderRadius: 10,
        borderWidth: 1,
        borderColor: '#3b82f630',
        padding: 12,
    },
    previewLabel: {
        fontSize: 11,
        color: theme.colors.muted,
        marginBottom: 8,
    },
    pyramidViz: {
        flexDirection: 'row',
        alignItems: 'flex-end',
        justifyContent: 'center',
        gap: 4,
    },
    pyramidBar: {
        alignItems: 'center',
    },
    pyramidFill: {
        width: 28,
        backgroundColor: '#3b82f6' + '80',
        borderTopLeftRadius: 4,
        borderTopRightRadius: 4,
    },
    pyramidLabel: {
        fontSize: 9,
        color: theme.colors.muted,
        marginTop: 4,
    },
});

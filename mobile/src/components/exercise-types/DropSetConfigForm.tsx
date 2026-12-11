// mobile/src/components/exercise-types/DropSetConfigForm.tsx
import React, { useState, useEffect } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, ScrollView } from 'react-native';
import { useTheme } from '../../contexts/ThemeContext';
import {
    type DropSetConfig,
    createDefaultDropSetConfig,
    calculateDropSetWeights,
} from '../../lib/exerciseTypes';

type Props = {
    config: DropSetConfig | null;
    onChange: (config: DropSetConfig) => void;
    baseWeight?: number;
};

/**
 * Normaliza o config recebido para garantir que seja válido
 */
function normalizeDropSetConfig(config: unknown): DropSetConfig {
    const defaultConfig = createDefaultDropSetConfig();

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

    const totalDrops = typeof obj.totalDrops === "number" ? obj.totalDrops : defaultConfig.totalDrops;
    const weightMode = (obj.weightMode === "percentage" || obj.weightMode === "fixed")
        ? obj.weightMode
        : defaultConfig.weightMode;
    const restBetweenDrops = typeof obj.restBetweenDrops === "number" ? obj.restBetweenDrops : defaultConfig.restBetweenDrops;
    const baseWeight = typeof obj.baseWeight === "number" ? obj.baseWeight : undefined;

    let drops = defaultConfig.drops;
    if (Array.isArray(obj.drops) && obj.drops.length > 0) {
        const validDrops = obj.drops
            .filter((d): d is { reduction?: unknown; reps?: unknown } =>
                typeof d === "object" && d !== null
            )
            .map((d) => ({
                reduction: typeof d.reduction === "number" ? d.reduction : 0,
                reps: typeof d.reps === "number" ? d.reps : 10,
            }));

        if (validDrops.length > 0) {
            drops = validDrops;
        }
    }

    return { totalDrops, weightMode, restBetweenDrops, baseWeight, drops };
}

export default function DropSetConfigForm({ config, onChange, baseWeight }: Props) {
    const { theme } = useTheme();
    const styles = getStyles(theme);

    const [localConfig, setLocalConfig] = useState<DropSetConfig>(() =>
        normalizeDropSetConfig(config)
    );

    useEffect(() => {
        const normalized = normalizeDropSetConfig(config);
        setLocalConfig(normalized);
    }, [config]);

    const updateConfig = <K extends keyof DropSetConfig>(
        key: K,
        value: DropSetConfig[K]
    ) => {
        const updated = { ...localConfig, [key]: value };
        setLocalConfig(updated);
        onChange(updated);
    };

    const updateDrop = (index: number, field: "reduction" | "reps", value: number) => {
        const newDrops = [...localConfig.drops];
        newDrops[index] = { ...newDrops[index], [field]: value };
        updateConfig("drops", newDrops);
    };

    const handleTotalDropsChange = (total: number) => {
        const currentDrops = localConfig.drops;
        let newDrops = [...currentDrops];

        if (total > currentDrops.length) {
            for (let i = currentDrops.length; i < total; i++) {
                const prevReduction = i > 0 ? currentDrops[i - 1]?.reduction ?? 0 : 0;
                newDrops.push({
                    reduction: Math.min(100, prevReduction + 20),
                    reps: 10 + (i * 2),
                });
            }
        } else if (total < currentDrops.length) {
            newDrops = newDrops.slice(0, total);
        }

        const updated = { ...localConfig, totalDrops: total, drops: newDrops };
        setLocalConfig(updated);
        onChange(updated);
    };

    const effectiveBaseWeight = localConfig.baseWeight ?? baseWeight;
    const calculatedWeights = effectiveBaseWeight && effectiveBaseWeight > 0
        ? calculateDropSetWeights(effectiveBaseWeight, localConfig)
        : null;

    return (
        <View style={styles.container}>
            <View style={styles.header}>
                <Text style={styles.headerEmoji}>🔻</Text>
                <Text style={styles.headerTitle}>Configuração do Drop-Set</Text>
            </View>

            {/* Número de quedas */}
            <View style={styles.section}>
                <Text style={styles.label}>Número de Quedas</Text>
                <View style={styles.buttonRow}>
                    {[2, 3, 4, 5].map((num) => (
                        <TouchableOpacity
                            key={num}
                            onPress={() => handleTotalDropsChange(num)}
                            style={[
                                styles.numButton,
                                localConfig.totalDrops === num && styles.numButtonActive,
                            ]}
                        >
                            <Text style={[
                                styles.numButtonText,
                                localConfig.totalDrops === num && styles.numButtonTextActive,
                            ]}>
                                {num}
                            </Text>
                        </TouchableOpacity>
                    ))}
                </View>
            </View>

            {/* Modo de peso */}
            <View style={styles.section}>
                <Text style={styles.label}>Tipo de Redução</Text>
                <View style={styles.buttonRow}>
                    <TouchableOpacity
                        onPress={() => updateConfig("weightMode", "percentage")}
                        style={[
                            styles.modeButton,
                            localConfig.weightMode === "percentage" && styles.modeButtonActive,
                        ]}
                    >
                        <Text style={[
                            styles.modeButtonText,
                            localConfig.weightMode === "percentage" && styles.modeButtonTextActive,
                        ]}>
                            Porcentagem (%)
                        </Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                        onPress={() => updateConfig("weightMode", "fixed")}
                        style={[
                            styles.modeButton,
                            localConfig.weightMode === "fixed" && styles.modeButtonActive,
                        ]}
                    >
                        <Text style={[
                            styles.modeButtonText,
                            localConfig.weightMode === "fixed" && styles.modeButtonTextActive,
                        ]}>
                            Peso Fixo (kg)
                        </Text>
                    </TouchableOpacity>
                </View>
            </View>

            {/* Peso Base - apenas no modo porcentagem */}
            {localConfig.weightMode === "percentage" && (
                <View style={styles.section}>
                    <Text style={styles.label}>Peso Base (kg)</Text>
                    <View style={styles.inputRow}>
                        <TextInput
                            style={styles.smallInput}
                            keyboardType="numeric"
                            value={String(localConfig.baseWeight ?? baseWeight ?? '')}
                            onChangeText={(text) =>
                                updateConfig("baseWeight", Number(text) || 0)
                            }
                            placeholder="ex: 40"
                            placeholderTextColor={theme.colors.muted}
                        />
                        <Text style={styles.hint}>kg (peso inicial para calcular as quedas)</Text>
                    </View>
                </View>
            )}

            {/* Configuração de cada queda */}
            <View style={styles.section}>
                <Text style={styles.label}>Quedas</Text>
                {localConfig.drops.map((drop, index) => (
                    <View key={index} style={styles.dropRow}>
                        <View style={styles.dropNumber}>
                            <Text style={styles.dropNumberText}>{index + 1}</Text>
                        </View>

                        {index === 0 ? (
                            <Text style={styles.baseLabel}>Base</Text>
                        ) : (
                            <View style={styles.dropInputGroup}>
                                <Text style={styles.minusSign}>
                                    {localConfig.weightMode === "percentage" ? "-" : ""}
                                </Text>
                                <TextInput
                                    style={styles.dropInput}
                                    keyboardType="numeric"
                                    value={String(drop.reduction)}
                                    onChangeText={(text) =>
                                        updateDrop(index, "reduction", Number(text) || 0)
                                    }
                                />
                                <Text style={styles.unit}>
                                    {localConfig.weightMode === "percentage" ? "%" : "kg"}
                                </Text>
                            </View>
                        )}

                        <View style={styles.repsGroup}>
                            <TextInput
                                style={styles.repsInput}
                                keyboardType="numeric"
                                value={String(drop.reps)}
                                onChangeText={(text) =>
                                    updateDrop(index, "reps", Number(text) || 1)
                                }
                            />
                            <Text style={styles.unit}>reps</Text>
                        </View>

                        {calculatedWeights && (
                            <Text style={styles.calculatedWeight}>
                                {calculatedWeights[index]}kg
                            </Text>
                        )}
                    </View>
                ))}
            </View>

            {/* Descanso entre quedas */}
            <View style={styles.section}>
                <Text style={styles.label}>Descanso entre quedas (segundos)</Text>
                <View style={styles.inputRow}>
                    <TextInput
                        style={styles.smallInput}
                        keyboardType="numeric"
                        value={String(localConfig.restBetweenDrops)}
                        onChangeText={(text) =>
                            updateConfig("restBetweenDrops", Number(text) || 0)
                        }
                    />
                    <Text style={styles.hint}>Geralmente 0-10 segundos</Text>
                </View>
            </View>

            {/* Preview */}
            {calculatedWeights && (
                <View style={styles.previewBox}>
                    <Text style={styles.previewLabel}>Preview:</Text>
                    <Text style={styles.previewText}>
                        {calculatedWeights.join("kg → ")}kg
                    </Text>
                </View>
            )}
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
    label: {
        fontSize: 11,
        color: theme.colors.muted,
        fontWeight: '500',
    },
    buttonRow: {
        flexDirection: 'row',
        gap: 8,
    },
    numButton: {
        paddingHorizontal: 16,
        paddingVertical: 8,
        borderRadius: 10,
        borderWidth: 1,
        borderColor: theme.colors.border,
        backgroundColor: theme.colors.surface,
    },
    numButtonActive: {
        backgroundColor: theme.colors.primary,
        borderColor: theme.colors.primary,
    },
    numButtonText: {
        fontSize: 12,
        fontWeight: '500',
        color: theme.colors.muted,
    },
    numButtonTextActive: {
        color: theme.colors.primaryForeground,
    },
    modeButton: {
        flex: 1,
        paddingVertical: 10,
        borderRadius: 10,
        borderWidth: 1,
        borderColor: theme.colors.border,
        backgroundColor: theme.colors.surface,
        alignItems: 'center',
    },
    modeButtonActive: {
        backgroundColor: '#8b5cf620',
        borderColor: '#8b5cf6',
    },
    modeButtonText: {
        fontSize: 12,
        fontWeight: '500',
        color: theme.colors.muted,
    },
    modeButtonTextActive: {
        color: '#8b5cf6',
        fontWeight: '700',
    },
    inputRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
    },
    smallInput: {
        width: 80,
        backgroundColor: theme.colors.surfaceMuted,
        borderWidth: 1,
        borderColor: theme.colors.border,
        borderRadius: 8,
        paddingHorizontal: 12,
        paddingVertical: 8,
        fontSize: 14,
        color: theme.colors.foreground,
    },
    hint: {
        fontSize: 10,
        color: theme.colors.muted,
        flex: 1,
    },
    dropRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        backgroundColor: theme.colors.surface,
        borderRadius: 10,
        borderWidth: 1,
        borderColor: theme.colors.border,
        padding: 10,
    },
    dropNumber: {
        width: 24,
        height: 24,
        borderRadius: 12,
        backgroundColor: theme.colors.primary + '20',
        alignItems: 'center',
        justifyContent: 'center',
    },
    dropNumberText: {
        fontSize: 10,
        fontWeight: '700',
        color: theme.colors.primary,
    },
    baseLabel: {
        flex: 1,
        fontSize: 12,
        color: theme.colors.muted,
    },
    dropInputGroup: {
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
    },
    minusSign: {
        fontSize: 10,
        color: theme.colors.muted,
    },
    dropInput: {
        width: 50,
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
    repsGroup: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
    },
    repsInput: {
        width: 40,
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
    calculatedWeight: {
        fontSize: 12,
        fontWeight: '600',
        color: theme.colors.primary,
        minWidth: 50,
        textAlign: 'right',
    },
    previewBox: {
        backgroundColor: theme.colors.primary + '15',
        borderRadius: 10,
        borderWidth: 1,
        borderColor: theme.colors.primary + '30',
        padding: 12,
    },
    previewLabel: {
        fontSize: 11,
        color: theme.colors.muted,
        marginBottom: 4,
    },
    previewText: {
        fontSize: 14,
        fontWeight: '600',
        color: theme.colors.foreground,
    },
});

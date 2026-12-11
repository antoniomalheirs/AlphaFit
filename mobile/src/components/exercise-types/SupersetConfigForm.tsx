// mobile/src/components/exercise-types/SupersetConfigForm.tsx
import React, { useState, useEffect } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, ScrollView } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useTheme } from '../../contexts/ThemeContext';
import {
    type SupersetConfig,
    createDefaultSupersetConfig,
} from '../../lib/exerciseTypes';

export type ExerciseTemplate = {
    id: number;
    name: string;
    exerciseType?: string | null;
};

type Props = {
    config: SupersetConfig | null;
    onChange: (config: SupersetConfig) => void;
    templates?: ExerciseTemplate[];       // Lista de templates disponíveis
    exerciseAName?: string;               // Nome do exercício A (principal)
};

/**
 * Normaliza o config recebido para garantir que seja válido
 */
function normalizeSupersetConfig(config: unknown): SupersetConfig {
    const defaultConfig = createDefaultSupersetConfig();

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

    // Verificar se tem campos de SupersetConfig (não PyramidConfig)
    if ("direction" in obj && Array.isArray(obj.sets)) {
        return defaultConfig;
    }

    return {
        pairedExerciseId: typeof obj.pairedExerciseId === "number" ? obj.pairedExerciseId : null,
        pairedExerciseName: typeof obj.pairedExerciseName === "string" ? obj.pairedExerciseName : "",
        sets: typeof obj.sets === "number" ? obj.sets : 3,
        repsMin: typeof obj.repsMin === "number" ? obj.repsMin : 10,
        repsMax: typeof obj.repsMax === "number" ? obj.repsMax : 12,
        restBetweenSupersets: typeof obj.restBetweenSupersets === "number" ? obj.restBetweenSupersets : 60,
    };
}

export default function SupersetConfigForm({ config, onChange, templates = [], exerciseAName }: Props) {
    const { theme } = useTheme();
    const styles = getStyles(theme);

    const [localConfig, setLocalConfig] = useState<SupersetConfig>(
        () => normalizeSupersetConfig(config)
    );
    const [showTemplates, setShowTemplates] = useState(false);

    useEffect(() => {
        const normalized = normalizeSupersetConfig(config);
        setLocalConfig(normalized);
    }, [config]);

    const updateConfig = <K extends keyof SupersetConfig>(
        key: K,
        value: SupersetConfig[K]
    ) => {
        const updated = { ...localConfig, [key]: value };
        setLocalConfig(updated);
        onChange(updated);
    };

    // Filtrar templates para supersets
    const availableTemplates = templates.filter(
        (t) => !t.exerciseType || t.exerciseType === "NORMAL" || t.exerciseType === "SUPERSET"
    );

    const handleTemplateSelect = (template: ExerciseTemplate) => {
        const updated = {
            ...localConfig,
            pairedExerciseId: template.id,
            pairedExerciseName: template.name,
        };
        setLocalConfig(updated);
        onChange(updated);
        setShowTemplates(false);
    };

    return (
        <View style={styles.container}>
            <View style={styles.header}>
                <Text style={styles.headerEmoji}>⚡</Text>
                <Text style={styles.headerTitle}>Configuração do Superset</Text>
            </View>

            {/* Dica */}
            <View style={styles.tipBox}>
                <Text style={styles.tipText}>
                    <Text style={styles.tipBold}>Dica:</Text> Um superset combina dois exercícios executados consecutivamente sem descanso entre eles.
                </Text>
            </View>

            {/* Seleção do 2º exercício */}
            <View style={styles.section}>
                <Text style={styles.label}>
                    2º Exercício (B) {availableTemplates.length > 0 && `(${availableTemplates.length} disponíveis)`}
                </Text>

                {availableTemplates.length > 0 && (
                    <TouchableOpacity
                        onPress={() => setShowTemplates(!showTemplates)}
                        style={styles.templateSelector}
                    >
                        <Text style={styles.templateSelectorText}>
                            {localConfig.pairedExerciseId
                                ? templates.find(t => t.id === localConfig.pairedExerciseId)?.name || 'Selecionar da biblioteca...'
                                : 'Selecionar da biblioteca...'
                            }
                        </Text>
                        <Feather
                            name={showTemplates ? "chevron-up" : "chevron-down"}
                            size={16}
                            color={theme.colors.muted}
                        />
                    </TouchableOpacity>
                )}

                {showTemplates && availableTemplates.length > 0 && (
                    <ScrollView style={styles.templateList} nestedScrollEnabled>
                        {availableTemplates.map((tpl) => (
                            <TouchableOpacity
                                key={tpl.id}
                                onPress={() => handleTemplateSelect(tpl)}
                                style={[
                                    styles.templateItem,
                                    tpl.id === localConfig.pairedExerciseId && styles.templateItemActive,
                                ]}
                            >
                                <Text style={styles.templateItemText}>{tpl.name}</Text>
                                {tpl.id === localConfig.pairedExerciseId && (
                                    <Feather name="check" size={14} color={theme.colors.primary} />
                                )}
                            </TouchableOpacity>
                        ))}
                    </ScrollView>
                )}

                {/* Fallback para digitar manualmente */}
                <TextInput
                    style={styles.manualInput}
                    value={localConfig.pairedExerciseName}
                    onChangeText={(text) => updateConfig("pairedExerciseName", text)}
                    placeholder="Ou digite o nome do exercício B"
                    placeholderTextColor={theme.colors.muted + '80'}
                />
            </View>

            {/* Séries e Reps */}
            <View style={styles.gridRow}>
                <View style={styles.gridItem}>
                    <Text style={styles.label}>Séries</Text>
                    <TextInput
                        style={styles.gridInput}
                        keyboardType="numeric"
                        value={String(localConfig.sets)}
                        onChangeText={(text) => updateConfig("sets", Number(text) || 3)}
                    />
                </View>
                <View style={styles.gridItem}>
                    <Text style={styles.label}>Reps mín</Text>
                    <TextInput
                        style={styles.gridInput}
                        keyboardType="numeric"
                        value={String(localConfig.repsMin)}
                        onChangeText={(text) => updateConfig("repsMin", Number(text) || 8)}
                    />
                </View>
                <View style={styles.gridItem}>
                    <Text style={styles.label}>Reps máx</Text>
                    <TextInput
                        style={styles.gridInput}
                        keyboardType="numeric"
                        value={String(localConfig.repsMax)}
                        onChangeText={(text) => updateConfig("repsMax", Number(text) || 12)}
                    />
                </View>
            </View>

            {/* Descanso entre supersets */}
            <View style={styles.section}>
                <Text style={styles.label}>Descanso entre supersets (segundos)</Text>
                <View style={styles.inputRow}>
                    <TextInput
                        style={styles.smallInput}
                        keyboardType="numeric"
                        value={String(localConfig.restBetweenSupersets)}
                        onChangeText={(text) =>
                            updateConfig("restBetweenSupersets", Number(text) || 0)
                        }
                    />
                    <Text style={styles.hint}>Descanso após completar A + B</Text>
                </View>
            </View>

            {/* Preview visual */}
            <View style={styles.previewBox}>
                <Text style={styles.previewLabel}>
                    Fluxo: {localConfig.sets}x ({localConfig.repsMin}-{localConfig.repsMax} reps cada)
                </Text>
                <View style={styles.flowRow}>
                    <View style={styles.exerciseBadge}>
                        <Text style={styles.exerciseLetter}>A</Text>
                        <Text style={styles.exerciseName} numberOfLines={1}>
                            {exerciseAName || "Exercício 1"}
                        </Text>
                    </View>
                    <Text style={styles.arrow}>→</Text>
                    <View style={styles.exerciseBadge}>
                        <Text style={styles.exerciseLetter}>B</Text>
                        <Text style={styles.exerciseName} numberOfLines={1}>
                            {localConfig.pairedExerciseName || "Exercício 2"}
                        </Text>
                    </View>
                    <Text style={styles.arrow}>→</Text>
                    <View style={styles.restBadge}>
                        <Text style={styles.restText}>⏱️ {localConfig.restBetweenSupersets}s</Text>
                    </View>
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
    tipBox: {
        backgroundColor: '#f9731620',
        borderRadius: 10,
        borderWidth: 1,
        borderColor: '#f9731630',
        padding: 12,
    },
    tipText: {
        fontSize: 11,
        color: theme.colors.muted,
        lineHeight: 16,
    },
    tipBold: {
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
    templateSelector: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        backgroundColor: theme.colors.surfaceMuted,
        borderWidth: 1,
        borderColor: theme.colors.border,
        borderRadius: 10,
        paddingHorizontal: 12,
        paddingVertical: 10,
    },
    templateSelectorText: {
        fontSize: 12,
        color: theme.colors.foreground,
    },
    templateList: {
        maxHeight: 150,
        backgroundColor: theme.colors.surface,
        borderWidth: 1,
        borderColor: theme.colors.border,
        borderRadius: 10,
    },
    templateItem: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: 12,
        paddingVertical: 10,
        borderBottomWidth: 1,
        borderBottomColor: theme.colors.border,
    },
    templateItemActive: {
        backgroundColor: theme.colors.primary + '15',
    },
    templateItemText: {
        fontSize: 12,
        color: theme.colors.foreground,
    },
    manualInput: {
        backgroundColor: theme.colors.surfaceMuted,
        borderWidth: 1,
        borderColor: theme.colors.border,
        borderRadius: 8,
        paddingHorizontal: 12,
        paddingVertical: 8,
        fontSize: 12,
        color: theme.colors.foreground,
    },
    gridRow: {
        flexDirection: 'row',
        gap: 12,
    },
    gridItem: {
        flex: 1,
        gap: 6,
    },
    gridInput: {
        backgroundColor: theme.colors.surfaceMuted,
        borderWidth: 1,
        borderColor: theme.colors.border,
        borderRadius: 8,
        paddingHorizontal: 12,
        paddingVertical: 8,
        fontSize: 12,
        color: theme.colors.foreground,
        textAlign: 'center',
    },
    inputRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
    },
    smallInput: {
        width: 70,
        backgroundColor: theme.colors.surfaceMuted,
        borderWidth: 1,
        borderColor: theme.colors.border,
        borderRadius: 8,
        paddingHorizontal: 12,
        paddingVertical: 8,
        fontSize: 12,
        color: theme.colors.foreground,
        textAlign: 'center',
    },
    hint: {
        fontSize: 10,
        color: theme.colors.muted,
        flex: 1,
    },
    previewBox: {
        backgroundColor: '#f9731610',
        borderRadius: 10,
        borderWidth: 1,
        borderColor: '#f9731630',
        padding: 12,
    },
    previewLabel: {
        fontSize: 11,
        color: theme.colors.muted,
        marginBottom: 8,
    },
    flowRow: {
        flexDirection: 'row',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: 6,
    },
    exerciseBadge: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        backgroundColor: theme.colors.surface,
        borderWidth: 1,
        borderColor: theme.colors.border,
        borderRadius: 6,
        paddingHorizontal: 8,
        paddingVertical: 4,
    },
    exerciseLetter: {
        fontSize: 12,
        fontWeight: '700',
        color: '#f97316',
    },
    exerciseName: {
        fontSize: 11,
        color: theme.colors.muted,
        maxWidth: 80,
    },
    arrow: {
        fontSize: 14,
        color: '#f97316',
    },
    restBadge: {
        backgroundColor: theme.colors.surfaceMuted,
        borderWidth: 1,
        borderColor: theme.colors.border,
        borderRadius: 6,
        paddingHorizontal: 8,
        paddingVertical: 4,
    },
    restText: {
        fontSize: 11,
        color: theme.colors.muted,
    },
});

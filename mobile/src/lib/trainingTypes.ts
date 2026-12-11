// mobile/src/lib/trainingTypes.ts
// Tipos de treino disponíveis e helpers para normalização/exibição.

export const TRAINING_TYPES = [
    'COSTAS',
    'PEITO',
    'PERNAS',
    'OMBRO',
    'BRACOS',
    'CORE',
    'CARDIO',
    'CORPO_TODO',
    'GERAL',
] as const;

export type TrainingType = (typeof TRAINING_TYPES)[number];

// Rótulos amigáveis para exibição
export const TRAINING_TYPE_LABELS: Record<TrainingType, string> = {
    COSTAS: 'Costas',
    PEITO: 'Peito',
    PERNAS: 'Pernas',
    OMBRO: 'Ombro',
    BRACOS: 'Braços',
    CORE: 'Core',
    CARDIO: 'Cardio',
    CORPO_TODO: 'Corpo todo',
    GERAL: 'Geral',
};

// Emojis / marcadores de cor
export const TRAINING_TYPE_EMOJI: Record<TrainingType, string> = {
    COSTAS: '🟦',
    PEITO: '🟥',
    PERNAS: '🟩',
    OMBRO: '🟧',
    BRACOS: '🟪',
    CORE: '🟫',
    CARDIO: '❤️',
    CORPO_TODO: '🟩',
    GERAL: '⚪️',
};

// Colors for React Native styling
export const TRAINING_TYPE_COLORS: Record<TrainingType, string> = {
    COSTAS: '#3b82f6',
    PEITO: '#ef4444',
    PERNAS: '#22c55e',
    OMBRO: '#f59e0b',
    BRACOS: '#8b5cf6',
    CORE: '#78350f',
    CARDIO: '#ef4444',
    CORPO_TODO: '#22c55e',
    GERAL: '#6b7280',
};

/**
 * Normaliza qualquer entrada para um TrainingType válido.
 */
export function normalizeTrainingType(input: unknown): TrainingType {
    if (typeof input !== 'string') {
        return 'GERAL';
    }

    const upper = input.toUpperCase();

    if ((TRAINING_TYPES as readonly string[]).includes(upper)) {
        return upper as TrainingType;
    }

    return 'GERAL';
}

/**
 * Helper para montar chips de tipo de treino.
 */
export function getTrainingTypeChipMeta(rawType: unknown) {
    const normalized = normalizeTrainingType(rawType);

    return {
        type: normalized,
        label: TRAINING_TYPE_LABELS[normalized],
        emoji: TRAINING_TYPE_EMOJI[normalized],
        color: TRAINING_TYPE_COLORS[normalized],
    };
}

// mobile/src/lib/muscleTypes.ts
// Definições de grupos musculares + helpers para exibição consistente no app.

export const MUSCLE_GROUPS = [
    'PEITO',
    'COSTAS',
    'PERNAS',
    'OMBRO',
    'BRACOS',
    'CORE',
    'GLUTEOS',
    'CARDIO',
    'OUTRO',
] as const;

export type MuscleGroup = (typeof MUSCLE_GROUPS)[number];

// Rótulos amigáveis
export const MUSCLE_LABELS: Record<MuscleGroup, string> = {
    PEITO: 'Peito',
    COSTAS: 'Costas',
    PERNAS: 'Pernas',
    OMBRO: 'Ombro',
    BRACOS: 'Braços',
    CORE: 'Core',
    GLUTEOS: 'Glúteos',
    CARDIO: 'Cardio',
    OUTRO: 'Outro',
};

// Emojis
export const MUSCLE_EMOJI: Record<MuscleGroup, string> = {
    PEITO: '🟥',
    COSTAS: '🟦',
    PERNAS: '🟩',
    OMBRO: '🟧',
    BRACOS: '🟪',
    CORE: '🟫',
    GLUTEOS: '🟩',
    CARDIO: '❤️',
    OUTRO: '⚪️',
};

// Colors for React Native
export const MUSCLE_COLORS: Record<MuscleGroup, string> = {
    PEITO: '#ef4444',
    COSTAS: '#3b82f6',
    PERNAS: '#22c55e',
    OMBRO: '#f59e0b',
    BRACOS: '#8b5cf6',
    CORE: '#78350f',
    GLUTEOS: '#22c55e',
    CARDIO: '#ef4444',
    OUTRO: '#6b7280',
};

/**
 * Normaliza qualquer entrada para um MuscleGroup válido.
 */
export function normalizeMuscleGroup(input: unknown): MuscleGroup {
    if (typeof input !== 'string') return 'OUTRO';
    const upper = input.toUpperCase();

    if ((MUSCLE_GROUPS as readonly string[]).includes(upper)) {
        return upper as MuscleGroup;
    }

    return 'OUTRO';
}

/**
 * Helper para montar meta dos badges em um único lugar.
 */
export function getMuscleMeta(muscle?: MuscleGroup | string | null) {
    const safe = normalizeMuscleGroup(muscle);

    return {
        type: safe,
        label: MUSCLE_LABELS[safe],
        emoji: MUSCLE_EMOJI[safe],
        color: MUSCLE_COLORS[safe],
    };
}

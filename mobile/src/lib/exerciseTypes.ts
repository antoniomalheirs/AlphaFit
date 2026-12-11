// mobile/src/lib/exerciseTypes.ts
// Tipos de execução de exercícios disponíveis e helpers para normalização/exibição.

export const EXERCISE_TYPES = [
    "NORMAL",
    "DROP_SET",
    "SUPERSET",
    "PYRAMID",
] as const;

export type ExerciseType = (typeof EXERCISE_TYPES)[number];

// Rótulos amigáveis para exibição
export const EXERCISE_TYPE_LABELS: Record<ExerciseType, string> = {
    NORMAL: "Normal",
    DROP_SET: "Drop-Set",
    SUPERSET: "Superset",
    PYRAMID: "Pirâmide",
};

// Emojis para cada tipo de exercício
export const EXERCISE_TYPE_EMOJI: Record<ExerciseType, string> = {
    NORMAL: "📋",
    DROP_SET: "🔻",
    SUPERSET: "⚡",
    PYRAMID: "🔺",
};

// Cores para cada tipo (React Native não usa classes CSS)
export const EXERCISE_TYPE_COLORS: Record<ExerciseType, string> = {
    NORMAL: "#6b7280",    // gray-500
    DROP_SET: "#8b5cf6",  // violet-500
    SUPERSET: "#f97316",  // orange-500
    PYRAMID: "#3b82f6",   // blue-500
};

/**
 * Normaliza qualquer entrada para um ExerciseType válido.
 * Valores desconhecidos caem em "NORMAL".
 */
export function normalizeExerciseType(input: unknown): ExerciseType {
    if (typeof input !== "string") {
        return "NORMAL";
    }

    const upper = input.toUpperCase();

    if ((EXERCISE_TYPES as readonly string[]).includes(upper)) {
        return upper as ExerciseType;
    }

    return "NORMAL";
}

/**
 * Helper padrão para montar info de tipo de exercício.
 */
export function getExerciseTypeChipMeta(
    rawType: unknown
): { type: ExerciseType; label: string; emoji: string; color: string } {
    const normalized = normalizeExerciseType(rawType);
    return {
        type: normalized,
        label: EXERCISE_TYPE_LABELS[normalized],
        emoji: EXERCISE_TYPE_EMOJI[normalized],
        color: EXERCISE_TYPE_COLORS[normalized],
    };
}

// ============================================
// CONFIGURAÇÕES ESPECÍFICAS POR TIPO
// ============================================

/**
 * Configuração para exercícios do tipo DROP_SET
 */
export type DropSetConfig = {
    totalDrops: number;                     // Número total de quedas (2-5)
    weightMode: "percentage" | "fixed";     // Modo de peso: % ou kg fixo
    drops: Array<{
        reduction: number;  // Redução em % ou valor fixo em kg
        reps: number;       // Repetições nesta queda
    }>;
    restBetweenDrops: number;               // Segundos de descanso entre quedas (0-30)
    baseWeight?: number;                    // Peso base em kg (opcional, para cálculos)
};

/**
 * Configuração para exercícios do tipo PYRAMID
 */
export type PyramidConfig = {
    direction: "ascending" | "descending" | "full";  // Tipo de pirâmide
    sets: Array<{
        weight: number;   // Peso em kg ou %
        reps: number;     // Repetições
    }>;
};

/**
 * Configuração para SUPERSET (agrupamento de exercícios)
 */
export type SupersetConfig = {
    pairedExerciseId?: number | null;     // ID do template do 2º exercício
    pairedExerciseName: string;           // Nome do 2º exercício
    sets: number;                         // Número de séries
    repsMin: number;                      // Reps mínimas para ambos
    repsMax: number;                      // Reps máximas para ambos
    restBetweenSupersets: number;         // Descanso entre supersets
};

/**
 * Union type para todas as configurações possíveis
 */
export type ExerciseTypeConfig = DropSetConfig | PyramidConfig | SupersetConfig | null;

// ============================================
// DEFAULTS E CRIADORES
// ============================================

export function createDefaultDropSetConfig(): DropSetConfig {
    return {
        totalDrops: 4,
        weightMode: "percentage",
        drops: [
            { reduction: 0, reps: 8 },    // Base
            { reduction: 20, reps: 10 },  // -20%
            { reduction: 40, reps: 12 },  // -40%
            { reduction: 60, reps: 15 },  // -60%
        ],
        restBetweenDrops: 0,
    };
}

export function createDefaultPyramidConfig(): PyramidConfig {
    return {
        direction: "full",
        sets: [
            { weight: 60, reps: 15 },
            { weight: 80, reps: 12 },
            { weight: 100, reps: 8 },
            { weight: 80, reps: 12 },
            { weight: 60, reps: 15 },
        ],
    };
}

export function createDefaultSupersetConfig(): SupersetConfig {
    return {
        pairedExerciseId: null,
        pairedExerciseName: "",
        sets: 3,
        repsMin: 10,
        repsMax: 12,
        restBetweenSupersets: 60,
    };
}

/**
 * Calcula os pesos reais para um drop-set baseado no peso base
 */
export function calculateDropSetWeights(
    baseWeight: number,
    config: DropSetConfig
): number[] {
    if (config.weightMode === "fixed") {
        return config.drops.map((d) => d.reduction);
    }

    return config.drops.map((d) => {
        const reduction = d.reduction / 100;
        return Math.round(baseWeight * (1 - reduction));
    });
}

/**
 * Valida se uma configuração de drop-set é válida
 */
export function isValidDropSetConfig(config: unknown): config is DropSetConfig {
    if (!config || typeof config !== "object") return false;

    const c = config as Record<string, unknown>;

    return (
        typeof c.totalDrops === "number" &&
        c.totalDrops >= 2 &&
        c.totalDrops <= 5 &&
        (c.weightMode === "percentage" || c.weightMode === "fixed") &&
        Array.isArray(c.drops) &&
        c.drops.length > 0 &&
        typeof c.restBetweenDrops === "number"
    );
}

/**
 * Conta total de séries/sets para um exercício baseado no tipo
 */
export function getTotalSetsForExercise(
    exerciseType: ExerciseType,
    regularSets: number,
    config: ExerciseTypeConfig
): number {
    switch (exerciseType) {
        case "DROP_SET":
            if (config && "totalDrops" in config) {
                return config.totalDrops;
            }
            return regularSets;

        case "PYRAMID":
            if (config && "sets" in config && Array.isArray(config.sets)) {
                return config.sets.length;
            }
            return regularSets;

        case "SUPERSET":
        case "NORMAL":
        default:
            return regularSets;
    }
}

// ============================================
// MUSCLE BADGES HELPERS
// ============================================

export const PRIMARY_MUSCLE_LABELS: Record<string, string> = {
    PEITO: "Peito",
    COSTAS: "Costas",
    PERNAS: "Pernas",
    OMBRO: "Ombro",
    BRACOS: "Braços",
    CORE: "Core",
    GLUTEOS: "Glúteos",
    CARDIO: "Cardio",
    CORPO_TODO: "Corpo todo",
    GERAL: "Geral",
    OUTRO: "Geral",
};

export const PRIMARY_MUSCLE_COLORS: Record<string, string> = {
    PEITO: "#ef4444",     // red
    COSTAS: "#3b82f6",    // blue
    PERNAS: "#22c55e",    // green
    OMBRO: "#f59e0b",     // amber
    BRACOS: "#8b5cf6",    // purple
    CORE: "#06b6d4",      // cyan
    GLUTEOS: "#ec4899",   // pink
    CARDIO: "#f97316",    // orange
    CORPO_TODO: "#6366f1", // indigo
    GERAL: "#64748b",     // slate
    OUTRO: "#64748b",     // slate
};

export function getPrimaryMuscleMeta(primaryMuscle?: string | null) {
    if (!primaryMuscle) return null;
    const key = primaryMuscle.toUpperCase();
    const label = PRIMARY_MUSCLE_LABELS[key];
    const color = PRIMARY_MUSCLE_COLORS[key];
    if (!label || !color) return null;
    return { label, color };
}

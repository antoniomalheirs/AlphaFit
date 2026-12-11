// src/lib/muscleTypes.ts
// Definições de grupos musculares + helpers para exibição consistente no app.

export const MUSCLE_GROUPS = [
  "PEITO",
  "COSTAS",
  "PERNAS",
  "OMBRO",
  "BRACOS",
  "CORE",
  "GLUTEOS",
  "CARDIO",
  "OUTRO",
] as const;

export type MuscleGroup = (typeof MUSCLE_GROUPS)[number];

// Rótulos amigáveis
export const MUSCLE_LABELS: Record<MuscleGroup, string> = {
  PEITO: "Peito",
  COSTAS: "Costas",
  PERNAS: "Pernas",
  OMBRO: "Ombro",
  BRACOS: "Braços",
  CORE: "Core",
  GLUTEOS: "Glúteos",
  CARDIO: "Cardio",
  OUTRO: "Outro",
};

// Emojis seguindo o MESMO padrão do TRAINING_TYPE_EMOJI
//   COSTAS: "🟦",
//   PEITO: "🟥",
//   PERNAS: "🟩",
//   OMBRO: "🟧",
//   BRACOS: "🟪",
//   CORE: "🟫",
//   CARDIO: "❤️",
//   CORPO_TODO / GLÚTEOS: "🟩",
//   GERAL / OUTRO: "⚪️",
export const MUSCLE_EMOJI: Record<MuscleGroup, string> = {
  PEITO: "🟥",
  COSTAS: "🟦",
  PERNAS: "🟩",
  OMBRO: "🟧",
  BRACOS: "🟪",
  CORE: "🟫",
  GLUTEOS: "🟩",
  CARDIO: "❤️",
  OUTRO: "⚪️",
};

// Classes de cor já existentes no tema (mantendo o padrão atual)
export const MUSCLE_CHIP_CLASSES: Record<MuscleGroup, string> = {
  PEITO: "badge-muscle-peito",
  COSTAS: "badge-muscle-costas",
  PERNAS: "badge-muscle-pernas",
  OMBRO: "badge-muscle-ombro",
  BRACOS: "badge-muscle-bracos",
  CORE: "badge-muscle-core",
  GLUTEOS: "badge-muscle-pernas", // reaproveita cor de pernas
  CARDIO: "badge-muscle-cardio",
  OUTRO: "badge-muscle-geral",
};

/**
 * Normaliza qualquer entrada (vinda de formulário, API, etc.)
 * para um MuscleGroup válido. Valores desconhecidos caem em "OUTRO".
 */
export function normalizeMuscleGroup(input: unknown): MuscleGroup {
  if (typeof input !== "string") return "OUTRO";
  const upper = input.toUpperCase();

  if ((MUSCLE_GROUPS as readonly string[]).includes(upper as MuscleGroup)) {
    return upper as MuscleGroup;
  }

  return "OUTRO";
}

/**
 * Helper para montar meta dos badges em um único lugar
 * (label, emoji, className).
 */
export function getMuscleMeta(muscle?: MuscleGroup | null) {
  const fallback: MuscleGroup = "OUTRO";
  const safe = (muscle && (MUSCLE_GROUPS as readonly string[]).includes(muscle))
    ? (muscle as MuscleGroup)
    : fallback;

  return {
    type: safe,
    label: MUSCLE_LABELS[safe],
    emoji: MUSCLE_EMOJI[safe],
    className: MUSCLE_CHIP_CLASSES[safe],
  };
}

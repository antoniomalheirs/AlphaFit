// src/lib/trainingTypes.ts
// Tipos de treino disponíveis e helpers para normalização/exibição.

export const TRAINING_TYPES = [
  "COSTAS",
  "PEITO",
  "PERNAS",
  "OMBRO",
  "BRACOS",
  "CORE",
  "CARDIO",
  "CORPO_TODO",
  "GERAL",
] as const;

export type TrainingType = (typeof TRAINING_TYPES)[number];

// Rótulos amigáveis para exibição
export const TRAINING_TYPE_LABELS: Record<TrainingType, string> = {
  COSTAS: "Costas",
  PEITO: "Peito",
  PERNAS: "Pernas",
  OMBRO: "Ombro",
  BRACOS: "Braços",
  CORE: "Core",
  CARDIO: "Cardio",
  CORPO_TODO: "Corpo todo",
  GERAL: "Geral",
};

// Emojis / marcadores de cor para cada tipo de treino
// Mapeamento fornecido pelo usuário:
//   COSTAS: "🟦",
//   PEITO: "🟥",
//   PERNAS: "🟩",
//   OMBRO: "🟧",
//   BRACOS: "🟪",
//   CORE: "🟫",
//   CARDIO: "❤️",
//   CORPO_TODO: "🟩",
//   GERAL: "⚪️",
export const TRAINING_TYPE_EMOJI: Record<TrainingType, string> = {
  COSTAS: "🟦",
  PEITO: "🟥",
  PERNAS: "🟩",
  OMBRO: "🟧",
  BRACOS: "🟪",
  CORE: "🟫",
  CARDIO: "❤️",
  CORPO_TODO: "🟩",
  GERAL: "⚪️",
};

// Classes de badge para o tema (muscle chips)
export const TRAINING_TYPE_CHIP_CLASSES: Record<TrainingType, string> = {
  COSTAS: "badge-muscle-costas",
  PEITO: "badge-muscle-peito",
  PERNAS: "badge-muscle-pernas",
  OMBRO: "badge-muscle-ombro",
  BRACOS: "badge-muscle-bracos",
  CORE: "badge-muscle-core",
  CARDIO: "badge-muscle-cardio",
  CORPO_TODO: "badge-muscle-corpo-todo",
  GERAL: "badge-muscle-geral",
};

/**
 * Normaliza qualquer entrada (vinda de formulário, API, etc.)
 * para um TrainingType válido. Valores desconhecidos caem em "GERAL".
 */
export function normalizeTrainingType(input: unknown): TrainingType {
  if (typeof input !== "string") {
    return "GERAL";
  }

  const upper = input.toUpperCase();

  if ((TRAINING_TYPES as readonly string[]).includes(upper as TrainingType)) {
    return upper as TrainingType;
  }

  return "GERAL";
}

/**
 * Helper padrão para montar chips de tipo de treino.
 * Centraliza label, emoji e classe de cor num único lugar.
 */
export function getTrainingTypeChipMeta(
  rawType: unknown
): { type: TrainingType; label: string; emoji: string; className: string } {
  const normalized = normalizeTrainingType(rawType);
  const label = TRAINING_TYPE_LABELS[normalized];
  const emoji = TRAINING_TYPE_EMOJI[normalized];
  const className = TRAINING_TYPE_CHIP_CLASSES[normalized];

  return {
    type: normalized,
    label,
    emoji,
    className,
  };
}

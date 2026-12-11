import type { PyramidConfig } from "@/lib/exerciseTypes";

export const MAX_BASE_EXERCISE_SETS = 100;
export const MAX_EXERCISE_SET_PROGRESS = MAX_BASE_EXERCISE_SETS * 2;

function isCount(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value > 0 && value <= MAX_BASE_EXERCISE_SETS;
}

function parseConfig(value: unknown): Record<string, unknown> | null | undefined {
  let config = value;
  if (typeof config === "string") {
    try {
      config = JSON.parse(config);
    } catch {
      return undefined;
    }
  }

  if (config == null) return null;
  if (typeof config !== "object" || Array.isArray(config)) return undefined;
  return config as Record<string, unknown>;
}

/** Parses legacy JSON configs and rejects pyramid data unsafe for rendering. */
export function normalizePyramidConfig(value: unknown): PyramidConfig | null {
  const config = parseConfig(value);
  if (!config || !["ascending", "descending", "full"].includes(String(config.direction))) return null;
  if (!Array.isArray(config.sets) || config.sets.length < 1 || config.sets.length > MAX_BASE_EXERCISE_SETS) return null;

  const sets = config.sets;
  if (!sets.every((set) => {
    if (!set || typeof set !== "object" || Array.isArray(set)) return false;
    const item = set as Record<string, unknown>;
    return typeof item.weight === "number" && Number.isFinite(item.weight)
      && typeof item.reps === "number" && Number.isFinite(item.reps);
  })) return null;

  return { direction: config.direction as PyramidConfig["direction"], sets: sets as PyramidConfig["sets"] };
}

/** Returns a safe set count, or null when persisted data is invalid/too large. */
export function getExerciseSetCount(
  exerciseType: string | null | undefined,
  rawConfig: unknown,
  rawBaseSets: unknown,
): number | null {
  const baseSets = rawBaseSets == null ? 3 : rawBaseSets;
  if (!isCount(baseSets)) return null;
  if (exerciseType !== "DROP_SET" && exerciseType !== "PYRAMID" && exerciseType !== "SUPERSET") {
    return baseSets;
  }

  const config = parseConfig(rawConfig);
  if (config === undefined) return null;

  let count = baseSets;
  if (exerciseType === "DROP_SET" && config && Object.hasOwn(config, "totalDrops") && config.totalDrops !== null) {
    if (!isCount(config.totalDrops)) return null;
    count = config.totalDrops;
  } else if (exerciseType === "PYRAMID" && config && Object.hasOwn(config, "sets") && config.sets !== null) {
    if (!Array.isArray(config.sets) || config.sets.length < 1 || config.sets.length > MAX_BASE_EXERCISE_SETS) {
      return null;
    }
    count = config.sets.length;
  } else if (exerciseType === "SUPERSET") {
    let rounds = baseSets;
    if (rawBaseSets == null && config && Object.hasOwn(config, "sets") && config.sets !== null) {
      if (!isCount(config.sets)) return null;
      rounds = config.sets;
    }
    count = rounds * 2;
  }

  return Number.isSafeInteger(count) && count > 0 && count <= MAX_EXERCISE_SET_PROGRESS
    ? count
    : null;
}

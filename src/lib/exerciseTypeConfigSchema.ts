import { z } from "zod";
import { MAX_BASE_EXERCISE_SETS } from "@/lib/exerciseSetCount";

function isBoundedCount(value: unknown): boolean {
  return typeof value === "number" && Number.isSafeInteger(value) && value > 0 && value <= MAX_BASE_EXERCISE_SETS;
}

export const exerciseTypeConfigSchema = z
  .record(z.string(), z.unknown())
  .nullable()
  .optional()
  .superRefine((config, context) => {
    if (!config) return;

    if (Object.hasOwn(config, "totalDrops") && config.totalDrops !== null && config.totalDrops !== undefined && !isBoundedCount(config.totalDrops)) {
      context.addIssue({
        code: "custom",
        path: ["totalDrops"],
        message: `totalDrops deve ser um inteiro entre 1 e ${MAX_BASE_EXERCISE_SETS}`,
      });
    }

    if (Object.hasOwn(config, "sets")) {
      const sets = config.sets;
      const validCount = isBoundedCount(sets);
      const validList = Array.isArray(sets) && sets.length >= 1 && sets.length <= MAX_BASE_EXERCISE_SETS;
      if (sets !== null && !validCount && !validList) {
        context.addIssue({
          code: "custom",
          path: ["sets"],
          message: `sets deve ser um inteiro entre 1 e ${MAX_BASE_EXERCISE_SETS} ou uma lista com até ${MAX_BASE_EXERCISE_SETS} itens`,
        });
      }
    }

    if (Object.hasOwn(config, "drops")) {
      const drops = config.drops;
      if (drops !== null && drops !== undefined && (!Array.isArray(drops) || drops.length < 1 || drops.length > MAX_BASE_EXERCISE_SETS)) {
        context.addIssue({
          code: "custom",
          path: ["drops"],
          message: `drops deve conter entre 1 e ${MAX_BASE_EXERCISE_SETS} itens`,
        });
      }
    }
  });

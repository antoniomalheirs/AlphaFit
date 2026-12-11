import { z } from "zod";
import { exerciseTypeConfigSchema } from "@/lib/exerciseTypeConfigSchema";

/**
 * =========================================
 * 1. ENUMS E TIPOS BÁSICOS
 * =========================================
 */

export const DayKeyEnum = z.enum([
  "MONDAY",
  "TUESDAY",
  "WEDNESDAY",
  "THURSDAY",
  "FRIDAY",
  "SATURDAY",
  "SUNDAY",
]);

export const TrainingTypeEnum = z.enum([
  "COSTAS",
  "PEITO",
  "PERNAS",
  "OMBRO",
  "BRACOS",
  "CORE",
  "CARDIO",
  "CORPO_TODO",
  "GERAL",
]);

export const MuscleGroupEnum = z.enum([
  "PEITO",
  "COSTAS",
  "PERNAS",
  "OMBRO",
  "BRACOS",
  "CORE",
  "GLUTEOS",
  "CARDIO",
  "OUTRO",
]);

export const ExerciseTypeEnum = z.enum([
  "NORMAL",
  "DROP_SET",
  "SUPERSET",
  "PYRAMID",
]);

export const SessionStatusEnum = z.enum([
  "SCHEDULED",
  "COMPLETED",
  "SKIPPED",
  "RESCHEDULED",
  "CANCELLED",
]);

// Tipos inferidos
export type DayKey = z.infer<typeof DayKeyEnum>;
export type TrainingType = z.infer<typeof TrainingTypeEnum>;
export type MuscleGroup = z.infer<typeof MuscleGroupEnum>;
export type ExerciseType = z.infer<typeof ExerciseTypeEnum>;
export type SessionStatus = z.infer<typeof SessionStatusEnum>;

/**
 * =========================================
 * 2. HELPERS PARA JSON FIELDS (Prisma)
 * =========================================
 */

export const daysOfWeekSchema = z
  .array(DayKeyEnum)
  .nullable()
  .optional()
  .transform((val) => val ?? []);

// dailyDone pode vir com chaves no formato longo (MONDAY),
// curto (MON), numérico (0-6) ou até strings locais (ex: "SEG").
// E valores podem vir como boolean (novo), 0/1 (legacy) ou string.
// Normalizamos tudo para { [DayKey]: boolean }.
export const dailyDoneSchema = z
  .record(z.string(), z.union([z.boolean(), z.number(), z.string()]))
  .nullable()
  .optional()
  .transform((val) => {
    const obj = (val ?? {}) as Record<string, boolean | number | string>;

    const keyMap: Record<string, DayKey> = {
      SUN: "SUNDAY",
      MON: "MONDAY",
      TUE: "TUESDAY",
      WED: "WEDNESDAY",
      THU: "THURSDAY",
      FRI: "FRIDAY",
      SAT: "SATURDAY",

      // PT-BR (comum)
      DOM: "SUNDAY",
      SEG: "MONDAY",
      TER: "TUESDAY",
      QUA: "WEDNESDAY",
      QUI: "THURSDAY",
      SEX: "FRIDAY",
      SAB: "SATURDAY",
      SÁB: "SATURDAY",
    };

    const numMap: Record<string, DayKey> = {
      "0": "SUNDAY",
      "1": "MONDAY",
      "2": "TUESDAY",
      "3": "WEDNESDAY",
      "4": "THURSDAY",
      "5": "FRIDAY",
      "6": "SATURDAY",
    };

    const toBool = (v: boolean | number | string): boolean => {
      if (v === true) return true;
      if (v === false) return false;
      if (typeof v === "number") return v === 1;
      const s = String(v).trim().toLowerCase();
      return s === "true" || s === "1" || s === "yes" || s === "y";
    };

    const out: Partial<Record<DayKey, boolean>> = {};

    for (const [rawKey, rawVal] of Object.entries(obj)) {
      const k0 = String(rawKey).trim();

      // numérico
      const asNum = numMap[k0];
      if (asNum) {
        out[asNum] = toBool(rawVal);
        continue;
      }

      const k = k0.toUpperCase();

      // formato longo
      if (
        k === "SUNDAY" ||
        k === "MONDAY" ||
        k === "TUESDAY" ||
        k === "WEDNESDAY" ||
        k === "THURSDAY" ||
        k === "FRIDAY" ||
        k === "SATURDAY"
      ) {
        out[k as DayKey] = toBool(rawVal);
        continue;
      }

      // curto / pt-br
      const mapped = keyMap[k];
      if (mapped) {
        out[mapped] = toBool(rawVal);
      }
    }

    return out;
  });


export const setsProgressSchema = z.preprocess(
  (val) => {
    // Accept plain objects and convert to proper format
    if (val && typeof val === "object" && !Array.isArray(val)) {
      return val;
    }
    return null;
  },
  z.record(DayKeyEnum, z.array(z.boolean()))
    .nullable()
    .optional()
    .transform((val) => val ?? {})
);

export function parseDaysOfWeek(input: unknown): DayKey[] {
  if (Array.isArray(input)) {
    const valid = input.filter((item) => DayKeyEnum.safeParse(item).success);
    return valid as DayKey[];
  }
  const result = daysOfWeekSchema.safeParse(input);
  return result.success ? result.data : [];
}

export function parseSetsProgress(
  input: unknown
): Partial<Record<DayKey, boolean[]>> {
  const result = setsProgressSchema.safeParse(input);
  return result.success ? result.data : {};
}

export function parseDailyDone(
  input: unknown
): Partial<Record<DayKey, boolean>> {
  let result = dailyDoneSchema.safeParse(input);
  if (result.success) return result.data;

  if (typeof input === "string") {
    try {
      const parsed = JSON.parse(input);
      result = dailyDoneSchema.safeParse(parsed);
      if (result.success) return result.data;
    } catch {
      /* ignore */
    }
  }
  return {};
}

/**
 * =========================================
 * 3. HELPERS DE BLINDAGEM (PREPROCESS)
 * =========================================
 */

// Retorna NULL se estiver vazio (para limpar campos de texto no banco)
const nullableString = z.preprocess((val) => {
  if (val === null || val === undefined) return null;
  if (typeof val === "string") {
    const trimmed = val.trim();
    return trimmed === "" ? null : trimmed;
  }
  return val;
}, z.string().nullable());

// Retorna NULL se for inválido ou vazio (para limpar números)
const nullableNumber = z.preprocess((val) => {
  if (val === "" || val === null || val === undefined) return null;
  if (typeof val === "string") {
    const clean = val.replace(",", ".");
    return clean === "" ? null : Number(clean);
  }
  return Number(val);
}, z.number().nullable());

// FIX: Retorna NULL se vazia (para permitir apagar imagens/vídeos)
// Antes estava retornando undefined, o que fazia o update ignorar a mudança
const nullableUrl = z.preprocess((val) => {
  if (val === null || val === undefined) return null;
  if (typeof val === "string") {
    const trimmed = val.trim();
    return trimmed === "" ? null : trimmed;
  }
  return val;
}, z.string().url("URL inválida").nullable());

const optionalInt = z.preprocess(
  (val) => (val === "" || val === null || val === undefined ? undefined : Number(val)),
  z.number().int().optional()
);

const optionalDate = z.preprocess(
  (val) => {
    if (val === "" || val === null || val === undefined) return undefined;
    return val;
  },
  z.coerce.date().optional()
);

/**
 * =========================================
 * 4. API REQUEST SCHEMAS
 * =========================================
 */

// --- CLIENTES ---

export const clientCreateSchema = z.object({
  name: z.string().trim().min(2, "Nome deve ter pelo menos 2 caracteres"),
  email: nullableString,
  phone: nullableString,
  notes: nullableString,
});

export const clientUpdateSchema = z.object({
  name: z.string().trim().min(2).optional(),
  email: nullableString.optional(),
  phone: nullableString.optional(),
  notes: nullableString.optional(),
  active: z.boolean().optional(),
});

// --- TAREFAS (TREINOS) ---

export const taskCreateSchema = z.object({
  title: z.string().trim().min(3, "Título muito curto"),
  description: nullableString,
  clientId: z.coerce.number().int().positive(),
  trainingType: TrainingTypeEnum.default("GERAL"),
  daysOfWeek: z.array(DayKeyEnum).optional(),
});

export const taskUpdateSchema = taskCreateSchema.partial().omit({ clientId: true });

// --- EXERCÍCIOS DA TAREFA ---

export const taskExerciseSchema = z.object({
  clientTaskId: optionalInt,
  exerciseTemplateId: optionalInt,

  customName: z.string().trim().min(1, "Nome do exercício obrigatório"),
  customDescription: nullableString,

  sets: z.coerce.number().min(1).max(20),
  repsMin: z.coerce.number().min(0),
  repsMax: z.coerce.number().min(1),

  restSeconds: nullableNumber,
  loadSuggestion: nullableString,
  tempo: nullableString,
  order: nullableNumber,

  // Novos campos para tipos de exercício
  exerciseType: ExerciseTypeEnum.default("NORMAL"),
  exerciseTypeConfig: exerciseTypeConfigSchema,
  supersetGroupId: z.string().nullable().optional(),
  supersetOrder: z.coerce.number().min(1).max(3).nullable().optional(),
});

// Used by routes that upsert task exercises by template ids
export const exercisesSchema = z.object({
  exerciseIds: z.array(z.coerce.number().int().positive()).default([]),
});

// --- AVALIAÇÃO FÍSICA ---

export const assessmentCreateSchema = z.object({
  clientId: optionalInt,
  assessmentDate: optionalDate,

  weightKg: nullableNumber,
  heightCm: nullableNumber,
  bodyFatPct: nullableNumber,
  bmi: nullableNumber,

  notes: nullableString,

  chestCm: nullableNumber,
  waistCm: nullableNumber,
  hipCm: nullableNumber,
  thighCm: nullableNumber,
  armCm: nullableNumber,
});

// --- TEMPLATE DE EXERCÍCIO ---

export const exerciseTemplateSchema = z.object({
  name: z.string().trim().min(2, "Nome deve ter pelo menos 2 caracteres"),
  primaryMuscle: MuscleGroupEnum,

  // Array ou null
  secondaryMuscles: z.array(MuscleGroupEnum).nullable().optional(),

  description: nullableString,

  // FIX: Usando o helper que retorna null corretamente
  videoUrl: nullableUrl,
  imageUrl: nullableUrl,

  tips: nullableString,
  exerciseType: z.enum(["NORMAL", "DROP_SET", "SUPERSET", "PYRAMID"]).optional(),
  exerciseTypeConfig: exerciseTypeConfigSchema,
  isPublic: z.boolean().optional(),
});
// (Obs) exercisesSchema já existe acima neste arquivo.

// --- SESSÕES DE TREINO (CALENDÁRIO) ---

export const sessionCreateSchema = z.object({
  clientTaskId: z.coerce.number().int().positive("ID da tarefa é obrigatório"),
  scheduledAt: z.coerce.date({ message: "Data/hora é obrigatória" }),
  notes: nullableString,
});

export const sessionUpdateSchema = z.object({
  scheduledAt: z.coerce.date().optional(),
  status: SessionStatusEnum.optional(),
  notes: nullableString.optional(),
  durationMinutes: z.coerce.number().int().min(1).max(480).nullable().optional(),
  completedAt: z.coerce.date().nullable().optional(),
});

export const sessionCompleteSchema = z.object({
  durationMinutes: z.coerce.number().int().min(1).max(480).nullable().optional(),
  notes: nullableString.optional(),
});

export const calendarQuerySchema = z.object({
  startDate: z.coerce.date({ message: "Data inicial é obrigatória" }),
  endDate: z.coerce.date({ message: "Data final é obrigatória" }),
  clientId: z.coerce.number().int().positive().optional(),
  status: z.array(SessionStatusEnum).optional(),
}).refine(
  (data) => data.startDate <= data.endDate,
  { message: "Data inicial deve ser anterior à data final" }
);

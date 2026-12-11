import { prisma } from "@/lib/prisma";

export type AssessmentData = {
  assessmentDate?: Date;
  weightKg?: number | null;
  heightCm?: number | null;
  bodyFatPct?: number | null;
  bmi?: number | null;
  chestCm?: number | null;
  waistCm?: number | null;
  hipCm?: number | null;
  thighCm?: number | null;
  armCm?: number | null;
  notes?: string | null;
};

// Type for the optional numeric/string fields that can be iterated
type AssessmentFieldKey = keyof Omit<AssessmentData, 'assessmentDate'>;

// List of optional fields for iteration
const OPTIONAL_FIELDS: AssessmentFieldKey[] = [
  "weightKg", "heightCm", "bodyFatPct", "bmi",
  "chestCm", "waistCm", "hipCm", "thighCm", "armCm", "notes"
];

/**
 * Compute BMI from weight (kg) and height (cm)
 * Extracted to avoid duplication between create and update
 */
function computeBmi(weightKg: number | null | undefined, heightCm: number | null | undefined): number | null {
  if (typeof weightKg !== "number" || typeof heightCm !== "number") return null;
  if (!Number.isFinite(weightKg) || !Number.isFinite(heightCm) || heightCm <= 0) return null;
  const meters = heightCm / 100;
  const bmi = weightKg / (meters * meters);
  return Number.isFinite(bmi) ? Number(bmi.toFixed(1)) : null;
}

export async function listClientAssessments(clientId: number) {
  return prisma.clientAssessment.findMany({
    where: { clientId },
    orderBy: { assessmentDate: "desc" },
  });
}

export async function createClientAssessment(
  clientId: number,
  providerId: string,
  data: AssessmentData,
) {
  // Build clean data object with proper typing
  const cleanData: Record<string, unknown> = {
    clientId,
    providerId,
    assessmentDate: data.assessmentDate ?? new Date(),
  };

  // Copy optional fields, converting undefined to null
  for (const field of OPTIONAL_FIELDS) {
    cleanData[field] = data[field] ?? null;
  }

  // Calculate BMI if not provided
  if (cleanData.bmi === null) {
    cleanData.bmi = computeBmi(
      cleanData.weightKg as number | null,
      cleanData.heightCm as number | null
    );
  }

  const created = await prisma.clientAssessment.create({
    data: cleanData as Parameters<typeof prisma.clientAssessment.create>[0]['data'],
  });

  return created;
}

export async function updateClientAssessment(
  clientId: number,
  assessmentId: number,
  data: AssessmentData,
) {
  const existing = await prisma.clientAssessment.findUnique({
    where: { id: assessmentId },
  });

  if (!existing || existing.clientId !== clientId) {
    throw new Error("ASSESSMENT_NOT_FOUND");
  }

  // Build update data object with proper typing
  const updateData: Record<string, unknown> = {};

  if (data.assessmentDate !== undefined) {
    updateData.assessmentDate = data.assessmentDate;
  }

  // Only include fields that were explicitly provided (could be null)
  for (const field of OPTIONAL_FIELDS) {
    if (data[field] !== undefined) {
      updateData[field] = data[field];
    }
  }

  // Recalculate BMI if not explicitly provided and weight/height changed
  if (data.bmi === undefined) {
    const weightKg = (updateData.weightKg ?? existing.weightKg) as number | null;
    const heightCm = (updateData.heightCm ?? existing.heightCm) as number | null;
    const computed = computeBmi(weightKg, heightCm);
    if (computed !== null) updateData.bmi = computed;
  }

  const updated = await prisma.clientAssessment.update({
    where: { id: assessmentId },
    data: updateData as Parameters<typeof prisma.clientAssessment.update>[0]['data'],
  });

  return updated;
}

export async function deleteClientAssessment(
  clientId: number,
  assessmentId: number,
) {
  const existing = await prisma.clientAssessment.findUnique({
    where: { id: assessmentId },
  });

  if (!existing || existing.clientId !== clientId) {
    throw new Error("ASSESSMENT_NOT_FOUND");
  }

  await prisma.clientAssessment.delete({
    where: { id: assessmentId },
  });
}
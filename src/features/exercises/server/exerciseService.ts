import { prisma } from "@/lib/prisma";
import type { MuscleGroup } from "@/lib/muscleTypes";
import type { Role } from "@/features/auth/roles";
import { deleteUploadThingFiles } from "@/lib/uploadthingServer";

function normalizeSecondary(sec: string | null) {
  if (!sec) return null;
  return sec
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

function normalizePrimaryMuscle(value: unknown): MuscleGroup {
  if (typeof value === "string") {
    const upper = value.toUpperCase();
    const MUSCLES: MuscleGroup[] = [
      "PEITO",
      "COSTAS",
      "PERNAS",
      "OMBRO",
      "BRACOS",
      "CORE",
      "GLUTEOS",
      "CARDIO",
      "OUTRO",
    ];
    if (MUSCLES.includes(upper as MuscleGroup)) {
      return upper as MuscleGroup;
    }
  }
  return "OUTRO";
}

export async function listExerciseTemplatesForUser(options: {
  userId: string;
  role: Role;
  limit?: number;
  cursor?: number;
}) {
  const { userId, role } = options;
  const limit = Math.min(Math.max(options.limit ?? 100, 1), 100);
  const where =
    role === "ADMIN"
      ? { OR: [{ ownerId: userId }, { isPublic: true }] }
      : { OR: [{ ownerId: userId }, { isPublic: true }] };

  const templates = await prisma.exerciseTemplate.findMany({
    where,
    orderBy: [{ name: "asc" }, { id: "asc" }],
    take: limit + 1,
    ...(options.cursor ? { cursor: { id: options.cursor }, skip: 1 } : {}),
  });
  const hasMore = templates.length > limit;
  const items = (hasMore ? templates.slice(0, limit) : templates).map((t) => ({
      ...t,
      secondaryMuscles: normalizeSecondary(t.secondaryMuscles),
  }));
  return { items, nextCursor: hasMore ? items.at(-1)?.id ?? null : null };
}

export type CreateExerciseTemplateInput = {
  ownerId: string;
  role: Role;
  name: string;
  description?: string | null;
  videoUrl?: string | null;
  imageUrl?: string | null;
  tips?: string | null;
  primaryMuscle?: MuscleGroup | string | null;
  secondaryMuscles?: unknown;
  isPublic?: boolean;
  exerciseType?: string;
  exerciseTypeConfig?: unknown;
};

export async function createExerciseTemplateForOwner(
  input: CreateExerciseTemplateInput
) {
  const { secondaryMuscles, primaryMuscle, exerciseType, exerciseTypeConfig, ...rest } = input;

  const secondary =
    Array.isArray(secondaryMuscles) && secondaryMuscles.length > 0
      ? (secondaryMuscles as string[]).join(",")
      : null;

  // Converter para Enum do Prisma se possível (importar do client gerado seria ideal, mas aqui string funciona se coincidir)
  const eType = (exerciseType === "DROP_SET" || exerciseType === "PYRAMID" || exerciseType === "SUPERSET")
    ? exerciseType
    : "NORMAL";

  return await prisma.exerciseTemplate.create({
    data: {
      ...rest,
      name: rest.name.trim(),
      description: rest.description?.trim() || null,
      videoUrl: rest.videoUrl?.trim() || null,
      imageUrl: rest.imageUrl?.trim() || null,
      tips: rest.tips?.trim() || null,
      primaryMuscle: normalizePrimaryMuscle(primaryMuscle),
      secondaryMuscles: secondary,
      isPublic: rest.role === "ADMIN" ? !!rest.isPublic : false,
      exerciseType: eType as Parameters<typeof prisma.exerciseTemplate.create>[0]["data"]["exerciseType"],
      exerciseTypeConfig: exerciseTypeConfig as Parameters<typeof prisma.exerciseTemplate.create>[0]["data"]["exerciseTypeConfig"],
    },
  });
}

export type UpdateExerciseTemplateInput = {
  id: number;
  ownerId: string;
  role: Role;
  name?: string;
  description?: string | null;
  videoUrl?: string | null;
  imageUrl?: string | null;
  tips?: string | null;
  primaryMuscle?: MuscleGroup | string | null;
  secondaryMuscles?: unknown;
  isPublic?: boolean;
  exerciseType?: string;
  exerciseTypeConfig?: unknown;
};

export async function updateExerciseTemplateForOwner(
  input: UpdateExerciseTemplateInput
) {
  const { id, ownerId, role, ...dataFields } = input;

  const existing = await prisma.exerciseTemplate.findUnique({
    where: { id },
    select: { ownerId: true, imageUrl: true, videoUrl: true }, // Buscamos URLs atuais
  });

  if (!existing || existing.ownerId !== ownerId) {
    throw new Error("TEMPLATE_NOT_FOUND");
  }

  // Montagem dinâmica do objeto de update
  const data: Parameters<typeof prisma.exerciseTemplate.update>[0]["data"] & Record<string, unknown> = {};

  if (dataFields.name !== undefined) data.name = dataFields.name.trim();

  if (dataFields.description !== undefined)
    data.description =
      dataFields.description === null ? null : dataFields.description.trim();

  const filesToDelete: string[] = [];

  // Tratamento de VÍDEO com deleção
  if (dataFields.videoUrl !== undefined) {
    const newVideoUrl =
      dataFields.videoUrl === null ? null : dataFields.videoUrl.trim();
    data.videoUrl = newVideoUrl;

    // Se o vídeo mudou (ou foi removido) e existia um anterior, marca para deleção no UploadThing
    if (existing.videoUrl && existing.videoUrl !== newVideoUrl) {
      filesToDelete.push(existing.videoUrl);
    }
  }

  // Tratamento de IMAGEM com deleção
  if (dataFields.imageUrl !== undefined) {
    const newImageUrl =
      dataFields.imageUrl === null ? null : dataFields.imageUrl.trim();
    data.imageUrl = newImageUrl;

    // Se a imagem mudou (ou foi removida) e existia uma anterior, marca para deleção no UploadThing
    if (existing.imageUrl && existing.imageUrl !== newImageUrl) {
      filesToDelete.push(existing.imageUrl);
    }
  }

  if (dataFields.tips !== undefined)
    data.tips = dataFields.tips === null ? null : dataFields.tips.trim();

  if (dataFields.primaryMuscle !== undefined) {
    data.primaryMuscle = dataFields.primaryMuscle
      ? normalizePrimaryMuscle(dataFields.primaryMuscle)
      : "OUTRO";
  }

  if (dataFields.secondaryMuscles !== undefined) {
    if (
      dataFields.secondaryMuscles === null ||
      (Array.isArray(dataFields.secondaryMuscles) &&
        dataFields.secondaryMuscles.length === 0)
    ) {
      data.secondaryMuscles = null;
    } else if (Array.isArray(dataFields.secondaryMuscles)) {
      data.secondaryMuscles = (dataFields.secondaryMuscles as string[]).join(
        ","
      );
    }
  }

  if (dataFields.isPublic !== undefined && role === "ADMIN") {
    data.isPublic = dataFields.isPublic;
  }

  if (dataFields.exerciseType !== undefined) {
    const eType = (dataFields.exerciseType === "DROP_SET" || dataFields.exerciseType === "PYRAMID" || dataFields.exerciseType === "SUPERSET")
      ? dataFields.exerciseType
      : "NORMAL";
    data.exerciseType = eType;
  }

  if (dataFields.exerciseTypeConfig !== undefined) {
    data.exerciseTypeConfig = dataFields.exerciseTypeConfig as Parameters<
      typeof prisma.exerciseTemplate.update
    >[0]["data"]["exerciseTypeConfig"];
  }

  const updated = await prisma.exerciseTemplate.update({
    where: { id },
    data,
  });
  if (filesToDelete.length > 0) {
    await deleteUploadThingFiles(filesToDelete);
  }

  return updated;
}

export async function deleteExerciseTemplateForOwner(options: {
  id: number;
  ownerId: string;
}) {
  const { id, ownerId } = options;
  const existing = await prisma.exerciseTemplate.findUnique({ where: { id } });

  if (!existing || existing.ownerId !== ownerId) {
    throw new Error("TEMPLATE_NOT_FOUND");
  }

  await deleteUploadThingFiles([existing.imageUrl, existing.videoUrl]);
  await prisma.exerciseTemplate.delete({ where: { id } });
}

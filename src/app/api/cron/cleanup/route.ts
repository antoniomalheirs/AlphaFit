import { prisma } from "@/lib/prisma";
import { UTApi } from "uploadthing/server";
import { getUploadThingFileKey } from "@/lib/uploadthingUrls";
import { apiHandler } from "@/lib/api-handler";
import { ok, jsonError, serverError, unauthorized } from "@/lib/httpResponses";

// Inicializa a API do UploadThing
const utapi = new UTApi();

async function GET_impl(req: Request) {
  // 1. Segurança: Verifica o header Authorization enviado pela Vercel
  const authHeader = req.headers.get("authorization");

  // Bloqueia completamente se o segredo não estiver configurado, evitando rota pública.
  const cronSecret = process.env.CRON_SECRET ?? process.env.Crontab_TOKEN;
  if (!cronSecret) {
    console.error("Cron cleanup blocked: CRON_SECRET is not set.");
    return jsonError({ code: "cron_secret_not_configured", message: "Cron secret not configured", status: 503 });
  }

  // Se a variável de ambiente estiver definida, EXIGE que o header bata
  if (authHeader !== `Bearer ${cronSecret}`) {
    return unauthorized("Unauthorized");
  }

  try {
    const validKeys = new Set<string>();
    const oneDayAgo = Date.now() - 24 * 60 * 60 * 1000;
    // Read database references in bounded batches to avoid loading whole tables at once.
    let userCursor: string | undefined;
    while (true) {
      const users = await prisma.user.findMany({
        select: { id: true, image: true },
        where: {
          OR: [
            { image: { contains: "utfs.io" } },
            { image: { contains: "ufs.sh" } },
            { image: { contains: "uploadthing.com" } },
          ],
        },
        orderBy: { id: "asc" },
        ...(userCursor ? { cursor: { id: userCursor }, skip: 1 } : {}),
        take: 500,
      });
      for (const user of users) {
        const key = getUploadThingFileKey(user.image);
        if (key) validKeys.add(key);
      }
      if (users.length < 500) break;
      userCursor = users[users.length - 1].id;
    }

    let exerciseCursor: number | undefined;
    while (true) {
      const exercises = await prisma.exerciseTemplate.findMany({
        select: { id: true, imageUrl: true, videoUrl: true },
        where: {
          OR: [
            { imageUrl: { contains: "utfs.io" } },
            { imageUrl: { contains: "ufs.sh" } },
            { imageUrl: { contains: "uploadthing.com" } },
            { videoUrl: { contains: "utfs.io" } },
            { videoUrl: { contains: "ufs.sh" } },
            { videoUrl: { contains: "uploadthing.com" } },
          ],
        },
        orderBy: { id: "asc" },
        ...(exerciseCursor ? { cursor: { id: exerciseCursor }, skip: 1 } : {}),
        take: 500,
      });
      for (const exercise of exercises) {
        const imageKey = getUploadThingFileKey(exercise.imageUrl);
        const videoKey = getUploadThingFileKey(exercise.videoUrl);
        if (imageKey) validKeys.add(imageKey);
        if (videoKey) validKeys.add(videoKey);
      }
      if (exercises.length < 500) break;
      exerciseCursor = exercises[exercises.length - 1].id;
    }

    // Traverse all UploadThing pages before deleting, so deletion cannot shift offsets mid-scan.
    const filesToDelete: string[] = [];
    const pageSize = 500;
    let offset = 0;
    let hasMore = true;
    while (hasMore) {
      const page = await utapi.listFiles({ limit: pageSize, offset });
      for (const file of page.files) {
        if (!validKeys.has(file.key) && file.uploadedAt <= oneDayAgo) filesToDelete.push(file.key);
      }
      offset += page.files.length;
      hasMore = page.hasMore && page.files.length > 0;
    }

    for (let i = 0; i < filesToDelete.length; i += pageSize) {
      await utapi.deleteFiles(filesToDelete.slice(i, i + pageSize));
    }

    return ok({
      message: filesToDelete.length ? "Limpeza concluída com sucesso." : "Nenhum arquivo órfão encontrado.",
      scannedFiles: offset,
      deletedCount: filesToDelete.length,
      validDbKeys: validKeys.size,
    });
  } catch (error) {
    console.error("Erro no Cron de limpeza:", error);
    return serverError("Internal Server Error");
  }
}

// Padronização: apiHandler para catch + responses consistentes
export const GET = apiHandler(GET_impl);

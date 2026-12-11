import { createUploadthing, type FileRouter } from "uploadthing/next";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { UploadThingError } from "uploadthing/server";

const f = createUploadthing();

const auth = async () => {
  const session = await getServerSession(authOptions);
  // Se não tiver sessão, retorna null
  if (!session?.user) return null;
  return { id: session.user.id };
};

export const ourFileRouter = {
  // Rota para Imagens
  imageUploader: f(
    { image: { maxFileSize: "4MB", maxFileCount: 1 } },
    { awaitServerData: false }
  )
    .middleware(async () => {
      const user = await auth();
      if (!user) throw new UploadThingError("Unauthorized");
      return { userId: user.id };
    })
    .onUploadComplete(async ({ metadata, file }) => {
      // Retorna os metadados para que o cliente possa usar (ex: URL)
      return { uploadedBy: metadata.userId, url: file.ufsUrl };
    }),

  // Rota para Vídeos
  videoUploader: f(
    { video: { maxFileSize: "64MB", maxFileCount: 1 } },
    { awaitServerData: false }
  )
    .middleware(async () => {
      const user = await auth();
      if (!user) throw new UploadThingError("Unauthorized");
      return { userId: user.id };
    })
    .onUploadComplete(async ({ metadata, file }) => {
      // Retorna os metadados para que o cliente possa usar
      return { uploadedBy: metadata.userId, url: file.ufsUrl };
    }),
} satisfies FileRouter;

export type OurFileRouter = typeof ourFileRouter;

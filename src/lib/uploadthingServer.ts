import { UTApi } from "uploadthing/server";
import { getUploadThingFileKey } from "@/lib/uploadthingUrls";

const utapi = new UTApi();

export async function deleteUploadThingFiles(
  urls: Array<string | null | undefined>
): Promise<{ success: boolean; deletedCount: number; requestedCount: number }> {
  const keys = [...new Set(urls.map(getUploadThingFileKey).filter((key): key is string => key !== null))];
  if (keys.length === 0) {
    return { success: true, deletedCount: 0, requestedCount: 0 };
  }

  const result = await utapi.deleteFiles(keys);
  return {
    success: result.success && result.deletedCount === keys.length,
    deletedCount: result.deletedCount,
    requestedCount: keys.length,
  };
}

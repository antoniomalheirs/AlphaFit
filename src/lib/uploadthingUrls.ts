const UPLOADTHING_LEGACY_HOSTS = new Set(["utfs.io", "uploadthing.com"]);

export function getUploadThingFileKey(value: string | null | undefined): string | null {
  if (!value) return null;

  try {
    const url = new URL(value);
    const hostname = url.hostname.toLowerCase();
    const isCurrentHost = hostname.endsWith(".ufs.sh") && hostname.split(".").length === 3;
    if (
      url.protocol !== "https:" ||
      (!UPLOADTHING_LEGACY_HOSTS.has(hostname) && !isCurrentHost) ||
      !url.pathname.startsWith("/f/")
    ) {
      return null;
    }

    const encodedKey = url.pathname.slice(3).split("/")[0];
    if (!encodedKey) return null;
    return decodeURIComponent(encodedKey);
  } catch {
    return null;
  }
}

export function isUploadThingFileUrl(value: string | null | undefined): boolean {
  return getUploadThingFileKey(value) !== null;
}

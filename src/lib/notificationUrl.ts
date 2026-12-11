/**
 * Notifications may only navigate within the application origin.
 * Requiring a root-relative path rejects absolute and protocol-relative URLs.
 */
export function isSafeNotificationPath(value: string): boolean {
  if (!value.startsWith("/") || value.startsWith("//") || value.includes("\\")) {
    return false;
  }

  if (/[\u0000-\u001f\u007f]/.test(value)) return false;

  try {
    const resolved = new URL(value, "https://alphafit.invalid");
    return resolved.origin === "https://alphafit.invalid";
  } catch {
    return false;
  }
}

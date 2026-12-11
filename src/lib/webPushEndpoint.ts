const ALLOWED_PUSH_HOSTS = new Set([
  "fcm.googleapis.com",
  "updates.push.services.mozilla.com",
  "web.push.apple.com",
]);

/** Accept only HTTPS endpoints operated by supported browser push services. */
export function isAllowedWebPushEndpoint(value: string): boolean {
  try {
    const url = new URL(value);
    const host = url.hostname.toLowerCase();
    const allowedHost = ALLOWED_PUSH_HOSTS.has(host) || host.endsWith(".notify.windows.com");

    return url.protocol === "https:" &&
      !url.username &&
      !url.password &&
      (!url.port || url.port === "443") &&
      allowedHost;
  } catch {
    return false;
  }
}

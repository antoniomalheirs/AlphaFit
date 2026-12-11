import { randomUUID } from "node:crypto";
import { getClientIp, getUserAgent } from "@/lib/rateLimit";

export type RequestContext = {
  requestId: string;
  ip: string;
  userAgent: string;
};

export function createRequestContext(
  req: Request | { headers?: Headers | Record<string, string | string[] | undefined>; ip?: string | null },
  opts?: { requestId?: string },
): RequestContext {
  const requestId = opts?.requestId ?? randomUUID();
  const ip = getClientIp(req);
  const userAgent = getUserAgent(req);

  return { requestId, ip, userAgent };
}

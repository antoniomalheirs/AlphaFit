import { assertSameOrigin } from "@/lib/csrf";
import { jsonError } from "@/lib/httpResponses";
import {
  buildRateLimitKey,
  checkRateLimit,
  rateLimitHeaders,
  type CriticalRoute,
} from "@/lib/rateLimit";

/**
 * Applies the same-origin and per-IP/per-user limits to sensitive account
 * mutations. In production, unavailable shared rate limiting fails closed.
 */
export async function guardAccountMutation(
  request: Request,
  userId: string,
  route: CriticalRoute,
  options: { limit: number; windowMs: number },
): Promise<Response | null> {
  const originError = assertSameOrigin(request);
  if (originError) return originError;

  const [ipLimit, userLimit] = await Promise.all([
    checkRateLimit({
      key: buildRateLimitKey(route, request),
      ...options,
    }),
    checkRateLimit({
      key: buildRateLimitKey(route, request, userId),
      ...options,
    }),
  ]);

  const exceeded = [ipLimit, userLimit].find((result) => !result.ok);
  if (!exceeded) return null;

  return jsonError({
    code: "rate_limited",
    message: "Muitas tentativas. Aguarde antes de tentar novamente.",
    status: 429,
    headers: rateLimitHeaders(exceeded),
  });
}

import { createHash } from "node:crypto";
import { checkRateLimit } from "@/lib/rateLimit";
import { getValidatedTOTPTimeStep } from "@/lib/totp";

export type TOTPConsumeResult = "accepted" | "invalid" | "replayed" | "unavailable";

/**
 * Validates a web-login TOTP and atomically consumes its time step through the
 * shared rate-limit backend. Production fails closed when that backend is down.
 */
export async function consumeWebLoginTOTP(
  userId: string,
  secret: string,
  token: string,
): Promise<TOTPConsumeResult> {
  const timeStep = getValidatedTOTPTimeStep(secret, token);
  if (timeStep === null) return "invalid";

  const userKey = createHash("sha256").update(userId).digest("hex").slice(0, 24);
  const result = await checkRateLimit({
    key: `totp-consume:${userKey}:${timeStep.toString()}`,
    limit: 1,
    windowMs: 4 * 60_000,
  });

  if (result.backend === "unavailable") return "unavailable";
  return result.ok ? "accepted" : "replayed";
}

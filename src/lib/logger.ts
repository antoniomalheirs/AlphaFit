// src/lib/logger.ts
// Enterprise-grade logging with Logtail integration

import { Logtail } from "@logtail/node";

export type LogLevel = "info" | "warn" | "error" | "debug";

// Initialize Logtail if token is configured
// We define it outside to be reused
let logtail: Logtail | null = null;

try {
  if (process.env.LOGTAIL_TOKEN) {
    logtail = new Logtail(process.env.LOGTAIL_TOKEN, {
      sendLogsToConsoleOutput: false, // We handle console output ourselves
      ignoreExceptions: true, // Don't crash on network errors
      endpoint: process.env.LOGTAIL_ENDPOINT // Support for custom endpoint (e.g. EU region)
    });
  }
} catch (err) {
  console.error('[Logger] Failed to initialize Logtail:', err);
}

// Log to console in development for debugging
const isDev = process.env.NODE_ENV === "development";

// Sensitive fields to redact
const SENSITIVE_FIELDS = [
  "password",
  "passwordHash",
  "secret",
  "token",
  "authorization",
  "cookie",
  "apiKey",
  "api_key",
  "accessToken",
  "refreshToken",
  "twoFactorSecret",
  "email",
  "ipAddress",
  "clientIp",
  "userAgent",
];

const REDACTED = "[REDACTED]";

/**
 * Recursively sanitize sensitive data from log payloads
 */
function sanitize(obj: unknown, depth = 0): unknown {
  // Prevent infinite recursion
  if (depth > 10) return "[MAX_DEPTH]";

  if (obj === null || obj === undefined) return obj;

  if (typeof obj === "string") {
    // Redact if it looks like a JWT or long token
    if (obj.length > 100 && /^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/.test(obj)) {
      return REDACTED;
    }
    return obj;
  }

  if (Array.isArray(obj)) {
    return obj.map((item) => sanitize(item, depth + 1));
  }

  if (typeof obj === "object") {
    const sanitized: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(obj as Record<string, unknown>)) {
      const lowerKey = key.toLowerCase();
      if (
        lowerKey === "ip" ||
        SENSITIVE_FIELDS.some((field) => lowerKey.includes(field.toLowerCase()))
      ) {
        sanitized[key] = REDACTED;
      } else {
        sanitized[key] = sanitize(value, depth + 1);
      }
    }
    return sanitized;
  }

  return obj;
}

/**
 * Core logging function
 */
export function logEvent(
  level: LogLevel,
  event: string,
  meta?: Record<string, unknown>
) {
  const timestamp = new Date().toISOString();
  const sanitizedMeta = sanitize(meta) as Record<string, unknown> | undefined;

  const payload = {
    level,
    event,
    timestamp,
    env: process.env.NODE_ENV,
    ...sanitizedMeta,
  };

  // Console output (structured JSON)
  const serialized = JSON.stringify(payload);

  switch (level) {
    case "error":
      console.error(serialized);
      break;
    case "warn":
      console.warn(serialized);
      break;
    case "debug":
      if (isDev) console.debug(serialized);
      break;
    default:
      console.log(serialized);
  }

  // Send to Logtail if configured (non-blocking)
  if (logtail) {
    const logtailPayload = { event, ...sanitizedMeta };

    // Fire and forget, but catch errors to prevent console spam
    // We use a promise wrapper to ensure it doesn't block or throw
    Promise.resolve().then(async () => {
      try {
        if (!logtail) return;

        switch (level) {
          case "error":
            await logtail.error(event, logtailPayload);
            break;
          case "warn":
            await logtail.warn(event, logtailPayload);
            break;
          case "debug":
            await logtail.debug(event, logtailPayload);
            break;
          default:
            await logtail.info(event, logtailPayload);
        }
      } catch (err: unknown) {
        // Silently fail authentication errors to avoid infinite loops or spam
        // 401 Unauthorized is common when token is invalid
        const e = err as { message?: string; status?: number };
        if (e?.message?.includes('Unauthorized') || e?.status === 401) {
          // Ignore auth errors to prevent log spam
        } else {
          // Only log unexpected logger errors to console (but prevent infinite loop)
          // console.error('[Logger] Failed to send log to Logtail:', err.message);
        }
      }
    });
  }
}

/**
 * Log an error event
 */
export function logError(event: string, meta?: Record<string, unknown>) {
  logEvent("error", event, meta);
}

/**
 * Log an info event
 */
export function logInfo(event: string, meta?: Record<string, unknown>) {
  logEvent("info", event, meta);
}

/**
 * Log a warning event
 */
export function logWarn(event: string, meta?: Record<string, unknown>) {
  logEvent("warn", event, meta);
}

/**
 * Log a debug event (only in development)
 */
export function logDebug(event: string, meta?: Record<string, unknown>) {
  logEvent("debug", event, meta);
}

/**
 * Flush all pending logs to Logtail
 * Call this before serverless function terminates
 */
export async function flushLogs(): Promise<void> {
  if (logtail) {
    try {
      await logtail.flush();
    } catch {
      // Ignore flush errors
    }
  }
}

/**
 * Check if Logtail is configured
 */
export function isLogtailEnabled(): boolean {
  return logtail !== null;
}

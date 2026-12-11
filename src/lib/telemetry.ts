const performance = globalThis.performance;

import { logError, logInfo } from "@/lib/logger";

type SpanStatus = "ok" | "error";

type Span = {
  end: (status: SpanStatus, extraMeta?: Record<string, unknown>) => void;
};

function roundDuration(ms: number): number {
  return Math.round(ms * 100) / 100;
}

/**
 * Pequeno helper de tracing para rotas API e utilitários.
 * Não depende de um backend externo (ex.: OpenTelemetry),
 * mas emite eventos estruturados com duração para inspeção/alerta.
 */
export function startSpan(
  name: string,
  baseMeta?: Record<string, unknown>,
): Span {
  const startedAt = performance.now();
  const meta = baseMeta ?? {};

  return {
    end(status: SpanStatus, extraMeta?: Record<string, unknown>) {
      const durationMs = roundDuration(performance.now() - startedAt);
      const payload = { span: name, durationMs, status, ...meta, ...extraMeta };

      if (status === "error") {
        logError("trace.span", payload);
        return;
      }

      logInfo("trace.span", payload);
    },
  };
}

export function startApiSpan(
  name: string,
  opts?: { route?: string; requestId?: string; ip?: string; userAgent?: string },
): Span {
  return startSpan(name, {
    route: opts?.route,
    requestId: opts?.requestId,
    ip: opts?.ip,
    userAgent: opts?.userAgent,
  });
}

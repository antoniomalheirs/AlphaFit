import { NextResponse } from "next/server";
import { ZodError, ZodSchema, type ZodIssue } from "zod";
import { logError } from "@/lib/logger";
import { startApiSpan } from "@/lib/telemetry";
import { jsonError } from "@/lib/httpResponses";
import { AppError } from "@/lib/api-handler";

// Keep a single import surface for common API helpers
export { assertSameOrigin } from "@/lib/csrf";

/**
 * Helper para validar o corpo da requisição com Zod.
 * Retorna { data, errorResponse }.
 * Se errorResponse existir, a requisição deve ser interrompida.
 */
export async function parseBody<T>(
  req: Request,
  schema: ZodSchema<T>,
  opts?: { requestId?: string; route?: string; maxBytes?: number }
): Promise<{ data: T; errorResponse?: NextResponse }> {
  const span = startApiSpan("parseBody", {
    route: opts?.route ?? req.url,
    requestId: opts?.requestId,
  });

  try {
    const maxBytes = opts?.maxBytes ?? 64 * 1024; // 64KB default
    const contentLength = req.headers.get("content-length");
    if (contentLength) {
      const n = Number(contentLength);
      if (Number.isFinite(n) && n > maxBytes) {
        span.end("error", { reason: "payload_too_large", contentLength: n, maxBytes });
        return {
          data: undefined as unknown as T,
          errorResponse: jsonError({
            code: "payload_too_large",
            message: "Corpo da requisição muito grande.",
            status: 413,
            requestId: opts?.requestId,
            details: { maxBytes },
          }),
        };
      }
    }

    if (!req.body) {
      throw new SyntaxError("Request body is missing");
    }

    const reader = req.body.getReader();
    const chunks: Uint8Array[] = [];
    let size = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > maxBytes) {
        await reader.cancel().catch(() => undefined);
        span.end("error", { reason: "payload_too_large", size, maxBytes });
        return {
          data: undefined as unknown as T,
          errorResponse: jsonError({
            code: "payload_too_large",
            message: "Corpo da requisição muito grande.",
            status: 413,
            requestId: opts?.requestId,
            details: { maxBytes },
          }),
        };
      }
      chunks.push(value);
    }

    const bytes = new Uint8Array(size);
    let offset = 0;
    for (const chunk of chunks) {
      bytes.set(chunk, offset);
      offset += chunk.byteLength;
    }
    const body = JSON.parse(new TextDecoder().decode(bytes));
    const data = schema.parse(body);
    span.end("ok", { size });
    return { data };
  } catch (error) {
    if (error instanceof ZodError) {
      // FIX: Usamos apenas .issues, que é a propriedade oficial e tipada do ZodError.
      const issues = error.issues;

      logError("parseBody.validation_error", {
        route: opts?.route ?? req.url,
        requestId: opts?.requestId,
        issues,
      });

      span.end("error", { reason: "validation_error", issueCount: issues.length });

      return {
        // Truque para o TypeScript: Retornamos undefined forçado como T,
        // mas o consumidor SEMPRE deve checar if(errorResponse) antes de usar data.
        data: undefined as unknown as T,
        errorResponse: jsonError({
          code: "invalid_body",
          message: "Dados inválidos",
          requestId: opts?.requestId,
          status: 400,
          details: issues.map((issue: ZodIssue) => ({
            field: issue.path ? issue.path.join(".") : "campo_desconhecido",
            message: issue.message,
          })),
        }),
      };
    }

    logError("parseBody.parse_error", {
      route: opts?.route ?? req.url,
      requestId: opts?.requestId,
      message: (error as Error)?.message,
    });

    span.end("error", { reason: "parse_error", message: (error as Error)?.message });

    return {
      data: undefined as unknown as T,
      errorResponse: jsonError({
        code: "invalid_json",
        message: "JSON inválido ou corpo da requisição malformado.",
        status: 400,
        requestId: opts?.requestId,
      }),
    };
  }
}

/**
 * Parse numeric route/search params defensively.
 *
 * Prefer using this instead of `Number(...)` so we don't accidentally
 * accept `NaN`, floats or negative ids.
 */
export function parseIntParam(value: string | null, name: string): number {
  const n = value == null || value === "" ? NaN : Number(value);
  if (!Number.isFinite(n) || !Number.isInteger(n) || n <= 0) {
    throw new AppError("invalid_parameter", `Invalid parameter: ${name}`, 400);
  }
  return n;
}

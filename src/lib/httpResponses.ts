import { NextResponse } from "next/server";


export type ErrorResponseOptions = {
  status?: number;
  /** Machine-friendly error code (ex: "BAD_REQUEST", "FORBIDDEN") */
  code: string;
  /** Human-friendly message */
  message?: string;
  requestId?: string;
  headers?: HeadersInit;
  details?: unknown;
};

export type SuccessResponseOptions = {
  status?: number;
  requestId?: string;
  headers?: HeadersInit;
};

/**
 * Standard success payload:
 * { ok: true, data, requestId? }
 */
export function jsonSuccess<T>(data: T, opts: SuccessResponseOptions = {}) {
  const { status = 200, requestId, headers } = opts;
  return NextResponse.json(
    { ok: true, data, requestId },
    {
      status,
      headers,
    }
  );
}

/**
 * Standard error payload:
 * { ok: false, error: { code, message?, details? }, requestId? }
 */
export function jsonError(opts: ErrorResponseOptions): NextResponse;
// Back-compat: jsonError(message, status?, details?)
export function jsonError(message: string, status?: number, details?: unknown): NextResponse;
export function jsonError(
  a: ErrorResponseOptions | string,
  b?: number,
  c?: unknown
): NextResponse {
  const o: ErrorResponseOptions =
    typeof a === "string"
      ? { status: b ?? 400, code: "ERROR", message: a, details: c }
      : a;

  const {
    status = 400,
    code,
    message,
    requestId,
    headers,
    details,
  } = o;

  return NextResponse.json(
    {
      ok: false,
      error: {
        code,
        message: message ?? undefined,
        details: details ?? undefined,
      },
      requestId: requestId ?? undefined,
    },
    {
      status,
      headers,
    }
  );
}

// Convenience aliases (padronização)
export function ok<T>(data: T, opts: Omit<SuccessResponseOptions, "status"> = {}) {
  return jsonSuccess(data, { ...opts, status: 200 });
}

export function created<T>(data: T, opts: Omit<SuccessResponseOptions, "status"> = {}) {
  return jsonSuccess(data, { ...opts, status: 201 });
}

export function noContent(opts: Omit<SuccessResponseOptions, "status"> = {}) {
  // 204 must not include a response body.
  return new NextResponse(null, { status: 204, headers: opts.headers });
}

export function badRequest(message = "Bad Request", details?: unknown) {
  return jsonError({ status: 400, code: "BAD_REQUEST", message, details });
}

export function unauthorized(message = "Unauthorized", details?: unknown) {
  return jsonError({ status: 401, code: "UNAUTHORIZED", message, details });
}

export function forbidden(message = "Forbidden", details?: unknown) {
  return jsonError({ status: 403, code: "FORBIDDEN", message, details });
}

export function notFound(message = "Not Found", details?: unknown) {
  return jsonError({ status: 404, code: "NOT_FOUND", message, details });
}

export function methodNotAllowed(message = "Method Not Allowed", details?: unknown) {
  return jsonError({ status: 405, code: "METHOD_NOT_ALLOWED", message, details });
}

export function conflict(message = "Conflict", details?: unknown) {
  return jsonError({ status: 409, code: "CONFLICT", message, details });
}

export function tooManyRequests(message = "Too Many Requests", details?: unknown) {
  return jsonError({ status: 429, code: "RATE_LIMIT", message, details });
}

export function serverError(message = "Internal Server Error", details?: unknown) {
  return jsonError({ status: 500, code: "INTERNAL_ERROR", message, details });
}

// src/app/api/client-tasks/[id]/day-done/route.ts
// Toggle done/undone for a given day.
// Sweep 3: rate limit + audit.

import type { NextRequest } from "next/server";
import { z } from "zod";

import { apiHandler } from "@/lib/api-handler";
import { parseBody, parseIntParam } from "@/lib/api-utils";
import { assertSameOrigin } from "@/lib/csrf";
import { jsonError, ok, forbidden, notFound } from "@/lib/httpResponses";
import { requireUser } from "@/lib/authz";
import { toggleTaskDayDone } from "@/features/tasks/server/clientTaskService";
import {
  buildRateLimitKey,
  checkRateLimit,
  rateLimitHeaders,
} from "@/lib/rateLimit";
import { createRequestContext } from "@/lib/requestContext";
import { parseDailyDone } from "@/lib/schemas";
import { logAudit } from "@/lib/audit";
import { processClientTaskDayGamificationReward } from "@/features/training-sessions/server/trainingSessionService";

type RouteContext = { params: Promise<{ id: string }> };

// Aceita formatos curto, longo ou string livre (legacy)
const DayEnum = z.enum([
  "0", "1", "2", "3", "4", "5", "6",
  "SUNDAY",
  "MONDAY",
  "TUESDAY",
  "WEDNESDAY",
  "THURSDAY",
  "FRIDAY",
  "SATURDAY",
  "SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT",
  "DOM", "SEG", "TER", "QUA", "QUI", "SEX", "SAB", "SÁB",
]);

function parseDoneBoolean(value: unknown): unknown {
  if (typeof value !== "string") return value;
  const normalized = value.trim().toLowerCase();
  if (normalized === "true") return true;
  if (normalized === "false") return false;
  return value;
}

/**
 * 🔒 SCHEMA FINAL
 * - aceita `done` (novo)
 * - aceita `doneForDay` (compat com front atual)
 * - exige que pelo menos um exista
 */
const schema = z
  .object({
    day: DayEnum.optional(),
    done: z.preprocess(parseDoneBoolean, z.boolean()).optional(),
    doneForDay: z.preprocess(parseDoneBoolean, z.boolean()).optional(),
  })
  .refine(
    (v) => typeof v.done !== "undefined" || typeof v.doneForDay !== "undefined",
    {
      message: "Missing 'done' or 'doneForDay'",
      path: ["done"],
    }
  );

type NormalizedDay =
  | "SUNDAY"
  | "MONDAY"
  | "TUESDAY"
  | "WEDNESDAY"
  | "THURSDAY"
  | "FRIDAY"
  | "SATURDAY";

function normalizeDay(day: z.infer<typeof schema>["day"]): NormalizedDay {
  if (!day) {
    const idx = new Date().getDay();
    return [
      "SUNDAY",
      "MONDAY",
      "TUESDAY",
      "WEDNESDAY",
      "THURSDAY",
      "FRIDAY",
      "SATURDAY",
    ][idx] as NormalizedDay;
  }

  const raw = String(day).trim().toUpperCase();

  if (
    raw === "SUNDAY" ||
    raw === "MONDAY" ||
    raw === "TUESDAY" ||
    raw === "WEDNESDAY" ||
    raw === "THURSDAY" ||
    raw === "FRIDAY" ||
    raw === "SATURDAY"
  ) {
    return raw as NormalizedDay;
  }

  const map: Record<string, NormalizedDay> = {
    SUN: "SUNDAY",
    MON: "MONDAY",
    TUE: "TUESDAY",
    WED: "WEDNESDAY",
    THU: "THURSDAY",
    FRI: "FRIDAY",
    SAT: "SATURDAY",

    DOM: "SUNDAY",
    SEG: "MONDAY",
    TER: "TUESDAY",
    QUA: "WEDNESDAY",
    QUI: "THURSDAY",
    SEX: "FRIDAY",
    SAB: "SATURDAY",
    "SÁB": "SATURDAY",
  };

  if (/^[0-6]$/.test(raw)) {
    return [
      "SUNDAY",
      "MONDAY",
      "TUESDAY",
      "WEDNESDAY",
      "THURSDAY",
      "FRIDAY",
      "SATURDAY",
    ][Number(raw)] as NormalizedDay;
  }

  const key = raw.slice(0, 3);
  return map[raw] || map[key] || "MONDAY";
}

async function POST_impl(req: NextRequest, context: RouteContext) {
  const originErr = assertSameOrigin(req);
  if (originErr) return originErr;

  const ctx = createRequestContext(req);

  const parsed = await parseBody(req, schema);
  if (parsed.errorResponse) return parsed.errorResponse;

  const { user } = await requireUser(["CLIENT"]);

  // Rate limit
  const rl = await checkRateLimit({
    key: buildRateLimitKey("day-done", req, `${user.id}`),
    limit: 90,
    windowMs: 60_000,
  });

  if (!rl.ok) {
    await logAudit({
      action: "CLIENT_TASK_DAY_DONE_SET",
      actorId: user.id,
      actorRole: user.role,
      targetType: "CLIENT_TASK",
      targetId: "day-done",
      requestId: ctx.requestId,
      ip: ctx.ip,
      userAgent: ctx.userAgent,
      metadata: { result: "RATE_LIMITED", backend: rl.backend },
    });

    return jsonError({
      code: "rate_limited",
      message: "Muitas tentativas. Tente novamente em instantes.",
      status: 429,
      requestId: ctx.requestId,
      headers: { ...rateLimitHeaders(rl) },
    });
  }

  const { id: idStr } = await context.params;
  const taskId = parseIntParam(idStr, "id");

  // 🔥 AQUI ESTAVA O BUG: true nunca chegava
  const done =
    typeof parsed.data.done !== "undefined"
      ? parsed.data.done
      : parsed.data.doneForDay!;

  const day = normalizeDay(parsed.data.day);

  try {
    const { task: updated, changed, gamificationJobId } = await toggleTaskDayDone({
      taskId,
      userId: user.id,
      day,
      done,
    });

    // The reward job is inserted in the same transaction as the task update.
    let gamification = null;
    let gamificationPending = false;
    if (done && changed && gamificationJobId) {
      const reward = await processClientTaskDayGamificationReward(gamificationJobId);
      gamification = reward.gamification;
      gamificationPending = reward.pending;
    }

    await logAudit({
      action: "CLIENT_TASK_DAY_DONE_SET",
      actorId: user.id,
      actorRole: user.role,
      targetType: "CLIENT_TASK",
      targetId: taskId,
      requestId: ctx.requestId,
      ip: ctx.ip,
      userAgent: ctx.userAgent,
      metadata: { day, done, result: "OK", gamificationPending },
    });

    return ok(
      {
        ...updated,
        dailyDone: parseDailyDone(updated.dailyDone),
        gamification,
        gamificationPending,
      },
      { headers: { ...rateLimitHeaders(rl) } }
    );
  } catch (e) {
    const err = e as Error & { name?: string };
    if (err?.name === "ForbiddenError" || String(err?.message || "") === "FORBIDDEN") return forbidden();
    if (String(err?.message || "").includes("NOT_FOUND"))
      return notFound("Not found");
    throw e;
  }
}

export const POST = apiHandler(POST_impl);
export const PUT = apiHandler(POST_impl);

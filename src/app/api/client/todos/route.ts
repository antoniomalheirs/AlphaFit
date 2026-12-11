// src/app/api/client/todos/route.ts
import { z } from "zod";

import { apiHandler } from "@/lib/api-handler";
import { assertSameOrigin, parseBody } from "@/lib/api-utils";
import { ok, created, badRequest } from "@/lib/httpResponses";
import { requireUser } from "@/lib/authz";

import { listTodosForUser, createTodoForUser } from "@/features/todos/server/todoService";

const createTodoSchema = z.object({
  title: z.string().trim().min(1).max(200),
});

export const GET = apiHandler(async (req: Request) => {
  const { user } = await requireUser(["CLIENT"]);
  const searchParams = new URL(req.url).searchParams;
  const cursorParam = searchParams.get("cursor");
  const cursor = cursorParam ? Number(cursorParam) : undefined;
  if (cursorParam && (!Number.isSafeInteger(cursor) || (cursor ?? 0) <= 0)) {
    return badRequest("Invalid cursor");
  }
  const todos = await listTodosForUser(user.id, { cursor });
  return ok(todos);
});

export const POST = apiHandler(async (req: Request) => {
  const csrfError = assertSameOrigin(req);
  if (csrfError) return csrfError;

  const { user } = await requireUser(["CLIENT"]);

  const { data, errorResponse } = await parseBody(req, createTodoSchema, {
    route: "/api/client/todos",
  });
  if (errorResponse) return errorResponse;

  const todo = await createTodoForUser(user.id, data.title);
  return created(todo);
});

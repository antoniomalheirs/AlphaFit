// src/app/api/client/me/route.ts
import { apiHandler } from "@/lib/api-handler";
import { requireUser } from "@/lib/authz";
import { ok, notFound } from "@/lib/httpResponses";
import { getClientUserWithClients } from "@/features/clients/server/clientService";

async function GET_impl() {
  const { user } = await requireUser(["CLIENT"]);
  const dbUser = await getClientUserWithClients(user.id);

  if (!dbUser) return notFound("User not found");
  return ok({ user: dbUser });
}

export const GET = apiHandler(GET_impl);

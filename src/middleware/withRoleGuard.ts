// src/middleware/withRoleGuard.ts
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import type { Role } from "@/features/auth/roles";

/** Protege páginas do portal do cliente (Server Components). */
export async function requireClientRole() {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    redirect("/login");
  }

  const role = (session.user as { role?: Role })?.role;

  if (role !== "CLIENT") {
    redirect("/");
  }
}

/** Helper para pegar o ID do usuário da sessão (Server). */
export async function getSessionUserId() {
  const session = await getServerSession(authOptions);
  return (session?.user as { id?: string })?.id;
}

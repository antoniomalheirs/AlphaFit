// src/app/api/verify-email/route.ts
import { prisma } from "@/lib/prisma";
import { NextRequest, NextResponse } from "next/server";
import { resolveAppUrlOrDefault } from "@/lib/runtimeConfig";
import { apiHandler } from "@/lib/api-handler";

async function GET_impl(req: NextRequest) {
  const url = new URL(req.url);
  const token = url.searchParams.get("token");
  const identifier = url.searchParams.get("identifier");

  if (!token || !identifier) {
    // precisa ser absoluta também
    const origin = resolveAppUrlOrDefault(url);

    return NextResponse.redirect(`${origin}/login?error=invalid_email_token`);
  }

  const verification = await prisma.verificationToken.findUnique({
    where: {
      identifier_token: {
        identifier,
        token,
      },
    },
  });

  if (!verification || verification.expires < new Date()) {
    const origin = resolveAppUrlOrDefault(url);

    return NextResponse.redirect(`${origin}/login?error=invalid_email_token`);
  }

  await prisma.user.update({
    where: { email: identifier },
    data: { emailVerified: new Date() },
  });

  await prisma.verificationToken.delete({
    where: {
      identifier_token: {
        identifier,
        token,
      },
    },
  });

  // 🟢 aqui usamos URL absoluta
  const origin = resolveAppUrlOrDefault(url);

  return NextResponse.redirect(`${origin}/profile?verified=1`);
}

// Padronização: apiHandler para catch + responses consistentes
export const GET = apiHandler(GET_impl);

import type { NextRequest } from "next/server";
import { z } from "zod";

import { apiHandler } from "@/lib/api-handler";
import { requireUser } from "@/lib/authz";
import { ok, notFound } from "@/lib/httpResponses";
import { parseBody, assertSameOrigin } from "@/lib/api-utils";
import { prisma } from "@/lib/prisma";
import { LEVEL_COLORS, LEVEL_TITLES } from "@/lib/xpService";

async function GET_impl() {
  const { user } = await requireUser();

  // Busca dados completos do usuário incluindo image, role, e gamification
  const fullUser = await prisma.user.findUnique({
    where: { id: user.id },
    select: {
      id: true,
      email: true,
      name: true,
      image: true,
      emailVerified: true,
      role: true, // IMPORTANTE para navbar offline
      // Gamification fields
      currentStreak: true,
      longestStreak: true,
      totalWorkouts: true,
      lastTrainingDate: true,
      // XP/Level fields
      xp: true,
      level: true,
      // Security
      twoFactorEnabled: true,
      isPro: true,
    },
  });

  if (!fullUser) {
    return notFound("User not found");
  }

  // Add computed level color and title
  const levelColor = LEVEL_COLORS[fullUser.level] || "#6b7280";
  const levelTitle = LEVEL_TITLES[fullUser.level] || `Nível ${fullUser.level}`;

  return ok({
    ...fullUser,
    levelColor,
    levelTitle,
  });
}

const updateMeSchema = z.object({
  name: z.string().optional(),
  image: z.string().nullable().optional(),
});

async function PUT_impl(req: NextRequest) {
  // CSRF protection
  const csrfError = assertSameOrigin(req);
  if (csrfError) return csrfError;

  const { user } = await requireUser();

  const parsed = await parseBody(req, updateMeSchema);
  if (parsed.errorResponse) return parsed.errorResponse;

  const { name, image } = parsed.data;

  const updated = await prisma.user.update({
    where: { id: user.id },
    data: {
      ...(name !== undefined && { name }),
      ...(image !== undefined && { image }),
    },
    select: {
      id: true,
      email: true,
      name: true,
      image: true,
      emailVerified: true,
    },
  });

  return ok(updated);
}

export const GET = apiHandler(GET_impl);
export const PUT = apiHandler(PUT_impl);


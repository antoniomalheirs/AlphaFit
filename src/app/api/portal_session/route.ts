// src/app/api/portal_session/route.ts
import { NextResponse } from "next/server";

import { prisma } from "@/lib/prisma";
import { stripe } from "@/lib/stripe";
import { assertSameOrigin } from "@/lib/csrf";
import { apiHandler } from "@/lib/api-handler";
import { requireUser } from "@/lib/authz";
import { notFound, serverError } from "@/lib/httpResponses";

async function POST_impl(req: Request) {
  const csrfError = assertSameOrigin(req);
  if (csrfError) return csrfError;

  const { user: authed } = await requireUser(["PROVIDER", "ADMIN"]);
  const mobileClient = /^Bearer\s+/i.test(req.headers.get("authorization") || "");

  const user = await prisma.user.findUnique({
    where: { id: authed.id },
    select: { id: true, stripeCustomerId: true },
  });
  if (!user) return notFound("User not found");

  const customerId = user.stripeCustomerId;
  if (!customerId) {
    return serverError("Stripe customer not found. Please contact support.");
  }

  try {
    const baseUrl = process.env.NEXTAUTH_URL
      || (process.env.NODE_ENV !== "production" ? "http://localhost:3003" : null);
    if (!baseUrl) return serverError("Portal indisponível: origem de retorno não configurada.");
    const session = await stripe.billingPortal.sessions.create({
      customer: customerId,
      return_url: `${baseUrl}/subscription`,
    });

    return mobileClient
      ? NextResponse.json({ url: session.url })
      : NextResponse.redirect(session.url, 303);
  } catch {
    return serverError("Failed to create portal session");
  }
}

export const POST = apiHandler(POST_impl);

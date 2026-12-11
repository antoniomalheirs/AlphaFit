// src/app/api/checkout_sessions/route.ts
import { NextResponse } from "next/server";

import { prisma } from "@/lib/prisma";
import { stripe } from "@/lib/stripe";
import { apiHandler } from "@/lib/api-handler";
import { assertSameOrigin } from "@/lib/csrf";
import { requireUser } from "@/lib/authz";
import { notFound, serverError } from "@/lib/httpResponses";
import { logError } from "@/lib/logger";

async function POST_impl(req: Request) {
  const csrfError = assertSameOrigin(req);
  if (csrfError) return csrfError;

  const { user: authed } = await requireUser(["PROVIDER", "ADMIN"]);
  const mobileClient = /^Bearer\s+/i.test(req.headers.get("authorization") || "");

  const user = await prisma.user.findUnique({
    where: { id: authed.id },
    select: { id: true, email: true, name: true, stripeCustomerId: true },
  });
  if (!user) return notFound("User not found");
  if (!process.env.STRIPE_PRO_PRICE_ID || !process.env.STRIPE_SECRET_KEY) {
    return serverError("Checkout indisponível: preço ou Stripe não configurado.");
  }

  try {
    // 1) Ensure Stripe customer
    let customerId = user.stripeCustomerId;

    if (!customerId) {
      const customer = await stripe.customers.create({
        email: user.email,
        name: user.name ?? user.email,
      }, { idempotencyKey: `alphafit-customer-${user.id}` });

      customerId = customer.id;

      await prisma.user.update({
        where: { id: user.id },
        data: { stripeCustomerId: customerId },
      });
    }

    const [activeSubscriptions, trialingSubscriptions] = await Promise.all([
      stripe.subscriptions.list({ customer: customerId, status: "active", limit: 1 }),
      stripe.subscriptions.list({ customer: customerId, status: "trialing", limit: 1 }),
    ]);
    if (activeSubscriptions.data.length > 0 || trialingSubscriptions.data.length > 0) {
      return NextResponse.json({ error: "Já existe uma assinatura ativa para esta conta." }, { status: 409 });
    }

    const openSessions = await stripe.checkout.sessions.list({ customer: customerId, status: "open", limit: 20 });
    const existingSession = openSessions.data.find((session) => session.mode === "subscription" && session.url);
    if (existingSession?.url) {
      return mobileClient
        ? NextResponse.json({ url: existingSession.url })
        : NextResponse.redirect(existingSession.url, 303);
    }

    // 2) Create checkout session; same-minute retries share Stripe's idempotency key.
    const checkoutSession = await stripe.checkout.sessions.create({
      customer: customerId,
      payment_method_types: ["card"],
      mode: "subscription",
      line_items: [
        {
          price: process.env.STRIPE_PRO_PRICE_ID!,
          quantity: 1,
        },
      ],
      success_url: `${process.env.NEXTAUTH_URL}/subscription?success=true`,
      cancel_url: `${process.env.NEXTAUTH_URL}/subscription?canceled=true`,
    }, { idempotencyKey: `alphafit-checkout-${user.id}-${Math.floor(Date.now() / 60_000)}` });

    // Status 303 forces GET after redirect (CloudFront-safe)
    return mobileClient
      ? NextResponse.json({ url: checkoutSession.url })
      : NextResponse.redirect(checkoutSession.url!, 303);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    logError("checkout.error", { message });
    return serverError("Internal Error");
  }
}

export const POST = apiHandler(POST_impl);

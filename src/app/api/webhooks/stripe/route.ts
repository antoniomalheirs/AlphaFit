// src/app/api/webhooks/stripe/route.ts
import { headers } from "next/headers";
import { NextResponse } from "next/server";
import { stripe } from "@/lib/stripe";
import { prisma } from "@/lib/prisma";
import Stripe from "stripe";
import { apiHandler } from "@/lib/api-handler";
import { logInfo, logError } from "@/lib/logger";

async function POST_impl(req: Request) {
  const body = await req.text();
  const signature = (await headers()).get("Stripe-Signature") as string;

  let event: Stripe.Event;

  try {
    if (!process.env.STRIPE_WEBHOOK_SECRET) {
      // Loga para o servidor (não para a resposta pública) o erro de configuração fatal.
      logError("webhook.stripe.fatal", { reason: "STRIPE_WEBHOOK_SECRET is not set" });
      throw new Error("STRIPE_WEBHOOK_SECRET is not set");
    }
    // 1. Validação da Assinatura (Segurança)
    event = stripe.webhooks.constructEvent(
      body,
      signature,
      process.env.STRIPE_WEBHOOK_SECRET
    );
  } catch (error) {
    // Retorna 400 se a assinatura falhar (melhor para o Stripe tentar novamente)
    const message = error instanceof Error ? error.message : "Unknown error";
    logError("webhook.stripe.signature_failed", { message });
    return new NextResponse(`Webhook Error: ${message}`, { status: 400 });
  }

  const dataObject = event.data.object;
  const isUniqueViolation = (error: unknown) =>
    typeof error === "object" && error !== null && "code" in error && error.code === "P2002";

  try {
    const priorEvent = await prisma.stripeWebhookEvent.findUnique({
      where: { eventId: event.id },
      select: { processedAt: true },
    });
    if (priorEvent?.processedAt) return new NextResponse(null, { status: 200 });

    let retrievedSubscription: Stripe.Subscription | undefined;
    let checkoutCustomerId: string | undefined;

    if (event.type === "checkout.session.completed") {
      const session = dataObject as Stripe.Checkout.Session;
      const subscriptionId = typeof session.subscription === "string" ? session.subscription : null;
      const customerId = typeof session.customer === "string" ? session.customer : null;
      if (!subscriptionId || !customerId) {
        throw new Error("Checkout event is missing subscription/customer ID");
      }
      checkoutCustomerId = customerId;
      retrievedSubscription = await stripe.subscriptions.retrieve(subscriptionId);
    } else if (event.type === "customer.subscription.updated") {
      const eventSubscription = dataObject as Stripe.Subscription;
      retrievedSubscription = await stripe.subscriptions.retrieve(eventSubscription.id);
    }

    await prisma.$transaction(async (tx) => {
      await tx.stripeWebhookEvent.create({ data: { eventId: event.id, eventType: event.type } });

      if (event.type === "checkout.session.completed") {
        const subscription = retrievedSubscription;
        if (!subscription || !checkoutCustomerId) {
          throw new Error("Checkout subscription state was not loaded");
        }
        const subscriptionCustomerId = typeof subscription.customer === "string"
          ? subscription.customer
          : subscription.customer.id;
        const isEntitled = subscriptionCustomerId === checkoutCustomerId &&
          ["active", "trialing"].includes(subscription.status);
        await tx.user.updateMany({
          where: {
            stripeCustomerId: checkoutCustomerId,
            OR: [{ stripeSubscriptionId: null }, { stripeSubscriptionId: subscription.id }],
          },
          data: isEntitled
            ? {
                isPro: true,
                stripeSubscriptionId: subscription.id,
                stripeCancelAt: subscription.cancel_at ? new Date(subscription.cancel_at * 1000) : null,
              }
            : { isPro: false, stripeSubscriptionId: null, stripeCancelAt: null },
        });
        logInfo("webhook.stripe.checkout_reconciled", { customerId: checkoutCustomerId, isEntitled });
      } else if (event.type === "customer.subscription.updated") {
        const subscription = retrievedSubscription;
        if (!subscription) throw new Error("Updated subscription state was not loaded");
        const customerId = typeof subscription.customer === "string" ? subscription.customer : subscription.customer.id;
        const isEntitled = ["active", "trialing"].includes(subscription.status);
        await tx.user.updateMany({
          where: {
            stripeCustomerId: customerId,
            OR: [{ stripeSubscriptionId: subscription.id }, ...(isEntitled ? [{ stripeSubscriptionId: null }] : [])],
          },
          data: {
            isPro: isEntitled,
            stripeSubscriptionId: isEntitled ? subscription.id : null,
            stripeCancelAt: subscription.cancel_at ? new Date(subscription.cancel_at * 1000) : null,
            ...(!isEntitled ? { stripeSubscriptionId: null } : {}),
          },
        });
      } else if (event.type === "customer.subscription.deleted") {
        const subscription = dataObject as Stripe.Subscription;
        const customerId = typeof subscription.customer === "string" ? subscription.customer : subscription.customer.id;
        await tx.user.updateMany({
          where: { stripeCustomerId: customerId, stripeSubscriptionId: subscription.id },
          data: { isPro: false, stripeSubscriptionId: null, stripeCancelAt: null },
        });
      }

      await tx.stripeWebhookEvent.update({
        where: { eventId: event.id },
        data: { processedAt: new Date() },
      });
    });
  } catch (error) {
    if (isUniqueViolation(error)) {
      const priorEvent = await prisma.stripeWebhookEvent.findUnique({
        where: { eventId: event.id },
        select: { processedAt: true },
      });
      if (priorEvent?.processedAt) return new NextResponse(null, { status: 200 });
    }
    const message = error instanceof Error ? error.message : "Unknown error";
    logError("webhook.stripe.processing_failed", { eventId: event.id, eventType: event.type, message });
    return new NextResponse("Webhook processing failed", { status: 500 });
  }

  return new NextResponse(null, { status: 200 });
}

// Padronização: apiHandler para catch + responses consistentes
export const POST = apiHandler(POST_impl);

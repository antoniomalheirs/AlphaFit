// src/app/(app)/subscription/page.tsx
import PageHeader from "@/components/PageHeader";
import { APP_PAGE_CONTAINER_CLASS } from "@/components/appPageContainer";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import SubscriptionNew from "@/features/subscription/components/SubscriptionNew";
import ErrorBoundary from "@/components/ErrorBoundary";

const STRIPE_PRO_PRICE_ID = process.env.STRIPE_PRO_PRICE_ID ?? null;

async function getProPriceDisplay() {
  if (!STRIPE_PRO_PRICE_ID || !process.env.STRIPE_SECRET_KEY) return null;

  try {
    const { stripe } = await import("@/lib/stripe");
    const price = await stripe.prices.retrieve(STRIPE_PRO_PRICE_ID);
    if (!price.active || price.type !== "recurring" || !price.recurring) return null;

    const amountInMinorUnits = price.unit_amount_decimal === null
      ? price.unit_amount
      : Number(price.unit_amount_decimal);
    const currency = price.currency.toUpperCase();
    const zeroDecimalCurrencies = new Set([
      "BIF", "CLP", "DJF", "GNF", "JPY", "KMF", "KRW", "MGA", "PYG",
      "RWF", "UGX", "VND", "VUV", "XAF", "XOF", "XPF",
    ]);
    const fractionDigits = new Set(["ISK", "HUF", "TWD"]).has(currency)
      ? 2
      : zeroDecimalCurrencies.has(currency)
        ? 0
        : new Intl.NumberFormat("pt-BR", { style: "currency", currency }).resolvedOptions().maximumFractionDigits ?? 2;
    const priceLabel = amountInMinorUnits === null
      ? "Preço variável"
      : new Intl.NumberFormat("pt-BR", {
          style: "currency",
          currency,
          minimumFractionDigits: fractionDigits,
          maximumFractionDigits: fractionDigits,
        }).format(amountInMinorUnits / (10 ** fractionDigits));

    const intervalLabels: Record<string, { singular: string; plural: string }> = {
      day: { singular: "dia", plural: "dias" },
      week: { singular: "semana", plural: "semanas" },
      month: { singular: "mês", plural: "meses" },
      year: { singular: "ano", plural: "anos" },
    };
    const intervalLabel = intervalLabels[price.recurring.interval] ?? {
      singular: price.recurring.interval,
      plural: `${price.recurring.interval}s`,
    };
    const intervalCount = price.recurring.interval_count;
    const periodLabel = intervalCount === 1
      ? `por ${intervalLabel.singular}`
      : `a cada ${intervalCount} ${intervalLabel.plural}`;

    return { priceLabel, periodLabel };
  } catch {
    return null;
  }
}

export default async function SubscriptionPage({
  searchParams,
}: {
  searchParams: Promise<{ success?: string; canceled?: string }>;
}) {
  const session = await getServerSession(authOptions);
  // Check both session.user and session.user.id to handle revoked sessions
  if (!session?.user?.id) {
    redirect("/login");
  }

  const params = await searchParams;
  const proPriceDisplay = await getProPriceDisplay();

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { isPro: true },
  });

  const isPro = user?.isPro ?? false;

  return (
    <div className={APP_PAGE_CONTAINER_CLASS}>
      <PageHeader
        eyebrow="Monetização"
        title="Gerenciar Assinatura"
        description="Escolha o plano ideal para o seu momento profissional e desbloqueie todo o potencial do AlphaFit."
      />

      {/* Feedback visual de retorno do Stripe */}
      {params.success === "true" && (
        <div role="status" aria-live="polite" className="rounded-2xl border border-emerald-500/20 bg-emerald-500/10 p-4 text-sm text-emerald-700 dark:text-emerald-300">
          <strong>Checkout concluído.</strong> Estamos atualizando o status do seu plano. Se ele ainda aparecer como Starter, atualize esta página em alguns instantes.
        </div>
      )}
      {params.canceled === "true" && (
        <div role="status" aria-live="polite" className="rounded-2xl border border-amber-500/20 bg-amber-500/10 p-4 text-sm text-amber-700 dark:text-amber-300">
          Você saiu do checkout antes de concluir a assinatura. Nenhuma nova assinatura foi iniciada; seus dados e seu plano atual continuam disponíveis.
        </div>
      )}

      <div className="anim-section">
        <ErrorBoundary errorMessage="Erro ao carregar assinatura">
          <SubscriptionNew
            isPro={isPro}
            stripePriceId={STRIPE_PRO_PRICE_ID}
            proPriceDisplay={proPriceDisplay}
          />
        </ErrorBoundary>
      </div>
    </div>
  );
}


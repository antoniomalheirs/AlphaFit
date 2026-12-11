import { apiHandler } from '@/lib/api-handler';
import { requireUser } from '@/lib/authz';
import { notFound, ok } from '@/lib/httpResponses';
import { logError } from '@/lib/logger';
import { prisma } from '@/lib/prisma';
import { stripe } from '@/lib/stripe';

export const GET = apiHandler(async () => {
    const { user } = await requireUser(['PROVIDER', 'ADMIN']);
    const account = await prisma.user.findUnique({
        where: { id: user.id },
        select: { isPro: true, stripeCustomerId: true },
    });
    if (!account) return notFound('User not found');

    let price: null | { label: string; periodLabel: string } = null;
    const priceId = process.env.STRIPE_PRO_PRICE_ID;
    if (priceId && process.env.STRIPE_SECRET_KEY) {
        try {
            const stripePrice = await stripe.prices.retrieve(priceId);
            const amount = stripePrice.unit_amount ?? Number(stripePrice.unit_amount_decimal ?? 0);
            const currency = stripePrice.currency.toUpperCase();
            const interval = stripePrice.recurring?.interval;
            const intervalCount = stripePrice.recurring?.interval_count ?? 1;
            const baseInterval = interval === 'year' ? 'ano' : interval === 'month' ? 'mês' : 'período';
            const pluralInterval = interval === 'year' ? 'anos' : interval === 'month' ? 'meses' : 'períodos';
            const periodLabel = `/${intervalCount > 1 ? `${intervalCount} ${pluralInterval}` : baseInterval}`;

            price = {
                label: new Intl.NumberFormat('pt-BR', { style: 'currency', currency }).format(amount / 100),
                periodLabel,
            };
        } catch {
            logError('mobile.subscription.price_unavailable', { userId: user.id });
        }
    }

    return ok({
        isPro: account.isPro,
        price,
        canCheckout: Boolean(price && !account.isPro),
        canManage: Boolean(account.isPro && account.stripeCustomerId),
    });
});

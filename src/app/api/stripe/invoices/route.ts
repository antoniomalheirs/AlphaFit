import { apiHandler } from '@/lib/api-handler';
import { requireUser } from '@/lib/authz';
import { ok, serverError } from '@/lib/httpResponses';
import { logError } from '@/lib/logger';
import { prisma } from '@/lib/prisma';
import { stripe } from '@/lib/stripe';

export const GET = apiHandler(async () => {
    const { user } = await requireUser(['PROVIDER', 'ADMIN']);
    const account = await prisma.user.findUnique({
        where: { id: user.id },
        select: { stripeCustomerId: true },
    });

    if (!account?.stripeCustomerId) return ok([]);

    try {
        const result = await stripe.invoices.list({ customer: account.stripeCustomerId, limit: 20 });
        const invoices = result.data.map(invoice => {
            const status = invoice.status === 'paid'
                ? 'paid'
                : invoice.status === 'uncollectible'
                    ? 'failed'
                    : invoice.status === 'void'
                        ? 'cancelled'
                        : 'pending';

            return {
                id: invoice.id,
                date: new Date(invoice.created * 1000).toISOString(),
                amount: invoice.amount_paid || invoice.amount_due,
                currency: invoice.currency.toUpperCase(),
                status,
                description: invoice.description || invoice.lines.data[0]?.description || 'Assinatura AlphaFit',
                invoiceUrl: invoice.hosted_invoice_url,
            };
        });

        return ok(invoices);
    } catch {
        logError('mobile.subscription.invoices_unavailable', { userId: user.id });
        return serverError('Não foi possível carregar as faturas agora.');
    }
});

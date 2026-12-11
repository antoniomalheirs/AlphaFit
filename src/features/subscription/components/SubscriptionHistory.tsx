"use client";

import { Receipt } from "lucide-react";
import { useSubscriptionContext } from "./SubscriptionTabsController";

export default function SubscriptionHistory() {
    const { isPro } = useSubscriptionContext();

    return (
        <section className="rounded-2xl border border-border-subtle bg-surface p-6 sm:p-8">
            <div className="flex items-start gap-4">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-primary/10">
                    <Receipt className="h-6 w-6 text-primary" />
                </div>
                <div>
                    <h2 className="text-base font-semibold text-foreground">
                        {isPro ? "Cobranças e faturas" : "Nenhum pagamento registrado"}
                    </h2>
                    <p className="mt-2 text-sm text-muted-foreground">
                        {isPro
                            ? "Consulte faturas e pagamentos pelo botão Gerenciar assinatura, disponível nesta página."
                            : "Seu histórico será exibido aqui quando houver uma assinatura paga."}
                    </p>
                </div>
            </div>
        </section>
    );
}

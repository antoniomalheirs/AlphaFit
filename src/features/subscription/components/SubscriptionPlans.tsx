// src/features/subscription/components/SubscriptionPlans.tsx
"use client";

import { motion } from "framer-motion";
import { Check, Star, Crown, Users, Video, MessageSquare, BarChart3, Headphones } from "lucide-react";
import { useSubscriptionContext } from "./SubscriptionTabsController";

type Props = {
    stripePriceId: string | null;
    proPriceDisplay: { priceLabel: string; periodLabel: string } | null;
};

export default function SubscriptionPlans({ stripePriceId, proPriceDisplay }: Props) {
    const { isPro } = useSubscriptionContext();

    const PLANS = [
        {
            id: "free",
            name: "Starter",
            price: "R$ 0",
            period: "/mês",
            description: "Para treinadores que estão começando agora.",
            icon: Users,
            color: "slate",
            features: [
                { text: "Até 3 alunos ativos", icon: Users },
                { text: "Biblioteca básica de exercícios", icon: Star },
                { text: "Tarefas de treino semanais", icon: Check },
                { text: "Feedback básico", icon: MessageSquare },
            ],
            highlight: false,
            buttonText: "Plano Starter",
            disabled: true,
        },
        {
            id: stripePriceId ?? "pro",
            name: "Pro Coach",
            price: "",
            period: "",
            description: "Para personal trainers que querem escalar.",
            icon: Crown,
            color: "emerald",
            features: [
                { text: "Alunos ilimitados", icon: Users },
                { text: "Biblioteca de exercícios ilimitada", icon: Star },
                { text: "Upload de vídeos próprios (64MB)", icon: Video },
                { text: "Chat de feedback avançado", icon: MessageSquare },
                { text: "Dashboard de evolução completo", icon: BarChart3 },
                { text: "Suporte prioritário", icon: Headphones },
            ],
            highlight: true,
            buttonText: "Assinar Pro",
            disabled: false,
        },
    ];

    return (
        <div className="space-y-6">
            {/* Plans Grid */}
            <div className="grid gap-6 lg:grid-cols-2">
                {
                    PLANS.map((plan, index) => {
                        const isProPlan = plan.id !== "free";
                        const isFreePlan = plan.id === "free";
                        const isCurrentPlan = (isPro && isProPlan) || (!isPro && isFreePlan);
                        const missingConfig = isProPlan && (!stripePriceId || !proPriceDisplay);
                        const Icon = plan.icon;

                        return (
                            <motion.div
                                key={plan.id || "free"}
                                initial={{ opacity: 0, y: 20 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{ delay: 0.2 + index * 0.1 }}
                                className={`relative flex flex-col rounded-2xl border p-6 transition-all hover:shadow-lg ${plan.highlight
                                    ? "border-emerald-500/40 bg-gradient-to-br from-emerald-500/5 via-surface to-surface shadow-emerald-500/10"
                                    : "border-border-subtle bg-surface"
                                    }`}
                            >
                                {plan.highlight && (
                                    <div className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-full bg-gradient-to-r from-emerald-500 to-emerald-400 px-4 py-1 text-[10px] font-bold uppercase tracking-widest text-white shadow-lg">
                                        ✨ Recomendado
                                    </div>
                                )}

                                {/* Header */}
                                <div className="flex items-start justify-between mb-4">
                                    <div className="flex items-center gap-3">
                                        <div className={`h-12 w-12 rounded-xl flex items-center justify-center ${plan.highlight ? "bg-emerald-500/10" : "bg-surface-muted"
                                            }`}>
                                            <Icon className={`h-6 w-6 ${plan.highlight ? "text-emerald-500" : "text-muted-foreground"}`} />
                                        </div>
                                        <div>
                                            <h3 className="font-semibold text-foreground">{plan.name}</h3>
                                            <p className="text-xs text-muted-foreground">{plan.description}</p>
                                        </div>
                                    </div>
                                    {isCurrentPlan && (
                                        <span className="rounded-full bg-primary/10 px-3 py-1 text-[10px] font-semibold text-primary">
                                            Atual
                                        </span>
                                    )}
                                </div>

                                {/* Price */}
                                <div className="flex items-baseline gap-1 mb-6">
                                    <span className={`font-bold text-foreground ${missingConfig ? "text-xl" : "text-4xl"}`}>
                                        {isProPlan ? (proPriceDisplay?.priceLabel ?? "Indisponível") : plan.price}
                                    </span>
                                    {!missingConfig && (
                                        <span className="text-sm text-muted-foreground">
                                            {isProPlan ? proPriceDisplay?.periodLabel : plan.period}
                                        </span>
                                    )}
                                </div>

                                {isProPlan && !isCurrentPlan && (
                                    <p className="-mt-4 mb-5 text-xs text-muted-foreground">
                                        {missingConfig
                                            ? "Não foi possível confirmar o preço do plano agora. Tente novamente mais tarde."
                                            : "O checkout confirma o valor total antes de iniciar a cobrança."}
                                    </p>
                                )}

                                {/* Features */}
                                <ul className="flex-1 space-y-3 mb-6">
                                    {plan.features.map((feature, idx) => {
                                        const FeatureIcon = feature.icon;
                                        return (
                                            <li key={idx} className="flex items-center gap-3 text-sm text-foreground">
                                                <span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full ${plan.highlight ? "bg-emerald-500/20 text-emerald-500" : "bg-surface-muted text-muted-foreground"
                                                    }`}>
                                                    <FeatureIcon className="h-3 w-3" />
                                                </span>
                                                {feature.text}
                                            </li>
                                        );
                                    })}
                                </ul>

                                <form action="/api/checkout_sessions" method="POST">
                                    <input type="hidden" name="priceId" value={plan.id ?? ""} />
                                    <button
                                        type={plan.disabled || isCurrentPlan || missingConfig ? "button" : "submit"}
                                        disabled={plan.disabled || isCurrentPlan || missingConfig}
                                        className={`min-h-12 w-full rounded-xl py-3 text-sm font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 ${plan.highlight
                                            ? "bg-gradient-to-r from-emerald-500 to-emerald-400 text-white shadow-lg shadow-emerald-500/25 hover:from-emerald-400 hover:to-emerald-300"
                                            : "border border-border-subtle bg-surface text-foreground hover:bg-surface-muted"
                                            } disabled:cursor-not-allowed disabled:opacity-60`}
                                    >
                                        {isCurrentPlan
                                            ? "Plano Atual"
                                            : missingConfig
                                                ? "Indisponível no momento"
                                                : plan.buttonText}
                                    </button>
                                </form>
                            </motion.div>
                        );
                    })
                }
            </div>
        </div>
    );
}

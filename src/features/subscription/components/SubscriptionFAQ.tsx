// src/features/subscription/components/SubscriptionFAQ.tsx
"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { ChevronDown, HelpCircle, Shield, CreditCard, RefreshCw, Mail } from "lucide-react";

const FAQ_ITEMS = [
    {
        question: "Como funciona a cobrança?",
        answer: "A cobrança é feita mensalmente pela plataforma segura do Stripe. Você pode cancelar a qualquer momento sem multas ou taxas adicionais.",
        icon: CreditCard,
    },
    {
        question: "O que acontece se eu cancelar?",
        answer: "Você mantém o acesso PRO até o fim do período já pago. Depois, sua conta volta automaticamente ao limite do plano gratuito, mantendo todos os seus dados.",
        icon: RefreshCw,
    },
    {
        question: "Posso mudar de plano depois?",
        answer: "Sim! Você pode fazer upgrade para o PRO a qualquer momento. Se decidir voltar ao plano gratuito, basta cancelar a assinatura pelo portal de gerenciamento.",
        icon: RefreshCw,
    },
    {
        question: "Meus dados estão seguros?",
        answer: "Absolutamente. Utilizamos o Stripe, uma das plataformas de pagamento mais seguras do mundo. Seus dados de cartão nunca passam pelos nossos servidores.",
        icon: Shield,
    },
    {
        question: "Como entro em contato com o suporte?",
        answer: "Usuários PRO têm acesso a suporte prioritário via email. Usuários gratuitos podem usar nossa central de ajuda ou enviar email para suporte@alphit.com.",
        icon: Mail,
    },
];

export default function SubscriptionFAQ() {
    const [openIndex, setOpenIndex] = useState<number | null>(0);

    return (
        <div className="space-y-6">
            {/* Header */}
            <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                className="rounded-2xl border border-primary/20 bg-gradient-to-br from-primary/5 via-surface to-surface p-6"
            >
                <div className="flex items-center gap-4">
                    <div className="h-14 w-14 rounded-2xl bg-primary/10 flex items-center justify-center">
                        <HelpCircle className="h-7 w-7 text-primary" />
                    </div>
                    <div>
                        <h3 className="text-lg font-semibold text-foreground">Dúvidas Frequentes</h3>
                        <p className="text-sm text-muted-foreground">
                            Tudo que você precisa saber sobre os planos e assinaturas.
                        </p>
                    </div>
                </div>
            </motion.div>

            {/* FAQ Items */}
            <div className="space-y-3">
                {FAQ_ITEMS.map((item, index) => {
                    const isOpen = openIndex === index;
                    const Icon = item.icon;

                    return (
                        <motion.div
                            key={index}
                            initial={{ opacity: 0, y: 10 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ delay: 0.05 + index * 0.05 }}
                            className="rounded-xl border border-border-subtle bg-surface overflow-hidden"
                        >
                            <button
                                type="button"
                                id={`subscription-faq-trigger-${index}`}
                                aria-expanded={isOpen}
                                aria-controls={`subscription-faq-panel-${index}`}
                                onClick={() => setOpenIndex(isOpen ? null : index)}
                                className="flex min-h-14 w-full items-center justify-between gap-4 p-4 text-left transition hover:bg-surface-muted/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary"
                            >
                                <div className="flex items-center gap-3">
                                    <div className="h-8 w-8 rounded-lg bg-surface-muted flex items-center justify-center shrink-0">
                                        <Icon className="h-4 w-4 text-muted-foreground" />
                                    </div>
                                    <span className="font-medium text-foreground">{item.question}</span>
                                </div>
                                <ChevronDown
                                    className={`h-5 w-5 text-muted-foreground transition-transform ${isOpen ? "rotate-180" : ""
                                        }`}
                                />
                            </button>

                            <AnimatePresence>
                                {isOpen && (
                                    <motion.div
                                        id={`subscription-faq-panel-${index}`}
                                        role="region"
                                        aria-labelledby={`subscription-faq-trigger-${index}`}
                                        initial={{ height: 0, opacity: 0 }}
                                        animate={{ height: "auto", opacity: 1 }}
                                        exit={{ height: 0, opacity: 0 }}
                                        transition={{ duration: 0.2 }}
                                        className="overflow-hidden"
                                    >
                                        <div className="px-4 pb-4 text-sm leading-relaxed text-muted-foreground sm:pl-15">
                                            <div className="pl-11">{item.answer}</div>
                                        </div>
                                    </motion.div>
                                )}
                            </AnimatePresence>
                        </motion.div>
                    );
                })}
            </div>

            {/* Contact Card */}
            <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.3 }}
                className="rounded-2xl border border-border-subtle bg-surface p-6"
            >
                <div className="flex items-start gap-4">
                    <div className="h-12 w-12 rounded-xl bg-emerald-500/10 flex items-center justify-center shrink-0">
                        <Mail className="h-6 w-6 text-emerald-500" />
                    </div>
                    <div>
                        <h4 className="font-semibold text-foreground mb-1">Ainda tem dúvidas?</h4>
                        <p className="text-sm text-muted-foreground mb-3">
                            Nossa equipe está pronta para ajudar você a escolher o melhor plano.
                        </p>
                        <a
                            href="mailto:suporte@alphit.com"
                            className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
                        >
                            <Mail className="h-4 w-4" />
                            Enviar email
                        </a>
                    </div>
                </div>
            </motion.div>
        </div>
    );
}

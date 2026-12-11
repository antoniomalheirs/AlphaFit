// src/features/clients/components/ClientFormPanel.tsx
"use client";

import { FormEvent, useState } from "react";
import { motion } from "framer-motion";
import { useClientsContext } from "./ClientsTabsController";
import { createClient } from "@/features/clients/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/components/ui/toast";
import { useClients } from "@/features/clients/useClients";
import { useOnlineStatus } from "@/hooks/useOffline";

type FormState = {
    name: string;
    email: string;
    phone: string;
    notes: string;
};

export default function ClientFormPanel() {
    const { triggerRefresh, setActiveTab } = useClientsContext();
    const { refresh } = useClients({});
    const { showToast } = useToast();
    const isOnline = useOnlineStatus();

    const [form, setForm] = useState<FormState>({
        name: "",
        email: "",
        phone: "",
        notes: "",
    });
    const [saving, setSaving] = useState(false);

    const resetForm = () => {
        setForm({
            name: "",
            email: "",
            phone: "",
            notes: "",
        });
    };

    const handleSubmit = async (e: FormEvent) => {
        e.preventDefault();

        if (!form.name.trim()) {
            showToast({ variant: "error", description: "Informe o nome do aluno." });
            return;
        }
        if (!form.email.trim()) {
            showToast({ variant: "error", description: "Informe o e-mail do aluno." });
            return;
        }

        setSaving(true);
        try {
            await createClient({
                name: form.name.trim(),
                email: form.email.trim(),
                phone: form.phone.trim() || undefined,
                notes: form.notes.trim() || undefined,
            });

            showToast({ variant: "success", description: "Aluno cadastrado com sucesso!" });
            resetForm();
            triggerRefresh();
            await refresh();
            setActiveTab("all");
        } catch (err: unknown) {
            console.error("Erro ao cadastrar aluno:", err);

            const apiErr = err as { status?: number; data?: { error?: string }; message?: string };
            const serverError = apiErr.data?.error || apiErr.message || "";
            const isLimitError =
                apiErr.status === 403 || serverError.includes("Limite de clientes atingido");

            if (isLimitError) {
                showToast({
                    variant: "error",
                    title: "Limite do plano atingido 🔒",
                    description: "Você atingiu o limite de 3 alunos. Assine o PRO para adicionar mais.",
                });
            } else {
                showToast({
                    variant: "error",
                    description: serverError || "Erro ao cadastrar aluno.",
                });
            }
        } finally {
            setSaving(false);
        }
    };

    return (
        <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="mx-auto max-w-2xl"
        >
            <form
                onSubmit={handleSubmit}
                className="space-y-6 rounded-3xl border border-border-subtle bg-surface p-6 sm:p-8 shadow-lg"
            >
                {/* Header */}
                <div className="space-y-2 border-b border-border-subtle pb-6">
                    <h2 className="text-xl font-semibold text-foreground">
                        Dados do aluno
                    </h2>
                    <p className="text-sm text-muted-foreground">
                        Cadastre os dados do aluno. Depois, envie um convite para ele ativar o próprio acesso.
                    </p>
                </div>

                {/* Name */}
                <div className="space-y-2">
                    <label className="text-sm font-medium text-foreground">
                        Nome completo *
                    </label>
                    <Input
                        value={form.name}
                        onChange={(e) => setForm((prev) => ({ ...prev, name: e.target.value }))}
                        placeholder="Ex.: José da Silva"
                        className="h-12 text-base"
                    />
                </div>

                {/* Email */}
                <div className="space-y-2">
                    <label className="text-sm font-medium text-foreground">
                        E-mail *
                    </label>
                    <Input
                        type="email"
                        value={form.email}
                        onChange={(e) => setForm((prev) => ({ ...prev, email: e.target.value }))}
                        placeholder="email@exemplo.com"
                        className="h-12 text-base"
                    />
                    <p className="text-xs text-muted-foreground">
                        O convite de acesso será enviado para este e-mail.
                    </p>
                </div>

                {/* Phone */}
                <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-2">
                        <label className="text-sm font-medium text-foreground">
                            Telefone
                        </label>
                        <Input
                            value={form.phone}
                            onChange={(e) => setForm((prev) => ({ ...prev, phone: e.target.value }))}
                            placeholder="(00) 00000-0000"
                            className="h-12 text-base"
                        />
                    </div>
                </div>

                {/* Notes */}
                <div className="space-y-2">
                    <label className="text-sm font-medium text-foreground">
                        Observações (opcional)
                    </label>
                    <Textarea
                        value={form.notes}
                        onChange={(e) => setForm((prev) => ({ ...prev, notes: e.target.value }))}
                        rows={4}
                        placeholder="Informações importantes sobre rotina, restrições, preferências do aluno..."
                        className="text-base"
                    />
                </div>

                {/* Actions */}
                <div className="flex items-center justify-end gap-3 pt-4 border-t border-border-subtle">
                    <Button
                        type="button"
                        variant="outline"
                        onClick={() => {
                            resetForm();
                            setActiveTab("all");
                        }}
                    >
                        Cancelar
                    </Button>
                    <Button type="submit" disabled={saving || !isOnline} className="px-8">
                        {!isOnline ? "Offline" : saving ? "Cadastrando..." : "Cadastrar aluno"}
                    </Button>
                </div>
            </form>
        </motion.div>
    );
}

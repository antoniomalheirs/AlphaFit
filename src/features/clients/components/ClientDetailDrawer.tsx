// src/features/clients/components/ClientDetailDrawer.tsx
"use client";

import { useEffect, useState, FormEvent, useCallback } from "react";
import { motion, AnimatePresence, useDragControls, type PanInfo } from "framer-motion";
import { X, Save, User, Mail, Phone, FileText } from "lucide-react";
import { updateClient } from "@/features/clients/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/components/ui/toast";
import { ClientAvatar } from "@/components/ui/ClientAvatar";
import type { ClientWithStats as Client } from "@/features/clients/types";
import { useOnlineStatus } from "@/hooks/useOffline";

type Props = {
    open: boolean;
    onClose: () => void;
    client: Client | null;
    onSaved: () => void;
};

type FormState = {
    name: string;
    email: string;
    phone: string;
    notes: string;
};

export default function ClientDetailDrawer({
    open,
    onClose,
    client,
    onSaved,
}: Props) {
    const { showToast } = useToast();
    const isOnline = useOnlineStatus();
    const dragControls = useDragControls();
    const [isMobile, setIsMobile] = useState(false);
    const [form, setForm] = useState<FormState>({
        name: "",
        email: "",
        phone: "",
        notes: "",
    });
    const [saving, setSaving] = useState(false);

    // Detect mobile
    useEffect(() => {
        const check = () => setIsMobile(window.innerWidth < 640);
        check();
        window.addEventListener("resize", check);
        return () => window.removeEventListener("resize", check);
    }, []);

    useEffect(() => {
        if (client) {
            setForm({
                name: client.name ?? "",
                email: client.email ?? "",
                phone: client.phone ?? "",
                notes: client.notes ?? "",
            });
        }
    }, [client]);

    const handleDragEnd = useCallback(
        (_: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
            // Swipe right to close
            if (info.offset.x > 100 || info.velocity.x > 500) {
                onClose();
            }
        },
        [onClose]
    );

    const handleSubmit = async (e: FormEvent) => {
        e.preventDefault();
        if (!client) return;

        if (!form.name.trim()) {
            showToast({ variant: "error", description: "Nome é obrigatório." });
            return;
        }
        if (!form.email.trim()) {
            showToast({ variant: "error", description: "E-mail é obrigatório." });
            return;
        }

        setSaving(true);
        try {
            await updateClient(client.id, {
                name: form.name.trim(),
                email: form.email.trim(),
                phone: form.phone.trim() || undefined,
                notes: form.notes.trim() || undefined,
            });

            showToast({ variant: "success", description: "Cliente atualizado com sucesso!" });
            onSaved();
        } catch (err: unknown) {
            console.error("Erro ao atualizar cliente:", err);
            const apiErr = err as { data?: { error?: string }; message?: string };
            const serverError = apiErr.data?.error || apiErr.message || "";
            showToast({
                variant: "error",
                description: serverError || "Erro ao atualizar cliente.",
            });
        } finally {
            setSaving(false);
        }
    };

    return (
        <AnimatePresence>
            {open && client && (
                <>
                    {/* Backdrop */}
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        onClick={onClose}
                        className="fixed inset-0 z-[100] bg-black/60"
                    />

                    {/* Drawer with swipe-to-close on mobile */}
                    <motion.div
                        initial={{ x: "100%" }}
                        animate={{ x: 0 }}
                        exit={{ x: "100%" }}
                        transition={{ type: "spring", damping: 25, stiffness: 200 }}
                        drag={isMobile ? "x" : false}
                        dragControls={dragControls}
                        dragConstraints={{ left: 0, right: 500 }}
                        dragElastic={0.1}
                        onDragEnd={handleDragEnd}
                        className="fixed inset-0 z-[100] h-full w-full bg-surface shadow-2xl sm:right-0 sm:left-auto sm:max-w-lg sm:border-l sm:border-border-subtle"
                        style={{ touchAction: "pan-y" }}
                    >
                        {/* Mobile drag handle */}
                        {isMobile && (
                            <div
                                className="absolute left-0 inset-y-0 w-4 flex items-center cursor-grab active:cursor-grabbing z-20"
                                onPointerDown={(e) => dragControls.start(e)}
                            >
                                <div className="w-1.5 h-16 rounded-full bg-border-subtle/50 mx-auto" />
                            </div>
                        )}

                        {/* Header */}
                        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-border-subtle bg-surface px-4 py-3 sm:px-6 sm:py-4">
                            <div className="flex items-center gap-3 pl-3 sm:pl-0">
                                <ClientAvatar
                                    name={client.name}
                                    avatarUrl={client.avatarUrl}
                                    size="10"
                                />
                                <div className="min-w-0">
                                    <h2 className="text-base sm:text-lg font-semibold text-foreground truncate max-w-[180px] sm:max-w-none">
                                        Editar Cliente
                                    </h2>
                                    <p className="text-xs sm:text-sm text-muted-foreground truncate max-w-[180px] sm:max-w-none">
                                        {client.name}
                                    </p>
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={onClose}
                                className="rounded-full bg-surface-muted p-2 text-muted-foreground hover:bg-surface-muted/80 hover:text-foreground transition active:scale-95"
                            >
                                <X className="h-5 w-5" />
                            </button>
                        </div>

                        {/* Mobile swipe hint */}
                        {isMobile && (
                            <p className="text-[10px] text-muted-foreground/50 text-center py-2 border-b border-border-subtle/50">
                                → Arraste para fechar
                            </p>
                        )}

                        {/* Form */}
                        <div className="h-[calc(100%-4rem)] overflow-y-auto pb-6">
                            <form onSubmit={handleSubmit} className="p-4 sm:p-6 space-y-5 sm:space-y-6">
                                {/* Name */}
                                <div className="space-y-2">
                                    <label className="flex items-center gap-2 text-sm font-medium text-foreground">
                                        <User className="h-4 w-4 text-muted-foreground" />
                                        Nome completo *
                                    </label>
                                    <Input
                                        value={form.name}
                                        onChange={(e) => setForm((prev) => ({ ...prev, name: e.target.value }))}
                                        className="h-11 sm:h-10 text-base sm:text-sm"
                                        placeholder="Ex: João Silva"
                                    />
                                </div>

                                {/* Email */}
                                <div className="space-y-2">
                                    <label className="flex items-center gap-2 text-sm font-medium text-foreground">
                                        <Mail className="h-4 w-4 text-muted-foreground" />
                                        E-mail *
                                    </label>
                                    <Input
                                        type="email"
                                        value={form.email}
                                        onChange={(e) => setForm((prev) => ({ ...prev, email: e.target.value }))}
                                        className="h-11 sm:h-10 text-base sm:text-sm"
                                        placeholder="joao@email.com"
                                    />
                                    <p className="text-xs text-muted-foreground">
                                        E-mail de contato. A alteração não muda o e-mail de acesso do cliente.
                                    </p>
                                </div>

                                {/* Phone */}
                                <div className="space-y-2">
                                    <label className="flex items-center gap-2 text-sm font-medium text-foreground">
                                        <Phone className="h-4 w-4 text-muted-foreground" />
                                        Telefone
                                    </label>
                                    <Input
                                        value={form.phone}
                                        onChange={(e) => setForm((prev) => ({ ...prev, phone: e.target.value }))}
                                        className="h-11 sm:h-10 text-base sm:text-sm"
                                        placeholder="(11) 99999-9999"
                                        type="tel"
                                    />
                                </div>

                                {/* Notes */}
                                <div className="space-y-2">
                                    <label className="flex items-center gap-2 text-sm font-medium text-foreground">
                                        <FileText className="h-4 w-4 text-muted-foreground" />
                                        Observações
                                    </label>
                                    <Textarea
                                        value={form.notes}
                                        onChange={(e) => setForm((prev) => ({ ...prev, notes: e.target.value }))}
                                        rows={4}
                                        placeholder="Informações importantes sobre o aluno..."
                                        className="text-base sm:text-sm"
                                    />
                                </div>

                                {/* Info Box */}
                                <div className="rounded-xl bg-surface-muted/50 p-4 text-xs sm:text-sm text-muted-foreground border border-border-subtle/50">
                                    <p className="flex justify-between">
                                        <span className="font-medium text-foreground">Cliente desde:</span>
                                        <span>{new Date(client.createdAt).toLocaleDateString("pt-BR")}</span>
                                    </p>
                                    {client.taskStats && client.taskStats.total > 0 && (
                                        <div className="mt-2 pt-2 border-t border-border-subtle/50">
                                            <p className="font-medium text-foreground mb-1">Progresso geral:</p>
                                            <div className="relative h-2 w-full rounded-full bg-border-subtle">
                                                <div
                                                    className="absolute h-full rounded-full bg-primary"
                                                    style={{ width: `${Math.round((client.taskStats.done / client.taskStats.total) * 100)}%` }}
                                                />
                                            </div>
                                            <p className="mt-1 text-right">
                                                {client.taskStats.done}/{client.taskStats.total} ({Math.round((client.taskStats.done / client.taskStats.total) * 100)}%)
                                            </p>
                                        </div>
                                    )}
                                </div>

                                {/* Actions */}
                                <div className="flex gap-3 pt-4 sm:pt-6">
                                    <Button
                                        variant="outline"
                                        type="button"
                                        onClick={onClose}
                                        className="flex-1 h-12 sm:h-10 text-base sm:text-sm"
                                    >
                                        Cancelar
                                    </Button>
                                    <Button
                                        type="submit"
                                        disabled={saving || !isOnline}
                                        className="flex-1 gap-2 h-12 sm:h-10 text-base sm:text-sm"
                                    >
                                        <Save className="h-4 w-4" />
                                        {!isOnline ? "Offline" : saving ? "Salvando..." : "Salvar Alterações"}
                                    </Button>
                                </div>
                                {/* Spacer for bottom safe area */}
                                <div className="h-6 sm:h-0" />
                            </form>
                        </div>
                    </motion.div>
                </>
            )}
        </AnimatePresence>
    );
}

// src/features/profile/components/TwoFactorSetup.tsx
"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
    Shield,
    Smartphone,
    QrCode,
    Check,
    X,
    AlertTriangle,
    Loader2,
    Copy,
    CheckCheck
} from "lucide-react";
import Image from "next/image";

type Step = "idle" | "setup" | "verify" | "enabled" | "disable";

type Props = {
    isEnabled: boolean;
    onStatusChange?: () => void;
};

export default function TwoFactorSetup({ isEnabled, onStatusChange }: Props) {
    const [step, setStep] = useState<Step>(isEnabled ? "enabled" : "idle");
    const [qrCode, setQrCode] = useState<string | null>(null);
    const [secret, setSecret] = useState<string | null>(null);
    const [code, setCode] = useState("");
    const [error, setError] = useState<string | null>(null);
    const [success, setSuccess] = useState<string | null>(null);
    const [copied, setCopied] = useState(false);
    const [isPending, setIsPending] = useState(false); // 🔧 FIX: Use useState instead of useTransition

    async function startSetup() {
        setError(null);
        setIsPending(true);
        try {
            const res = await fetch("/api/me/2fa/setup", { method: "POST" });
            const json = await res.json();

            if (!res.ok) {
                // API returns { ok: false, error: { message } }
                setError(json.error?.message || json.error || "Falha ao iniciar configuração");
                return;
            }

            // 🔧 FIX: API wraps data in { ok: true, data: { qrCode, secret } }
            const data = json.data || json;
            setQrCode(data.qrCode);
            setSecret(data.secret);
            setStep("setup");
        } catch {
            setError("Erro de conexão");
        } finally {
            setIsPending(false);
        }
    }

    async function verifyCode() {
        if (code.length !== 6) {
            setError("Código deve ter 6 dígitos");
            return;
        }

        setError(null);
        setIsPending(true);
        try {
            const res = await fetch("/api/me/2fa/verify", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ code }),
            });
            const json = await res.json();

            if (!res.ok) {
                setError(json.error?.message || json.error || "Código inválido");
                return;
            }

            setSuccess("2FA ativado com sucesso!");
            setStep("enabled");
            setCode("");
            onStatusChange?.();
        } catch {
            setError("Erro de conexão");
        } finally {
            setIsPending(false);
        }
    }

    async function disable2FA() {
        if (code.length !== 6) {
            setError("Código deve ter 6 dígitos");
            return;
        }

        setError(null);
        setIsPending(true);
        try {
            const res = await fetch("/api/me/2fa/disable", {
                method: "DELETE",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ code }),
            });
            const json = await res.json();

            if (!res.ok) {
                setError(json.error?.message || json.error || "Código inválido");
                return;
            }

            setSuccess("2FA desativado com sucesso.");
            setStep("idle");
            setCode("");
            setQrCode(null);
            setSecret(null);
            onStatusChange?.();
        } catch {
            setError("Erro de conexão");
        } finally {
            setIsPending(false);
        }
    }

    async function copySecret() {
        if (!secret) return;
        try {
            await navigator.clipboard.writeText(secret);
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
        } catch {
            setError("Não foi possível copiar a chave. Selecione e copie o texto manualmente.");
        }
    }

    function cancelSetup() {
        setStep(isEnabled ? "enabled" : "idle");
        setCode("");
        setError(null);
        setQrCode(null);
        setSecret(null);
    }

    return (
        <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="rounded-2xl border border-border-subtle bg-surface shadow-sm"
        >
            {/* Header */}
            <header className="flex items-start justify-between gap-4 border-b border-border-subtle/60 px-5 py-4">
                <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10">
                        <Shield className="h-5 w-5 text-primary" />
                    </div>
                    <div>
                        <p className="text-sm font-semibold text-foreground">
                            Autenticação de dois fatores (2FA)
                        </p>
                        <p className="text-xs text-muted-foreground">
                            Adicione uma camada extra de segurança
                        </p>
                    </div>
                </div>
                <div
                    role="status"
                    className={`flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs font-semibold ${step === "enabled"
                        ? "bg-emerald-500/10 text-emerald-600"
                        : "bg-amber-500/10 text-amber-600"
                        }`}
                >
                    <div
                        className={`h-1.5 w-1.5 rounded-full ${step === "enabled" ? "bg-emerald-500" : "bg-amber-500"
                            }`}
                    />
                    {step === "enabled"
                        ? "Ativado"
                        : step === "setup"
                            ? "Em configuração"
                            : step === "disable"
                                ? "Confirmação pendente"
                                : "Desativado"}
                </div>
            </header>

            {/* Content */}
            <div className="p-5 space-y-4">
                {/* Messages */}
                <AnimatePresence>
                    {error && (
                        <motion.div
                            initial={{ opacity: 0, height: 0 }}
                            animate={{ opacity: 1, height: "auto" }}
                            exit={{ opacity: 0, height: 0 }}
                            role="alert"
                            className="flex items-center gap-2 rounded-lg bg-danger/10 border border-danger/20 px-3 py-2 text-sm text-danger"
                        >
                            <AlertTriangle className="h-4 w-4" />
                            {error}
                        </motion.div>
                    )}
                    {success && (
                        <motion.div
                            initial={{ opacity: 0, height: 0 }}
                            animate={{ opacity: 1, height: "auto" }}
                            exit={{ opacity: 0, height: 0 }}
                            role="status"
                            className="flex items-center gap-2 rounded-lg bg-emerald-500/10 border border-emerald-500/20 px-3 py-2 text-sm text-emerald-600"
                        >
                            <Check className="h-4 w-4" />
                            {success}
                        </motion.div>
                    )}
                </AnimatePresence>

                {/* Idle State */}
                {step === "idle" && (
                    <div className="space-y-4">
                        <div className="flex items-start gap-3 rounded-xl bg-surface-muted/30 p-4">
                            <Smartphone className="h-5 w-5 text-muted-foreground shrink-0 mt-0.5" />
                            <div className="text-xs text-muted-foreground">
                                <p>
                                    Use um aplicativo autenticador como{" "}
                                    <strong>Google Authenticator</strong> ou <strong>Authy</strong>{" "}
                                    para gerar códigos de verificação.
                                </p>
                            </div>
                        </div>

                        <button
                            type="button"
                            onClick={startSetup}
                            disabled={isPending}
                            className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground transition hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                            {isPending ? (
                                <Loader2 className="h-4 w-4 animate-spin" />
                            ) : (
                                <QrCode className="h-4 w-4" />
                            )}
                            {isPending ? "Gerando..." : "Ativar 2FA"}
                        </button>
                    </div>
                )}

                {/* Setup State - Show QR Code */}
                {step === "setup" && qrCode && (
                    <form onSubmit={(event) => { event.preventDefault(); void verifyCode(); }} className="space-y-4">
                        <div className="text-center space-y-3">
                            <p className="text-xs text-muted-foreground">
                                Escaneie o QR code com seu aplicativo autenticador:
                            </p>
                            <div className="inline-block rounded-xl border border-border-subtle p-2 bg-white">
                                <Image
                                    src={qrCode}
                                    alt="QR code para vincular um app autenticador"
                                    width={180}
                                    height={180}
                                    className="rounded-lg"
                                />
                            </div>
                        </div>

                        {/* Manual Entry */}
                        {secret && (
                            <div className="space-y-2">
                                <p className="text-xs text-muted-foreground text-center">
                                    Ou insira manualmente:
                                </p>
                                <div className="flex items-center gap-2 rounded-lg bg-surface-muted/50 px-3 py-2">
                                    <code className="flex-1 text-xs font-mono text-foreground break-all">
                                        {secret}
                                    </code>
                                    <button
                                        type="button"
                                        onClick={() => void copySecret()}
                                        aria-label={copied ? "Chave copiada" : "Copiar chave de configuração"}
                                        className="flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-lg transition hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                                    >
                                        {copied ? (
                                            <CheckCheck className="h-4 w-4 text-emerald-500" />
                                        ) : (
                                            <Copy className="h-4 w-4 text-muted-foreground" />
                                        )}
                                    </button>
                                </div>
                            </div>
                        )}

                        {/* Verification Code Input */}
                        <div className="space-y-2">
                            <label htmlFor="two-factor-setup-code" className="text-sm font-medium text-foreground">
                                Digite o código do app:
                            </label>
                            <input
                                id="two-factor-setup-code"
                                name="code"
                                type="text"
                                inputMode="numeric"
                                autoComplete="one-time-code"
                                pattern="[0-9]{6}"
                                maxLength={6}
                                required
                                value={code}
                                onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
                                placeholder="000000"
                                className="min-h-12 w-full rounded-xl border border-border-subtle bg-surface-muted/30 px-4 py-2.5 text-center text-lg font-mono tracking-[0.5em] text-foreground focus:border-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                            />
                        </div>

                        <div className="flex gap-2">
                            <button
                                type="button"
                                onClick={cancelSetup}
                                className="min-h-11 flex-1 rounded-xl border border-border-subtle px-4 py-2.5 text-sm font-medium text-foreground transition hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                            >
                                Cancelar
                            </button>
                            <button
                                type="submit"
                                disabled={isPending || code.length !== 6}
                                className="flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground transition hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                            >
                                {isPending ? (
                                    <Loader2 className="h-4 w-4 animate-spin" />
                                ) : (
                                    <Check className="h-4 w-4" />
                                )}
                                Verificar e Ativar
                            </button>
                        </div>
                    </form>
                )}

                {/* Enabled State */}
                {step === "enabled" && (
                    <div className="space-y-4">
                        <div className="flex items-start gap-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20 p-4">
                            <Check className="h-5 w-5 text-emerald-600 shrink-0 mt-0.5" />
                            <div className="text-xs text-emerald-600">
                                <p className="font-medium">2FA está ativo</p>
                                <p className="mt-1 text-emerald-600/80">
                                    Você precisará inserir um código do seu app autenticador ao fazer login.
                                </p>
                            </div>
                        </div>

                        <button
                            type="button"
                            onClick={() => setStep("disable")}
                            className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-danger/30 bg-danger/10 px-4 py-2.5 text-sm font-medium text-danger transition hover:bg-danger/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-danger focus-visible:ring-offset-2"
                        >
                            <X className="h-4 w-4" />
                            Desativar 2FA
                        </button>
                    </div>
                )}

                {/* Disable State */}
                {step === "disable" && (
                    <form onSubmit={(event) => { event.preventDefault(); void disable2FA(); }} className="space-y-4">
                        <div className="flex items-start gap-3 rounded-xl bg-amber-500/10 border border-amber-500/20 p-4">
                            <AlertTriangle className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
                            <div className="text-xs text-amber-600">
                                <p className="font-medium">Desativar 2FA?</p>
                                <p className="mt-1">
                                    Isso tornará sua conta menos segura. Insira o código do seu app
                                    autenticador para confirmar.
                                </p>
                            </div>
                        </div>

                        <div className="space-y-2">
                            <label htmlFor="two-factor-disable-code" className="text-sm font-medium text-foreground">
                                Código de verificação:
                            </label>
                            <input
                                id="two-factor-disable-code"
                                name="code"
                                type="text"
                                inputMode="numeric"
                                autoComplete="one-time-code"
                                pattern="[0-9]{6}"
                                maxLength={6}
                                required
                                value={code}
                                onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
                                placeholder="000000"
                                className="min-h-12 w-full rounded-xl border border-border-subtle bg-surface-muted/30 px-4 py-2.5 text-center text-lg font-mono tracking-[0.5em] text-foreground focus:border-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                            />
                        </div>

                        <div className="flex gap-2">
                            <button
                                type="button"
                                onClick={() => {
                                    setStep("enabled");
                                    setCode("");
                                    setError(null);
                                }}
                                className="min-h-11 flex-1 rounded-xl border border-border-subtle px-4 py-2.5 text-sm font-medium text-foreground transition hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                            >
                                Cancelar
                            </button>
                            <button
                                type="submit"
                                disabled={isPending || code.length !== 6}
                                className="flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-danger px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-danger/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-danger focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                            >
                                {isPending ? (
                                    <Loader2 className="h-4 w-4 animate-spin" />
                                ) : (
                                    <X className="h-4 w-4" />
                                )}
                                Desativar
                            </button>
                        </div>
                    </form>
                )}
            </div>
        </motion.div>
    );
}

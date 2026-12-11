// src/app/(public)/2fa-verify/page.tsx
"use client";

import { useState, useTransition, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { signIn } from "next-auth/react";
import { Shield, Lock, AlertCircle, Loader2, ArrowLeft } from "lucide-react";
import { AuthPageShell } from "@/components/auth/AuthPageShell";
import { haptic } from "@/hooks/useHapticFeedback";
import Link from "next/link";

export default function TwoFactorVerifyPage() {
    const router = useRouter();
    const searchParams = useSearchParams();
    const [code, setCode] = useState("");
    const [error, setError] = useState<string | null>(null);
    const [isPending, startTransition] = useTransition();

    // Get credentials from sessionStorage (set by login page)
    const [credentials, setCredentials] = useState<{
        email: string;
        password: string;
    } | null>(null);
    const [credentialsLoaded, setCredentialsLoaded] = useState(false);

    useEffect(() => {
        const stored = sessionStorage.getItem("2fa_pending");
        if (stored) {
            try {
                const parsed = JSON.parse(stored) as { email?: unknown; password?: unknown };
                if (typeof parsed.email === "string" && typeof parsed.password === "string") {
                    setCredentials({ email: parsed.email, password: parsed.password });
                } else {
                    sessionStorage.removeItem("2fa_pending");
                }
            } catch {
                sessionStorage.removeItem("2fa_pending");
            }
        }
        setCredentialsLoaded(true);
    }, []);

    useEffect(() => {
        if (credentialsLoaded && !credentials) {
            router.replace("/login");
        }
    }, [credentialsLoaded, credentials, router]);

    async function verify2FA() {
        if (code.length !== 6) {
            haptic("error");
            setError("Código deve ter 6 dígitos");
            return;
        }

        if (!credentials) {
            router.push("/login");
            return;
        }

        setError(null);
        haptic("medium");

        startTransition(async () => {
            try {
                // Sign in with credentials + 2FA code
                // The auth.ts authorize function will validate the tfaCode
                const signInRes = await signIn("credentials", {
                    email: credentials.email,
                    password: credentials.password,
                    tfaCode: code, // Pass 2FA code to authorize
                    redirect: false,
                });

                if (signInRes?.error) {
                    haptic("error");
                    // Check if it's a 2FA error
                    if (signInRes.error.includes("2fa")) {
                        setError("Código 2FA inválido. Tente novamente.");
                    } else {
                        setError("Falha ao fazer login");
                    }
                    return;
                }

                // Clear stored credentials
                sessionStorage.removeItem("2fa_pending");

                haptic("success");

                // Redirect to callback or app
                const callbackUrl = searchParams.get("callbackUrl") || "/app";
                window.location.href = callbackUrl;
            } catch {
                haptic("error");
                setError("Erro de conexão");
            }
        });
    }

    if (!credentialsLoaded || !credentials) {
        return (
            <div className="flex min-h-screen items-center justify-center bg-background">
                <Loader2 className="h-8 w-8 animate-spin text-primary" />
            </div>
        );
    }

    return (
        <AuthPageShell>
            {/* Header */}
            <div className="mb-8 text-center">
                <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10">
                    <Shield className="h-7 w-7 text-primary" />
                </div>
                <h1 className="text-2xl font-bold text-foreground">Verificação 2FA</h1>
                <p className="mt-2 text-sm text-muted-foreground">
                    Digite o código do seu aplicativo autenticador
                </p>
            </div>

            {/* Form */}
            <form
                className="space-y-5"
                onSubmit={(event) => {
                    event.preventDefault();
                    void verify2FA();
                }}
            >
                {/* Code Input */}
                <div className="space-y-2">
                    <label htmlFor="verification-code" className="text-xs font-medium text-foreground">
                        Código de verificação
                    </label>
                    <div className="relative">
                        <Lock className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                        <input
                            type="text"
                            id="verification-code"
                            name="code"
                            inputMode="numeric"
                            pattern="[0-9]*"
                            maxLength={6}
                            autoComplete="one-time-code"
                            value={code}
                            onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
                            placeholder="000000"
                            className="w-full rounded-xl border border-border-subtle bg-surface-muted/30 pl-11 pr-4 py-3 text-center text-lg font-mono tracking-[0.5em] text-foreground placeholder:text-muted-foreground/60 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                            autoFocus
                            disabled={isPending}
                        />
                    </div>
                </div>

                {/* Error */}
                {error && (
                    <div role="alert" className="flex items-center gap-2 rounded-xl border border-danger/30 bg-danger/10 px-4 py-3 text-xs text-danger">
                        <AlertCircle className="h-4 w-4 shrink-0" />
                        <span>{error}</span>
                    </div>
                )}

                {/* Submit */}
                <button
                    type="submit"
                    disabled={isPending || code.length !== 6}
                    className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 py-3.5 text-sm font-semibold text-primary-foreground shadow-sm transition hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 disabled:opacity-60"
                >
                    {isPending ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                        <Shield className="h-4 w-4" />
                    )}
                    {isPending ? "Verificando..." : "Verificar"}
                </button>

                {/* Back to login */}
                <Link
                    href="/login"
                    onClick={() => sessionStorage.removeItem("2fa_pending")}
                    className="flex items-center justify-center gap-2 text-xs text-muted-foreground hover:text-foreground transition"
                >
                    <ArrowLeft className="h-3.5 w-3.5" />
                    Voltar para login
                </Link>
            </form>
        </AuthPageShell>
    );
}

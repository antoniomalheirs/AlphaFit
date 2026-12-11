"use client";
import { FormEvent, useEffect, useState } from "react";
import { signIn, useSession } from "next-auth/react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { AuthPageShell } from "@/components/auth/AuthPageShell";
import { Mail, Lock, LogIn, Eye, EyeOff, AlertCircle, ArrowRight, Sparkles } from "lucide-react";
import { haptic } from "@/hooks/useHapticFeedback";

export default function LoginPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { status } = useSession();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);

  const callbackUrl = searchParams.get("callbackUrl") || "/app";

  useEffect(() => {
    if (status === "authenticated") {
      router.replace(callbackUrl);
    }
  }, [status, callbackUrl, router]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    haptic("medium");

    try {
      // Ask for the second factor only after the server validates the credentials.
      const check2FARes = await fetch("/api/auth/check-2fa", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const check2FAJson = await check2FARes.json();
      // 🔧 FIX: API returns { ok: true, data: { requires2FA } }
      const check2FAData = check2FAJson.data || check2FAJson;

      if (check2FAData.requires2FA) {
        // User has 2FA enabled - store credentials temporarily and redirect
        sessionStorage.setItem(
          "2fa_pending",
          JSON.stringify({ email, password })
        );
        setSubmitting(false);
        router.push(`/2fa-verify?callbackUrl=${encodeURIComponent(callbackUrl)}`);
        return;
      }

      // No 2FA - proceed with normal login
      const result = await signIn("credentials", {
        redirect: false,
        email,
        password,
        callbackUrl,
      });

      setSubmitting(false);

      if (result?.error) {
        haptic("error");
        setError("E-mail ou senha inválidos.");
        return;
      }

      haptic("success");
      const url = result?.url ?? callbackUrl ?? "/app";
      window.location.href = url;
    } catch {
      setSubmitting(false);
      haptic("error");
      setError("Erro de conexão. Tente novamente.");
    }
  }

  return (
    <AuthPageShell>
      {/* Header */}
      <div className="mb-8 text-center">
        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10">
          <Sparkles className="h-7 w-7 text-primary" />
        </div>
        <h1 className="text-2xl font-bold text-foreground">Bem-vindo de volta</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Acesse sua conta para continuar
        </p>
      </div>

      {/* Form */}
      {searchParams.get("reset") === "1" && (
        <div role="status" className="mb-5 flex items-center gap-2 rounded-xl border border-primary/30 bg-primary/10 px-4 py-3 text-xs text-primary">
          <Sparkles className="h-4 w-4 shrink-0" />
          <span>Senha redefinida. Entre usando sua nova senha.</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-5">
        {/* Email */}
        <div className="space-y-2">
          <label htmlFor="login-email" className="text-xs font-medium text-foreground">E-mail</label>
          <div className="relative">
            <Mail className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input
              type="email"
              id="login-email"
              name="email"
              autoComplete="email"
              className="w-full rounded-xl border border-border-subtle bg-surface-muted/30 pl-11 pr-4 py-3 text-sm text-foreground placeholder:text-muted-foreground/60 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="seuemail@exemplo.com"
              required
            />
          </div>
        </div>

        {/* Password */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <label htmlFor="login-password" className="text-xs font-medium text-foreground">Senha</label>
            <Link href="/forgot-password" className="text-xs text-primary hover:underline">
              Esqueceu a senha?
            </Link>
          </div>
          <div className="relative">
            <Lock className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input
              type={showPassword ? "text" : "password"}
              id="login-password"
              name="password"
              autoComplete="current-password"
              className="w-full rounded-xl border border-border-subtle bg-surface-muted/30 pl-11 pr-12 py-3 text-sm text-foreground placeholder:text-muted-foreground/60 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Sua senha"
              required
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              aria-label={showPassword ? "Ocultar senha" : "Mostrar senha"}
              aria-pressed={showPassword}
              className="absolute right-1 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-lg text-muted-foreground hover:bg-surface-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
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
          disabled={submitting}
          className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 py-3.5 text-sm font-semibold text-primary-foreground shadow-sm transition hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 disabled:opacity-60"
        >
          <LogIn className="h-4 w-4" />
          {submitting ? "Entrando..." : "Entrar"}
        </button>
      </form>

      {/* Footer */}
      <div className="mt-6 text-center">
        <p className="text-sm text-muted-foreground">
          Não tem uma conta?{" "}
          <Link href="/register" className="inline-flex items-center gap-1 font-semibold text-primary hover:underline">
            Criar conta
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </p>
      </div>

      <p className="mt-4 text-center text-xs text-muted-foreground">
        Se você é cliente de um personal, use o e-mail e senha fornecidos pelo seu treinador.
      </p>
    </AuthPageShell>
  );
}

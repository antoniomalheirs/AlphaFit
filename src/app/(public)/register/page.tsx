"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";
import { register } from "@/features/auth/api";
import { AuthPageShell } from "@/components/auth/AuthPageShell";
import { User, Mail, Lock, UserPlus, Eye, EyeOff, AlertCircle, Check, ArrowRight, Sparkles } from "lucide-react";
import { haptic } from "@/hooks/useHapticFeedback";
import PasswordStrengthMeter, { validatePassword } from "@/components/PasswordStrengthMeter";

export default function RegisterPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ok, setOk] = useState(false);
  const [isPending, startTransition] = useTransition();

  async function onRegister(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setOk(false);
    haptic("medium");

    if (!email || !password) {
      haptic("error");
      setError("Informe email e senha.");
      return;
    }

    // Use the same validation as the password meter
    const { isValid } = validatePassword(password);
    if (!isValid) {
      haptic("error");
      setError("A senha precisa atender aos requisitos indicados abaixo.");
      return;
    }

    startTransition(async () => {
      try {
        await register({ name, email, password });
        haptic("success");
        setOk(true);
        setTimeout(() => {
          router.replace("/login");
        }, 600);
      } catch {
        haptic("error");
        setError("Não foi possível criar a conta. Tente novamente.");
      }
    });
  }

  return (
    <AuthPageShell>
      {/* Header */}
      <div className="mb-8 text-center">
        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10">
          <Sparkles className="h-7 w-7 text-primary" />
        </div>
        <h1 className="text-2xl font-bold text-foreground">Criar conta</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Comece a usar o app em segundos
        </p>
      </div>

      {/* Form */}
      <form onSubmit={onRegister} className="space-y-5">
        {/* Name */}
        <div className="space-y-2">
          <label htmlFor="register-name" className="text-xs font-medium text-foreground">
            Nome <span className="text-muted-foreground">(opcional)</span>
          </label>
          <div className="relative">
            <User className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input
              id="register-name"
              name="name"
              autoComplete="name"
              className="w-full rounded-xl border border-border-subtle bg-surface-muted/30 pl-11 pr-4 py-3 text-sm text-foreground placeholder:text-muted-foreground/60 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
              placeholder="Seu nome"
              value={name}
              onChange={(e) => setName(e.target.value)}
              disabled={isPending}
            />
          </div>
        </div>

        {/* Email */}
        <div className="space-y-2">
          <label htmlFor="register-email" className="text-xs font-medium text-foreground">E-mail</label>
          <div className="relative">
            <Mail className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input
              id="register-email"
              name="email"
              className="w-full rounded-xl border border-border-subtle bg-surface-muted/30 pl-11 pr-4 py-3 text-sm text-foreground placeholder:text-muted-foreground/60 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
              placeholder="voce@exemplo.com"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              disabled={isPending}
              required
            />
          </div>
        </div>

        {/* Password */}
        <div className="space-y-2">
          <label htmlFor="register-password" className="text-xs font-medium text-foreground">Senha</label>
          <div className="relative">
            <Lock className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input
              id="register-password"
              name="password"
              className="w-full rounded-xl border border-border-subtle bg-surface-muted/30 pl-11 pr-12 py-3 text-sm text-foreground placeholder:text-muted-foreground/60 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
              placeholder="Mínimo 8 caracteres, letra, número e símbolo"
              type={show ? "text" : "password"}
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              disabled={isPending}
              required
            />
            <button
              type="button"
              onClick={() => setShow((s) => !s)}
              aria-label={show ? "Ocultar senha" : "Mostrar senha"}
              aria-pressed={show}
              className="absolute right-1 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-lg text-muted-foreground hover:bg-surface-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              disabled={isPending}
            >
              {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
          <PasswordStrengthMeter password={password} showRequirements />
        </div>

        {/* Error */}
        {error && (
          <div role="alert" className="flex items-center gap-2 rounded-xl border border-danger/30 bg-danger/10 px-4 py-3 text-xs text-danger">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Success */}
        {ok && (
          <div role="status" className="flex items-center gap-2 rounded-xl border border-primary/30 bg-primary/10 px-4 py-3 text-xs text-primary">
            <Check className="h-4 w-4 shrink-0" />
            <span>Conta criada! Redirecionando…</span>
          </div>
        )}

        {/* Submit */}
        <button
          type="submit"
          disabled={isPending}
          className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 py-3.5 text-sm font-semibold text-primary-foreground shadow-sm transition hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 disabled:opacity-60"
        >
          <UserPlus className="h-4 w-4" />
          {isPending ? "Criando…" : "Criar conta"}
        </button>
      </form>

      {/* Footer */}
      <div className="mt-6 text-center">
        <p className="text-sm text-muted-foreground">
          Já possui conta?{" "}
          <Link href="/login" className="inline-flex items-center gap-1 font-semibold text-primary hover:underline">
            Entrar
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </p>
      </div>
    </AuthPageShell>
  );
}

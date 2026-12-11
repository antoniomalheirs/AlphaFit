"use client";

import { FormEvent, useState, useTransition } from "react";
import Link from "next/link";
import { Mail, Send, ArrowLeft, Check, AlertCircle } from "lucide-react";
import { requestPasswordReset } from "@/features/auth/api";

export default function ForgotPasswordClient() {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);

    if (!email.trim()) {
      setError("Informe um e-mail válido.");
      return;
    }

    startTransition(async () => {
      try {
        await requestPasswordReset(email);
        setSent(true);
      } catch {
        setError("Não foi possível enviar o e-mail. Tente novamente.");
      }
    });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      {/* Email field */}
      <div className="space-y-2">
        <label htmlFor="forgot-password-email" className="text-xs font-medium text-foreground">
          E-mail
        </label>
        <div className="relative">
          <Mail className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <input
            type="email"
            id="forgot-password-email"
            name="email"
            autoComplete="email"
            className="w-full rounded-xl border border-border-subtle bg-surface-muted/30 pl-10 pr-4 py-3 text-sm text-foreground placeholder:text-muted-foreground/60 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
            placeholder="seuemail@exemplo.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </div>
      </div>

      {/* Success message */}
      {sent && (
        <div role="status" className="flex items-center gap-2 rounded-xl border border-primary/30 bg-primary/10 px-4 py-3 text-xs text-primary">
          <Check className="h-4 w-4 shrink-0" />
          <span>Se existir uma conta com este e-mail, enviamos um link para redefinir a senha.</span>
        </div>
      )}

      {/* Error message */}
      {error && (
        <div role="alert" className="flex items-center gap-2 rounded-xl border border-danger/30 bg-danger/10 px-4 py-3 text-xs text-danger">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Submit button */}
      <button
        type="submit"
        disabled={isPending}
        className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 py-3 text-sm font-semibold text-primary-foreground shadow-sm transition hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 disabled:opacity-60"
      >
        <Send className="h-4 w-4" />
        {isPending ? "Enviando..." : "Enviar link de recuperação"}
      </button>

      {/* Back to login */}
      <div className="flex justify-center">
        <Link
          href="/login"
          className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-primary transition-colors"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Voltar para o login
        </Link>
      </div>
    </form>
  );
}

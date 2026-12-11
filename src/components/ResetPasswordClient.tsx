"use client";

import { FormEvent, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Lock, Save, ArrowLeft, Check, AlertCircle } from "lucide-react";
import { resetPassword } from "@/features/auth/api";
import PasswordStrengthMeter, { validatePassword } from "@/components/PasswordStrengthMeter";

type Props = {
  token?: string;
  email?: string;
};

export default function ResetPasswordClient({ token, email }: Props) {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [password2, setPassword2] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [isPending, startTransition] = useTransition();

  const hasToken = Boolean(token && email);

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);

    if (!hasToken) {
      setError("Link de redefinição inválido. Solicite um novo.");
      return;
    }

    if (!validatePassword(password).isValid) {
      setError("A senha ainda não atende aos requisitos indicados abaixo.");
      return;
    }

    if (password !== password2) {
      setError("As senhas não conferem.");
      return;
    }

    startTransition(async () => {
      try {
        await resetPassword({ token: token!, email: email!, password });
        setSuccess(true);

        setTimeout(() => {
          router.push("/login?reset=1");
        }, 1500);
      } catch {
        setError("Não foi possível redefinir a senha. Tente novamente.");
      }
    });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      {/* Invalid token warning */}
      {!hasToken && (
        <div role="alert" className="flex items-center gap-2 rounded-xl border border-danger/30 bg-danger/10 px-4 py-3 text-xs text-danger">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>Link inválido ou incompleto. Volte para a tela de recuperação e solicite um novo e-mail.</span>
        </div>
      )}

      {/* New password */}
      <div className="space-y-2">
        <label htmlFor="reset-password" className="text-xs font-medium text-foreground">
          Nova senha
        </label>
        <div className="relative">
          <Lock className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <input
            type="password"
            id="reset-password"
            name="password"
            autoComplete="new-password"
            className="w-full rounded-xl border border-border-subtle bg-surface-muted/30 pl-10 pr-4 py-3 text-sm text-foreground placeholder:text-muted-foreground/60 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Mínimo 8 caracteres, letra, número e símbolo"
            required
            disabled={isPending || success}
          />
        </div>
        <PasswordStrengthMeter password={password} showRequirements />
      </div>

      {/* Confirm password */}
      <div className="space-y-2">
        <label htmlFor="reset-password-confirm" className="text-xs font-medium text-foreground">
          Confirmar nova senha
        </label>
        <div className="relative">
          <Lock className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <input
            type="password"
            id="reset-password-confirm"
            name="passwordConfirm"
            autoComplete="new-password"
            className="w-full rounded-xl border border-border-subtle bg-surface-muted/30 pl-10 pr-4 py-3 text-sm text-foreground placeholder:text-muted-foreground/60 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
            value={password2}
            onChange={(e) => setPassword2(e.target.value)}
            placeholder="Digite novamente"
            required
            disabled={isPending || success}
          />
        </div>
      </div>

      {/* Error message */}
      {error && (
        <div role="alert" className="flex items-center gap-2 rounded-xl border border-danger/30 bg-danger/10 px-4 py-3 text-xs text-danger">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Success message */}
      {success && (
        <div role="status" className="flex items-center gap-2 rounded-xl border border-primary/30 bg-primary/10 px-4 py-3 text-xs text-primary">
          <Check className="h-4 w-4 shrink-0" />
          <span>Senha redefinida com sucesso. Redirecionando para o login...</span>
        </div>
      )}

      {/* Submit button */}
      <button
        type="submit"
        disabled={isPending || success || !hasToken}
        className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 py-3 text-sm font-semibold text-primary-foreground shadow-sm transition hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 disabled:opacity-60"
      >
        <Save className="h-4 w-4" />
        {isPending ? "Salvando..." : "Salvar nova senha"}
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

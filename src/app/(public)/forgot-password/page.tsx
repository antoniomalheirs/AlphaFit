// src/app/forgot-password/page.tsx
import ForgotPasswordClient from "@/components/ForgotPasswordClient";
import { KeyRound } from "lucide-react";
import { AuthPageShell } from "@/components/auth/AuthPageShell";

export default function ForgotPasswordPage() {
  return (
    <AuthPageShell>
      {/* Header */}
      <div className="mb-8 text-center">
        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10">
          <KeyRound className="h-7 w-7 text-primary" />
        </div>
        <h1 className="text-2xl font-bold text-foreground">Recuperar senha</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Informe o e-mail que você usa para entrar. Enviaremos um link para criar uma nova senha.
        </p>
      </div>

      <ForgotPasswordClient />
  </AuthPageShell>
  );
}

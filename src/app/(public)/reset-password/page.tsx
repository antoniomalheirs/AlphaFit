// src/app/reset-password/page.tsx
import ResetPasswordClient from "@/components/ResetPasswordClient";
import { ShieldCheck } from "lucide-react";
import { AuthPageShell } from "@/components/auth/AuthPageShell";

type SearchParams = Promise<{
  token?: string;
  email?: string;
}>;

type Props = {
  searchParams: SearchParams;
};

export default async function ResetPasswordPage({ searchParams }: Props) {
  const { token, email } = await searchParams;

  return (
    <AuthPageShell>
      {/* Header */}
      <div className="mb-8 text-center">
        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10">
          <ShieldCheck className="h-7 w-7 text-primary" />
        </div>
        <h1 className="text-2xl font-bold text-foreground">Redefinir senha</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Defina uma nova senha para a sua conta.
        </p>
      </div>

      <ResetPasswordClient token={token} email={email} />
  </AuthPageShell>
  );
}

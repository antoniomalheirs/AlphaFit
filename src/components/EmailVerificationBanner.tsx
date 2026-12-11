"use client";

import { useState, useTransition } from "react";
import { usePathname } from "next/navigation";
import { useMe } from "@/features/auth/useMe";
import { sendEmailVerification } from "@/features/auth/api";
import { AlertTriangle, RefreshCw, Send, X } from "lucide-react";

export default function EmailVerificationBanner() {
  const { me, loading, error: accountError, refresh } = useMe();
  const pathname = usePathname();
  const [show, setShow] = useState(true);
  const [sending, startSending] = useTransition();
  const [refreshing, setRefreshing] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  if (!pathname) return null;

  // Não mostra em páginas públicas
  if (
    pathname === "/" ||
    pathname.startsWith("/login") ||
    pathname.startsWith("/register") ||
    pathname.startsWith("/forgot-password") ||
    pathname.startsWith("/reset-password")
  ) {
    return null;
  }

  if (loading || !show) return null;

  if (accountError) {
    async function handleRetry() {
      setRefreshing(true);
      try {
        await refresh();
      } catch {
        // SWR mantém o estado de erro e permite uma nova tentativa manual.
      } finally {
        setRefreshing(false);
      }
    }

    return (
      <div role="alert" className="flex flex-wrap items-center justify-between gap-3 border-b border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-950 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-100">
        <div className="flex min-w-0 items-center gap-2">
          <AlertTriangle aria-hidden="true" className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
          <p>Não foi possível atualizar os dados da conta. Algumas informações podem estar desatualizadas.</p>
        </div>
        <button
          type="button"
          onClick={() => void handleRetry()}
          disabled={refreshing}
          aria-busy={refreshing}
          className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-lg border border-amber-400 px-3 text-sm font-medium text-amber-900 transition hover:bg-amber-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-600 disabled:opacity-60 dark:text-amber-100 dark:hover:bg-amber-900/50"
        >
          <RefreshCw aria-hidden="true" className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`} />
          {refreshing ? "Atualizando…" : "Tentar novamente"}
        </button>
      </div>
    );
  }

  const email = me?.email ?? null;
  const notVerified = !!email && !me?.emailVerified;

  if (!notVerified || !email) {
    return null;
  }

  function handleSend() {
    setMsg(null);
    setErr(null);

    startSending(async () => {
      try {
        await sendEmailVerification();
        setMsg("Enviamos um novo link de verificação para o seu e-mail.");
      } catch {
        setErr("Não foi possível enviar o e-mail de verificação.");
      }
    });
  }

  return (
    <div className="relative w-full overflow-hidden border-b border-amber-200 bg-gradient-to-r from-amber-50 via-amber-50/95 to-orange-50 px-4 py-2 text-sm lg:py-2.5">
      {/* Decorative gradient overlay */}
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-amber-100/50 via-transparent to-orange-100/30" />

      <div className="relative mx-auto flex w-full max-w-6xl flex-row items-center justify-between gap-2 sm:gap-4">
        {/* Left side - Icon + Message */}
        <div className="flex min-w-0 flex-1 items-center gap-2 sm:gap-3">
          {/* Icon container */}
          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-amber-300 bg-gradient-to-br from-amber-100 to-amber-200 shadow-sm sm:h-9 sm:w-9 sm:rounded-xl">
            <AlertTriangle aria-hidden="true" className="h-4 w-4 text-amber-700" />
          </div>

          {/* Text content */}
          <div className="min-w-0 space-y-0.5">
            <p className="text-xs font-semibold leading-snug text-amber-900 sm:text-sm">
              Confirme seu e-mail para desbloquear todos os recursos
            </p>
            <p className="min-w-0 text-[11px] leading-snug text-amber-700/80 sm:text-xs">
              Enviamos um link de verificação para{" "}
              <strong className="break-words text-amber-900">
                {email}
              </strong>
            </p>
            {msg && (
              <p className="flex items-center gap-1.5 text-xs font-medium text-emerald-700">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                {msg}
              </p>
            )}
            {err && (
              <p className="flex items-center gap-1.5 text-xs font-medium text-red-600">
                <span className="h-1.5 w-1.5 rounded-full bg-red-500" />
                {err}
              </p>
            )}
          </div>
        </div>

        {/* Right side - Actions */}
        <div className="flex shrink-0 flex-nowrap items-center justify-end gap-1 sm:gap-2">
          <button
            type="button"
            onClick={handleSend}
            disabled={sending}
            className="inline-flex h-7 w-[4.5rem] min-w-[4.5rem] flex-none items-center justify-center gap-0.5 overflow-hidden whitespace-nowrap rounded-lg border border-amber-400 bg-gradient-to-r from-amber-500 to-amber-600 px-1 text-[10px] leading-none font-semibold text-white shadow-sm transition-all hover:from-amber-600 hover:to-amber-700 hover:shadow-md disabled:opacity-60 sm:h-8 sm:w-auto sm:min-w-0 sm:gap-1 sm:px-3 sm:text-[11px]"
          >
            <Send className="h-2.5 w-2.5 shrink-0 sm:h-3 sm:w-3" />
            {sending ? "Enviando" : "Reenviar"}
          </button>

          <button
            type="button"
            onClick={() => setShow(false)}
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-amber-600 transition-colors hover:bg-amber-100/80 hover:text-amber-800 sm:h-8 sm:w-8"
            aria-label="Fechar"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}

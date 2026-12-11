// src/features/subscription/components/SubscriptionSummary.tsx
import { prisma } from "@/lib/prisma";
import Link from "next/link";
import { Zap, Users, Crown, ArrowUpRight, Sparkles } from "lucide-react";
import { unstable_cache } from "next/cache";
import { type Role } from "@/features/auth/roles";

type Props = {
  userId: string;
  role: Role;
};

const getCachedSubscriptionStatus = unstable_cache(
  async (userId: string) => {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { isPro: true },
    });

    const isPro = user?.isPro ?? false;
    const clientLimit = isPro ? Infinity : 3;

    let clientCount = 0;
    clientCount = await prisma.client.count({
      where: { ownerId: userId, active: true },
    });

    return {
      isPro,
      clientLimit,
      clientCount,
    };
  },
  ["subscription-summary-status"],
  { revalidate: 30, tags: ["user", "clients"] }
);

export default async function SubscriptionSummary({ userId, role }: Props) {
  if (role !== "ADMIN" && role !== "PROVIDER") return null;

  const { isPro, clientLimit, clientCount } = await getCachedSubscriptionStatus(userId);

  const limitReached = !isPro && clientCount >= clientLimit;
  const progressPercent = Math.min(100, (clientCount / clientLimit) * 100);

  return (
    <section className="rounded-2xl border border-border-subtle bg-surface shadow-sm">
      {/* Header */}
      <header className="flex items-start justify-between gap-4 border-b border-border-subtle/60 px-5 py-4">
        <div className="flex items-center gap-3">
          <div className={`flex h-10 w-10 items-center justify-center rounded-xl ${isPro ? "bg-amber-500/10" : "bg-primary/10"}`}>
            {isPro ? (
              <Crown className="h-5 w-5 text-amber-500" />
            ) : (
              <Zap className="h-5 w-5 text-primary" />
            )}
          </div>
          <div>
            <p className="text-sm font-semibold text-foreground">
              {isPro ? "Plano PRO Ativo" : "Plano Starter"}
            </p>
            <p className="text-xs text-muted-foreground">
              {isPro ? "Recursos ilimitados" : `Limite de ${clientLimit} clientes`}
            </p>
          </div>
        </div>

        <Link
          href="/subscription"
          className={`inline-flex min-h-11 items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 ${isPro
              ? "border-amber-500/30 bg-amber-500/10 text-amber-600 hover:bg-amber-500/20"
              : "border-primary/30 bg-primary/10 text-primary hover:bg-primary/20"
            }`}
        >
          {isPro ? "Gerenciar" : "Upgrade PRO"}
          <ArrowUpRight className="h-3.5 w-3.5" />
        </Link>
      </header>

      {/* Stats */}
      <div className="grid grid-cols-2 gap-4 p-5">
        {/* Status */}
        <div className="rounded-xl border border-border-subtle bg-surface-muted/30 p-4">
          <div className="flex items-center gap-2 text-muted-foreground">
            <Sparkles className="h-4 w-4" />
            <span className="text-xs">Status</span>
          </div>
          <p className={`mt-2 text-lg font-bold ${isPro ? "text-amber-500" : "text-primary"}`}>
            {isPro ? "PRO" : "Starter"}
          </p>
          <p className="mt-1 text-[10px] text-muted-foreground">
            {isPro ? "Todos recursos liberados" : "Recursos básicos"}
          </p>
        </div>

        {/* Clients */}
        <div className="rounded-xl border border-border-subtle bg-surface-muted/30 p-4">
          <div className="flex items-center gap-2 text-muted-foreground">
            <Users className="h-4 w-4" />
            <span className="text-xs">Clientes ativos</span>
          </div>
          <p className={`mt-2 text-2xl font-bold ${limitReached ? "text-danger" : "text-foreground"}`}>
            {clientCount}
            {!isPro && (
              <span className="text-sm font-normal text-muted-foreground">/{clientLimit}</span>
            )}
          </p>

          {!isPro && (
            <div className="mt-2">
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-border-subtle/60">
                <div
                  className={`h-full rounded-full transition-all ${limitReached ? "bg-danger" : "bg-primary"}`}
                  style={{ width: `${progressPercent}%` }}
                />
              </div>
              <p className={`mt-1 text-[10px] font-medium ${limitReached ? "text-danger" : "text-muted-foreground"}`}>
                {limitReached ? "Limite atingido!" : `${Math.round(progressPercent)}% usado`}
              </p>
            </div>
          )}
        </div>
      </div>

      {/* CTA for non-pro */}
      {!isPro && (
        <div className="border-t border-border-subtle/60 px-5 py-4">
          <div className="flex items-center justify-between rounded-xl bg-gradient-to-r from-amber-500/10 to-orange-500/10 px-4 py-3">
            <div className="flex items-center gap-2">
              <Crown className="h-4 w-4 text-amber-500" />
              <p className="text-xs font-medium text-foreground">
                Desbloqueie clientes ilimitados
              </p>
            </div>
            <Link
              href="/subscription"
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 px-4 py-2 text-xs font-semibold text-white shadow-sm transition-opacity hover:opacity-90"
            >
              <Zap className="h-4 w-4" />
              Assinar PRO
            </Link>
          </div>
        </div>
      )}
    </section>
  );
}

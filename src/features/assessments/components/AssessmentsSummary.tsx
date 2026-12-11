// src/features/assessments/components/AssessmentsSummary.tsx
import { prisma } from "@/lib/prisma";
import Link from "next/link";
import { unstable_cache } from "next/cache";
import { Activity, Users, TrendingUp, Calendar, ArrowUpRight } from "lucide-react";

type Props = {
  userId: string;
};

const getCachedAssessmentStats = unstable_cache(
  async (userId: string) => {
    const now = new Date();
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(now.getDate() - 30);

    const [totalAssessments, recentAssessments, lastAssessment, bmiStats] =
      await Promise.all([
        prisma.clientAssessment.count({
          where: { providerId: userId },
        }),

        prisma.clientAssessment.findMany({
          where: {
            providerId: userId,
            assessmentDate: { gte: thirtyDaysAgo },
          },
          select: { clientId: true },
        }),

        prisma.clientAssessment.findFirst({
          where: { providerId: userId },
          orderBy: { assessmentDate: "desc" },
        }),

        prisma.clientAssessment.aggregate({
          _avg: { bmi: true },
          where: {
            providerId: userId,
            assessmentDate: { gte: thirtyDaysAgo },
            bmi: { not: null },
          },
        }),
      ]);

    const clientsAssessedLast30 = new Set(
      recentAssessments.map((a) => a.clientId)
    ).size;

    return {
      totalAssessments,
      clientsAssessedLast30,
      avgBmiLast30: bmiStats._avg.bmi ?? null,
      lastAssessmentDate: lastAssessment?.assessmentDate ?? null,
    };
  },
  ["assessments-summary-stats"],
  { revalidate: 60, tags: ["assessments"] }
);

export default async function AssessmentsSummary({ userId }: Props) {
  const {
    totalAssessments,
    clientsAssessedLast30,
    avgBmiLast30,
    lastAssessmentDate,
  } = await getCachedAssessmentStats(userId);

  return (
    <section className="rounded-2xl border border-border-subtle bg-surface shadow-sm">
      {/* Header */}
      <header className="flex items-start justify-between gap-4 border-b border-border-subtle/60 px-5 py-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10">
            <Activity className="h-5 w-5 text-primary" />
          </div>
          <div>
            <p className="text-sm font-semibold text-foreground">
              Avaliações físicas
            </p>
            <p className="text-xs text-muted-foreground">
              Acompanhamento dos clientes
            </p>
          </div>
        </div>

        <Link
          href="/client-assessments"
          className="inline-flex items-center gap-1.5 rounded-xl border border-border-subtle bg-surface-muted/50 px-3 py-2 text-xs font-medium text-foreground transition-colors hover:border-primary/40 hover:bg-primary/10 hover:text-primary"
        >
          Ver painel
          <ArrowUpRight className="h-3.5 w-3.5" />
        </Link>
      </header>

      {/* Stats grid */}
      <div className="grid grid-cols-2 gap-4 p-5 sm:grid-cols-4">
        {/* Total */}
        <div className="rounded-xl border border-border-subtle bg-surface-muted/30 p-4">
          <div className="flex items-center gap-2 text-muted-foreground">
            <Activity className="h-4 w-4" />
            <span className="text-xs">Total</span>
          </div>
          <p className="mt-2 text-2xl font-bold text-foreground">{totalAssessments}</p>
          <p className="mt-1 text-[10px] text-muted-foreground">avaliações registradas</p>
        </div>

        {/* Clients assessed */}
        <div className="rounded-xl border border-border-subtle bg-surface-muted/30 p-4">
          <div className="flex items-center gap-2 text-muted-foreground">
            <Users className="h-4 w-4" />
            <span className="text-xs">Clientes (30d)</span>
          </div>
          <p className="mt-2 text-2xl font-bold text-primary">{clientsAssessedLast30}</p>
          <p className="mt-1 text-[10px] text-muted-foreground">avaliados recentemente</p>
        </div>

        {/* Average BMI */}
        <div className="rounded-xl border border-border-subtle bg-surface-muted/30 p-4">
          <div className="flex items-center gap-2 text-muted-foreground">
            <TrendingUp className="h-4 w-4" />
            <span className="text-xs">IMC médio</span>
          </div>
          <p className="mt-2 text-2xl font-bold text-foreground">
            {avgBmiLast30 ? avgBmiLast30.toFixed(1) : "—"}
          </p>
          <p className="mt-1 text-[10px] text-muted-foreground">últimos 30 dias</p>
        </div>

        {/* Last assessment */}
        <div className="rounded-xl border border-border-subtle bg-surface-muted/30 p-4">
          <div className="flex items-center gap-2 text-muted-foreground">
            <Calendar className="h-4 w-4" />
            <span className="text-xs">Última</span>
          </div>
          <p className="mt-2 text-sm font-bold text-foreground">
            {lastAssessmentDate
              ? new Date(lastAssessmentDate).toLocaleDateString("pt-BR", {
                day: "2-digit",
                month: "short",
              })
              : "—"}
          </p>
          <p className="mt-1 text-[10px] text-muted-foreground">avaliação realizada</p>
        </div>
      </div>

      {/* CTA */}
      <div className="border-t border-border-subtle/60 px-5 py-4">
        <div className="flex items-center justify-between rounded-xl bg-primary/5 px-4 py-3">
          <p className="text-xs text-muted-foreground">
            Registre novas avaliações e acompanhe a evolução
          </p>
          <Link
            href="/client-assessments"
            className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground shadow-sm transition-colors hover:bg-primary/90"
          >
            <Activity className="h-4 w-4" />
            Nova avaliação
          </Link>
        </div>
      </div>
    </section>
  );
}

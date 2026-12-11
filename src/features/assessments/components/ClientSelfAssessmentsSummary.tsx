// src/components/ClientSelfAssessmentsSummary.tsx
import { prisma } from "@/lib/prisma";
import { formatDate, formatNumber } from "@/lib/formatters";
import { Activity, TrendingDown, TrendingUp, Scale, Ruler, Percent, Calculator, Calendar, User } from "lucide-react";

type Props = {
  userId: string;
};

export default async function ClientSelfAssessmentsSummary({ userId }: Props) {
  const client = await prisma.client.findFirst({
    where: { authUserId: userId },
    select: {
      id: true,
      name: true,
      owner: {
        select: { name: true },
      },
    },
  });

  if (!client) {
    return null;
  }

  const now = new Date();
  const thirtyDaysAgo = new Date();
  thirtyDaysAgo.setDate(now.getDate() - 30);

  const [assessments, recentCount] = await Promise.all([
    prisma.clientAssessment.findMany({
      where: { clientId: client.id },
      orderBy: { assessmentDate: "desc" },
      take: 10,
    }),
    prisma.clientAssessment.count({
      where: {
        clientId: client.id,
        assessmentDate: { gte: thirtyDaysAgo },
      },
    }),
  ]);

  const last = assessments[0] ?? null;
  const previous = assessments.length > 1 ? assessments[1] : null;

  const weightDiff =
    last &&
      previous &&
      typeof last.weightKg === "number" &&
      typeof previous.weightKg === "number"
      ? last.weightKg - previous.weightKg
      : null;

  const bmiDiff =
    last &&
      previous &&
      typeof last.bmi === "number" &&
      typeof previous.bmi === "number"
      ? last.bmi - previous.bmi
      : null;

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
              Minhas avaliações
            </p>
            <p className="text-xs text-muted-foreground">
              Acompanhamento corporal
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <User className="h-3.5 w-3.5" />
          <span>{client.owner?.name ?? "Seu treinador"}</span>
        </div>
      </header>

      {/* Quick stats */}
      <div className="grid grid-cols-3 divide-x divide-border-subtle/60 px-4 py-4">
        <div className="px-2 text-center">
          <p className="text-2xl font-bold text-foreground">{assessments.length}</p>
          <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Total</p>
        </div>
        <div className="px-2 text-center">
          <p className="text-2xl font-bold text-primary">{recentCount}</p>
          <p className="text-[10px] uppercase tracking-wider text-muted-foreground">30 dias</p>
        </div>
        <div className="px-2 text-center">
          <p className="text-sm font-bold text-foreground">
            {last ? formatDate(last.assessmentDate) : "—"}
          </p>
          <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Última</p>
        </div>
      </div>

      {/* Last assessment details */}
      {last && (
        <div className="border-t border-border-subtle/60 p-5">
          <p className="mb-3 text-xs font-semibold text-foreground">
            Última avaliação
          </p>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {/* Weight */}
            <div className="rounded-xl border border-border-subtle bg-surface-muted/30 p-3">
              <div className="flex items-center gap-2 text-muted-foreground">
                <Scale className="h-4 w-4" />
                <span className="text-xs">Peso</span>
              </div>
              <p className="mt-1 text-lg font-bold text-foreground">
                {formatNumber(last.weightKg, 1)} kg
              </p>
              {weightDiff !== null && Math.abs(weightDiff) >= 0.1 && (
                <div className={`mt-1 inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-[10px] font-medium ${weightDiff > 0
                    ? "bg-amber-500/10 text-amber-600"
                    : "bg-primary/10 text-primary"
                  }`}>
                  {weightDiff > 0 ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
                  {weightDiff > 0 ? "+" : ""}{formatNumber(weightDiff, 1)} kg
                </div>
              )}
            </div>

            {/* Height */}
            <div className="rounded-xl border border-border-subtle bg-surface-muted/30 p-3">
              <div className="flex items-center gap-2 text-muted-foreground">
                <Ruler className="h-4 w-4" />
                <span className="text-xs">Altura</span>
              </div>
              <p className="mt-1 text-lg font-bold text-foreground">
                {formatNumber(last.heightCm, 1)} cm
              </p>
            </div>

            {/* Body fat */}
            <div className="rounded-xl border border-border-subtle bg-surface-muted/30 p-3">
              <div className="flex items-center gap-2 text-muted-foreground">
                <Percent className="h-4 w-4" />
                <span className="text-xs">Gordura</span>
              </div>
              <p className="mt-1 text-lg font-bold text-foreground">
                {formatNumber(last.bodyFatPct, 1)}%
              </p>
            </div>

            {/* BMI */}
            <div className="rounded-xl border border-border-subtle bg-surface-muted/30 p-3">
              <div className="flex items-center gap-2 text-muted-foreground">
                <Calculator className="h-4 w-4" />
                <span className="text-xs">IMC</span>
              </div>
              <p className="mt-1 text-lg font-bold text-foreground">
                {formatNumber(last.bmi, 1)}
              </p>
              {bmiDiff !== null && Math.abs(bmiDiff) >= 0.1 && (
                <div className={`mt-1 inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-[10px] font-medium ${bmiDiff > 0
                    ? "bg-amber-500/10 text-amber-600"
                    : "bg-primary/10 text-primary"
                  }`}>
                  {bmiDiff > 0 ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
                  {bmiDiff > 0 ? "+" : ""}{formatNumber(bmiDiff, 1)}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* History */}
      {assessments.length > 1 && (
        <div className="border-t border-border-subtle/60 p-5">
          <p className="mb-3 text-xs font-semibold text-foreground">
            Histórico recente
          </p>
          <ul className="max-h-32 space-y-2 overflow-y-auto">
            {assessments.slice(1, 5).map((a) => (
              <li
                key={a.id}
                className="flex items-center justify-between rounded-lg border border-border-subtle/50 bg-surface-muted/20 px-3 py-2 text-xs"
              >
                <div className="flex items-center gap-2">
                  <Calendar className="h-3.5 w-3.5 text-muted-foreground" />
                  <span className="text-muted-foreground">
                    {formatDate(a.assessmentDate)}
                  </span>
                </div>
                <div className="text-right font-medium text-foreground">
                  {formatNumber(a.weightKg, 1)} kg • IMC {formatNumber(a.bmi, 1)}
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Empty state */}
      {!last && (
        <div className="p-5">
          <p className="text-center text-xs text-muted-foreground">
            Ainda não há avaliação registrada. Quando seu treinador fizer uma
            avaliação física, os dados aparecerão aqui.
          </p>
        </div>
      )}
    </section>
  );
}

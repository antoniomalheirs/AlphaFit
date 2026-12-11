import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import dynamic from "next/dynamic";

import { authOptions } from "@/lib/auth";
import type { Role } from "@/features/auth/roles";
import {
  getHeatmapSnapshotForUser,
  HeatmapCapacityError,
  type HeatmapSnapshot,
} from "@/features/analytics/heatmapCalculator";
import PageHeader from "@/components/PageHeader";
import { APP_PAGE_CONTAINER_CLASS } from "@/components/appPageContainer";
import PageBreadcrumbs from "@/components/PageBreadcrumbs";
import { InlineLoadingState } from "@/components/states/AsyncStates";

// Lazy load HeatmapNew - it's a heavy component with SVGs and complex rendering
const HeatmapNew = dynamic(
  () => import("@/features/analytics/components/HeatmapNew"),
  {
    loading: () => <InlineLoadingState message="Carregando mapa de atividade..." />,
    ssr: true,
  }
);

const RANGE_OPTIONS = [7, 30, 90, 365];

export default async function HeatmapDashboard({
  searchParams,
}: {
  searchParams?: Promise<URLSearchParams | Record<string, string | string[] | undefined>>;
}) {
  const resolvedSearchParams = (await searchParams) ?? {};

  const rangeParam = (() => {
    if (resolvedSearchParams instanceof URLSearchParams) {
      return resolvedSearchParams.get("range");
    }

    if (resolvedSearchParams && typeof resolvedSearchParams === "object") {
      const rawRange = (resolvedSearchParams as Record<string, string | string[] | undefined>).range;

      if (Array.isArray(rawRange)) {
        return rawRange[0] ?? null;
      }

      if (typeof rawRange === "string") {
        return rawRange;
      }
    }

    return null;
  })();

  const session = await getServerSession(authOptions);

  if (!session?.user) redirect("/login");

  const user = session.user as { id?: string; role?: Role; name?: string | null };
  const userId = user.id;
  const role = (user.role ?? "PROVIDER") as Role;

  if (!userId) redirect("/login");

  const range = Number(rangeParam) || 30;
  const safeRange = RANGE_OPTIONS.includes(range) ? range : 30;

  let snapshot: HeatmapSnapshot | null = null;
  let capacityMessage: string | null = null;
  try {
    snapshot = await getHeatmapSnapshotForUser({ userId, role, rangeDays: safeRange });
  } catch (error) {
    if (!(error instanceof HeatmapCapacityError)) throw error;
    capacityMessage = error.message;
  }

  const isProvider = role === "PROVIDER" || role === "ADMIN";
  const scopeLabel = snapshot?.scope === "CLIENT" ? "treinos executados" : "tarefas atribuídas";

  return (
    <div className={APP_PAGE_CONTAINER_CLASS}>
      <PageBreadcrumbs
        items={[
          { label: "Dashboard", href: "/app" },
          { label: "Heatmap" },
        ]}
      />

      <PageHeader
        eyebrow="Análise de desempenho"
        title="Heatmap & Relatórios"
        description="Visualize a distribuição do volume de treino por grupo muscular."
      />

      <div className="anim-section">
        {snapshot ? (
          <HeatmapNew
            dailyTotals={snapshot.dailyTotals}
            totals={snapshot.totals}
            volumes={snapshot.volumes}
            maxCompleted={snapshot.maxCompleted}
            empty={snapshot.empty}
            range={safeRange}
            scopeLabel={scopeLabel}
            subjectName={snapshot.subjectName}
            showClientsTab={isProvider}
          />
        ) : (
          <div role="alert" className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-6 text-sm text-foreground">
            {capacityMessage} Reduza o intervalo selecionado para carregar este relatório.
          </div>
        )}
      </div>
    </div>
  );
}

// src/features/tasks/components/ProviderTasksSummary.tsx
import { prisma } from "@/lib/prisma";
import Link from "next/link";
import {
  TrainingType,
  TRAINING_TYPE_LABELS,
  TRAINING_TYPE_EMOJI,
} from "@/lib/trainingTypes";
import type { Role } from "@/features/auth/roles";
import { unstable_cache } from "next/cache";

type ProviderTasksSummaryProps = {
  userId: string | null;
  role: Role;
};

const TRAINING_TYPE_CHIP_CLASSES: Record<TrainingType, string> = {
  COSTAS: "badge-muscle-costas",
  PEITO: "badge-muscle-peito",
  PERNAS: "badge-muscle-pernas",
  OMBRO: "badge-muscle-ombro",
  BRACOS: "badge-muscle-bracos",
  CORE: "badge-muscle-core",
  CARDIO: "badge-muscle-cardio",
  CORPO_TODO: "badge-muscle-corpo-todo",
  GERAL: "badge-muscle-geral",
};

const DAY_LABELS: Record<string, string> = {
  MONDAY: "Seg",
  TUESDAY: "Ter",
  WEDNESDAY: "Qua",
  THURSDAY: "Qui",
  FRIDAY: "Sex",
  SATURDAY: "Sáb",
  SUNDAY: "Dom",
};

function formatDaysOfWeek(days: unknown): string {
  if (!Array.isArray(days) || days.length === 0) {
    return "Sem dias definidos";
  }
  return (days as string[]).map((d) => DAY_LABELS[d] ?? d).join(" • ");
}

function getWeeklySetsProgressForExercise(
  exercise: { sets?: number | null; setsProgress?: unknown | null } | null,
  taskDays: string[]
): { planned: number; completed: number } {
  const setsPerSession =
    typeof exercise?.sets === "number" && !Number.isNaN(exercise.sets)
      ? exercise.sets
      : 0;

  const daysCount = taskDays.length || 1;
  const planned = setsPerSession * daysCount;

  const raw = exercise?.setsProgress as Record<string, unknown> | null;
  if (!raw || typeof raw !== "object" || planned === 0) {
    return { planned, completed: 0 };
  }

  let completed = 0;
  for (const day of taskDays) {
    const dayValue = (raw as Record<string, unknown>)[day];
    const arr = Array.isArray(dayValue) ? (dayValue as unknown[]) : [];
    const limit = Math.min(arr.length, setsPerSession);
    for (let i = 0; i < limit; i++) {
      if (arr[i] === true) completed++;
    }
  }

  if (completed > planned) completed = planned;
  return { planned, completed };
}

// [OTIMIZAÇÃO] Cache da query pesada de tarefas
const getCachedTaskStats = unstable_cache(
  async (userId: string) => {
    const whereOwner = { ownerId: userId };

    const [taskCounts, recentTasks] = await Promise.all([
      prisma.clientTask.groupBy({
        by: ["done"],
        where: whereOwner,
        _count: { _all: true },
      }),
      prisma.clientTask.findMany({
        where: whereOwner,
        select: {
          id: true,
          title: true,
          daysOfWeek: true,
          trainingType: true,
          done: true,
          clientId: true,
          updatedAt: true,
          client: { select: { name: true } },
          exercises: { select: { sets: true, setsProgress: true } },
          _count: { select: { feedbackThreads: true } },
        },
        orderBy: { updatedAt: "desc" },
        take: 3,
      }),
    ]);

    const totalTasks = taskCounts.reduce((sum, row) => sum + row._count._all, 0);
    const completedTasks = taskCounts.find((row) => row.done)?._count._all ?? 0;

    return { totalTasks, completedTasks, recentTasks };
  },
  ["provider-tasks-stats"],
  { revalidate: 60, tags: ["tasks"] }
);

export default async function ProviderTasksSummary({
  userId,
  role,
}: ProviderTasksSummaryProps) {
  if (!userId) return null;
  if (role !== "ADMIN" && role !== "PROVIDER") return null;

  const { totalTasks, completedTasks, recentTasks } = await getCachedTaskStats(
    userId
  );

  const activeTasks = totalTasks - completedTasks;
  const avgCompletion =
    totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

  const hasTasks = totalTasks > 0;

  return (
    <section className="anim-section mx-auto mt-4 w-full max-w-[140rem] rounded-2xl border border-border-subtle bg-surface p-4 shadow-md lg:mt-6 lg:p-6">
      {/* Header + KPI */}
      <div className="mb-4 flex flex-col gap-3 lg:mb-5 lg:gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="space-y-1">
          <p className="text-[11px] font-medium uppercase tracking-wide text-primary/80">
            Resumo de tarefas
          </p>
          <h2 className="text-sm sm:text-base font-semibold text-foreground">
            Treinos montados para os clientes
          </h2>
          <p className="max-w-xl text-xs text-muted-foreground">
            Acompanhe rapidamente quantas tarefas você criou, quantas estão
            ativas e o nível médio de conclusão dos clientes.
          </p>
        </div>

        <div className="anim-kpi-grid grid grid-cols-2 gap-2 text-xs sm:grid-cols-4 lg:gap-3">
          <div className="rounded-2xl border border-border-subtle bg-surface px-3 py-2 shadow-sm">
            <p className="text-[11px] text-muted-foreground">Total de tarefas</p>
            <p className="mt-1 text-lg font-semibold text-foreground">
              {totalTasks}
            </p>
          </div>

          <div className="rounded-2xl border border-border-subtle bg-surface px-3 py-2 shadow-sm">
            <p className="text-[11px] text-muted-foreground">Em andamento</p>
            <p className="mt-1 text-lg font-semibold text-sky-400">
              {activeTasks}
            </p>
          </div>

          <div className="rounded-2xl border border-border-subtle bg-surface px-3 py-2 shadow-sm">
            <p className="text-[11px] text-muted-foreground">Concluídas</p>
            <p className="mt-1 text-lg font-semibold text-emerald-400">
              {completedTasks}
            </p>
          </div>

          <div className="rounded-2xl border border-border-subtle bg-surface px-3 py-2 shadow-sm">
            <p className="text-[11px] text-muted-foreground">
              Média de conclusão
            </p>
            <p className="mt-1 text-lg font-semibold text-foreground">
              {avgCompletion}%
            </p>
          </div>
        </div>
      </div>

      {/* CTA topo direita */}
      <div className="mb-4 flex items-center justify-end">
        <Link
          href="/client-tasks"
          className="rounded-2xl border border-border-subtle bg-surface px-10 py-2 text-[12px] font-semibold text-foreground hover:bg-surface-muted"
        >
          Gerenciar tarefas
        </Link>
      </div>

      {!hasTasks && (
        <div className="rounded-2xl border border-dashed border-border-subtle bg-surface-muted p-4 text-xs text-muted-foreground shadow-sm">
          Você ainda não cadastrou nenhuma tarefa para os seus clientes. Acesse
          a página de{" "}
          <Link
            href="/clients"
            className="font-medium text-primary hover:text-primary/80 hover:underline"
          >
            clientes
          </Link>{" "}
          para criar o primeiro plano de treino.
        </div>
      )}

      {hasTasks && (
        <div className="anim-kpi-grid grid gap-3 md:grid-cols-2 lg:grid-cols-3 lg:gap-4">
          {recentTasks.map((task) => {
            const exercises = (task.exercises ?? []) as Array<{
              sets?: number | null;
              setsProgress?: unknown | null;
            }>;
            const daysOfWeek = Array.isArray(task.daysOfWeek)
              ? (task.daysOfWeek as string[])
              : [];

            const weekly = exercises.reduce(
              (acc, ex) => {
                const { planned, completed } = getWeeklySetsProgressForExercise(
                  ex,
                  daysOfWeek
                );
                acc.planned += planned;
                acc.completed += completed;
                return acc;
              },
              { planned: 0, completed: 0 }
            );

            const totalWeeklySetsPlanned = weekly.planned;
            const totalWeeklySetsCompleted = weekly.completed;

            const weeklyProgress =
              totalWeeklySetsPlanned > 0
                ? Math.round(
                  (totalWeeklySetsCompleted / totalWeeklySetsPlanned) * 100
                )
                : task.done
                  ? 100
                  : 0;

            const totalExercises = exercises.length;
            const setsPerSessionTotal = exercises.reduce(
              (acc, ex) => acc + (typeof ex.sets === "number" ? ex.sets : 0),
              0
            );

            const type = task.trainingType as TrainingType;
            const label = TRAINING_TYPE_LABELS[type] ?? "Geral";
            const emoji = TRAINING_TYPE_EMOJI[type] ?? "⚪️";
            const chipClass =
              TRAINING_TYPE_CHIP_CLASSES[type] ?? "badge-muscle-geral";

            const feedbackCount = task._count.feedbackThreads;
            const hasFeedback = feedbackCount > 0;

            return (
              <article
                key={task.id}
                className="flex flex-col gap-2 rounded-xl border border-border-subtle bg-surface p-3 text-xs shadow-sm transition hover:shadow-md"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-[13px] font-semibold text-foreground">
                      {task.title}
                    </p>
                    <p className="truncate text-[11px] text-muted-foreground">
                      {task.client?.name ?? "Cliente desconhecido"}
                    </p>
                    <p className="mt-0.5 text-[10px] text-muted-foreground">
                      {formatDaysOfWeek(task.daysOfWeek)}
                    </p>
                  </div>

                  <div className="flex flex-col items-end gap-1">
                    <span
                      className={`badge ${task.done
                        ? "badge-status-active"
                        : "bg-amber-500/10 text-amber-600 border border-amber-500/40"
                        }`}
                    >
                      {task.done ? "Concluída" : "Pendente"}
                    </span>
                    <span
                      className={`badge ${chipClass}`}
                      title={label}
                    >
                      {emoji} {label}
                    </span>

                    {hasFeedback && (
                      <span className="badge mt-0.5 bg-sky-500/10 text-sky-400 border border-sky-500/40">
                        {feedbackCount === 1
                          ? "1 feedback"
                          : `${feedbackCount} feedbacks`}
                      </span>
                    )}
                  </div>
                </div>

                <div className="space-y-1 text-[11px] text-muted-foreground">
                  <p>
                    {totalExercises || 0}{" "}
                    {totalExercises === 1 ? "exercício" : "exercícios"}
                    {setsPerSessionTotal > 0 && (
                      <>
                        {" "}
                        • {setsPerSessionTotal}{" "}
                        {setsPerSessionTotal === 1 ? "série" : "séries"} por dia
                      </>
                    )}
                  </p>

                  {totalWeeklySetsPlanned > 0 && (
                    <p className="flex justify-between">
                      <span>
                        {totalWeeklySetsCompleted}/{totalWeeklySetsPlanned}{" "}
                        séries concluídas na semana
                      </span>
                      <span>{weeklyProgress}%</span>
                    </p>
                  )}
                </div>

                <div className="h-1.5 overflow-hidden rounded-full bg-border-subtle/60">
                  <div
                    className={`h-full rounded-full ${weeklyProgress === 100
                      ? "bg-emerald-400"
                      : "bg-gradient-to-r from-sky-400 to-emerald-400"
                      }`}
                    style={{ width: `${weeklyProgress}%` }}
                  />
                </div>

                <div className="mt-1 flex items-center justify-between text-[11px] text-muted-foreground">
                  <span>
                    Atualizada em{" "}
                    {new Date(task.updatedAt).toLocaleDateString("pt-BR", {
                      day: "2-digit",
                      month: "short",
                    })}
                  </span>

                  <div className="flex items-center gap-2">
                    <Link
                      href="/client-tasks"
                      className="font-medium text-primary hover:text-primary/80 hover:underline"
                    >
                      Ver tarefa
                    </Link>
                    <Link
                      href={`/feedback?clientId=${task.clientId}&taskId=${task.id}`}
                      className="font-medium text-sky-400 hover:text-sky-300 hover:underline"
                    >
                      Ver feedback
                    </Link>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}

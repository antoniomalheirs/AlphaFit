"use client";

import { motion } from "framer-motion";
import { CalendarDays, Flame, TrendingUp } from "lucide-react";
import type { CSSProperties } from "react";

export type ClientTasksHeroStats = {
  totalTasks: number;
  doneTasks: number;
  totalTasksToday: number;
  doneTasksToday: number;
  tasksPctToday: number;
  globalTasksPct: number;
  hasAnyTasks: boolean;
};

type Props = {
  stats: ClientTasksHeroStats;
  dateLabel?: string;
};

export function ClientTasksTodayHero({ stats, dateLabel }: Props) {
  const {
    totalTasks,
    doneTasks,
    totalTasksToday,
    doneTasksToday,
    tasksPctToday,
    globalTasksPct,
    hasAnyTasks,
  } = stats;

  const pct = tasksPctToday > 0 ? tasksPctToday : globalTasksPct;
  const safePct = Math.max(0, Math.min(100, Math.round(pct || 0)));

  const ringStyle: CSSProperties = {
    backgroundImage: `conic-gradient(var(--primary) ${safePct}%, var(--border-subtle) 0)`,
  };

  const showEmptyToday = totalTasksToday === 0;

  const headline = (() => {
    if (!hasAnyTasks) return "Seu coach ainda não montou seu plano";
    if (showEmptyToday) return "Nenhum treino específico para hoje";
    if (safePct === 0) return "Comece marcando o primeiro exercício";
    if (safePct < 100) return "Bora fechar o treino de hoje?";
    return "Treino de hoje concluído!";
  })();

  const subtext = (() => {
    if (!hasAnyTasks) {
      return "Assim que seu coach criar os treinos, eles aparecem aqui.";
    }
    if (showEmptyToday) {
      return "Use essa folga para recuperação ativa ou alongamentos.";
    }
    if (safePct === 0) {
      return "Marque as séries concluídas ao longo do treino.";
    }
    if (safePct < 100) {
      return "Acompanhe seu progresso em tempo real.";
    }
    return "Excelente! Você completou todas as tarefas de hoje.";
  })();

  return (
    <motion.section
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.24, ease: "easeOut" }}
      className="relative overflow-hidden rounded-2xl border border-border-subtle bg-surface shadow-sm"
    >
      {/* Background decoration */}
      <div className="pointer-events-none absolute -left-10 -top-10 h-40 w-40 rounded-full bg-primary/10 blur-3xl" />
      <div className="pointer-events-none absolute -right-16 bottom-[-4rem] h-52 w-52 rounded-full bg-primary/5 blur-3xl" />

      <div className="relative p-4 lg:p-6">
        <div className="flex items-start justify-between gap-4">
          {/* Left side */}
          <div className="flex flex-1 flex-col gap-2 lg:gap-3">
            {/* Badge */}
            <div className="inline-flex w-fit items-center gap-2 rounded-xl bg-primary/10 px-2.5 py-1 text-xs font-medium text-primary lg:px-3 lg:py-1.5">
              <div className="relative overflow-hidden rounded-3xl bg-primary px-6 py-8 text-primary-foreground shadow-xl sm:px-10 sm:py-12">
                <Flame className="h-3 w-3" />
              </div>
              Treino de hoje
              {dateLabel && (
                <>
                  <span className="h-1 w-1 rounded-full bg-primary/50" />
                  <span className="text-primary/80">{dateLabel}</span>
                </>
              )}
            </div>

            {/* Content */}
            <div className="space-y-2">
              <h1 className="text-lg font-bold tracking-tight text-foreground lg:text-2xl">
                {headline}
              </h1>
              <p className="max-w-md text-sm text-muted-foreground">
                {subtext}
              </p>
            </div>

            {/* Stats */}
            {hasAnyTasks && (
              <div className="mt-1 grid grid-cols-2 gap-2 lg:mt-2 lg:gap-3">
                <div className="flex items-center gap-2 rounded-xl border border-border-subtle bg-surface-muted/30 p-2.5 lg:gap-3 lg:p-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 lg:h-10 lg:w-10">
                    <CalendarDays className="h-5 w-5 text-primary" />
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Hoje</p>
                    <p className="text-sm font-bold text-foreground">
                      {showEmptyToday ? "Descanso" : `${doneTasksToday}/${totalTasksToday}`}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 rounded-xl border border-border-subtle bg-surface-muted/30 p-2.5 lg:gap-3 lg:p-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 lg:h-10 lg:w-10">
                    <TrendingUp className="h-5 w-5 text-primary" />
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Geral</p>
                    <p className="text-sm font-bold text-foreground">
                      {doneTasks}/{totalTasks}
                    </p>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Right side - Progress ring */}
          <div className="hidden items-center justify-center sm:flex">
            <div className="relative flex h-24 w-24 items-center justify-center">
              <div
                className="absolute inset-0 rounded-full"
                style={ringStyle}
              />
              <div className="relative flex h-16 w-16 items-center justify-center rounded-full bg-surface border border-border-subtle">
                <div className="text-center">
                  <div className="text-lg font-bold text-primary">
                    {safePct}%
                  </div>
                  <div className="text-[9px] text-muted-foreground">
                    concluído
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </motion.section>
  );
}

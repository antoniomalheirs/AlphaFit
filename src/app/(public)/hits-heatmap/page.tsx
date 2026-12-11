// src/app/(public)/hits-heatmap/page.tsx
import Link from "next/link";
import { ArrowLeft, Activity, BarChart3, Flame, Sparkles } from "lucide-react";
import type { Metadata } from "next";

import {
  BACK_SEGMENTS,
  BACK_PATH_SEGMENTS,
  FRONT_PATH_SEGMENTS,
  FRONT_SEGMENTS,
  getHeatColor,
  type HeatmapPathSegment,
  type MuscleSegment,
} from "@/features/analytics/heatmapSegments";
import { MUSCLE_DISPLAY } from "@/features/analytics/heatmapCalculator";
import type { MuscleGroup } from "@/lib/muscleTypes";

export const metadata: Metadata = {
  title: "HITS e Heatmap | AlphaFit",
  description:
    "Acompanhe volume de treino por grupo muscular com heatmap e gráfico HITS.",
};

// Demo data - simulates what a real user would see
const DEMO_VOLUMES: Record<MuscleGroup, { completed: number; planned: number; percent: number }> = {
  PEITO: { completed: 42, planned: 48, percent: 88 },
  COSTAS: { completed: 38, planned: 45, percent: 84 },
  OMBRO: { completed: 28, planned: 32, percent: 88 },
  BRACOS: { completed: 24, planned: 28, percent: 86 },
  PERNAS: { completed: 36, planned: 40, percent: 90 },
  GLUTEOS: { completed: 28, planned: 32, percent: 88 },
  CORE: { completed: 18, planned: 24, percent: 75 },
  CARDIO: { completed: 12, planned: 16, percent: 75 },
  OUTRO: { completed: 0, planned: 0, percent: 0 },
};

const MAX_COMPLETED = 42; // Max for normalization

const BASE_SPRITE_CLASS =
  "pointer-events-none select-none opacity-80 filter grayscale contrast-75 dark:opacity-100 dark:grayscale-0 dark:contrast-100";

function getSegmentMaxVolume(
  segments: Array<Pick<MuscleSegment | HeatmapPathSegment, "muscles">>,
  volumes: Record<MuscleGroup, { completed: number }>
) {
  const muscles = new Set<MuscleGroup>();
  segments.forEach((segment) => segment.muscles.forEach((muscle) => muscles.add(muscle)));

  const completedVolumes = Array.from(muscles)
    .map((muscle) => volumes[muscle]?.completed ?? 0)
    .filter((value) => value > 0);

  return completedVolumes.length ? Math.max(...completedVolumes) : 0;
}

function HeatmapFigure({
  title,
  segments,
  volumes,
  maxCompleted,
  maxViewCompleted,
  viewBoxWidth = 200,
  viewBoxHeight = 320,
  pathSegments,
  pathSpriteHref,
  baseSpriteHref,
}: {
  title: string;
  segments: MuscleSegment[];
  volumes: Record<MuscleGroup, { completed: number }>;
  maxCompleted: number;
  maxViewCompleted?: number;
  viewBoxWidth?: number;
  viewBoxHeight?: number;
  pathSegments?: HeatmapPathSegment[];
  pathSpriteHref?: string;
  baseSpriteHref?: string;
}) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-2xl border border-border-subtle bg-surface px-5 py-5 shadow-md">
      <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
        <div className="h-1.5 w-1.5 rounded-full bg-primary" />
        <span>{title}</span>
      </div>
      <svg viewBox={`0 0 ${viewBoxWidth} ${viewBoxHeight}`} className="h-[300px] w-full max-w-[240px]">
        {baseSpriteHref ? (
          <use
            href={baseSpriteHref}
            x={0}
            y={0}
            width={viewBoxWidth}
            height={viewBoxHeight}
            className={BASE_SPRITE_CLASS}
          />
        ) : (
          <g fill="#e5e7eb">
            <circle cx="100" cy="34" r="22" />
            <rect x="76" y="56" width="48" height="80" rx="16" />
            <rect x="70" y="136" width="60" height="40" rx="16" />
            <rect x="50" y="78" width="16" height="70" rx="10" />
            <rect x="134" y="78" width="16" height="70" rx="10" />
            <rect x="78" y="176" width="20" height="100" rx="12" />
            <rect x="104" y="176" width="20" height="100" rx="12" />
          </g>
        )}
        {!pathSegments &&
          segments.map((segment) => {
            const segmentScore = segment.muscles.reduce((acc, muscle) => {
              const muscleVolume = volumes[muscle]?.completed ?? 0;
              return acc + muscleVolume;
            }, 0);
            if (segmentScore <= 0) return null;

            const normalized = (maxViewCompleted ?? maxCompleted) > 0
              ? segmentScore / (maxViewCompleted ?? maxCompleted)
              : 0;
            const fill = getHeatColor(normalized);

            return (
              <rect
                key={segment.id}
                x={segment.shape.x}
                y={segment.shape.y}
                width={segment.shape.w}
                height={segment.shape.h}
                rx={segment.shape.rx ?? 10}
                fill={fill}
                stroke="#0f172a"
                strokeWidth={0.4}
                opacity={0.95}
              />
            );
          })}
        {pathSegments?.map((segment) => {
          const segmentScore = segment.muscles.reduce((acc, muscle) => {
            const muscleVolume = volumes[muscle]?.completed ?? 0;
            return acc + muscleVolume;
          }, 0);
          if (segmentScore <= 0) return null;

          const normalized = (maxViewCompleted ?? maxCompleted) > 0
            ? segmentScore / (maxViewCompleted ?? maxCompleted)
            : 0;
          const fill = getHeatColor(normalized);
          const href = `${pathSpriteHref ?? "/heatmap-front-lines.svg"}#${segment.id}`;

          return (
            <use
              key={segment.id}
              href={href}
              x={0}
              y={0}
              fill={fill}
              stroke="#be123c"
              strokeWidth={0.6}
              opacity={0.92}
              style={{ mixBlendMode: "multiply" }}
            />
          );
        })}
      </svg>
      <div className="flex flex-wrap items-center justify-center gap-3 text-[11px] text-muted-foreground">
        <div className="flex items-center gap-1">
          <span className="h-2 w-2 rounded-full" style={{ background: "#be123c" }} />
          <span>Altíssima</span>
        </div>
        <div className="flex items-center gap-1">
          <span className="h-2 w-2 rounded-full" style={{ background: "#f43f5e" }} />
          <span>Alta</span>
        </div>
        <div className="flex items-center gap-1">
          <span className="h-2 w-2 rounded-full" style={{ background: "#fecdd3" }} />
          <span>Média</span>
        </div>
        <div className="flex items-center gap-1">
          <span className="h-2 w-2 rounded-full" style={{ background: "#f8fafc" }} />
          <span>Sem atividade</span>
        </div>
      </div>
    </div>
  );
}

export default function HitsHeatmapPage() {
  const frontMaxCompleted = getSegmentMaxVolume(FRONT_PATH_SEGMENTS, DEMO_VOLUMES);
  const backMaxCompleted = getSegmentMaxVolume(BACK_PATH_SEGMENTS, DEMO_VOLUMES);

  const sortedMuscles = Object.entries(DEMO_VOLUMES)
    .filter(([, v]) => v.completed > 0)
    .sort((a, b) => b[1].completed - a[1].completed)
    .slice(0, 6);

  return (
    <div className="min-h-screen bg-background text-foreground">
      <div className="mx-auto max-w-[140rem] px-6 py-6 lg:px-10 lg:py-10 space-y-8">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <ArrowLeft className="h-4 w-4" />
            <Link href="/" className="font-semibold text-foreground hover:underline">
              Voltar para o AlphaFit
            </Link>
          </div>
          <div className="flex items-center gap-2 rounded-full bg-amber-500/10 px-3 py-1 text-xs font-semibold text-amber-600">
            <Sparkles className="h-4 w-4" />
            Dados de demonstração
          </div>
        </div>

        <header className="rounded-2xl border border-border-subtle bg-surface px-6 py-6 shadow-md sm:px-8">
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div className="space-y-2">
              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-primary">Mapa muscular</p>
              <h1 className="text-2xl font-semibold sm:text-3xl">
                Visualize seu treino com HITS e Heatmap
              </h1>
              <p className="max-w-2xl text-sm text-muted-foreground">
                Cada região recebe uma cor proporcional às séries concluídas nos treinos. Use o gráfico HITS ao lado para
                balancear seus blocos de treino e corrigir grupos negligenciados.
              </p>
            </div>
            <div className="flex items-center gap-2 rounded-xl border border-border-subtle bg-surface-muted px-3 py-2 text-xs font-semibold text-foreground">
              <Flame className="h-4 w-4 text-primary" />
              30 dias (demo)
            </div>
          </div>
        </header>

        <section className="grid gap-4 rounded-2xl border border-border-subtle bg-surface px-6 py-5 shadow-md sm:px-8">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-primary">Resumo do período</p>
              <h2 className="text-lg font-semibold">12 treinos analisados</h2>
              <p className="text-sm text-muted-foreground">
                48 exercícios somaram 322 séries executadas de 379 planejadas.
              </p>
            </div>
            <div className="flex items-center gap-2 rounded-xl border border-border-subtle bg-emerald-500/10 px-3 py-2 text-xs font-semibold text-emerald-500">
              <Activity className="h-4 w-4" />
              85% de conclusão
            </div>
          </div>
        </section>

        <section className="grid gap-6 lg:grid-cols-[1.1fr,1fr]">
          <div className="grid gap-4 sm:grid-cols-2">
            <HeatmapFigure
              title="Frontal"
              segments={FRONT_SEGMENTS}
              volumes={DEMO_VOLUMES}
              maxCompleted={MAX_COMPLETED}
              maxViewCompleted={frontMaxCompleted}
              viewBoxWidth={423}
              viewBoxHeight={689}
              pathSegments={FRONT_PATH_SEGMENTS}
              pathSpriteHref="/heatmap-front-lines.svg"
              baseSpriteHref="/heatmap-front-lines.svg#MainViewFront_2"
            />
            <HeatmapFigure
              title="Costas"
              segments={BACK_SEGMENTS}
              volumes={DEMO_VOLUMES}
              maxCompleted={MAX_COMPLETED}
              maxViewCompleted={backMaxCompleted}
              viewBoxWidth={424}
              viewBoxHeight={688}
              pathSegments={BACK_PATH_SEGMENTS}
              pathSpriteHref="/heatmap-back-lines.svg"
              baseSpriteHref="/heatmap-back-lines.svg#MainViewBack_2"
            />
          </div>

          <div className="space-y-3 rounded-2xl border border-border-subtle bg-surface px-6 py-6 shadow-md sm:px-8">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              <BarChart3 className="h-4 w-4" />
              Gráfico HITS por músculo (baseado em séries concluídas)
            </div>
            <div className="space-y-3">
              {sortedMuscles.map(([muscle, value]) => {
                const percent = MAX_COMPLETED
                  ? Math.round((value.completed / MAX_COMPLETED) * 100)
                  : 0;

                const meta = MUSCLE_DISPLAY.find((m) => m.muscle === muscle);
                return (
                  <div key={muscle} className="space-y-1">
                    <div className="flex items-center justify-between text-xs font-semibold text-muted-foreground">
                      <span className="flex items-center gap-2">
                        <span className="h-2.5 w-2.5 rounded-full bg-primary" />
                        {meta?.label ?? muscle}
                      </span>
                      <span>{value.completed.toFixed(1)} séries</span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-border-subtle/60">
                      <div
                        className="h-2 rounded-full bg-gradient-to-r from-primary/90 via-primary to-primary/80"
                        style={{ width: `${percent}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="rounded-xl border border-border-subtle bg-surface-muted px-4 py-3 text-xs text-muted-foreground">
              <p className="font-semibold text-foreground">Como usamos os dados</p>
              <p>
                Contamos as séries registradas como concluídas em cada exercício. Músculos secundários recebem 50% do volume
                do exercício para refletir apoio ou estabilização.
              </p>
            </div>
          </div>
        </section>

        {/* CTA para criar conta */}
        <section className="rounded-2xl border border-primary/30 bg-primary/5 px-6 py-6 text-center shadow-md sm:px-8">
          <h2 className="text-xl font-semibold text-foreground">Quer ver seu próprio Heatmap?</h2>
          <p className="mt-2 text-sm text-muted-foreground">
            Crie uma conta grátis e comece a acompanhar o volume de treino por grupo muscular.
          </p>
          <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:justify-center">
            <Link
              href="/register"
              className="inline-flex items-center justify-center rounded-xl bg-primary px-6 py-2.5 text-sm font-semibold text-primary-foreground shadow-sm transition hover:bg-primary/90"
            >
              Criar conta grátis
            </Link>
            <Link
              href="/login"
              className="inline-flex items-center justify-center rounded-xl border border-border-subtle bg-surface px-6 py-2.5 text-sm font-semibold text-foreground shadow-sm transition hover:bg-surface-muted"
            >
              Já tenho conta
            </Link>
          </div>
        </section>
      </div>
    </div>
  );
}

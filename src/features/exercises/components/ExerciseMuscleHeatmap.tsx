"use client";

import { useMemo } from "react";

import {
  BACK_SEGMENTS,
  BACK_PATH_SEGMENTS,
  FRONT_PATH_SEGMENTS,
  FRONT_SEGMENTS,
  getHeatColor,
  type HeatmapPathSegment,
  type MuscleSegment,
} from "@/features/analytics/heatmapSegments";
import {
  MUSCLE_GROUPS,
  type MuscleGroup,
  normalizeMuscleGroup,
} from "@/lib/muscleTypes";

type Props = {
  primaryMuscle: MuscleGroup;
  secondaryMuscles?: MuscleGroup[];
};

const BASE_FILL = "#e5e7eb";
const BASE_SPRITE_CLASS =
  "pointer-events-none select-none opacity-80 filter grayscale contrast-75 dark:opacity-100 dark:grayscale-0 dark:contrast-100";
const FRONT_VIEWBOX = { width: 425, height: 690 };
const BACK_VIEWBOX = { width: 425, height: 690 };

type VolumeMap = { volumes: Record<MuscleGroup, number>; max: number };
const createEmptyVolumes = (): Record<MuscleGroup, number> =>
  Object.fromEntries(MUSCLE_GROUPS.map((group) => [group, 0])) as Record<MuscleGroup, number>;

const EMPTY_VOLUME_MAP: VolumeMap = { volumes: createEmptyVolumes(), max: 1 };

function buildVolumeMap(primary?: MuscleGroup, secondary: MuscleGroup[] = []): VolumeMap {
  const volumes = createEmptyVolumes();
  const addVolume = (muscle: MuscleGroup, amount: number) => {
    volumes[muscle] = (volumes[muscle] ?? 0) + amount;
  };

  if (primary) {
    // Primary muscle gets full weight; secondary get partial weight so intensity varies.
    addVolume(primary, 1);
  }

  secondary
    .filter((muscle): muscle is MuscleGroup => Boolean(muscle))
    .forEach((muscle) => addVolume(muscle, 0.55));

  const values = Object.values(volumes);
  const max = values.length ? Math.max(...values) : 0;

  return { volumes, max: Math.max(max, 1) };
}

function resolveVolumeMap(volumeMap?: VolumeMap): VolumeMap {
  if (!volumeMap) return EMPTY_VOLUME_MAP;
  const max = Math.max(volumeMap.max ?? 0, 1);
  return { volumes: { ...createEmptyVolumes(), ...volumeMap.volumes }, max };
}

function renderBodySegments(
  segments: MuscleSegment[],
  volumeMap?: VolumeMap
) {
  const safeVolumeMap = resolveVolumeMap(volumeMap);
  return segments.map((segment) => {
    const segmentVolume = segment.muscles.reduce(
      (acc, muscle) => acc + (safeVolumeMap.volumes[muscle] ?? 0),
      0
    );
    if (segmentVolume <= 0) {
      return (
        <rect
          key={segment.id}
          x={segment.shape.x}
          y={segment.shape.y}
          width={segment.shape.w}
          height={segment.shape.h}
          rx={segment.shape.rx ?? 10}
          fill={BASE_FILL}
          stroke="#0f172a"
          strokeWidth={0.5}
          opacity={0.5}
        />
      );
    }

    const normalized = Math.min(1, segmentVolume / safeVolumeMap.max);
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
        strokeWidth={0.5}
        opacity={0.9}
      />
    );
  });
}

function renderPathSegments(
  segments: HeatmapPathSegment[],
  spriteHref: string,
  volumeMap?: VolumeMap
) {
  const safeVolumeMap = resolveVolumeMap(volumeMap);
  return segments.map((segment) => {
    const segmentVolume = segment.muscles.reduce(
      (acc, muscle) => acc + (safeVolumeMap.volumes[muscle] ?? 0),
      0
    );
    if (segmentVolume <= 0) {
      return (
        <use
          key={segment.id}
          href={`${spriteHref}#${segment.id}`}
          x={0}
          y={0}
          fill={BASE_FILL}
          stroke="#be123c"
          strokeWidth={0.35}
          opacity={0.35}
          style={{ mixBlendMode: "multiply" }}
        />
      );
    }

    const normalized = Math.min(1, segmentVolume / safeVolumeMap.max);
    const fill = getHeatColor(normalized);

    return (
      <use
        key={segment.id}
        href={`${spriteHref}#${segment.id}`}
        x={0}
        y={0}
        fill={fill}
        stroke="#be123c"
        strokeWidth={0.35}
        opacity={0.9}
        style={{ mixBlendMode: "multiply" }}
      />
    );
  });
}

function MiniSilhouette({
  title,
  segments,
  volumeMap,
  baseImage,
  pathSegments,
  pathSpriteHref,
  baseSpriteHref,
  viewBox = { width: 200, height: 320 },
}: {
  title: string;
  segments: MuscleSegment[];
  volumeMap: VolumeMap;
  baseImage?: string;
  pathSegments?: HeatmapPathSegment[];
  pathSpriteHref?: string;
  baseSpriteHref?: string;
  viewBox?: { width: number; height: number };
}) {
  return (
    <div className="flex flex-col items-center gap-2 rounded-xl border border-border-subtle/70 bg-surface-muted/60 px-2 py-2 shadow-sm">
      <span className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">{title}</span>
      <svg viewBox={`0 0 ${viewBox.width} ${viewBox.height}`} className="h-[155px] w-full max-w-[180px]">
        {baseSpriteHref ? (
          <use
            href={baseSpriteHref}
            x={0}
            y={0}
            width={viewBox.width}
            height={viewBox.height}
            className={BASE_SPRITE_CLASS}
          />
        ) : baseImage ? (
          <image
            href={baseImage}
            x={0}
            y={0}
            width={viewBox.width}
            height={viewBox.height}
            preserveAspectRatio="xMidYMid meet"
            className="pointer-events-none select-none"
          />
        ) : (
          <g fill="#cbd5e1">
            <circle cx="100" cy="34" r="22" />
            <rect x="76" y="56" width="48" height="80" rx="16" />
            <rect x="70" y="136" width="60" height="40" rx="16" />
            <rect x="50" y="78" width="16" height="70" rx="10" />
            <rect x="134" y="78" width="16" height="70" rx="10" />
            <rect x="78" y="176" width="20" height="100" rx="12" />
            <rect x="104" y="176" width="20" height="100" rx="12" />
          </g>
        )}

        {pathSegments && pathSpriteHref
          ? renderPathSegments(pathSegments, pathSpriteHref, volumeMap)
          : renderBodySegments(segments, volumeMap)}
      </svg>
    </div>
  );
}

export default function ExerciseMuscleHeatmap({
  primaryMuscle,
  secondaryMuscles = [],
}: Props) {
  const normalizedPrimary = useMemo(() => {
    const normalized = normalizeMuscleGroup(primaryMuscle);
    return normalized === "OUTRO" ? undefined : normalized;
  }, [primaryMuscle]);

  const normalizedSecondary = useMemo(
    () =>
      Array.from(
        new Set(
          secondaryMuscles
            .map((muscle) => normalizeMuscleGroup(muscle))
            .filter((m) => m !== "OUTRO")
        )
      ),
    [secondaryMuscles]
  );

  const volumeMap = useMemo(
    () => buildVolumeMap(normalizedPrimary, normalizedSecondary),
    [normalizedPrimary, normalizedSecondary]
  );

  return (
    <div className="mt-2 space-y-3 rounded-2xl border border-border-subtle/80 bg-gradient-to-b from-surface-muted/80 to-background/80 p-3">
      <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
        <span>Heatmap do exercício</span>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <MiniSilhouette
          title="Frente"
          segments={FRONT_SEGMENTS}
          pathSegments={FRONT_PATH_SEGMENTS}
          pathSpriteHref="/heatmap-front-lines.svg"
          baseSpriteHref="/heatmap-front-lines.svg#MainViewFront_2"
          viewBox={FRONT_VIEWBOX}
          volumeMap={volumeMap}
        />
        <MiniSilhouette
          title="Costas"
          segments={BACK_SEGMENTS}
          pathSegments={BACK_PATH_SEGMENTS}
          pathSpriteHref="/heatmap-back-lines.svg"
          baseSpriteHref="/heatmap-back-lines.svg#MainViewBack_2"
          viewBox={BACK_VIEWBOX}
          volumeMap={volumeMap}
        />
      </div>

      <div className="flex flex-wrap items-center gap-3 text-[10px] font-semibold text-muted-foreground">
        <span className="flex items-center gap-1">
          <span className="h-2 w-2 rounded-full" style={{ background: "#be123c" }} />
          Altíssima
        </span>
        <span className="flex items-center gap-1">
          <span className="h-2 w-2 rounded-full" style={{ background: "#f43f5e" }} />
          Alta
        </span>
        <span className="flex items-center gap-1">
          <span className="h-2 w-2 rounded-full" style={{ background: "#fecdd3" }} />
          Média
        </span>
        <span className="flex items-center gap-1">
          <span className="h-2 w-2 rounded-full shadow-md" style={{ background: "#ffffffff" }} />
          Sem atividade
        </span>
      </div>
    </div>
  );
}

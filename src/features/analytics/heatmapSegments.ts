import type { MuscleGroup } from "@/lib/muscleTypes";

export type MuscleSegment = {
  id: string;
  muscles: MuscleGroup[];
  shape: { x: number; y: number; w: number; h: number; rx?: number };
};

export type HeatmapPathSegment = {
  id: string;
  muscles: MuscleGroup[];
};

export function getHeatColor(intensity: number) {
  if (intensity <= 0) return "#f8fafc";
  if (intensity < 0.25) return "#ffe4e6";
  if (intensity < 0.45) return "#fecdd3";
  if (intensity < 0.7) return "#fb7185";
  if (intensity < 0.9) return "#f43f5e";
  return "#be123c";
}

export const FRONT_SEGMENTS: MuscleSegment[] = [
  { id: "ombro-esq", muscles: ["OMBRO"], shape: { x: 61.5, y: 73.3, w: 31.8, h: 23.7, rx: 12.7 } },
  { id: "ombro-dir", muscles: ["OMBRO"], shape: { x: 118.7, y: 73.3, w: 31.8, h: 23.7, rx: 12.7 } },
  { id: "peito", muscles: ["PEITO"], shape: { x: 74.2, y: 94.9, w: 63.6, h: 36.7, rx: 14.8 } },
  { id: "braco-esq", muscles: ["BRACOS"], shape: { x: 48.8, y: 99.2, w: 19.1, h: 69, rx: 10.6 } },
  { id: "braco-dir", muscles: ["BRACOS"], shape: { x: 144.2, y: 99.2, w: 19.1, h: 69, rx: 10.6 } },
  { id: "core", muscles: ["CORE"], shape: { x: 80.6, y: 135.8, w: 50.9, h: 43.1, rx: 12.7 } },
  { id: "quadriceps-esq", muscles: ["PERNAS"], shape: { x: 76.3, y: 179, w: 25.4, h: 69, rx: 12.7 } },
  { id: "quadriceps-dir", muscles: ["PERNAS"], shape: { x: 110.2, y: 179, w: 25.4, h: 69, rx: 12.7 } },
  { id: "panturrilha-esq", muscles: ["PERNAS"], shape: { x: 76.3, y: 252.3, w: 23.3, h: 56.1, rx: 12.7 } },
  { id: "panturrilha-dir", muscles: ["PERNAS"], shape: { x: 112.4, y: 252.3, w: 23.3, h: 56.1, rx: 12.7 } },
];

export const FRONT_PATH_SEGMENTS: HeatmapPathSegment[] = [
  { id: "TrapezioL", muscles: ["OMBRO"] },
  { id: "TrapezioR", muscles: ["OMBRO"] },
  { id: "DOmbroL", muscles: ["OMBRO"] },
  { id: "DOmbroR", muscles: ["OMBRO"] },
  { id: "DOmbroRR", muscles: ["OMBRO"] },
  { id: "DOmbroLL", muscles: ["OMBRO"] },
  { id: "DOmbroLLL", muscles: ["OMBRO"] },
  { id: "PeitoL", muscles: ["PEITO"] },
  { id: "PeitoR", muscles: ["PEITO"] },
  { id: "BicepsL", muscles: ["BRACOS"] },
  { id: "BicepsR", muscles: ["BRACOS"] },
  { id: "BicepsL_2", muscles: ["BRACOS"] },
  { id: "BicepsR_2", muscles: ["BRACOS"] },
  { id: "AnteBracoL", muscles: ["BRACOS"] },
  { id: "AnteBracoR", muscles: ["BRACOS"] },
  { id: "AnteBracoLL", muscles: ["BRACOS"] },
  { id: "AnteBracoRR", muscles: ["BRACOS"] },
  { id: "DorsalL", muscles: ["COSTAS"] },
  { id: "DorsalR", muscles: ["COSTAS"] },
  { id: "AbdomenL", muscles: ["CORE"] },
  { id: "AbdomenR", muscles: ["CORE"] },
  { id: "AbdomenLL", muscles: ["CORE"] },
  { id: "AbdomenRR", muscles: ["CORE"] },
  { id: "AbdomenLLL", muscles: ["CORE"] },
  { id: "AbdomenRRR", muscles: ["CORE"] },
  { id: "AbdomenLLLL", muscles: ["CORE"] },
  { id: "AbdomenRRRR", muscles: ["CORE"] },
  { id: "ObliqL", muscles: ["CORE"] },
  { id: "ObliqLL", muscles: ["CORE"] },
  { id: "ObliqR", muscles: ["CORE"] },
  { id: "ObliqRR", muscles: ["CORE"] },
  { id: "QuadL", muscles: ["PERNAS"] },
  { id: "QuadR", muscles: ["PERNAS"] },
  { id: "QuadLL", muscles: ["PERNAS"] },
  { id: "QuadRR", muscles: ["PERNAS"] },
  { id: "QuadLLL", muscles: ["PERNAS"] },
  { id: "QuadRRR", muscles: ["PERNAS"] },
  { id: "QuadLLLL", muscles: ["PERNAS"] },
  { id: "QuadRRRR", muscles: ["PERNAS"] },
  { id: "PantL", muscles: ["PERNAS"] },
  { id: "PantLL", muscles: ["PERNAS"] },
  { id: "PantR", muscles: ["PERNAS"] },
  { id: "PantRR", muscles: ["PERNAS"] },
];

export const BACK_SEGMENTS: MuscleSegment[] = [
  { id: "costas-superior", muscles: ["COSTAS", "OMBRO"], shape: { x: 64, y: 82, w: 72, h: 36, rx: 14 } },
  { id: "costas-inferior", muscles: ["COSTAS", "CORE"], shape: { x: 70, y: 118, w: 60, h: 34, rx: 12 } },
  { id: "triceps-esq", muscles: ["BRACOS"], shape: { x: 46, y: 96, w: 18, h: 62, rx: 10 } },
  { id: "triceps-dir", muscles: ["BRACOS"], shape: { x: 136, y: 96, w: 18, h: 62, rx: 10 } },
  { id: "gluteos", muscles: ["GLUTEOS"], shape: { x: 76, y: 152, w: 48, h: 32, rx: 12 } },
  { id: "posterior-esq", muscles: ["PERNAS"], shape: { x: 72, y: 186, w: 24, h: 60, rx: 12 } },
  { id: "posterior-dir", muscles: ["PERNAS"], shape: { x: 104, y: 186, w: 24, h: 60, rx: 12 } },
  { id: "panturrilha-back-esq", muscles: ["PERNAS"], shape: { x: 72, y: 250, w: 22, h: 46, rx: 12 } },
  { id: "panturrilha-back-dir", muscles: ["PERNAS"], shape: { x: 106, y: 250, w: 22, h: 46, rx: 12 } },
];

export const BACK_PATH_SEGMENTS: HeatmapPathSegment[] = [
  { id: "DorsalL", muscles: ["COSTAS"] },
  { id: "DorsalLL", muscles: ["COSTAS"] },
  { id: "DorsalLLL", muscles: ["COSTAS"] },
  { id: "DorsalLLLL", muscles: ["COSTAS"] },
  { id: "DorsalLLLLL", muscles: ["COSTAS"] },
  { id: "DorsaRRRR", muscles: ["COSTAS"] },
  { id: "DorsalR", muscles: ["COSTAS"] },
  { id: "DorsalRR", muscles: ["COSTAS"] },
  { id: "DorsalRRR", muscles: ["COSTAS"] },
  { id: "DorsalRRRRR", muscles: ["COSTAS"] },
  { id: "DOmbroL", muscles: ["OMBRO"] },
  { id: "DOmbroR", muscles: ["OMBRO"] },
  { id: "TricepsL", muscles: ["BRACOS"] },
  { id: "TricepsLL", muscles: ["BRACOS"] },
  { id: "TricepsLLL", muscles: ["BRACOS"] },
  { id: "TricepsR", muscles: ["BRACOS"] },
  { id: "TricepsRR", muscles: ["BRACOS"] },
  { id: "TricepsRRR", muscles: ["BRACOS"] },
  { id: "AnteBracoL", muscles: ["BRACOS"] },
  { id: "AnteBracoLL", muscles: ["BRACOS"] },
  { id: "AnteBracoLLL", muscles: ["BRACOS"] },
  { id: "AnteBracoR", muscles: ["BRACOS"] },
  { id: "AnteBracoRR", muscles: ["BRACOS"] },
  { id: "AnteBracoRRR", muscles: ["BRACOS"] },
  { id: "PosteriorL", muscles: ["PERNAS"] },
  { id: "PosteriorLL", muscles: ["PERNAS"] },
  { id: "PosteriorR", muscles: ["PERNAS"] },
  { id: "PosteriorRR", muscles: ["PERNAS"] },
  { id: "GluteoL", muscles: ["GLUTEOS"] },
  { id: "GluteoR", muscles: ["GLUTEOS"] },
  { id: "PantL", muscles: ["PERNAS"] },
  { id: "PantLL", muscles: ["PERNAS"] },
  { id: "PantR", muscles: ["PERNAS"] },
  { id: "PantRR", muscles: ["PERNAS"] },
];

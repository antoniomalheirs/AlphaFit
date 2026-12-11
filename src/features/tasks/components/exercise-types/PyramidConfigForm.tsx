// src/features/tasks/components/exercise-types/PyramidConfigForm.tsx
"use client";

import { useMemo } from "react";
import { type PyramidConfig, createDefaultPyramidConfig } from "@/lib/exerciseTypes";

type Props = {
    config: PyramidConfig | null;
    onChange: (config: PyramidConfig) => void;
};

const DIRECTION_OPTIONS = [
    { value: "ascending" as const, label: "Crescente 📈", desc: "Peso sobe até o pico" },
    { value: "descending" as const, label: "Decrescente 📉", desc: "Peso desce progressivamente" },
    { value: "full" as const, label: "Completa 🔺", desc: "Sobe e depois desce" },
];

/**
 * Normaliza o config recebido para garantir que seja válido
 * Lida com: JSON string, objeto sem sets, sets como número ao invés de array
 */
function normalizePyramidConfig(config: unknown): PyramidConfig {
    const defaultConfig = createDefaultPyramidConfig();

    if (!config) return defaultConfig;

    // Se vier como string, tentar parsear
    let parsed = config;
    if (typeof config === "string") {
        try {
            parsed = JSON.parse(config);
        } catch {
            return defaultConfig;
        }
    }

    // Verificar se é objeto
    if (typeof parsed !== "object" || parsed === null) return defaultConfig;

    const obj = parsed as Record<string, unknown>;

    // Validar direction
    const direction = obj.direction;
    const validDirection = (direction === "ascending" || direction === "descending" || direction === "full")
        ? direction
        : "full";

    // Validar sets (deve ser array de {weight, reps})
    let sets = defaultConfig.sets;
    if (Array.isArray(obj.sets) && obj.sets.length > 0) {
        // Validar cada item do array
        const validSets = obj.sets
            .filter((s): s is { weight?: unknown; reps?: unknown } =>
                typeof s === "object" && s !== null
            )
            .map((s) => ({
                weight: typeof s.weight === "number" ? s.weight : 50,
                reps: typeof s.reps === "number" ? s.reps : 10,
            }));

        if (validSets.length > 0) {
            sets = validSets;
        }
    }

    return { direction: validDirection, sets };
}

export default function PyramidConfigForm({ config, onChange }: Props) {
    const localConfig = useMemo(() => normalizePyramidConfig(config), [config]);

    const updateConfig = <K extends keyof PyramidConfig>(
        key: K,
        value: PyramidConfig[K]
    ) => {
        onChange({ ...localConfig, [key]: value });
    };

    const updateSet = (index: number, field: "weight" | "reps", value: number) => {
        const currentSets = localConfig.sets ?? [];
        const newSets = [...currentSets];
        newSets[index] = { ...newSets[index], [field]: value };
        updateConfig("sets", newSets);
    };

    const addSet = () => {
        const currentSets = localConfig.sets ?? [];
        const lastSet = currentSets[currentSets.length - 1];
        const newSets = [
            ...currentSets,
            { weight: lastSet?.weight ?? 50, reps: lastSet?.reps ?? 10 },
        ];
        updateConfig("sets", newSets);
    };

    const removeSet = (index: number) => {
        const currentSets = localConfig.sets ?? [];
        if (currentSets.length <= 2) return;
        const newSets = currentSets.filter((_, i) => i !== index);
        updateConfig("sets", newSets);
    };

    return (
        <div className="space-y-4 rounded-xl border border-border-subtle bg-surface-muted/30 p-4">
            <h5 className="flex items-center gap-2 text-sm font-semibold text-foreground">
                <span className="text-lg">🔺</span>
                Configuração da Pirâmide
            </h5>

            {/* Tipo de pirâmide */}
            <div className="space-y-1">
                <div className="block text-[11px] text-muted-foreground">
                    Tipo de Pirâmide
                </div>
                <div role="group" aria-label="Tipo de pirâmide" className="flex flex-col gap-2">
                    {DIRECTION_OPTIONS.map((opt) => (
                        <button
                            key={opt.value}
                            type="button"
                            onClick={() => updateConfig("direction", opt.value)}
                            aria-pressed={localConfig.direction === opt.value}
                            className={`flex min-h-11 flex-col items-start justify-center rounded-lg px-3 py-2 text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 ${localConfig.direction === opt.value
                                ? "badge-exercise-pyramid ring-2 ring-offset-1 ring-offset-background"
                                : "border border-border-subtle bg-surface text-muted-foreground hover:bg-surface-muted"
                                }`}
                        >
                            <span className="text-xs font-medium">{opt.label}</span>
                            <span className="text-[10px] opacity-70">{opt.desc}</span>
                        </button>
                    ))}
                </div>
            </div>

            {/* Configuração de cada série */}
            <div className="space-y-2">
                <div className="flex items-center justify-between">
                    <div className="block text-[11px] text-muted-foreground">
                        Séries ({(localConfig.sets ?? []).length})
                    </div>
                    <button
                        type="button"
                        onClick={addSet}
                        className="inline-flex min-h-11 items-center rounded-md bg-primary/20 px-3 text-xs font-medium text-primary hover:bg-primary/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
                    >
                        + Adicionar
                    </button>
                </div>

                <div className="space-y-2">
                    {(localConfig.sets ?? []).map((set, index) => (
                        <div
                            key={index}
                            className="flex items-center gap-3 rounded-lg border border-border-subtle bg-surface p-2"
                        >
                            <div className="flex h-6 w-6 items-center justify-center rounded-full bg-primary/20 text-[10px] font-bold text-primary">
                                {index + 1}
                            </div>

                            <div className="flex flex-1 items-center gap-2">
                                <input
                                    type="number"
                                    aria-label={`Peso da série ${index + 1} em quilogramas`}
                                    min={0}
                                    max={500}
                                    value={set.weight}
                                    onChange={(e) =>
                                        updateSet(index, "weight", Number(e.target.value) || 0)
                                    }
                                    className="min-h-11 w-16 rounded border border-border-subtle bg-surface-muted px-2 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                                />
                                <span className="text-[10px] text-muted-foreground">kg</span>
                            </div>

                            <div className="flex items-center gap-1">
                                <input
                                    type="number"
                                    aria-label={`Repetições da série ${index + 1}`}
                                    min={1}
                                    max={50}
                                    value={set.reps}
                                    onChange={(e) =>
                                        updateSet(index, "reps", Number(e.target.value) || 1)
                                    }
                                    className="min-h-11 w-14 rounded border border-border-subtle bg-surface-muted px-2 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                                />
                                <span className="text-[10px] text-muted-foreground">reps</span>
                            </div>

                            {(localConfig.sets ?? []).length > 2 && (
                                <button
                                    type="button"
                                    onClick={() => removeSet(index)}
                                    aria-label={`Remover série ${index + 1}`}
                                    className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-danger hover:bg-danger/10 hover:text-danger/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-danger focus-visible:ring-offset-2"
                                >
                                    ✕
                                </button>
                            )}
                        </div>
                    ))}
                </div>
            </div>

            {/* Visualização da pirâmide */}
            <div className="rounded-lg border border-primary/30 bg-primary/10 p-3">
                <p className="mb-2 text-[11px] text-muted-foreground">Visualização:</p>
                <div className="flex items-end justify-center gap-1">
                    {(localConfig.sets ?? []).map((set, i) => {
                        const allSets = localConfig.sets ?? [];
                        const maxWeight = allSets.length > 0 ? Math.max(...allSets.map((s) => s.weight)) : 50;
                        const height = maxWeight > 0 ? (set.weight / maxWeight) * 100 : 50;
                        return (
                            <div
                                key={i}
                                className="flex flex-col items-center"
                                style={{ height: `${Math.max(height, 20)}px` }}
                            >
                                <div
                                    className="w-8 rounded-t bg-primary/60 transition-all"
                                    style={{ height: `${height}%`, minHeight: "8px" }}
                                />
                                <span className="mt-1 text-[9px] text-muted-foreground">
                                    {set.weight}kg
                                </span>
                            </div>
                        );
                    })}
                </div>
            </div>
        </div>
    );
}

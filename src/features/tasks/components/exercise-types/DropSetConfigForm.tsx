// src/features/tasks/components/exercise-types/DropSetConfigForm.tsx
"use client";

import { useId, useMemo } from "react";
import {
    type DropSetConfig,
    createDefaultDropSetConfig,
    calculateDropSetWeights,
} from "@/lib/exerciseTypes";

type Props = {
    config: DropSetConfig | null;
    onChange: (config: DropSetConfig) => void;
    baseWeight?: number;
};

/**
 * Normaliza o config recebido para garantir que seja válido
 * Lida com: JSON string, objeto sem drops, drops como tipo errado
 */
function normalizeDropSetConfig(config: unknown): DropSetConfig {
    const defaultConfig = createDefaultDropSetConfig();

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

    // Validar campos básicos
    const totalDrops = typeof obj.totalDrops === "number" ? obj.totalDrops : defaultConfig.totalDrops;
    const weightMode = (obj.weightMode === "percentage" || obj.weightMode === "fixed")
        ? obj.weightMode
        : defaultConfig.weightMode;
    const restBetweenDrops = typeof obj.restBetweenDrops === "number" ? obj.restBetweenDrops : defaultConfig.restBetweenDrops;
    const baseWeight = typeof obj.baseWeight === "number" ? obj.baseWeight : undefined;

    // Validar drops (deve ser array de {reduction, reps})
    let drops = defaultConfig.drops;
    if (Array.isArray(obj.drops) && obj.drops.length > 0) {
        const validDrops = obj.drops
            .filter((d): d is { reduction?: unknown; reps?: unknown } =>
                typeof d === "object" && d !== null
            )
            .map((d) => ({
                reduction: typeof d.reduction === "number" ? d.reduction : 0,
                reps: typeof d.reps === "number" ? d.reps : 10,
            }));

        if (validDrops.length > 0) {
            drops = validDrops;
        }
    }

    return { totalDrops, weightMode, restBetweenDrops, baseWeight, drops };
}

export default function DropSetConfigForm({ config, onChange, baseWeight }: Props) {
    const idPrefix = useId();
    const localConfig = useMemo(() => normalizeDropSetConfig(config), [config]);

    const updateConfig = <K extends keyof DropSetConfig>(
        key: K,
        value: DropSetConfig[K]
    ) => {
        onChange({ ...localConfig, [key]: value });
    };

    const updateDrop = (index: number, field: "reduction" | "reps", value: number) => {
        const newDrops = [...localConfig.drops];
        newDrops[index] = { ...newDrops[index], [field]: value };
        updateConfig("drops", newDrops);
    };

    const handleTotalDropsChange = (total: number) => {
        const currentDrops = localConfig.drops;
        let newDrops = [...currentDrops];

        if (total > currentDrops.length) {
            // Adicionar mais quedas
            for (let i = currentDrops.length; i < total; i++) {
                const prevReduction = i > 0 ? currentDrops[i - 1]?.reduction ?? 0 : 0;
                newDrops.push({
                    reduction: Math.min(100, prevReduction + 20),
                    reps: 10 + (i * 2),
                });
            }
        } else if (total < currentDrops.length) {
            // Remover quedas
            newDrops = newDrops.slice(0, total);
        }

        onChange({ ...localConfig, totalDrops: total, drops: newDrops });
    };

    // Usar peso base do config local ou do prop
    const effectiveBaseWeight = localConfig.baseWeight ?? baseWeight;
    const calculatedWeights = effectiveBaseWeight && effectiveBaseWeight > 0
        ? calculateDropSetWeights(effectiveBaseWeight, localConfig)
        : null;

    return (
        <div className="space-y-4 rounded-xl border border-border-subtle bg-surface-muted/30 p-4">
            <h5 className="flex items-center gap-2 text-sm font-semibold text-foreground">
                <span className="text-lg">🔻</span>
                Configuração do Drop-Set
            </h5>

            {/* Número de quedas */}
            <div className="space-y-1">
                <div className="block text-[11px] text-muted-foreground">
                    Número de Quedas
                </div>
                <div role="group" aria-label="Número de quedas" className="flex flex-wrap gap-2">
                    {[2, 3, 4, 5].map((num) => (
                        <button
                            key={num}
                            type="button"
                            onClick={() => handleTotalDropsChange(num)}
                            aria-pressed={localConfig.totalDrops === num}
                            className={`inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg px-4 text-xs font-medium transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 ${localConfig.totalDrops === num
                                ? "bg-primary text-primary-foreground ring-2 ring-primary/50"
                                : "border border-border-subtle bg-surface text-muted-foreground hover:bg-surface-muted"
                                }`}
                        >
                            {num}
                        </button>
                    ))}
                </div>
            </div>

            {/* Modo de peso */}
            <div className="space-y-1">
                <div className="block text-[11px] text-muted-foreground">
                    Tipo de Redução
                </div>
                <div role="group" aria-label="Tipo de redução de peso" className="flex flex-wrap gap-2">
                    <button
                        type="button"
                        onClick={() => updateConfig("weightMode", "percentage")}
                        aria-pressed={localConfig.weightMode === "percentage"}
                        className={`min-h-11 flex-1 rounded-lg px-3 py-2 text-xs font-medium transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 ${localConfig.weightMode === "percentage"
                            ? "badge-exercise-dropset"
                            : "border border-border-subtle bg-surface text-muted-foreground hover:bg-surface-muted"
                            }`}
                    >
                        Porcentagem (%)
                    </button>
                    <button
                        type="button"
                        onClick={() => updateConfig("weightMode", "fixed")}
                        aria-pressed={localConfig.weightMode === "fixed"}
                        className={`min-h-11 flex-1 rounded-lg px-3 py-2 text-xs font-medium transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 ${localConfig.weightMode === "fixed"
                            ? "badge-exercise-dropset"
                            : "border border-border-subtle bg-surface text-muted-foreground hover:bg-surface-muted"
                            }`}
                    >
                        Peso Fixo (kg)
                    </button>
                </div>
            </div>

            {/* Peso Base - apenas no modo porcentagem */}
            {localConfig.weightMode === "percentage" && (
                <div className="space-y-1">
                    <label htmlFor={`${idPrefix}-base-weight`} className="block text-[11px] text-muted-foreground">
                        Peso Base (kg)
                    </label>
                    <div className="flex items-center gap-2">
                        <input
                            type="number"
                            id={`${idPrefix}-base-weight`}
                            min={0}
                            max={500}
                            step={2.5}
                            value={localConfig.baseWeight ?? baseWeight ?? 0}
                            onChange={(e) =>
                                updateConfig("baseWeight", Number(e.target.value) || 0)
                            }
                            className="min-h-11 w-24 rounded-md border border-border-subtle bg-surface-muted px-3 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                            placeholder="ex: 40"
                        />
                        <span className="text-xs text-muted-foreground">
                            kg (peso inicial para calcular as quedas)
                        </span>
                    </div>
                </div>
            )}

            {/* Configuração de cada queda */}
            <div className="space-y-2">
                <div className="block text-[11px] text-muted-foreground">Quedas</div>
                <div className="space-y-2">
                    {localConfig.drops.map((drop, index) => (
                        <div
                            key={index}
                            className="flex items-center gap-3 rounded-lg border border-border-subtle bg-surface p-2"
                        >
                            <div className="flex h-6 w-6 items-center justify-center rounded-full bg-primary/20 text-[10px] font-bold text-primary">
                                {index + 1}
                            </div>

                            <div className="flex flex-1 items-center gap-2">
                                {index === 0 ? (
                                    <span className="text-xs text-muted-foreground">Base</span>
                                ) : (
                                    <div className="flex items-center gap-1">
                                        <span className="text-[10px] text-muted-foreground">
                                            {localConfig.weightMode === "percentage" ? "-" : ""}
                                        </span>
                                        <input
                                            type="number"
                                            aria-label={`Redução da queda ${index + 1} em ${localConfig.weightMode === "percentage" ? "porcentagem" : "quilogramas"}`}
                                            min={0}
                                            max={localConfig.weightMode === "percentage" ? 100 : 500}
                                            value={drop.reduction}
                                            onChange={(e) =>
                                                updateDrop(index, "reduction", Number(e.target.value) || 0)
                                            }
                                            className="min-h-11 w-16 rounded border border-border-subtle bg-surface-muted px-2 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                                        />
                                        <span className="text-[10px] text-muted-foreground">
                                            {localConfig.weightMode === "percentage" ? "%" : "kg"}
                                        </span>
                                    </div>
                                )}
                            </div>

                            <div className="flex items-center gap-1">
                                <input
                                    type="number"
                                    aria-label={`Repetições da queda ${index + 1}`}
                                    min={1}
                                    max={50}
                                    value={drop.reps}
                                    onChange={(e) =>
                                        updateDrop(index, "reps", Number(e.target.value) || 1)
                                    }
                                    className="min-h-11 w-14 rounded border border-border-subtle bg-surface-muted px-2 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                                />
                                <span className="text-[10px] text-muted-foreground">reps</span>
                            </div>

                            {calculatedWeights && (
                                <span className="text-xs font-medium text-primary">
                                    {calculatedWeights[index]}kg
                                </span>
                            )}
                        </div>
                    ))}
                </div>
            </div>

            {/* Descanso entre quedas */}
            <div className="space-y-1">
                <label htmlFor={`${idPrefix}-rest-between-drops`} className="block text-[11px] text-muted-foreground">
                    Descanso entre quedas (segundos)
                </label>
                <div className="flex items-center gap-2">
                    <input
                        type="number"
                        id={`${idPrefix}-rest-between-drops`}
                        min={0}
                        max={60}
                        value={localConfig.restBetweenDrops}
                        onChange={(e) =>
                            updateConfig("restBetweenDrops", Number(e.target.value) || 0)
                        }
                        className="min-h-11 w-24 rounded-md border border-border-subtle bg-surface-muted px-2 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                    />
                    <span className="text-[10px] text-muted-foreground">
                        Geralmente 0-10 segundos
                    </span>
                </div>
            </div>

            {/* Preview */}
            {calculatedWeights && (
                <div className="rounded-lg border border-primary/30 bg-primary/10 p-3">
                    <p className="text-[11px] text-muted-foreground">Preview:</p>
                    <p className="text-sm font-medium text-foreground">
                        {calculatedWeights.join("kg → ")}kg
                    </p>
                </div>
            )}
        </div>
    );
}

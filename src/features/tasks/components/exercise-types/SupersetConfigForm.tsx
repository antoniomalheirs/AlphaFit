// src/features/tasks/components/exercise-types/SupersetConfigForm.tsx
"use client";

import { useId, useState } from "react";

export type SupersetConfig = {
    pairedExerciseId?: number | null;     // ID do template do 2º exercício
    pairedExerciseName: string;           // Nome do 2º exercício
    sets: number;                         // Número de séries
    repsMin: number;                      // Reps mínimas para ambos
    repsMax: number;                      // Reps máximas para ambos
    restBetweenSupersets: number;         // Descanso entre supersets
};

export type ExerciseTemplate = {
    id: number;
    name: string;
    exerciseType?: string | null;
};

type Props = {
    config: SupersetConfig | null;
    onChange: (config: SupersetConfig) => void;
    templates?: ExerciseTemplate[];       // Lista de templates disponíveis
    exerciseAName?: string;               // Nome do exercício A (principal)
};

const defaultConfig: SupersetConfig = {
    pairedExerciseId: null,
    pairedExerciseName: "",
    sets: 3,
    repsMin: 10,
    repsMax: 12,
    restBetweenSupersets: 60,
};

/**
 * Normaliza o config recebido para garantir que seja válido
 * Lida com: JSON string, objeto incompatível (ex: PyramidConfig), campos faltando
 */
function normalizeSupersetConfig(config: unknown): SupersetConfig {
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

    // Verificar se tem campos de SupersetConfig (não PyramidConfig que tem "direction" e "sets" como array)
    // PyramidConfig tem: direction (string), sets (array)
    // SupersetConfig tem: pairedExerciseName (string), restBetweenSupersets (number)
    if ("direction" in obj && Array.isArray(obj.sets)) {
        // É um PyramidConfig! Retornar default
        return defaultConfig;
    }

    return {
        pairedExerciseId: typeof obj.pairedExerciseId === "number" ? obj.pairedExerciseId : null,
        pairedExerciseName: typeof obj.pairedExerciseName === "string" ? obj.pairedExerciseName : "",
        sets: typeof obj.sets === "number" ? obj.sets : 3,
        repsMin: typeof obj.repsMin === "number" ? obj.repsMin : 10,
        repsMax: typeof obj.repsMax === "number" ? obj.repsMax : 12,
        restBetweenSupersets: typeof obj.restBetweenSupersets === "number" ? obj.restBetweenSupersets : 60,
    };
}

export default function SupersetConfigForm({ config, onChange, templates = [], exerciseAName }: Props) {
    const idPrefix = useId();
    const [localConfig, setLocalConfig] = useState<SupersetConfig>(
        () => normalizeSupersetConfig(config)
    );

    const [prevConfig, setPrevConfig] = useState(config);
    if (config !== prevConfig) {
        setPrevConfig(config);
        setLocalConfig(normalizeSupersetConfig(config));
    }

    const updateConfig = <K extends keyof SupersetConfig>(
        key: K,
        value: SupersetConfig[K]
    ) => {
        const updated = { ...localConfig, [key]: value };
        setLocalConfig(updated);
        onChange(updated);
    };

    // Filtrar templates para supersets (excluir tipos incompatíveis)
    const availableTemplates = templates.filter(
        (t) => !t.exerciseType || t.exerciseType === "NORMAL" || t.exerciseType === "SUPERSET"
    );

    const handleTemplateSelect = (templateId: number | undefined) => {
        const template = templates.find((t) => t.id === templateId);
        const updated = {
            ...localConfig,
            pairedExerciseId: templateId ?? null,
            pairedExerciseName: template?.name ?? localConfig.pairedExerciseName,
        };
        setLocalConfig(updated);
        onChange(updated);
    };

    return (
        <div className="space-y-4 rounded-xl border border-border-subtle bg-surface-muted/30 p-4">
            <h5 className="flex items-center gap-2 text-sm font-semibold text-foreground">
                <span className="text-lg">⚡</span>
                Configuração do Superset
            </h5>

            <div className="rounded-lg border border-orange-500/30 bg-orange-500/10 p-3">
                <p className="text-[11px] text-muted-foreground">
                    <strong className="text-foreground">Dica:</strong> Um superset combina
                    dois exercícios executados consecutivamente sem descanso entre eles.
                </p>
            </div>

            {/* Seleção do 2º exercício da biblioteca */}
            <div className="space-y-1">
                {availableTemplates.length > 0 && <label htmlFor={`${idPrefix}-paired-exercise`} className="block text-[11px] text-muted-foreground">
                    2º Exercício (B) {availableTemplates.length > 0 && `(${availableTemplates.length} disponíveis)`}
                </label>}

                {availableTemplates.length > 0 ? (
                    <select
                        id={`${idPrefix}-paired-exercise`}
                        value={localConfig.pairedExerciseId ?? ""}
                        onChange={(e) => {
                            const id = e.target.value ? Number(e.target.value) : undefined;
                            handleTemplateSelect(id);
                        }}
                        className="min-h-11 w-full rounded-xl border border-border-subtle bg-surface-muted px-3 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                    >
                        <option value="">Selecione da biblioteca ou digite abaixo...</option>
                        {availableTemplates.map((tpl) => (
                            <option key={tpl.id} value={tpl.id}>
                                {tpl.name}
                            </option>
                        ))}
                    </select>
                ) : null}

                {/* Fallback para digitar manualmente */}
                <label htmlFor={`${idPrefix}-paired-exercise-name`} className="block text-[11px] text-muted-foreground">
                    {availableTemplates.length > 0 ? "Nome alternativo do exercício B" : "Nome do 2º exercício (B)"}
                </label>
                <input
                    id={`${idPrefix}-paired-exercise-name`}
                    type="text"
                    value={localConfig.pairedExerciseName}
                    onChange={(e) => updateConfig("pairedExerciseName", e.target.value)}
                    placeholder="Ou digite o nome do exercício B"
                    className="min-h-11 w-full rounded-md border border-border-subtle bg-surface-muted px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                />
            </div>

            {/* Séries e Reps */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="space-y-1">
                    <label htmlFor={`${idPrefix}-sets`} className="block text-[11px] text-muted-foreground">
                        Séries
                    </label>
                    <input
                        type="number"
                        id={`${idPrefix}-sets`}
                        min={1}
                        max={10}
                        value={localConfig.sets}
                        onChange={(e) => updateConfig("sets", Number(e.target.value) || 3)}
                        className="min-h-11 w-full rounded-md border border-border-subtle bg-surface-muted px-2 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                    />
                </div>
                <div className="space-y-1">
                    <label htmlFor={`${idPrefix}-reps-min`} className="block text-[11px] text-muted-foreground">
                        Reps mín
                    </label>
                    <input
                        type="number"
                        id={`${idPrefix}-reps-min`}
                        min={1}
                        max={50}
                        value={localConfig.repsMin}
                        onChange={(e) => updateConfig("repsMin", Number(e.target.value) || 8)}
                        className="min-h-11 w-full rounded-md border border-border-subtle bg-surface-muted px-2 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                    />
                </div>
                <div className="space-y-1">
                    <label htmlFor={`${idPrefix}-reps-max`} className="block text-[11px] text-muted-foreground">
                        Reps máx
                    </label>
                    <input
                        type="number"
                        id={`${idPrefix}-reps-max`}
                        min={1}
                        max={50}
                        value={localConfig.repsMax}
                        onChange={(e) => updateConfig("repsMax", Number(e.target.value) || 12)}
                        className="min-h-11 w-full rounded-md border border-border-subtle bg-surface-muted px-2 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                    />
                </div>
            </div>

            {/* Descanso entre supersets */}
            <div className="space-y-1">
                <label htmlFor={`${idPrefix}-rest`} className="block text-[11px] text-muted-foreground">
                    Descanso entre supersets (segundos)
                </label>
                <div className="flex items-center gap-2">
                    <input
                        type="number"
                        id={`${idPrefix}-rest`}
                        min={0}
                        max={300}
                        value={localConfig.restBetweenSupersets}
                        onChange={(e) =>
                            updateConfig("restBetweenSupersets", Number(e.target.value) || 0)
                        }
                        className="min-h-11 w-24 rounded-md border border-border-subtle bg-surface-muted px-2 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                    />
                    <span className="text-[10px] text-muted-foreground">
                        Descanso após completar A + B
                    </span>
                </div>
            </div>

            {/* Preview visual */}
            <div className="rounded-lg border border-orange-500/30 bg-orange-500/5 p-3">
                <p className="mb-2 text-[11px] text-muted-foreground">
                    Fluxo: {localConfig.sets}x ({localConfig.repsMin}-{localConfig.repsMax} reps cada)
                </p>
                <div className="flex items-center gap-2 text-xs flex-wrap">
                    <div className="flex items-center gap-1 rounded-md bg-surface px-2 py-1 border border-border-subtle">
                        <span className="text-orange-400 font-bold">A</span>
                        <span className="text-muted-foreground truncate max-w-[100px]">
                            {exerciseAName || "Exercício 1"}
                        </span>
                    </div>
                    <span className="text-orange-500">→</span>
                    <div className="flex items-center gap-1 rounded-md bg-surface px-2 py-1 border border-border-subtle">
                        <span className="text-orange-400 font-bold">B</span>
                        <span className="text-muted-foreground truncate max-w-[100px]">
                            {localConfig.pairedExerciseName || "Exercício 2"}
                        </span>
                    </div>
                    <span className="text-orange-500">→</span>
                    <div className="flex items-center gap-1 rounded-md bg-surface-muted px-2 py-1 border border-border-subtle">
                        <span className="text-muted-foreground">
                            ⏱️ {localConfig.restBetweenSupersets}s
                        </span>
                    </div>
                </div>
            </div>
        </div>
    );
}

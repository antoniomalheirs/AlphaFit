// src/features/tasks/components/exercise-types/ExerciseTypeSelector.tsx
"use client";

import {
    type ExerciseType,
    EXERCISE_TYPES,
    EXERCISE_TYPE_LABELS,
    EXERCISE_TYPE_EMOJI,
    EXERCISE_TYPE_CHIP_CLASSES,
} from "@/lib/exerciseTypes";

type Props = {
    value: ExerciseType;
    onChange: (type: ExerciseType) => void;
    disabled?: boolean;
};

export default function ExerciseTypeSelector({ value, onChange, disabled }: Props) {
    return (
        <div className="space-y-1">
            <div className="block text-[11px] text-muted-foreground">
                Tipo de Exercício
            </div>
            <div role="group" aria-label="Tipo de Exercício" className="flex flex-wrap gap-2">
                {EXERCISE_TYPES.map((type) => {
                    const isActive = value === type;
                    const label = EXERCISE_TYPE_LABELS[type];
                    const emoji = EXERCISE_TYPE_EMOJI[type];
                    const chipClass = EXERCISE_TYPE_CHIP_CLASSES[type];

                    return (
                        <button
                            key={type}
                            type="button"
                            disabled={disabled}
                            onClick={() => onChange(type)}
                            aria-pressed={isActive}
                            className={`inline-flex min-h-11 items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 ${isActive
                                    ? `${chipClass} ring-2 ring-offset-1 ring-offset-background`
                                    : "border border-border-subtle bg-surface text-muted-foreground hover:bg-surface-muted hover:border-border-strong"
                                } ${disabled ? "opacity-50 cursor-not-allowed" : ""}`}
                        >
                            <span>{emoji}</span>
                            <span>{label}</span>
                        </button>
                    );
                })}
            </div>
        </div>
    );
}

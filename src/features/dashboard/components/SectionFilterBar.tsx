"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";
import { X } from "lucide-react";

type FilterOption = {
  label: string;
  value: string;
  icon?: string;
};

export function SectionFilterBar({
  label,
  options,
  onChange,
  allowClear = true,
  clearLabel = "Limpar",
}: {
  label?: string;
  options: FilterOption[];
  onChange?: (activeValues: string[]) => void;
  allowClear?: boolean;
  clearLabel?: string;
}) {
  const [activeValues, setActiveValues] = useState<string[]>([]);

  function toggle(value: string) {
    setActiveValues((prev) => {
      const next = prev.includes(value)
        ? prev.filter((item) => item !== value)
        : [...prev, value];

      onChange?.(next);
      return next;
    });
  }

  function clearAll() {
    setActiveValues([]);
    onChange?.([]);
  }

  return (
    <div className="flex flex-wrap items-center gap-2 rounded-xl border border-border-subtle/60 bg-surface px-3 py-2.5">
      {label && (
        <span className="mr-1 text-xs font-semibold uppercase tracking-[0.12em] text-foreground/70">
          {label}
        </span>
      )}

      {options.map((option) => {
        const isActive = activeValues.includes(option.value);
        return (
          <button
            key={option.value}
            type="button"
            onClick={() => toggle(option.value)}
            aria-pressed={isActive}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-all duration-200",
              isActive
                ? "bg-primary text-primary-foreground shadow-sm scale-[1.02]"
                : "bg-surface-muted text-muted-foreground hover:bg-surface-muted/80 hover:text-foreground"
            )}
          >
            {option.icon && <span className="text-sm">{option.icon}</span>}
            {option.label}
          </button>
        );
      })}

      {allowClear && activeValues.length > 0 && (
        <button
          type="button"
          onClick={clearAll}
          className="ml-auto inline-flex items-center gap-1 rounded-lg border border-border-subtle px-2 py-1 text-xs font-medium text-muted-foreground transition-colors hover:border-danger/40 hover:text-danger hover:bg-danger/5"
        >
          <X className="h-3 w-3" />
          {clearLabel}
        </button>
      )}
    </div>
  );
}

"use client";

import { useMemo, useState } from "react";
import { Filter, RotateCcw, ChevronDown, ChevronUp, Sparkles } from "lucide-react";
import { SectionFilterBar } from "./SectionFilterBar";
import { cn } from "@/lib/utils";

const GLOBAL_FILTERS = [
  { label: "Alunos ativos", value: "active", icon: "🏃" },
  { label: "Em risco", value: "risk", icon: "⚠️" },
  { label: "Vence em 7d", value: "due-7", icon: "📅" },
  { label: "Check-ins pendentes", value: "checkin", icon: "✅" },
];

export function DashboardControlBar() {
  const [panelOpen, setPanelOpen] = useState(false);
  const [filters, setFilters] = useState<string[]>([]);

  const summary = useMemo(() => {
    if (filters.length === 0) return "Todos os dados visíveis";
    return `${filters.length} filtro${filters.length > 1 ? "s" : ""} ativo${filters.length > 1 ? "s" : ""}`;
  }, [filters.length]);

  return (
    <div className="rounded-2xl border border-border-subtle bg-surface shadow-sm">
      {/* Header row */}
      <div className="flex flex-wrap items-center gap-3 px-4 py-3">
        <button
          type="button"
          onClick={() => setPanelOpen((open) => !open)}
          className={cn(
            "inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition-all duration-200",
            panelOpen
              ? "bg-primary text-primary-foreground shadow-md"
              : "bg-primary/10 text-primary hover:bg-primary/20"
          )}
          aria-expanded={panelOpen}
        >
          <Filter className="h-4 w-4" />
          Filtros globais
          {panelOpen ? (
            <ChevronUp className="h-4 w-4 ml-1" />
          ) : (
            <ChevronDown className="h-4 w-4 ml-1" />
          )}
        </button>

        <div className="flex items-center gap-2">
          <div className={cn(
            "h-2 w-2 rounded-full",
            filters.length > 0 ? "bg-primary animate-pulse" : "bg-muted-foreground/30"
          )} />
          <span className="text-sm text-muted-foreground">{summary}</span>
        </div>

        {filters.length > 0 && (
          <button
            type="button"
            onClick={() => setFilters([])}
            className="ml-auto inline-flex items-center gap-1.5 rounded-lg border border-border-subtle bg-surface-muted px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-surface hover:border-danger/40 hover:text-danger"
          >
            <RotateCcw className="h-3 w-3" />
            Limpar tudo
          </button>
        )}
      </div>

      {/* Expanded panel */}
      {panelOpen && (
        <div className="border-t border-border-subtle/60 bg-surface-muted/30 px-4 py-4 space-y-4">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-primary" />
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-foreground/80">
              Segmentação rápida
            </p>
          </div>

          <SectionFilterBar
            label="Alunos"
            options={GLOBAL_FILTERS}
            onChange={setFilters}
          />

          <p className="text-xs text-muted-foreground bg-surface-muted/50 rounded-lg px-3 py-2">
            💡 Use os filtros para focar em alunos em risco, tarefas prestes a vencer
            e check-ins atrasados. Esta camada não altera dados, apenas prioriza
            as listas e resumos exibidos.
          </p>
        </div>
      )}
    </div>
  );
}

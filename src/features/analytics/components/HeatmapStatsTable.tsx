// src/features/analytics/components/HeatmapStatsTable.tsx
"use client";

import { useState, useMemo } from "react";
import { motion } from "framer-motion";
import { Search, ArrowUpDown } from "lucide-react";
import type { MuscleGroup } from "@/lib/muscleTypes";
import { MUSCLE_DISPLAY } from "@/features/analytics/heatmapUtils";
import { Input } from "@/components/ui/input";

type MuscleVolume = {
    completed: number;
    planned: number;
    percent: number;
};

type Props = {
    volumes: Record<MuscleGroup, MuscleVolume>;
    totals: {
        tasks: number;
        exercises: number;
        planned: number;
        completed: number;
    };
    totalPercent: number;
    range: number;
};

type SortKey = "muscle" | "completed" | "planned" | "percent";
type SortDir = "asc" | "desc";

type SortButtonProps = {
    label: string;
    sortKeyValue: SortKey;
    activeSortKey: SortKey;
    onSort: (key: SortKey) => void;
};

function SortButton({ label, sortKeyValue, activeSortKey, onSort }: SortButtonProps) {
    return (
        <button
            type="button"
            onClick={() => onSort(sortKeyValue)}
            aria-label={`Ordenar por ${label}${activeSortKey === sortKeyValue ? ", alterar direção" : ""}`}
            aria-pressed={activeSortKey === sortKeyValue}
            className={`flex items-center gap-1 text-xs font-medium uppercase tracking-wide transition whitespace-nowrap ${
                activeSortKey === sortKeyValue ? "text-primary" : "text-muted-foreground hover:text-foreground"
            }`}
        >
            {label}
            <ArrowUpDown className="h-3 w-3" />
        </button>
    );
}

export default function HeatmapStatsTable({ volumes, totals, totalPercent, range }: Props) {
    const [search, setSearch] = useState("");
    const [sortKey, setSortKey] = useState<SortKey>("completed");
    const [sortDir, setSortDir] = useState<SortDir>("desc");

    const muscleData = useMemo(() => {
        const data = Object.entries(volumes)
            .filter(([, v]) => v.planned > 0 || v.completed > 0)
            .map(([muscle, value]) => {
                const meta = MUSCLE_DISPLAY.find((m) => m.muscle === muscle);
                return {
                    muscle,
                    label: meta?.label ?? muscle,
                    ...value,
                };
            });

        // Filter by search
        const query = search.trim().toLowerCase();
        const filtered = query
            ? data.filter((d) => d.label.toLowerCase().includes(query))
            : data;

        // Sort
        const sorted = [...filtered].sort((a, b) => {
            let cmp = 0;
            switch (sortKey) {
                case "muscle":
                    cmp = a.label.localeCompare(b.label);
                    break;
                case "completed":
                    cmp = a.completed - b.completed;
                    break;
                case "planned":
                    cmp = a.planned - b.planned;
                    break;
                case "percent":
                    cmp = a.percent - b.percent;
                    break;
            }
            return sortDir === "asc" ? cmp : -cmp;
        });

        return sorted;
    }, [volumes, search, sortKey, sortDir]);

    const handleSort = (key: SortKey) => {
        if (sortKey === key) {
            setSortDir((d) => (d === "asc" ? "desc" : "asc"));
        } else {
            setSortKey(key);
            setSortDir("desc");
        }
    };

    return (
        <div className="space-y-6">
            {/* Summary Cards */}
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
                <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.05 }}
                    className="rounded-2xl border border-border-subtle bg-surface p-3 sm:p-4 text-center"
                >
                    <p className="text-[10px] sm:text-xs font-medium text-muted-foreground uppercase mb-1">Treinos</p>
                    <p className="text-xl sm:text-2xl font-bold text-foreground">{totals.tasks}</p>
                </motion.div>
                <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.1 }}
                    className="rounded-2xl border border-border-subtle bg-surface p-3 sm:p-4 text-center"
                >
                    <p className="text-[10px] sm:text-xs font-medium text-muted-foreground uppercase mb-1">Exercícios</p>
                    <p className="text-xl sm:text-2xl font-bold text-foreground">{totals.exercises}</p>
                </motion.div>
                <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.15 }}
                    className="rounded-2xl border border-border-subtle bg-surface p-3 sm:p-4 text-center"
                >
                    <p className="text-[10px] sm:text-xs font-medium text-muted-foreground uppercase mb-1">Séries concluídas</p>
                    <p className="text-xl sm:text-2xl font-bold text-emerald-500">{totals.completed.toFixed(1)}</p>
                </motion.div>
                <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.2 }}
                    className="rounded-2xl border border-border-subtle bg-surface p-3 sm:p-4 text-center"
                >
                    <p className="text-[10px] sm:text-xs font-medium text-muted-foreground uppercase mb-1">Conclusão</p>
                    <p className="text-xl sm:text-2xl font-bold text-primary">{totalPercent}%</p>
                </motion.div>
            </div>

            {/* Search and Table */}
            <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.25 }}
                className="rounded-2xl border border-border-subtle bg-surface overflow-hidden"
            >
                {/* Search */}
                <div className="border-b border-border-subtle p-3 sm:p-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="relative w-full max-w-sm">
                        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                        <Input
                            aria-label="Buscar grupo muscular nas estatísticas"
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            placeholder="Buscar músculo..."
                            className="pl-10 h-10 text-base sm:text-sm"
                        />
                    </div>
                    <p role="status" aria-live="polite" className="text-xs text-muted-foreground">
                        {muscleData.length} grupos musculares · últimos {range === 365 ? "12 meses" : `${range} dias`}
                    </p>
                    </div>
                    <p id="heatmap-stats-method" className="mt-3 text-xs leading-relaxed text-muted-foreground">
                        Conclusão = séries concluídas ÷ séries planejadas. Faixas: alta (80% ou mais), média (50–79%) e baixa (menos de 50%).
                    </p>
                </div>

                {/* Table */}
                <div className="overflow-x-auto scrollbar-thin scrollbar-thumb-border-subtle scrollbar-track-transparent">
                    <table aria-describedby="heatmap-stats-method" className="min-w-full text-left text-sm">
                        <thead className="border-b border-border-subtle bg-surface-muted/50">
                            <tr>
                                <th aria-sort={sortKey === "muscle" ? (sortDir === "asc" ? "ascending" : "descending") : "none"} className="px-4 py-3 whitespace-nowrap">
                                    <SortButton label="Músculo" sortKeyValue="muscle" activeSortKey={sortKey} onSort={handleSort} />
                                </th>
                                <th aria-sort={sortKey === "completed" ? (sortDir === "asc" ? "ascending" : "descending") : "none"} className="px-4 py-3 whitespace-nowrap text-center">
                                    <SortButton label="Séries concluídas" sortKeyValue="completed" activeSortKey={sortKey} onSort={handleSort} />
                                </th>
                                <th aria-sort={sortKey === "planned" ? (sortDir === "asc" ? "ascending" : "descending") : "none"} className="px-4 py-3 whitespace-nowrap text-center">
                                    <SortButton label="Planejadas" sortKeyValue="planned" activeSortKey={sortKey} onSort={handleSort} />
                                </th>
                                <th aria-sort={sortKey === "percent" ? (sortDir === "asc" ? "ascending" : "descending") : "none"} className="px-4 py-3 whitespace-nowrap text-center">
                                    <SortButton label="Conclusão percentual" sortKeyValue="percent" activeSortKey={sortKey} onSort={handleSort} />
                                </th>
                                <th className="px-4 py-3 text-xs font-medium text-muted-foreground uppercase tracking-wide whitespace-nowrap text-center">
                                    Faixa de conclusão
                                </th>
                            </tr>
                        </thead>
                        <tbody>
                            {muscleData.length === 0 ? (
                                <tr>
                                    <td colSpan={5} className="px-4 py-8 text-center text-muted-foreground">
                                        {search ? "Nenhum músculo encontrado para a busca." : "Nenhum dado de treino."}
                                    </td>
                                </tr>
                            ) : (
                                muscleData.map((row, index) => (
                                    <motion.tr
                                        key={row.muscle}
                                        initial={{ opacity: 0, x: -10 }}
                                        animate={{ opacity: 1, x: 0 }}
                                        transition={{ delay: index * 0.02 }}
                                        className="border-b border-border-subtle/60 hover:bg-surface-muted/30 transition last:border-0"
                                    >
                                        <td className="px-4 py-3">
                                            <span className="font-semibold text-foreground">{row.label}</span>
                                        </td>
                                        <td className="px-4 py-3 text-foreground text-center">{row.completed.toFixed(1)}</td>
                                        <td className="px-4 py-3 text-muted-foreground text-center">{row.planned.toFixed(1)}</td>
                                        <td className="px-4 py-3 text-center">
                                            <span
                                                className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${row.percent >= 80
                                                    ? "bg-emerald-500/10 text-emerald-500"
                                                    : row.percent >= 50
                                                        ? "bg-amber-500/10 text-amber-500"
                                                        : "bg-rose-500/10 text-rose-500"
                                                    }`}
                                            >
                                                {row.percent}%
                                            </span>
                                        </td>
                                        <td className="px-4 py-3 text-center">
                                            <span className={`text-xs font-medium ${row.percent >= 80
                                                ? "text-emerald-500"
                                                : row.percent >= 50
                                                    ? "text-amber-500"
                                                    : "text-rose-500"
                                                }`}>
                                                {row.percent >= 80 ? "Alta" : row.percent >= 50 ? "Média" : "Baixa"}
                                            </span>
                                        </td>
                                    </motion.tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </motion.div>
        </div>
    );
}

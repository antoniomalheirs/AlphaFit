// src/features/exercises/components/ExercisesLibrary.tsx
"use client";

import { useMemo, useState } from "react";
import { motion } from "framer-motion";
import { Search, Dumbbell, Video, Lock, Globe, Edit2, Trash2, Plus, X } from "lucide-react";
import type { ExerciseTemplate } from "@/features/exercises/api";
import { deleteExerciseTemplate } from "@/features/exercises/api";
import {
    MUSCLE_GROUPS,
    type MuscleGroup,
    getMuscleMeta,
} from "@/lib/muscleTypes";
import { useToast } from "@/components/ui/toast";
import { Input } from "@/components/ui/input";
import { SwipeableListItem, PRESET_ACTIONS } from "@/components/ui/SwipeableListItem";
import ExerciseMuscleHeatmap from "./ExerciseMuscleHeatmap";
import ExerciseVideoModal from "@/features/tasks/components/ExerciseVideoModal";
import { useOnlineStatus } from "@/hooks/useOffline";

// ============================================================================
// Helpers
// ============================================================================

const MUSCLE_SET = new Set<MuscleGroup>(MUSCLE_GROUPS);

function normalizeMuscleValue(value: unknown): MuscleGroup | null {
    if (!value) return null;
    const s = String(value).trim().toUpperCase();
    if (MUSCLE_SET.has(s as MuscleGroup)) return s as MuscleGroup;
    return null;
}

function normalizeSecondary(raw: MuscleGroup[] | string | null | undefined): MuscleGroup[] {
    if (!raw) return [];
    const result: MuscleGroup[] = [];
    if (Array.isArray(raw)) {
        for (const v of raw) {
            const n = normalizeMuscleValue(v);
            if (n && !result.includes(n)) result.push(n);
        }
        return result;
    }
    const parts = String(raw).split(",").map((p) => p.trim()).filter(Boolean);
    for (const p of parts) {
        const n = normalizeMuscleValue(p);
        if (n && !result.includes(n)) result.push(n);
    }
    return result;
}

// ============================================================================
// Component
// ============================================================================

type Props = {
    templates: ExerciseTemplate[];
    isAdmin: boolean;
    onEdit: (template: ExerciseTemplate) => void;
    onDelete: (id: number) => void;
    onCreate: () => void;
};

export default function ExercisesLibrary({ templates, isAdmin, onEdit, onDelete, onCreate }: Props) {
    const { showToast } = useToast();
    const isOnline = useOnlineStatus();
    const [query, setQuery] = useState("");
    const [muscleFilter, setMuscleFilter] = useState<MuscleGroup | "ALL">("ALL");
    const [accessFilter, setAccessFilter] = useState<"ALL" | "PUBLIC" | "PRIVATE">("ALL");
    const [isDeleting, setIsDeleting] = useState<number | null>(null);
    const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null); // Two-click delete confirmation
    const [mediaModal, setMediaModal] = useState<{
        title: string;
        mediaUrl: string;
        mediaType: "video" | "image";
    } | null>(null);
    const hasActiveFilters = Boolean(
        query.trim() || muscleFilter !== "ALL" || accessFilter !== "ALL"
    );

    const clearFilters = () => {
        setQuery("");
        setMuscleFilter("ALL");
        setAccessFilter("ALL");
    };

    const filtered = useMemo(() => {
        const q = query.trim().toLowerCase();
        return templates.filter((tpl) => {
            const secondary = normalizeSecondary(tpl.secondaryMuscles);
            if (muscleFilter !== "ALL") {
                const inPrimary = tpl.primaryMuscle === muscleFilter;
                const inSecondary = secondary.includes(muscleFilter);
                if (!inPrimary && !inSecondary) return false;
            }
            if (accessFilter === "PUBLIC" && !tpl.isPublic) return false;
            if (accessFilter === "PRIVATE" && tpl.isPublic) return false;
            if (!q) return true;
            const text = `${tpl.name} ${tpl.description ?? ""} ${tpl.tips ?? ""}`.toLowerCase();
            return text.includes(q);
        });
    }, [templates, query, muscleFilter, accessFilter]);

    const accessCounts = useMemo(() => {
        const publicCount = templates.filter((t) => t.isPublic).length;
        return {
            ALL: templates.length,
            PUBLIC: publicCount,
            PRIVATE: templates.length - publicCount,
        };
    }, [templates]);

    // Two-click delete: first click sets confirmDeleteId, second click deletes
    const handleDeleteClick = (tpl: ExerciseTemplate) => {
        if (confirmDeleteId === tpl.id) {
            // Second click - actually delete
            void performDelete(tpl);
        } else {
            // First click - show confirmation
            setConfirmDeleteId(tpl.id);
            // Auto-reset after 3 seconds if user doesn't confirm
            setTimeout(() => {
                setConfirmDeleteId((prev) => (prev === tpl.id ? null : prev));
            }, 3000);
        }
    };

    const performDelete = async (tpl: ExerciseTemplate) => {
        setIsDeleting(tpl.id);
        setConfirmDeleteId(null);
        try {
            await deleteExerciseTemplate(tpl.id);
            onDelete(tpl.id);
            showToast({ variant: "success", description: "Exercício excluído." });
        } catch (err) {
            console.error(err);
            showToast({ variant: "error", description: "Erro ao excluir." });
        } finally {
            setIsDeleting(null);
        }
    };

    return (
        <div className="compact-stack">
            {/* Search and Filters */}
            <div className="space-y-2 lg:space-y-3">
                <div className="flex flex-wrap items-center gap-2 lg:gap-3">
                    <div className="relative flex-1 min-w-[200px] max-w-md">
                        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                        <Input
                            aria-label="Buscar exercício por nome, descrição ou dica"
                            value={query}
                            onChange={(e) => setQuery(e.target.value)}
                            placeholder="Buscar por nome, descrição ou dica..."
                            className={query ? "h-11 pl-10 pr-10" : "h-11 pl-10"}
                        />
                        {query && (
                            <button
                                type="button"
                                onClick={() => setQuery("")}
                                aria-label="Limpar busca de exercícios"
                                className="absolute right-1 top-1/2 inline-flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-lg text-muted-foreground transition hover:bg-surface-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                            >
                                <X aria-hidden="true" className="h-4 w-4" />
                            </button>
                        )}
                    </div>

                    <div role="group" aria-label="Filtrar exercícios por acesso" className="flex items-center gap-2 overflow-x-auto">
                        {(["ALL", "PUBLIC", "PRIVATE"] as const).map((option) => (
                            <button
                                key={option}
                                type="button"
                                onClick={() => setAccessFilter(option)}
                                aria-pressed={accessFilter === option}
                                className={`min-h-11 shrink-0 rounded-xl px-3 py-2 text-sm font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${accessFilter === option
                                    ? "bg-primary text-primary-foreground"
                                    : "bg-surface border border-border-subtle text-foreground hover:bg-surface-muted"
                                    }`}
                            >
                                {option === "ALL" ? "Todos os acessos" : option === "PUBLIC" ? "Públicos" : "Privados"}
                                <span className="ml-1 opacity-75">({accessCounts[option]})</span>
                            </button>
                        ))}
                    </div>

                </div>

                <div className="flex min-h-11 flex-wrap items-center justify-between gap-2">
                    <p role="status" aria-live="polite" className="text-sm text-muted-foreground">
                        {filtered.length} de {templates.length} {templates.length === 1 ? "exercício" : "exercícios"}
                        {hasActiveFilters ? " encontrados" : " na biblioteca"}
                    </p>
                    {hasActiveFilters && (
                        <button
                            type="button"
                            onClick={clearFilters}
                        className="inline-flex min-h-11 items-center gap-1.5 rounded-lg px-3 text-sm font-semibold text-primary transition hover:bg-primary/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                        >
                            <X aria-hidden="true" className="h-3.5 w-3.5" />
                            Limpar busca e filtros
                        </button>
                    )}
                </div>

                {/* Muscle Filters */}
                <div role="group" aria-label="Filtrar exercícios por grupo muscular" className="flex flex-wrap gap-2">
                    <button
                        type="button"
                        onClick={() => setMuscleFilter("ALL")}
                        aria-pressed={muscleFilter === "ALL"}
                        className={`min-h-11 rounded-lg px-3 py-1.5 text-sm font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${muscleFilter === "ALL"
                            ? "bg-primary text-primary-foreground"
                            : "bg-surface border border-border-subtle text-foreground hover:bg-surface-muted"
                            }`}
                    >
                        Todos os grupos
                    </button>
                    {MUSCLE_GROUPS.map((mg) => {
                        const meta = getMuscleMeta(mg);
                        const isActive = muscleFilter === mg;
                        return (
                            <button
                                key={mg}
                                type="button"
                                onClick={() => setMuscleFilter(mg)}
                                aria-pressed={isActive}
                            className={`min-h-11 rounded-lg px-3 py-1.5 text-sm font-medium transition inline-flex items-center gap-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${isActive
                                    ? `${meta.className} ring-1 ring-primary/40`
                                    : "bg-surface border border-border-subtle text-foreground hover:bg-surface-muted"
                                    }`}
                            >
                                <span>{meta.emoji}</span>
                                <span>{meta.label}</span>
                            </button>
                        );
                    })}
                </div>
            </div>

            {/* Exercise Grid */}
            {filtered.length === 0 ? (
                <div className="rounded-xl border border-dashed border-border-subtle bg-surface-muted/30 p-8 text-center">
                    <Dumbbell className="mx-auto h-10 w-10 text-muted-foreground/50" />
                    <p className="mt-3 font-medium text-foreground">
                        {templates.length === 0 ? "Sua biblioteca está vazia." : "Nenhum exercício corresponde aos filtros."}
                    </p>
                    <p className="mt-1 text-sm text-muted-foreground">
                        {templates.length === 0
                            ? "Cadastre o primeiro exercício para começar a montar seus treinos."
                            : "Limpe a busca ou escolha outros filtros para ver mais exercícios."}
                    </p>
                    {templates.length === 0 && (
                        <button
                            type="button"
                            onClick={onCreate}
                            className="mt-4 inline-flex min-h-11 items-center gap-2 rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground transition hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
                        >
                            <Plus aria-hidden="true" className="h-4 w-4" />
                            Criar primeiro exercício
                        </button>
                    )}
                </div>
            ) : (
                <>
                    {/* Mobile: swipeable cards */}
                    <div className="sm:hidden space-y-3 lg:space-y-4">
                        {filtered.map((tpl, index) => {
                            const meta = getMuscleMeta(tpl.primaryMuscle);
                            const secondary = normalizeSecondary(tpl.secondaryMuscles);
                            const canManage = isAdmin || !tpl.isPublic;

                            return (
                                <SwipeableListItem
                                    key={tpl.id}
                                    leftActions={canManage && isOnline ? [
                                        PRESET_ACTIONS.edit(() => onEdit(tpl)),
                                        PRESET_ACTIONS.delete(() => handleDeleteClick(tpl)),
                                    ] : []}
                                    className="rounded-xl"
                                    disabled={!isOnline}
                                >
                                    <motion.article
                                        initial={{ opacity: 0, y: 10 }}
                                        animate={{ opacity: 1, y: 0 }}
                                        transition={{ delay: index * 0.02 }}
                                        className="flex flex-col overflow-hidden rounded-xl border border-border-subtle bg-surface"
                                    >
                                        <div className="flex-1 space-y-2 p-3 lg:space-y-3 lg:p-4">
                                            {/* Header */}
                                            <div className="flex items-start justify-between gap-2">
                                                <div className="min-w-0 flex-1">
                                                    <h3 className="font-semibold text-foreground truncate">{tpl.name}</h3>
                                                    {tpl.description && (
                                                        <p className="text-xs text-muted-foreground line-clamp-2 mt-1">
                                                            {tpl.description}
                                                        </p>
                                                    )}
                                                </div>
                                                <span className={`shrink-0 rounded-lg px-2 py-1 text-xs font-medium ${meta.className}`}>
                                                    {meta.emoji} {meta.label}
                                                </span>
                                            </div>

                                            {/* Secondary Muscles */}
                                            {secondary.length > 0 && (
                                                <div className="flex flex-wrap gap-1">
                                                    {secondary.map((mg) => {
                                                        const secMeta = getMuscleMeta(mg);
                                                        return (
                                                            <span
                                                                key={mg}
                                                                className="rounded-md bg-surface-muted px-2 py-0.5 text-[10px] text-muted-foreground"
                                                            >
                                                                {secMeta.label}
                                                            </span>
                                                        );
                                                    })}
                                                </div>
                                            )}

                                            {/* Heatmap */}
                                            <ExerciseMuscleHeatmap
                                                primaryMuscle={tpl.primaryMuscle}
                                                secondaryMuscles={secondary}
                                            />

                                            {tpl.imageUrl && (
                                                <button
                                                    type="button"
                                                    onClick={() => setMediaModal({ title: tpl.name, mediaUrl: tpl.imageUrl!, mediaType: "image" })}
                                                    className="relative mx-auto block aspect-video w-full max-w-sm overflow-hidden rounded-lg border border-border-subtle bg-black/20"
                                                    aria-label={`Ver imagem de ${tpl.name}`}
                                                >
                                                    {/* eslint-disable-next-line @next/next/no-img-element */}
                                                    <img src={tpl.imageUrl} alt={tpl.name} loading="lazy" className="h-full w-full object-contain" />
                                                </button>
                                            )}

                                            {/* Footer */}
                                            <div className="flex items-center justify-between text-xs text-muted-foreground">
                                                {tpl.videoUrl ? (
                                                    <button
                                                        type="button"
                                                        onClick={() => setMediaModal({ title: tpl.name, mediaUrl: tpl.videoUrl!, mediaType: "video" })}
                                                        className="inline-flex items-center gap-1 text-emerald-500 hover:underline"
                                                    >
                                                        <Video className="h-3 w-3" />
                                                        Ver vídeo
                                                    </button>
                                                ) : (
                                                    <span className="text-muted-foreground/60">Sem vídeo</span>
                                                )}
                                                <span className={`inline-flex items-center gap-1 ${tpl.isPublic ? "text-emerald-500" : "text-amber-500"}`}>
                                                    {tpl.isPublic ? <Globe className="h-3 w-3" /> : <Lock className="h-3 w-3" />}
                                                    {tpl.isPublic ? "Público" : "Privado"}
                                                </span>
                                            </div>

                                            {/* Swipe hint */}
                                            {canManage && (
                                                <p className="text-[10px] text-muted-foreground/50 text-center">
                                                    ← Arraste para editar ou excluir
                                                </p>
                                            )}
                                        </div>
                                    </motion.article>
                                </SwipeableListItem>
                            );
                        })}
                    </div>

                    {/* Desktop: Grid layout */}
                    <div className="hidden sm:grid gap-3 sm:grid-cols-2 lg:gap-4 xl:grid-cols-3">
                        {filtered.map((tpl, index) => {
                            const meta = getMuscleMeta(tpl.primaryMuscle);
                            const secondary = normalizeSecondary(tpl.secondaryMuscles);
                            const canManage = isAdmin || !tpl.isPublic;

                            return (
                                <motion.article
                                    key={tpl.id}
                                    initial={{ opacity: 0, y: 10 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    transition={{ delay: index * 0.02 }}
                                    className="flex flex-col rounded-xl border border-border-subtle bg-surface overflow-hidden hover:shadow-md transition"
                                >
                                    <div className="flex-1 space-y-2 p-3 lg:space-y-3 lg:p-4">
                                        {/* Header */}
                                        <div className="flex items-start justify-between gap-2">
                                            <div className="min-w-0 flex-1">
                                                <h3 className="font-semibold text-foreground truncate">{tpl.name}</h3>
                                                {tpl.description && (
                                                    <p className="text-xs text-muted-foreground line-clamp-2 mt-1">
                                                        {tpl.description}
                                                    </p>
                                                )}
                                            </div>
                                            <span className={`shrink-0 rounded-lg px-2 py-1 text-xs font-medium ${meta.className}`}>
                                                {meta.emoji} {meta.label}
                                            </span>
                                        </div>

                                        {/* Secondary Muscles */}
                                        {secondary.length > 0 && (
                                            <div className="flex flex-wrap gap-1">
                                                {secondary.map((mg) => {
                                                    const secMeta = getMuscleMeta(mg);
                                                    return (
                                                        <span
                                                            key={mg}
                                                            className="rounded-md bg-surface-muted px-2 py-0.5 text-[10px] text-muted-foreground"
                                                        >
                                                            {secMeta.label}
                                                        </span>
                                                    );
                                                })}
                                            </div>
                                        )}

                                        {/* Heatmap */}
                                        <ExerciseMuscleHeatmap
                                            primaryMuscle={tpl.primaryMuscle}
                                            secondaryMuscles={secondary}
                                        />

                                        {tpl.imageUrl && (
                                            <button
                                                type="button"
                                                onClick={() => setMediaModal({ title: tpl.name, mediaUrl: tpl.imageUrl!, mediaType: "image" })}
                                                className="relative mx-auto block aspect-video w-full max-w-sm overflow-hidden rounded-lg border border-border-subtle bg-black/20"
                                                aria-label={`Ver imagem de ${tpl.name}`}
                                            >
                                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                                <img src={tpl.imageUrl} alt={tpl.name} loading="lazy" className="h-full w-full object-contain" />
                                            </button>
                                        )}

                                        {/* Tips */}
                                        {tpl.tips && (
                                            <p className="text-[11px] text-primary/80 line-clamp-2">{tpl.tips}</p>
                                        )}

                                        {/* Footer */}
                                        <div className="flex items-center justify-between text-xs text-muted-foreground">
                                            {tpl.videoUrl ? (
                                                <button
                                                    type="button"
                                                    onClick={() => setMediaModal({ title: tpl.name, mediaUrl: tpl.videoUrl!, mediaType: "video" })}
                                                    className="inline-flex items-center gap-1 text-emerald-500 hover:underline"
                                                >
                                                    <Video className="h-3 w-3" />
                                                    Ver vídeo
                                                </button>
                                            ) : (
                                                <span className="text-muted-foreground/60">Sem vídeo</span>
                                            )}
                                            <span className={`inline-flex items-center gap-1 ${tpl.isPublic ? "text-emerald-500" : "text-amber-500"}`}>
                                                {tpl.isPublic ? <Globe className="h-3 w-3" /> : <Lock className="h-3 w-3" />}
                                                {tpl.isPublic ? "Público" : "Privado"}
                                            </span>
                                        </div>
                                    </div>

                                    {/* Actions */}
                                    {canManage && (
                                        <div className="border-t border-border-subtle/60 px-4 py-3 flex items-center justify-end gap-2 bg-surface-muted/30">
                                            <button
                                                type="button"
                                                onClick={() => onEdit(tpl)}
                                                disabled={!isOnline}
                                                className="inline-flex items-center gap-1.5 rounded-lg border border-border-subtle bg-surface px-3 py-1.5 text-xs font-medium text,foreground hover:bg-surface-muted transition disabled:opacity-50 disabled:cursor-not-allowed"
                                            >
                                                <Edit2 className="h-3 w-3" />
                                                Editar
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => handleDeleteClick(tpl)}
                                                disabled={isDeleting === tpl.id || !isOnline}
                                                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition disabled:opacity-50 ${confirmDeleteId === tpl.id
                                                    ? "bg-red-500 text-white animate-pulse border-transparent"
                                                    : "border border-red-500/40 bg-red-500/10 text-red-500 hover:bg-red-500/20"
                                                    }`}
                                                title={confirmDeleteId === tpl.id ? "Clique novamente para confirmar" : "Excluir exercício"}
                                            >
                                                <Trash2 className="h-3 w-3" />
                                                {isDeleting === tpl.id ? "..." : confirmDeleteId === tpl.id ? "Confirmar?" : "Excluir"}
                                            </button>
                                        </div>
                                    )}
                                </motion.article>
                            );
                        })}
                    </div>
                </>
            )}
            <ExerciseVideoModal videoModal={mediaModal} onClose={() => setMediaModal(null)} />
        </div>
    );
}

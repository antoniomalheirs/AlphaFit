// src/features/exercises/components/ExerciseFormPanel.tsx
"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import Image from "next/image";
import { Save, Loader2, Video, Image as ImageIcon, LightbulbIcon, Globe, Lock, ChevronDown, Trash2 } from "lucide-react";
import {
    createExerciseTemplate,
    updateExerciseTemplate,
    type ExerciseTemplate,
} from "@/features/exercises/api";
import {
    MUSCLE_GROUPS,
    type MuscleGroup,
    getMuscleMeta,
} from "@/lib/muscleTypes";
import { useToast } from "@/components/ui/toast";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { useOnlineStatus } from "@/hooks/useOffline";
import { isUploadThingFileUrl, UploadDropzone } from "@/lib/uploadthing";

import {
    ExerciseTypeSelector,
    DropSetConfigForm,
    PyramidConfigForm,
    SupersetConfigForm
} from "@/features/tasks/components/exercise-types";
import type { SupersetConfig } from "@/features/tasks/components/exercise-types/SupersetConfigForm";
import {
    type ExerciseType,
    type DropSetConfig,
    type PyramidConfig,
    createDefaultDropSetConfig,
    createDefaultPyramidConfig,
} from "@/lib/exerciseTypes";

type Props = {
    isAdmin: boolean;
    editingTemplate?: ExerciseTemplate | null;
    onSaved: (template: ExerciseTemplate) => void;
    onCancel?: () => void;
};

type FormState = {
    name: string;
    description: string;
    videoUrl: string;
    imageUrl: string;
    tips: string;
    primaryMuscle: MuscleGroup;
    secondaryMuscles: MuscleGroup[];
    isPublic: boolean;
    exerciseType: string;
    exerciseTypeConfig?: Record<string, unknown> | null;
};

const initialState: FormState = {
    name: "",
    description: "",
    videoUrl: "",
    imageUrl: "",
    tips: "",
    primaryMuscle: "OUTRO",
    secondaryMuscles: [],
    isPublic: false,
    exerciseType: "NORMAL",
    exerciseTypeConfig: null,
};

export default function ExerciseFormPanel({ isAdmin, editingTemplate, onSaved, onCancel }: Props) {
    const { showToast } = useToast();
    const isOnline = useOnlineStatus();

    const [form, setForm] = useState<FormState>(() => {
        if (editingTemplate) {
            return {
                name: editingTemplate.name,
                description: editingTemplate.description ?? "",
                videoUrl: editingTemplate.videoUrl ?? "",
                imageUrl: editingTemplate.imageUrl ?? "",
                tips: editingTemplate.tips ?? "",
                primaryMuscle: editingTemplate.primaryMuscle,
                secondaryMuscles: Array.isArray(editingTemplate.secondaryMuscles)
                    ? editingTemplate.secondaryMuscles
                    : [],
                isPublic: editingTemplate.isPublic,
                exerciseType: editingTemplate.exerciseType || "NORMAL",
                exerciseTypeConfig: (editingTemplate.exerciseTypeConfig as Record<string, unknown>) || null,
            };
        }
        return initialState;
    });

    const [saving, setSaving] = useState(false);
    const [advancedOptionsOpen, setAdvancedOptionsOpen] = useState(() => Boolean(
        editingTemplate?.description || editingTemplate?.secondaryMuscles?.length ||
        editingTemplate?.videoUrl || editingTemplate?.imageUrl || editingTemplate?.tips
    ));

    const updateField = <K extends keyof FormState>(key: K, value: FormState[K]) => {
        setForm((prev) => ({ ...prev, [key]: value }));
    };

    const toggleSecondary = (mg: MuscleGroup) => {
        setForm((prev) => ({
            ...prev,
            secondaryMuscles: prev.secondaryMuscles.includes(mg)
                ? prev.secondaryMuscles.filter((m) => m !== mg)
                : [...prev.secondaryMuscles, mg],
        }));
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!form.name.trim()) {
            showToast({ variant: "error", description: "Nome é obrigatório." });
            return;
        }

        setSaving(true);
        try {
            const payload = {
                name: form.name.trim(),
                description: form.description.trim() || null,
                videoUrl: form.videoUrl.trim() || null,
                imageUrl: form.imageUrl.trim() || null,
                tips: form.tips.trim() || null,
                primaryMuscle: form.primaryMuscle,
                secondaryMuscles: form.secondaryMuscles,
                isPublic: form.isPublic,
                exerciseType: form.exerciseType,
                exerciseTypeConfig: form.exerciseTypeConfig,
            };

            let saved: ExerciseTemplate;
            if (editingTemplate) {
                saved = await updateExerciseTemplate(editingTemplate.id, payload);
                showToast({ variant: "success", description: "Exercício atualizado!" });
            } else {
                saved = await createExerciseTemplate(payload);
                showToast({ variant: "success", description: "Exercício criado!" });
            }

            onSaved(saved);
            setForm(initialState);
        } catch (err) {
            console.error(err);
            showToast({ variant: "error", description: "Erro ao salvar exercício." });
        } finally {
            setSaving(false);
        }
    };

    return (
        <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="max-w-2xl space-y-4 lg:space-y-6"
        >
            <div>
                <h3 className="text-base font-semibold text-foreground lg:text-lg">
                    Dados do exercício
                </h3>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4 lg:space-y-5">
                {/* Name */}
                <div className="space-y-2">
                    <label htmlFor="exercise-panel-name" className="text-sm font-medium text-foreground">Nome *</label>
                    <Input
                        id="exercise-panel-name"
                        value={form.name}
                        onChange={(e) => updateField("name", e.target.value)}
                        placeholder="Ex: Supino Reto com Barra"
                        required
                    />
                </div>

                {/* Primary Muscle */}
                <div className="space-y-2">
                    <div className="text-sm font-medium text-foreground">Músculo Principal *</div>
                    <div role="group" aria-label="Músculo principal. Selecione uma opção." className="flex flex-wrap gap-2">
                        {MUSCLE_GROUPS.map((mg) => {
                            const meta = getMuscleMeta(mg);
                            const isActive = form.primaryMuscle === mg;
                            return (
                                <button
                                    key={mg}
                                    type="button"
                                    onClick={() => updateField("primaryMuscle", mg)}
                                    aria-pressed={isActive}
                                    className={`inline-flex min-h-11 items-center gap-1.5 rounded-lg px-3 text-sm font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 ${isActive
                                        ? `${meta.className} ring-2 ring-primary`
                                        : "bg-surface border border-border-subtle text-foreground hover:bg-surface-muted"
                                        }`}
                                >
                                    {meta.emoji} {meta.label}
                                </button>
                            );
                        })}
                    </div>
                </div>

                <details
                    open={advancedOptionsOpen}
                    onToggle={(event) => setAdvancedOptionsOpen(event.currentTarget.open)}
                    className="group space-y-3 rounded-xl border border-border-subtle bg-surface-muted/30 p-3 lg:space-y-4 lg:p-4"
                >
                    <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 rounded-lg text-sm font-semibold text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 [&::-webkit-details-marker]:hidden">
                        <span className="flex flex-col">
                            <span>Detalhes opcionais</span>
                            <span className="text-xs font-normal text-muted-foreground">Descrição, músculos secundários, mídia e dicas</span>
                        </span>
                        <ChevronDown aria-hidden="true" className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180" />
                    </summary>

                {/* Description */}
                <div className="space-y-2">
                    <label htmlFor="exercise-panel-description" className="text-sm font-medium text-foreground">Descrição</label>
                    <textarea
                        id="exercise-panel-description"
                        value={form.description}
                        onChange={(e) => updateField("description", e.target.value)}
                        placeholder="Breve descrição do exercício..."
                        rows={3}
                        className="w-full rounded-xl border border-border-subtle bg-surface-muted/50 px-4 py-3 text-sm placeholder:text-muted-foreground focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                    />
                </div>

                {/* Secondary Muscles */}
                <div className="space-y-2">
                    <div id="exercise-panel-secondary-label" className="text-sm font-medium text-foreground">Músculos Secundários</div>
                    <p id="exercise-panel-secondary-help" className="text-xs text-muted-foreground">Selecione um ou mais.</p>
                    <div role="group" aria-labelledby="exercise-panel-secondary-label" aria-describedby="exercise-panel-secondary-help" className="flex flex-wrap gap-2">
                        {MUSCLE_GROUPS.filter((mg) => mg !== form.primaryMuscle).map((mg) => {
                            const meta = getMuscleMeta(mg);
                            const isActive = form.secondaryMuscles.includes(mg);
                            return (
                                <button
                                    key={mg}
                                    type="button"
                                    onClick={() => toggleSecondary(mg)}
                                    aria-pressed={isActive}
                                    className={`inline-flex min-h-11 items-center gap-1.5 rounded-lg px-3 text-sm font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 ${isActive
                                        ? `${meta.className} ring-1 ring-offset-1 ring-primary/60`
                                        : "bg-surface border border-border-subtle text-foreground hover:bg-surface-muted"
                                        }`}
                                >
                                    {meta.emoji} {meta.label}
                                </button>
                            );
                        })}
                    </div>
                </div>

                {/* Video upload or URL */}
                <div className="space-y-2">
                    <label htmlFor="exercise-panel-video" className="text-sm font-medium text-foreground flex items-center gap-2">
                        <Video className="h-4 w-4 text-muted-foreground" />
                        Vídeo do exercício
                    </label>
                    {isUploadThingFileUrl(form.videoUrl) ? (
                        <div className="space-y-2">
                            <video src={form.videoUrl} controls preload="metadata" playsInline className="max-h-64 w-full rounded-xl bg-black" />
                            <Button type="button" variant="outline" onClick={() => updateField("videoUrl", "")} className="min-h-11 gap-2">
                                <Trash2 aria-hidden="true" className="h-4 w-4" />
                                Remover vídeo
                            </Button>
                        </div>
                    ) : (
                        <UploadDropzone
                            endpoint="videoUploader"
                            onClientUploadComplete={(result) => {
                                const uploadedUrl = result?.[0]?.ufsUrl ?? result?.[0]?.url;
                                if (uploadedUrl) {
                                    updateField("videoUrl", uploadedUrl);
                                    showToast({ variant: "success", description: "Vídeo carregado. Salve o exercício para concluir." });
                                }
                            }}
                            onUploadError={(error: Error) => showToast({ variant: "error", description: `Falha no upload do vídeo: ${error.message}` })}
                            appearance={{
                                button: "bg-primary text-primary-foreground text-xs px-3 py-1",
                                label: "text-primary hover:text-primary/80 text-xs",
                                allowedContent: "text-muted-foreground text-[10px]",
                            }}
                            className="ut-label:text-xs ut-button:text-xs ut-allowed-content:text-[10px] min-h-32 border-border-subtle"
                        />
                    )}
                    <Input
                        id="exercise-panel-video"
                        value={form.videoUrl}
                        onChange={(e) => updateField("videoUrl", e.target.value)}
                        placeholder="https://youtube.com/watch?v=..."
                        aria-label="URL do vídeo do exercício"
                    />
                </div>

                {/* Image upload or URL */}
                <div className="space-y-2">
                    <label htmlFor="exercise-panel-image" className="text-sm font-medium text-foreground flex items-center gap-2">
                        <ImageIcon className="h-4 w-4 text-muted-foreground" />
                        Imagem do exercício
                    </label>
                    {isUploadThingFileUrl(form.imageUrl) ? (
                        <div className="space-y-2">
                            <div className="relative aspect-video w-full overflow-hidden rounded-xl bg-surface-muted">
                                <Image src={form.imageUrl} alt="Prévia da imagem do exercício" fill sizes="(max-width: 768px) 100vw, 640px" className="object-contain" />
                            </div>
                            <Button type="button" variant="outline" onClick={() => updateField("imageUrl", "")} className="min-h-11 gap-2">
                                <Trash2 aria-hidden="true" className="h-4 w-4" />
                                Remover imagem
                            </Button>
                        </div>
                    ) : (
                        <UploadDropzone
                            endpoint="imageUploader"
                            onClientUploadComplete={(result) => {
                                const uploadedUrl = result?.[0]?.ufsUrl ?? result?.[0]?.url;
                                if (uploadedUrl) {
                                    updateField("imageUrl", uploadedUrl);
                                    showToast({ variant: "success", description: "Imagem carregada. Salve o exercício para concluir." });
                                }
                            }}
                            onUploadError={(error: Error) => showToast({ variant: "error", description: `Falha no upload da imagem: ${error.message}` })}
                            appearance={{
                                button: "bg-primary text-primary-foreground text-xs px-3 py-1",
                                label: "text-primary hover:text-primary/80 text-xs",
                                allowedContent: "text-muted-foreground text-[10px]",
                            }}
                            className="ut-label:text-xs ut-button:text-xs ut-allowed-content:text-[10px] min-h-32 border-border-subtle"
                        />
                    )}
                    <Input
                        id="exercise-panel-image"
                        value={form.imageUrl}
                        onChange={(e) => updateField("imageUrl", e.target.value)}
                        placeholder="https://..."
                        aria-label="URL da imagem do exercício"
                    />
                </div>

                {/* Tips */}
                <div className="space-y-2">
                    <label htmlFor="exercise-panel-tips" className="text-sm font-medium text-foreground flex items-center gap-2">
                        <LightbulbIcon className="h-4 w-4 text-amber-500" />
                        Dicas de Execução
                    </label>
                    <textarea
                        id="exercise-panel-tips"
                        value={form.tips}
                        onChange={(e) => updateField("tips", e.target.value)}
                        placeholder="Mantenha a coluna neutra, desça controlando..."
                        rows={2}
                        className="w-full rounded-xl border border-border-subtle bg-surface-muted/50 px-4 py-3 text-sm placeholder:text-muted-foreground focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                    />
                </div>
                </details>

                {/* Tipo de Exercício e Configuração */}
                <div className="space-y-3 rounded-xl border border-border-subtle bg-surface-muted/30 p-3 lg:space-y-4 lg:p-4">
                    <h4 className="text-sm font-semibold text-foreground">Tipo de Execução</h4>
                    <p className="text-xs text-muted-foreground mb-3">
                        Selecione se este exercício tem um método especial de execução por padrão.
                    </p>

                    <div className="space-y-4">
                        <ExerciseTypeSelector
                            value={(form.exerciseType as ExerciseType) || "NORMAL"}
                            onChange={(type) => {
                                // SEMPRE criar um novo config do tipo correto ao mudar de tipo
                                // Isso evita que a config antiga (ex: PyramidConfig) seja passada para o novo formulário (ex: SupersetConfigForm)
                                let newConfig: Record<string, unknown> | null = null;
                                if (type === "DROP_SET") {
                                    newConfig = createDefaultDropSetConfig();
                                } else if (type === "PYRAMID") {
                                    newConfig = createDefaultPyramidConfig();
                                } else if (type === "SUPERSET") {
                                    newConfig = { pairedExerciseName: "", restBetweenSupersets: 60, sets: 3, repsMin: 10, repsMax: 12 };
                                }

                                setForm((prev) => ({
                                    ...prev,
                                    exerciseType: type,
                                    exerciseTypeConfig: newConfig,
                                }));
                            }}
                        />

                        {form.exerciseType === "DROP_SET" && (
                            <DropSetConfigForm
                                config={(form.exerciseTypeConfig as DropSetConfig | null) ?? null}
                                onChange={(config) => updateField("exerciseTypeConfig", config)}
                            />
                        )}

                        {form.exerciseType === "PYRAMID" && (
                            <PyramidConfigForm
                                config={(form.exerciseTypeConfig as PyramidConfig | null) ?? null}
                                onChange={(config) => updateField("exerciseTypeConfig", config)}
                            />
                        )}

                        {form.exerciseType === "SUPERSET" && (
                            <SupersetConfigForm
                                config={(form.exerciseTypeConfig as SupersetConfig | null) ?? null}
                                onChange={(config) => updateField("exerciseTypeConfig", config)}
                                exerciseAName={form.name}
                            // Poderíamos passar templates aqui, mas precisaria vir de Props.
                            // Para simplicidade no Library, o usuário pode digitar o nome do Ex B.
                            />
                        )}
                    </div>
                </div>

                {/* Visibility */}
                <div className="space-y-2">
                    <div className="text-sm font-medium text-foreground">Visibilidade</div>
                    <div role="group" aria-label="Visibilidade do exercício" className="flex flex-wrap items-center gap-3">
                        <button
                            type="button"
                            onClick={() => updateField("isPublic", false)}
                            aria-pressed={!form.isPublic}
                            className={`inline-flex min-h-11 items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 ${!form.isPublic
                                ? "bg-amber-500/10 text-amber-500 ring-1 ring-amber-500/40"
                                : "bg-surface border border-border-subtle text-foreground hover:bg-surface-muted"
                                }`}
                        >
                            <Lock className="h-4 w-4" />
                            Privado
                        </button>
                        {isAdmin && (
                            <button
                                type="button"
                                onClick={() => updateField("isPublic", true)}
                                aria-pressed={form.isPublic}
                                className={`inline-flex min-h-11 items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 ${form.isPublic
                                    ? "bg-emerald-500/10 text-emerald-500 ring-1 ring-emerald-500/40"
                                    : "bg-surface border border-border-subtle text-foreground hover:bg-surface-muted"
                                    }`}
                            >
                                <Globe className="h-4 w-4" />
                                Público
                            </button>
                        )}
                    </div>
                    <p className="text-xs text-muted-foreground">
                        {form.isPublic
                            ? "Visível para todos os usuários da plataforma."
                            : "Visível apenas para você."}
                    </p>
                </div>

                {/* Actions */}
                <div className="flex flex-col-reverse gap-2 border-t border-border-subtle pt-3 sm:flex-row sm:items-center lg:gap-3 lg:pt-4">
                    <Button type="submit" disabled={saving || !isOnline} className="min-h-11 w-full sm:w-auto">
                        {saving ? (
                            <>
                                <Loader2 className="h-4 w-4 animate-spin mr-2" />
                                Salvando...
                            </>
                        ) : (
                            <>
                                <Save className="h-4 w-4 mr-2" />
                                {editingTemplate ? "Salvar Alterações" : "Criar Exercício"}
                            </>
                        )}
                    </Button>
                    {onCancel && (
                        <Button
                            type="button"
                            variant="outline"
                            onClick={onCancel}
                            className="min-h-11 w-full sm:w-auto"
                        >
                            Cancelar
                        </Button>
                    )}
                </div>
            </form >
        </motion.div >
    );
}

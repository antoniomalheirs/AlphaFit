// src/features/exercises/components/ExerciseFormModal.tsx
"use client";

import { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import Image from "next/image";
import { UploadDropzone } from "@/lib/uploadthing";
import { isUploadThingFileUrl } from "@/lib/uploadthingUrls";
import {
  MUSCLE_GROUPS,
  MUSCLE_LABELS,
  MUSCLE_EMOJI,
  MUSCLE_CHIP_CLASSES,
  type MuscleGroup,
} from "@/lib/muscleTypes";
import { Textarea } from "@/components/ui/textarea"; // <-- NOVO IMPORT

export type ExerciseFormState = {
  id?: number;
  name: string;
  description: string;
  videoUrl: string;
  imageUrl: string;
  tips: string;
  primaryMuscle: MuscleGroup;
  secondaryMuscles: MuscleGroup[];
  isPublic: boolean;
};

type Props = {
  form: ExerciseFormState;
  isAdmin: boolean;
  isSaving: boolean;
  isOnline?: boolean;
  onClose: () => void;
  onSubmit: (e: React.FormEvent) => void;
  onUpdateForm: <K extends keyof ExerciseFormState>(key: K, value: ExerciseFormState[K]) => void;
  onToggleSecondary: (mg: MuscleGroup) => void;
};

// Classe unificada para inputs dentro do modal (visual mais clean)
const MODAL_INPUT_CLASS = "w-full rounded-xl border border-border-subtle bg-surface-muted/60 px-3 py-2 text-sm text-foreground outline-none ring-0 transition focus:border-primary/80 focus:ring-2 focus:ring-primary/70";

export default function ExerciseFormModal({
  form,
  isAdmin,
  isSaving,
  isOnline = true,
  onClose,
  onSubmit,
  onUpdateForm,
  onToggleSecondary,
}: Props) {
  const [imageTab, setImageTab] = useState<"upload" | "link">(() =>
    isUploadThingFileUrl(form.imageUrl) || !form.imageUrl ? "upload" : "link"
  );
  const [videoTab, setVideoTab] = useState<"upload" | "link">(() =>
    isUploadThingFileUrl(form.videoUrl) || !form.videoUrl ? "upload" : "link"
  );
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const isSavingRef = useRef(isSaving);
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    isSavingRef.current = isSaving;
    onCloseRef.current = onClose;
  }, [isSaving, onClose]);

  useEffect(() => {
    const previouslyFocused = document.activeElement instanceof HTMLElement
      ? document.activeElement
      : null;
    closeButtonRef.current?.focus();

    function handleDialogKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        if (!isSavingRef.current) onCloseRef.current();
        return;
      }

      if (event.key !== "Tab" || !dialogRef.current) return;
      const focusable = Array.from(
        dialogRef.current.querySelectorAll<HTMLElement>(
          'a[href], button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])'
        )
      ).filter((element) => element.getAttribute("aria-hidden") !== "true");
      if (focusable.length === 0) {
        event.preventDefault();
        dialogRef.current.focus();
        return;
      }

      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && (document.activeElement === first || !dialogRef.current.contains(document.activeElement))) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && (document.activeElement === last || !dialogRef.current.contains(document.activeElement))) {
        event.preventDefault();
        first.focus();
      }
    }

    document.addEventListener("keydown", handleDialogKeyDown);
    return () => {
      document.removeEventListener("keydown", handleDialogKeyDown);
      previouslyFocused?.focus();
    };
  }, []);

  return (
    <motion.div
      className="fixed inset-0 z-[110] flex items-center justify-center bg-black/60 px-3 py-4 sm:px-4 sm:py-8"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.18 }}
      onClick={() => {
        if (!isSaving) onClose();
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="exercise-form-title"
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
        // Sombra elegante para o modal
        className="w-full max-w-2xl rounded-3xl border border-border-subtle bg-surface shadow-[0_22px_55px_rgba(15,23,42,0.9)] flex flex-col max-h-full"
      >
        {/* Cabeçalho */}
        <div className="flex items-center justify-between border-b border-border-subtle px-4 py-3 sm:px-6">
          <h3 id="exercise-form-title" className="text-sm font-semibold text-foreground">
            {form.id ? "Editar exercício" : "Novo exercício"}
          </h3>
          <button
            ref={closeButtonRef}
            type="button"
            onClick={onClose}
            disabled={isSaving}
            className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg px-3 text-xs text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-60"
          >
            Fechar
          </button>
        </div>

        {/* Conteúdo rolável */}
        <form
          onSubmit={onSubmit}
          className="flex min-h-0 flex-1 flex-col overflow-hidden"
        >
          <div className="flex-1 space-y-4 overflow-y-auto px-4 pt-4 pb-3 sm:px-6 sm:pt-5 sm:pb-4">

            {/* Nome e Descrição */}
            <div className="grid gap-3 md:grid-cols-2">
              <div className="md:col-span-2">
                <label htmlFor="exercise-name" className="mb-1 block text-xs font-medium text-muted-foreground">
                  Nome do exercício
                </label>
                <input
                  required
                  id="exercise-name"
                  value={form.name}
                  onChange={(e) => onUpdateForm("name", e.target.value)}
                  className={MODAL_INPUT_CLASS} // <-- CLASSE UNIFICADA
                />
              </div>

              <div className="md:col-span-2">
                <label htmlFor="exercise-description" className="mb-1 block text-xs font-medium text-muted-foreground">
                  Descrição
                </label>
                <Textarea // <-- USANDO COMPONENTE UNIFICADO
                  rows={2}
                  id="exercise-description"
                  value={form.description}
                  onChange={(e) => onUpdateForm("description", e.target.value)}
                />
              </div>
            </div>

            {/* GRID DE MÍDIA (IMAGEM + VÍDEO LADO A LADO) */}
            <div className="grid gap-3 md:grid-cols-2">
              {/* IMAGEM */}
              <div className="flex flex-col rounded-xl border border-border-subtle bg-background/50 p-3">
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-xs font-medium text-muted-foreground">Imagem</span>
                  <div className="flex rounded-md border border-border-subtle bg-surface-muted/50 p-0.5">
                    <button
                      type="button"
                      onClick={() => setImageTab("upload")}
                      aria-pressed={imageTab === "upload"}
                      className={`inline-flex min-h-11 min-w-11 items-center justify-center rounded px-2 text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${imageTab === "upload" ? "bg-surface shadow-sm text-foreground" : "text-muted-foreground hover:text-foreground"}`}
                    >
                      Upload
                    </button>
                    <button
                      type="button"
                      onClick={() => setImageTab("link")}
                      aria-pressed={imageTab === "link"}
                      className={`inline-flex min-h-11 min-w-11 items-center justify-center rounded px-2 text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${imageTab === "link" ? "bg-surface shadow-sm text-foreground" : "text-muted-foreground hover:text-foreground"}`}
                    >
                      Link
                    </button>
                  </div>
                </div>

                <div className="flex-1">
                  {imageTab === "upload" ? (
                    isUploadThingFileUrl(form.imageUrl) ? (
                      <div className="space-y-2">
                        <div className="relative aspect-video w-full overflow-hidden rounded-lg bg-black/80 flex items-center justify-center group">
                          <Image src={form.imageUrl} alt="Preview" width={400} height={225} loading="lazy" className="h-full w-full object-contain" />
                          <button type="button" onClick={() => onUpdateForm("imageUrl", "")} className="absolute inset-0 flex min-h-11 items-center justify-center bg-black/60 text-xs text-white opacity-0 transition group-hover:opacity-100 group-focus-within:opacity-100 focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-white">Remover imagem</button>
                        </div>
                      </div>
                    ) : (
                      <UploadDropzone
                        endpoint="imageUploader"
                        onClientUploadComplete={(res) => {
                          if (res?.[0]) onUpdateForm("imageUrl", res[0].ufsUrl ?? res[0].url);
                        }}
                        onUploadError={(error: Error) => alert(`Erro: ${error.message}`)}
                        appearance={{
                          button: "bg-primary text-primary-foreground text-xs px-2 py-1",
                          label: "text-primary hover:text-primary/80",
                          allowedContent: "text-muted-foreground text-[9px]"
                        }}
                        className="ut-label:text-xs ut-button:text-xs ut-allowed-content:text-[10px] border-border-subtle h-32"
                      />
                    )
                  ) : (
                    <input
                      type="url"
                      aria-label="URL da imagem do exercício"
                      value={form.imageUrl}
                      onChange={(e) => onUpdateForm("imageUrl", e.target.value)}
                      placeholder="https://..."
                      className={MODAL_INPUT_CLASS} // <-- CLASSE UNIFICADA
                    />
                  )}
                </div>
              </div>

              {/* VÍDEO */}
              <div className="flex flex-col rounded-xl border border-border-subtle bg-background/50 p-3">
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-xs font-medium text-muted-foreground">Vídeo</span>
                  <div className="flex rounded-md border border-border-subtle bg-surface-muted/50 p-0.5">
                    <button
                      type="button"
                      onClick={() => setVideoTab("upload")}
                      aria-pressed={videoTab === "upload"}
                      className={`inline-flex min-h-11 min-w-11 items-center justify-center rounded px-2 text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${videoTab === "upload" ? "bg-surface shadow-sm text-foreground" : "text-muted-foreground hover:text-foreground"}`}
                    >
                      Upload
                    </button>
                    <button
                      type="button"
                      onClick={() => setVideoTab("link")}
                      aria-pressed={videoTab === "link"}
                      className={`inline-flex min-h-11 min-w-11 items-center justify-center rounded px-2 text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${videoTab === "link" ? "bg-surface shadow-sm text-foreground" : "text-muted-foreground hover:text-foreground"}`}
                    >
                      Link
                    </button>
                  </div>
                </div>

                <div className="flex-1">
                  {videoTab === "upload" ? (
                    isUploadThingFileUrl(form.videoUrl) ? (
                      <div className="space-y-2">
                        <div className="relative aspect-video w-full overflow-hidden rounded-lg bg-black">
                          <video src={form.videoUrl} controls className="h-full w-full" />
                          <button type="button" onClick={() => onUpdateForm("videoUrl", "")} className="absolute right-2 top-2 inline-flex min-h-11 items-center rounded-lg bg-red-500 px-3 text-xs text-white shadow hover:bg-red-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white">Remover vídeo</button>
                        </div>
                      </div>
                    ) : (
                      <UploadDropzone
                        endpoint="videoUploader"
                        onClientUploadComplete={(res) => {
                          if (res?.[0]) onUpdateForm("videoUrl", res[0].ufsUrl ?? res[0].url);
                        }}
                        onUploadError={(error: Error) => alert(`Erro: ${error.message}`)}
                        appearance={{
                          button: "bg-primary text-primary-foreground text-xs px-2 py-1",
                          label: "text-primary hover:text-primary/80",
                          allowedContent: "text-muted-foreground text-[9px]"
                        }}
                        className="ut-label:text-xs ut-button:text-xs ut-allowed-content:text-[10px] border-border-subtle h-32"
                      />
                    )
                  ) : (
                    <input
                      type="url"
                      aria-label="URL do vídeo do exercício"
                      value={form.videoUrl}
                      onChange={(e) => onUpdateForm("videoUrl", e.target.value)}
                      placeholder="https://..."
                      className={MODAL_INPUT_CLASS} // <-- CLASSE UNIFICADA
                    />
                  )}
                </div>
              </div>
            </div>

            {/* Músculos e Dicas */}
            <div className="grid gap-3 md:grid-cols-2">
              <div>
                <label htmlFor="exercise-primary-muscle" className="mb-1 block text-xs font-medium text-muted-foreground">Músculo Principal</label>
                <select
                  id="exercise-primary-muscle"
                  value={form.primaryMuscle}
                  onChange={(e) =>
                    onUpdateForm(
                      "primaryMuscle",
                      e.target.value as MuscleGroup
                    )
                  }
                  className={`${MODAL_INPUT_CLASS} h-10`} // <-- CLASSE UNIFICADA
                >
                  {MUSCLE_GROUPS.map((mg) => (
                    <option key={mg} value={mg}>
                      {MUSCLE_EMOJI[mg]} {MUSCLE_LABELS[mg]}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <div id="exercise-secondary-muscles-label" className="mb-1 text-xs font-medium text-muted-foreground">Músculos Secundários</div>
                <div role="group" aria-labelledby="exercise-secondary-muscles-label" className="flex flex-wrap gap-1.5">
                  {MUSCLE_GROUPS.map((mg) => {
                    const active = form.secondaryMuscles.includes(mg);
                    const meta = {
                      label: MUSCLE_LABELS[mg],
                      emoji: MUSCLE_EMOJI[mg],
                      className: MUSCLE_CHIP_CLASSES[mg],
                    };
                    return (
                      <button
                        key={mg}
                        type="button"
                        onClick={() => onToggleSecondary(mg)}
                        aria-pressed={active}
                        className={`badge inline-flex min-h-11 items-center gap-1.5 px-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${active
                          ? meta.className
                          : "bg-surface cursor-pointer border border-border-subtle text-muted-foreground hover:border-border-subtle"
                          }`}
                      >
                        <span>{meta.emoji}</span>
                        <span>{meta.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="md:col-span-2">
              <label htmlFor="exercise-tips" className="mb-1 block text-xs font-medium text-muted-foreground">
                Dicas de execução (opcional)
              </label>
              <Textarea // <-- USANDO COMPONENTE UNIFICADO
                rows={2}
                id="exercise-tips"
                value={form.tips}
                onChange={(e) => onUpdateForm("tips", e.target.value)}
              />
            </div>

            {isAdmin && (
              <div className="md:col-span-2">
                <label className="flex items-center gap-2 text-xs text-muted-foreground">
                  <input
                    type="checkbox"
                    id="exercise-public"
                    checked={form.isPublic}
                    onChange={(e) =>
                      onUpdateForm("isPublic", e.target.checked)
                    }
                    className="h-5 w-5 rounded border-border-subtle accent-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                  />
                  <span>Deixar este exercício público</span>
                </label>
              </div>
            )}
          </div>

          {/* Rodapé */}
          <div className="border-t border-border-subtle px-4 py-3 sm:px-6 sm:py-4">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-[11px] text-muted-foreground">
                Você pode reutilizar este exercício em vários treinos diferentes.
              </p>
              <div className="flex items-center gap-2 sm:ml-auto">
                <button
                  type="button"
                  onClick={onClose}
                  disabled={isSaving}
                  className="inline-flex min-h-11 items-center justify-center rounded-full border border-border-subtle bg-surface px-4 py-2 text-xs font-semibold text-muted-foreground shadow-sm transition hover:bg-surface-muted/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 disabled:opacity-60"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isSaving || !form.name.trim() || !isOnline}
                  className="inline-flex min-h-11 items-center justify-center rounded-full bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground shadow-sm transition hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {!isOnline
                    ? "Offline"
                    : isSaving
                      ? "Salvando..."
                      : form.id
                        ? "Salvar alterações"
                        : "Criar exercício"}
                </button>
              </div>
            </div>
          </div>
        </form>
      </div>
    </motion.div>
  );
}

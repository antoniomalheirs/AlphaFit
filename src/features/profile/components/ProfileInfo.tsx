// src/features/profile/components/ProfileInfo.tsx
"use client";

import { FormEvent, useState, useTransition } from "react";
import { motion } from "framer-motion";
import Image from "next/image";
import { User, Save, Check, AlertCircle, Upload, Link as LinkIcon, Trash2 } from "lucide-react";
import { isUploadThingFileUrl, UploadDropzone } from "@/lib/uploadthing";
import { updateMe } from "@/features/auth/api";
import { useMe } from "@/features/auth/useMe";
import { useOnlineStatus } from "@/hooks/useOffline";

type Props = {
    initialName: string;
    initialImage?: string;
    onImageChange?: (image: string) => void;
};

export default function ProfileInfo({
    initialName,
    initialImage = "",
    onImageChange,
}: Props) {
    const { refresh } = useMe();
    const isOnline = useOnlineStatus();
    const [name, setName] = useState(initialName);
    const [image, setImage] = useState(initialImage);
    const [imageTab, setImageTab] = useState<"upload" | "link">(
        initialImage && !isUploadThingFileUrl(initialImage) ? "link" : "upload"
    );
    const [saving, startSaving] = useTransition();
    const [msg, setMsg] = useState<string | null>(null);
    const [err, setErr] = useState<string | null>(null);

    function onSaveProfile(event: FormEvent) {
        event.preventDefault();
        setMsg(null);
        setErr(null);

        startSaving(async () => {
            try {
                const imageToSave = image.trim() ? image.trim() : null;
                await updateMe({ name, image: imageToSave });
                await refresh(); // Atualiza o cache do SWR para refletir a foto em todas as telas
                setMsg("Perfil atualizado com sucesso.");
                onImageChange?.(image);
            } catch {
                setErr("Não foi possível atualizar o perfil.");
            }
        });
    }

    return (
        <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="space-y-4 lg:space-y-6"
        >
            <form onSubmit={onSaveProfile} className="rounded-2xl border border-border-subtle bg-surface shadow-sm">
                {/* Header */}
                <header className="flex items-start justify-between gap-3 border-b border-border-subtle/60 px-4 py-3 lg:gap-4 lg:px-5 lg:py-4">
                    <div className="flex items-center gap-3">
                        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10">
                            <User className="h-5 w-5 text-primary" />
                        </div>
                        <div>
                            <p className="text-sm font-semibold text-foreground">Informações básicas</p>
                            <p className="text-xs text-muted-foreground">Dados usados para personalizar sua experiência</p>
                        </div>
                    </div>
                </header>

                {/* Form content */}
                <div className="space-y-4 p-4 lg:space-y-5 lg:p-5">
                    {/* Name */}
                    <div className="space-y-2">
                        <label className="text-xs font-medium text-foreground" htmlFor="profile-name">
                            Nome completo
                        </label>
                        <input
                            id="profile-name"
                            name="name"
                            type="text"
                            autoComplete="name"
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                            className="w-full rounded-xl border border-border-subtle bg-surface-muted/30 px-4 py-2.5 text-sm text-foreground placeholder:text-muted-foreground/60 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                            placeholder="Como você será identificado"
                        />
                    </div>

                    {/* Image */}
                    <div className="space-y-2">
                        <div className="flex items-center justify-between">
                            <span className="text-xs font-medium text-foreground">Foto de perfil</span>
                            <div role="group" aria-label="Como adicionar a foto de perfil" className="flex rounded-lg border border-border-subtle bg-surface p-0.5">
                                <button
                                    type="button"
                                    onClick={() => setImageTab("upload")}
                                    aria-pressed={imageTab === "upload"}
                                    className={`flex min-h-11 items-center gap-1 rounded-md px-3 py-1 text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${imageTab === "upload"
                                        ? "bg-primary text-primary-foreground shadow-sm"
                                        : "text-muted-foreground hover:text-foreground"
                                        }`}
                                >
                                    <Upload className="h-3 w-3" />
                                    Upload
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setImageTab("link")}
                                    aria-pressed={imageTab === "link"}
                                    className={`flex min-h-11 items-center gap-1 rounded-md px-3 py-1 text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${imageTab === "link"
                                        ? "bg-primary text-primary-foreground shadow-sm"
                                        : "text-muted-foreground hover:text-foreground"
                                        }`}
                                >
                                    <LinkIcon className="h-3 w-3" />
                                    Link
                                </button>
                            </div>
                        </div>

                        {imageTab === "upload" ? (
                            <div className="rounded-xl border border-border-subtle bg-surface-muted/20 p-3">
                                {isUploadThingFileUrl(image) ? (
                                    <div className="flex items-center gap-4">
                                        <Image src={image} alt="Avatar" width={56} height={56} loading="lazy" className="h-14 w-14 rounded-full object-cover border-2 border-primary/40" />
                                        <button
                                            type="button"
                                            onClick={() => setImage("")}
                                            className="inline-flex min-h-11 items-center gap-1.5 rounded-md px-2 text-sm text-danger hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-danger"
                                        >
                                            <Trash2 className="h-3.5 w-3.5" />
                                            Remover foto
                                        </button>
                                    </div>
                                ) : (
                                    <UploadDropzone
                                        endpoint="imageUploader"
                                        onClientUploadComplete={(res) => {
                                            if (res?.[0]) {
                                                setImage(res[0].ufsUrl);
                                                setMsg("Imagem carregada! Clique em Salvar.");
                                            }
                                        }}
                                        onUploadError={(error: Error) => {
                                            setErr(`Erro no upload: ${error.message}`);
                                        }}
                                        appearance={{
                                            button: "bg-primary text-primary-foreground text-xs px-4 py-1",
                                            container: "w-full border-dashed border-2 border-border-subtle bg-surface-muted/20 rounded-lg p-4 h-28",
                                            label: "text-primary hover:text-primary/80 text-xs",
                                            allowedContent: "text-muted-foreground text-[10px]"
                                        }}
                                    />
                                )}
                            </div>
                        ) : (
                            <>
                                <label htmlFor="profile-image-url" className="text-xs font-medium text-foreground">Endereço da imagem</label>
                                <input
                                    id="profile-image-url"
                                    name="image"
                                    type="url"
                                    inputMode="url"
                                    value={image}
                                    onChange={(e) => setImage(e.target.value)}
                                    className="w-full rounded-xl border border-border-subtle bg-surface-muted/30 px-4 py-2.5 text-sm text-foreground placeholder:text-muted-foreground/60 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                                    placeholder="https://..."
                                />
                                <p className="text-[10px] text-muted-foreground">Use um link de imagem quadrada</p>
                            </>
                        )}
                    </div>

                    {/* Messages & Submit */}
                    <div className="flex flex-col justify-between gap-3 border-t border-border-subtle/60 pt-4 sm:flex-row sm:items-center">
                        <div className="flex flex-col gap-1 text-sm">
                            {msg && (
                                <span role="status" className="flex items-center gap-1.5 text-emerald-600">
                                    <Check className="h-3.5 w-3.5" />
                                    {msg}
                                </span>
                            )}
                            {err && (
                                <span role="alert" className="flex items-center gap-1.5 text-danger">
                                    <AlertCircle className="h-3.5 w-3.5" />
                                    {err}
                                </span>
                            )}
                        </div>
                        <button
                            type="submit"
                            disabled={saving || !isOnline}
                            className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground shadow-sm transition hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
                        >
                            <Save className="h-4 w-4" />
                            {!isOnline ? "Offline" : saving ? "Salvando..." : "Salvar alterações"}
                        </button>
                    </div>
                </div>
            </form>
        </motion.div>
    );
}

// src/features/profile/components/ProfileHero.tsx
"use client";

import { motion } from "framer-motion";
import Image from "next/image";
import { Camera, User } from "lucide-react";

type Props = {
    name: string;
    email: string;
    image?: string | null;
    role: string;
    onEditPhoto?: () => void;
};

export default function ProfileHero({
    name,
    email,
    image,
    role,
    onEditPhoto,
}: Props) {
    const roleLabels: Record<string, string> = {
        PROVIDER: "Treinador",
        CLIENT: "Aluno",
        ADMIN: "Admin",
    };

    const roleLabel = roleLabels[role] ?? role;

    return (
        <motion.section
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="rounded-xl border border-primary/20 bg-gradient-to-br from-primary/10 via-surface to-surface p-4 lg:rounded-2xl lg:p-8"
        >
            <div className="flex flex-col items-center gap-4 lg:flex-row lg:items-start lg:gap-6">
                {/* Avatar */}
                <div className="relative shrink-0">
                    <div className="h-20 w-20 overflow-hidden rounded-xl border-4 border-primary/20 bg-surface-muted lg:h-28 lg:w-28 lg:rounded-2xl">
                        {image ? (
                            <Image
                                src={image}
                                alt={name}
                                width={112}
                                height={112}
                                loading="lazy"
                                className="h-full w-full object-cover"
                            />
                        ) : (
                            <div className="h-full w-full flex items-center justify-center bg-primary/10">
                                <User className="h-8 w-8 text-primary/60 lg:h-12 lg:w-12" />
                            </div>
                        )}
                    </div>
                    {onEditPhoto && (
                        <button
                            onClick={onEditPhoto}
                            aria-label="Alterar foto do perfil"
                            className="absolute -bottom-2 -right-2 inline-flex h-11 w-11 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lg transition active:scale-95"
                        >
                            <Camera className="h-4 w-4" />
                        </button>
                    )}
                </div>

                {/* Info */}
                <div className="flex-1 space-y-2 text-center lg:text-left lg:space-y-3">
                    <div className="space-y-0.5 sm:space-y-1">
                        <h1 className="text-xl font-bold text-foreground lg:text-3xl">
                            {name || "Seu Perfil"}
                        </h1>
                        <div className="flex items-center justify-center gap-1.5 text-muted-foreground lg:justify-start lg:gap-2">
                            <span className="max-w-[200px] truncate text-xs lg:max-w-none lg:text-sm">{email}</span>
                        </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-center gap-1.5 lg:justify-start lg:gap-2">
                        <span className="inline-flex items-center gap-1 sm:gap-1.5 rounded-full bg-primary/10 px-2.5 py-0.5 sm:px-3 sm:py-1 text-[10px] sm:text-xs font-semibold text-primary">
                            {roleLabel}
                        </span>
                    </div>
                </div>
            </div>
        </motion.section>
    );
}

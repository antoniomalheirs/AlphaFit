// src/components/ui/ClientAvatar.tsx
"use client";

import Image from "next/image";
import { cn } from "@/lib/utils";

type ClientAvatarProps = {
    name: string;
    avatarUrl?: string | null;
    /** Size in Tailwind units, e.g., "10" for h-10 w-10 */
    size?: "8" | "10" | "12" | "14" | "16";
    className?: string;
};

const sizeClasses = {
    "8": "h-8 w-8 text-xs",
    "10": "h-10 w-10 text-sm",
    "12": "h-12 w-12 text-lg",
    "14": "h-14 w-14 text-xl",
    "16": "h-16 w-16 text-2xl",
};

/**
 * Avatar component that shows client's profile photo if available,
 * otherwise shows their initials with a gradient background.
 */
export function ClientAvatar({ name, avatarUrl, size = "10", className }: ClientAvatarProps) {
    const initials = name?.charAt(0)?.toUpperCase() || "?";
    const sizeClass = sizeClasses[size] || sizeClasses["10"];

    if (avatarUrl) {
        return (
            <div
                className={cn(
                    "relative overflow-hidden rounded-full ring-2 ring-primary/20",
                    sizeClass,
                    className
                )}
            >
                <Image
                    src={avatarUrl}
                    alt={name}
                    fill
                    className="object-cover"
                    sizes="(max-width: 768px) 48px, 64px"
                />
            </div>
        );
    }

    return (
        <div
            className={cn(
                "flex items-center justify-center rounded-full bg-gradient-to-br from-primary/20 to-primary/10 ring-2 ring-primary/20",
                sizeClass,
                className
            )}
        >
            <span className="font-bold text-primary">{initials}</span>
        </div>
    );
}

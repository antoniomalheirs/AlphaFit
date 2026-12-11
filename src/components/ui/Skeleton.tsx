// src/components/ui/Skeleton.tsx
"use client";

import { cn } from "@/lib/utils";

type SkeletonProps = {
    className?: string;
    /** Animation variant */
    variant?: "shimmer" | "pulse";
};

/**
 * Base skeleton component with animated shimmer or pulse effect.
 */
export function Skeleton({ className, variant = "shimmer" }: SkeletonProps) {
    return (
        <div
            className={cn(
                "relative overflow-hidden rounded-lg bg-surface-muted",
                variant === "pulse" && "animate-pulse",
                className
            )}
        >
            {variant === "shimmer" && (
                <div
                    className="absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/20 to-transparent"
                    style={{ animation: "skeleton-shimmer 1.5s infinite" }}
                />
            )}
        </div>
    );
}

/**
 * Card skeleton for list items
 */
export function SkeletonCard({ className }: { className?: string }) {
    return (
        <div className={cn("rounded-2xl border border-border-subtle bg-surface p-4 space-y-3", className)}>
            <div className="flex items-center gap-3">
                <Skeleton className="h-10 w-10 rounded-full" />
                <div className="flex-1 space-y-2">
                    <Skeleton className="h-4 w-3/4" />
                    <Skeleton className="h-3 w-1/2" />
                </div>
            </div>
            <Skeleton className="h-20 w-full rounded-xl" />
            <div className="flex gap-2">
                <Skeleton className="h-8 w-20 rounded-lg" />
                <Skeleton className="h-8 w-20 rounded-lg" />
            </div>
        </div>
    );
}

/**
 * Stats card skeleton
 */
export function SkeletonStats({ className }: { className?: string }) {
    return (
        <div className={cn("rounded-2xl border border-border-subtle bg-surface p-5", className)}>
            <div className="flex items-center gap-3 mb-3">
                <Skeleton className="h-10 w-10 rounded-xl" />
                <Skeleton className="h-3 w-20" />
            </div>
            <Skeleton className="h-8 w-16 mb-1" />
            <Skeleton className="h-3 w-24" />
        </div>
    );
}

/**
 * Table row skeleton
 */
export function SkeletonRow({ columns = 4 }: { columns?: number }) {
    return (
        <tr className="border-b border-border-subtle/60">
            {Array.from({ length: columns }).map((_, i) => (
                <td key={i} className="px-4 py-3">
                    <Skeleton className="h-4 w-full" />
                </td>
            ))}
        </tr>
    );
}

/**
 * Avatar skeleton
 */
export function SkeletonAvatar({ size = "md" }: { size?: "sm" | "md" | "lg" }) {
    const sizeClasses = {
        sm: "h-8 w-8",
        md: "h-10 w-10",
        lg: "h-14 w-14",
    };

    return <Skeleton className={cn("rounded-full", sizeClasses[size])} />;
}

/**
 * Text line skeleton with varying widths
 */
export function SkeletonText({ lines = 3 }: { lines?: number }) {
    const widths = ["w-full", "w-5/6", "w-4/5", "w-3/4", "w-2/3"];

    return (
        <div className="space-y-2">
            {Array.from({ length: lines }).map((_, i) => (
                <Skeleton
                    key={i}
                    className={cn("h-4", widths[i % widths.length])}
                />
            ))}
        </div>
    );
}

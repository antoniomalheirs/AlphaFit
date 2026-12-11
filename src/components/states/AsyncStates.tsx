"use client";

import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { Loader2, AlertCircle, RefreshCw, Inbox, Sparkles } from "lucide-react";

// ===========================
// 🦴 BASE SKELETON COMPONENT
// ===========================

type SkeletonProps = {
  className?: string;
  variant?: "text" | "avatar" | "button" | "card" | "header" | "paragraph";
  width?: string | number;
  height?: string | number;
  rounded?: "sm" | "md" | "lg" | "xl" | "2xl" | "full";
};

/**
 * Base skeleton component with shimmer animation.
 * Use variant props for common patterns or customize with className.
 */
export function Skeleton({
  className,
  variant = "text",
  width,
  height,
  rounded = "md"
}: SkeletonProps) {
  const variantStyles = {
    text: "h-4 w-full",
    avatar: "h-12 w-12 rounded-full",
    button: "h-10 w-24",
    card: "h-32 w-full",
    header: "h-6 w-48",
    paragraph: "h-3 w-full",
  };

  const roundedStyles = {
    sm: "rounded-sm",
    md: "rounded-md",
    lg: "rounded-lg",
    xl: "rounded-xl",
    "2xl": "rounded-2xl",
    full: "rounded-full",
  };

  return (
    <div
      aria-hidden="true"
      className={cn(
        "skeleton bg-surface-muted animate-pulse motion-reduce:animate-none",
        variantStyles[variant],
        variant !== "avatar" && roundedStyles[rounded],
        className
      )}
      style={{
        width: width,
        height: height,
      }}
    />
  );
}

/**
 * Pre-built skeleton for form inputs
 */
export function SkeletonForm({ fields = 3 }: { fields?: number }) {
  return (
    <div aria-hidden="true" className="space-y-6 anim-section">
      {Array.from({ length: fields }).map((_, i) => (
        <div key={i} className="space-y-2">
          <div className="h-4 w-24 skeleton rounded bg-surface-muted" />
          <div className="h-11 w-full skeleton rounded-xl bg-surface-muted/60" />
        </div>
      ))}
      <div className="h-11 w-32 skeleton rounded-xl bg-surface-muted mt-4" />
    </div>
  );
}

/**
 * Pre-built skeleton for stats cards
 */
export function SkeletonStats({ count = 4 }: { count?: number }) {
  return (
    <div aria-hidden="true" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 anim-section">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="rounded-2xl border border-border-subtle bg-surface p-4">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 skeleton rounded-xl bg-surface-muted" />
            <div className="flex-1 space-y-2">
              <div className="h-3 w-16 skeleton rounded-full bg-surface-muted/60" />
              <div className="h-6 w-12 skeleton rounded-full bg-surface-muted" />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

type LoadingStateProps = {
  message: string;
  className?: string;
};

export function LoadingState({ message, className }: LoadingStateProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-busy="true"
      className={cn(
        "flex flex-col items-center justify-center rounded-2xl border border-border-subtle bg-surface-muted/30 p-8 text-center",
        "anim-section",
        className
      )}
    >
      <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10">
        <Loader2 aria-hidden="true" className="h-6 w-6 animate-spin text-primary motion-reduce:animate-none" />
      </div>
      <p className="text-sm font-medium text-foreground">{message}</p>
    </div>
  );
}

export function InlineLoadingState({ message, className }: LoadingStateProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-busy="true"
      className={cn("flex items-center justify-center gap-3 py-20 text-sm text-muted-foreground", className)}
    >
      <Loader2 aria-hidden="true" className="h-8 w-8 shrink-0 animate-spin text-primary motion-reduce:animate-none" />
      <span>{message}</span>
    </div>
  );
}

type SkeletonListProps = {
  rows?: number;
  className?: string;
};

/**
 * Skeleton para listas em tabela (como /clients desktop, exercícios, etc.)
 */
export function SkeletonTableList({ rows = 5, className }: SkeletonListProps) {
  const items = Array.from({ length: rows });
  return (
    <div
      role="status"
      aria-label="Carregando lista"
      aria-busy="true"
      className={cn(
        "overflow-hidden rounded-2xl border border-border-subtle bg-surface",
        "anim-section",
        className
      )}
    >
      <div className="hidden md:block">
        <div className="grid grid-cols-[minmax(0,2fr)_repeat(3,minmax(0,1fr))_40px] gap-x-3 border-b border-border-subtle bg-surface-muted/50 px-4 py-3">
          {[80, 56, 64, 40, 32].map((width, i) => (
            <div
              key={i}
              className="h-3 skeleton rounded-full bg-surface-muted"
              style={{ width: `${width}%` }}
            />
          ))}
        </div>
        <div className="divide-y divide-border-subtle/50">
          {items.map((_, idx) => (
            <div
              key={idx}
              className="grid grid-cols-[minmax(0,2fr)_repeat(3,minmax(0,1fr))_40px] gap-x-3 px-4 py-4"
            >
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 flex-shrink-0 skeleton rounded-full bg-surface-muted" />
                <div className="flex-1 space-y-2">
                  <div className="h-3.5 w-32 skeleton rounded-full bg-surface-muted" />
                  <div className="h-3 w-24 skeleton rounded-full bg-surface-muted/60" />
                </div>
              </div>
              <div className="h-3.5 w-14 skeleton rounded-full bg-surface-muted self-center" />
              <div className="h-3.5 w-18 skeleton rounded-full bg-surface-muted self-center" />
              <div className="h-3.5 w-12 skeleton rounded-full bg-surface-muted self-center" />
              <div className="h-8 w-8 self-center justify-self-end skeleton rounded-lg bg-surface-muted" />
            </div>
          ))}
        </div>
      </div>

      {/* Mobile stacked cards skeleton */}
      <div className="space-y-3 p-4 md:hidden">
        {items.map((_, idx) => (
          <div
            key={idx}
            className="rounded-xl border border-border-subtle/60 bg-surface-muted/30 p-4"
          >
            <div className="mb-3 flex items-center gap-3">
              <div className="h-11 w-11 skeleton rounded-full bg-surface-muted" />
              <div className="flex-1 space-y-2">
                <div className="h-4 w-32 skeleton rounded-full bg-surface-muted" />
                <div className="h-3 w-24 skeleton rounded-full bg-surface-muted/60" />
              </div>
            </div>
            <div className="space-y-2">
              <div className="h-3 w-full skeleton rounded-full bg-surface-muted/60" />
              <div className="h-3 w-4/5 skeleton rounded-full bg-surface-muted/50" />
              <div className="h-3 w-3/5 skeleton rounded-full bg-surface-muted/40" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/**
 * Skeleton para grids de cards (dashboard, resumos, etc.)
 */
type SkeletonCardGridProps = {
  cards?: number;
  className?: string;
};

export function SkeletonCardGrid({ cards = 3, className }: SkeletonCardGridProps) {
  const items = Array.from({ length: cards });
  return (
    <div
      role="status"
      aria-label="Carregando cartões"
      aria-busy="true"
      className={cn(
        "grid gap-4 sm:grid-cols-2 lg:grid-cols-3",
        "anim-section",
        className
      )}
    >
      {items.map((_, idx) => (
        <div
          key={idx}
          className="flex flex-col gap-4 rounded-2xl border border-border-subtle bg-surface p-5"
        >
          <div className="flex items-start gap-3">
            <div className="h-11 w-11 skeleton rounded-xl bg-surface-muted" />
            <div className="flex-1 space-y-2">
              <div className="h-4 w-32 skeleton rounded-full bg-surface-muted" />
              <div className="h-3 w-24 skeleton rounded-full bg-surface-muted/60" />
            </div>
          </div>
          <div className="space-y-2">
            <div className="h-3 w-full skeleton rounded-full bg-surface-muted/60" />
            <div className="h-3 w-4/5 skeleton rounded-full bg-surface-muted/50" />
          </div>
          <div className="mt-auto flex items-center justify-between pt-2">
            <div className="h-4 w-20 skeleton rounded-full bg-surface-muted/60" />
            <div className="h-9 w-20 skeleton rounded-xl bg-surface-muted" />
          </div>
        </div>
      ))}
    </div>
  );
}

type EmptyStateProps = {
  title: string;
  description?: string;
  primaryAction?: ReactNode;
  icon?: ReactNode;
  className?: string;
};

export function EmptyState({
  title,
  description,
  primaryAction,
  icon,
  className,
}: EmptyStateProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(
        "rounded-2xl border border-dashed border-border-subtle bg-surface-muted/30 px-8 py-12 text-center",
        "flex flex-col items-center justify-center gap-3",
        className
      )}
    >
      <div aria-hidden="true" className="mb-1 flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10">
        {icon || <Inbox className="h-7 w-7 text-primary" />}
      </div>
      <p className="text-base font-semibold text-foreground">{title}</p>
      {description && (
        <p className="max-w-sm text-sm text-muted-foreground leading-relaxed">
          {description}
        </p>
      )}
      {primaryAction && <div className="mt-2">{primaryAction}</div>}
    </div>
  );
}


type ErrorStateProps = {
  title: string;
  description?: string | null;
  onRetry?: () => void;
  className?: string;
};

export function ErrorState({
  title,
  description,
  onRetry,
  className,
}: ErrorStateProps) {
  return (
    <div
      role="alert"
      className={cn(
        "rounded-2xl border border-danger/30 bg-danger/5 p-5",
        "anim-section",
        className
      )}
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-danger/10">
          <AlertCircle aria-hidden="true" className="h-5 w-5 text-danger" />
        </div>
        <div className="flex-1 space-y-1">
          <p className="text-sm font-semibold text-foreground">{title}</p>
          {description && (
            <p className="text-xs text-muted-foreground">{description}</p>
          )}
        </div>
        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            className="inline-flex min-h-11 shrink-0 items-center justify-center gap-1.5 self-start rounded-xl border border-danger/30 bg-danger/10 px-3 py-2 text-sm font-semibold text-danger transition-colors hover:bg-danger/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-danger focus-visible:ring-offset-2"
          >
            <RefreshCw aria-hidden="true" className="h-4 w-4" />
            Tentar novamente
          </button>
        )}
      </div>
    </div>
  );
}

type SuccessStateProps = {
  title: string;
  description?: string;
  className?: string;
};

export function SuccessState({
  title,
  description,
  className,
}: SuccessStateProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(
        "rounded-2xl border border-primary/30 bg-primary/5 p-5",
        "anim-section",
        className
      )}
    >
      <div className="flex items-start gap-4">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10">
          <Sparkles aria-hidden="true" className="h-5 w-5 text-primary" />
        </div>
        <div className="flex-1 space-y-1">
          <p className="text-sm font-semibold text-foreground">{title}</p>
          {description && (
            <p className="text-xs text-muted-foreground">{description}</p>
          )}
        </div>
      </div>
    </div>
  );
}

// ===========================
// 📄 PAGE-SPECIFIC SKELETONS
// ===========================

/**
 * Skeleton for /clients page - matches ClientGrid layout
 * Shows: Stats bar + Search + Client cards grid
 */
export function ClientsPageSkeleton() {
  return (
    <div role="status" aria-label="Carregando alunos" aria-busy="true" className="space-y-6 anim-section">
      {/* Stats Bar */}
      <div className="grid grid-cols-2 gap-3 sm:flex sm:flex-wrap sm:items-center">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="flex flex-col items-center justify-center gap-1 rounded-xl border border-border-subtle bg-surface px-4 py-3 min-w-[100px]">
            <div className="h-7 w-12 skeleton rounded-xl bg-surface-muted" />
            <div className="h-3 w-10 skeleton rounded-full bg-surface-muted/60" />
          </div>
        ))}
        <div className="col-span-2 sm:col-span-1 sm:ml-auto h-12 sm:h-10 w-full sm:w-32 skeleton rounded-xl bg-surface-muted" />
      </div>

      {/* Search & Filter Bar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 rounded-2xl border border-border-subtle bg-surface p-4">
        <div className="flex-1 h-11 sm:h-10 skeleton rounded-xl bg-surface-muted" />
        <div className="flex gap-2">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-8 w-16 skeleton rounded-full bg-surface-muted/60" />
          ))}
        </div>
      </div>

      {/* Client Cards Grid */}
      <div className="grid gap-4 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {[1, 2, 3, 4, 5, 6].map((i) => (
          <div key={i} className="flex flex-col gap-4 rounded-2xl border border-border-subtle bg-surface p-5">
            {/* Header with avatar */}
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-3">
                <div className="h-12 w-12 skeleton rounded-full bg-surface-muted" />
                <div className="space-y-2">
                  <div className="h-4 w-24 skeleton rounded-full bg-surface-muted" />
                  <div className="h-3 w-16 skeleton rounded-full bg-surface-muted/60" />
                </div>
              </div>
              <div className="h-5 w-12 skeleton rounded-full bg-surface-muted/60" />
            </div>
            {/* Contact info */}
            <div className="space-y-1.5">
              <div className="h-3 w-40 skeleton rounded-full bg-surface-muted/50" />
              <div className="h-3 w-28 skeleton rounded-full bg-surface-muted/40" />
            </div>
            {/* Progress bar */}
            <div className="space-y-2 rounded-xl bg-surface-muted/30 p-3">
              <div className="flex justify-between">
                <div className="h-3 w-16 skeleton rounded-full bg-surface-muted/60" />
                <div className="h-3 w-8 skeleton rounded-full bg-surface-muted" />
              </div>
              <div className="h-2 w-full skeleton rounded-full bg-surface-muted/60" />
            </div>
            {/* Actions */}
            <div className="flex gap-2 pt-2 border-t border-border-subtle">
              <div className="flex-1 h-9 skeleton rounded-xl bg-surface-muted" />
              <div className="h-9 w-9 skeleton rounded-xl bg-surface-muted/60" />
              <div className="h-9 w-9 skeleton rounded-xl bg-surface-muted/60" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/**
 * Skeleton for /client-tasks page - matches TaskCardGrid layout
 * Shows: Client selector + Task cards
 */
export function TasksPageSkeleton() {
  return (
    <div role="status" aria-label="Carregando treinos" aria-busy="true" className="space-y-6 anim-section">
      {/* Client Selector */}
      <div className="rounded-2xl border border-border-subtle bg-surface p-4">
        <div className="flex items-center justify-between mb-4">
          <div className="h-5 w-32 skeleton rounded-full bg-surface-muted" />
          <div className="h-3 w-20 skeleton rounded-full bg-surface-muted/60" />
        </div>
        <div className="flex gap-3 overflow-x-auto pb-2">
          {[1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="flex flex-col items-center gap-2 p-3 rounded-xl border border-border-subtle min-w-[80px]">
              <div className="h-10 w-10 skeleton rounded-full bg-surface-muted" />
              <div className="h-3 w-14 skeleton rounded-full bg-surface-muted/60" />
            </div>
          ))}
        </div>
      </div>

      {/* Task Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {[1, 2, 3, 4, 5, 6].map((i) => (
          <div key={i} className="rounded-2xl border border-border-subtle bg-surface p-5 space-y-4">
            {/* Header */}
            <div className="flex items-start justify-between">
              <div className="space-y-2">
                <div className="h-5 w-32 skeleton rounded-full bg-surface-muted" />
                <div className="h-3 w-24 skeleton rounded-full bg-surface-muted/60" />
              </div>
              <div className="h-6 w-6 skeleton rounded-lg bg-surface-muted/60" />
            </div>
            {/* Days */}
            <div className="flex gap-1">
              {[1, 2, 3, 4, 5, 6, 7].map((d) => (
                <div key={d} className="h-8 w-8 skeleton rounded-lg bg-surface-muted/40" />
              ))}
            </div>
            {/* Exercises */}
            <div className="space-y-2">
              {[1, 2, 3].map((e) => (
                <div key={e} className="flex items-center gap-2 p-2 rounded-lg bg-surface-muted/20">
                  <div className="h-8 w-8 skeleton rounded-lg bg-surface-muted/40" />
                  <div className="flex-1 h-3 skeleton rounded-full bg-surface-muted/40" />
                  <div className="h-5 w-12 skeleton rounded-full bg-surface-muted/40" />
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/**
 * Skeleton for /exercises page - matches ExercisesLibrary layout
 * Shows: Muscle filter + Exercise cards
 */
export function ExercisesPageSkeleton() {
  return (
    <div role="status" aria-label="Carregando exercícios" aria-busy="true" className="space-y-6 anim-section">
      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="rounded-xl border border-border-subtle bg-surface p-4">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 skeleton rounded-xl bg-surface-muted" />
              <div className="space-y-1">
                <div className="h-3 w-16 skeleton rounded-full bg-surface-muted/60" />
                <div className="h-6 w-10 skeleton rounded-full bg-surface-muted" />
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Muscle Filter */}
      <div className="flex gap-2 overflow-x-auto pb-2">
        {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
          <div key={i} className="h-9 w-20 skeleton rounded-full bg-surface-muted/60 flex-shrink-0" />
        ))}
      </div>

      {/* Search */}
      <div className="h-11 w-full skeleton rounded-xl bg-surface-muted" />

      {/* Exercise Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
          <div key={i} className="rounded-2xl border border-border-subtle bg-surface overflow-hidden">
            {/* Image placeholder */}
            <div className="h-32 w-full skeleton bg-surface-muted" />
            {/* Content */}
            <div className="p-4 space-y-3">
              <div className="h-5 w-3/4 skeleton rounded-full bg-surface-muted" />
              <div className="flex gap-2">
                <div className="h-5 w-16 skeleton rounded-full bg-surface-muted/60" />
                <div className="h-5 w-12 skeleton rounded-full bg-surface-muted/40" />
              </div>
              <div className="h-3 w-full skeleton rounded-full bg-surface-muted/40" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/**
 * Skeleton for /client-assessments page - matches AssessmentsNew layout
 * Shows: Client selector + Assessment history + Form
 */
export function AssessmentsPageSkeleton() {
  return (
    <div role="status" aria-label="Carregando avaliações" aria-busy="true" className="space-y-6 anim-section">
      {/* Client Selector */}
      <div className="rounded-2xl border border-border-subtle bg-surface p-4">
        <div className="flex items-center justify-between mb-4">
          <div className="h-5 w-40 skeleton rounded-full bg-surface-muted" />
        </div>
        <div className="flex gap-3 overflow-x-auto pb-2">
          {[1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="flex flex-col items-center gap-2 p-3 rounded-xl border border-border-subtle min-w-[80px]">
              <div className="h-10 w-10 skeleton rounded-full bg-surface-muted" />
              <div className="h-3 w-14 skeleton rounded-full bg-surface-muted/60" />
            </div>
          ))}
        </div>
      </div>

      {/* Assessment Content */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* History Panel */}
        <div className="rounded-2xl border border-border-subtle bg-surface p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="h-5 w-32 skeleton rounded-full bg-surface-muted" />
            <div className="h-3 w-20 skeleton rounded-full bg-surface-muted/60" />
          </div>
          {/* Assessment cards */}
          {[1, 2, 3].map((i) => (
            <div key={i} className="p-4 rounded-xl border border-border-subtle space-y-3">
              <div className="flex justify-between">
                <div className="h-4 w-24 skeleton rounded-full bg-surface-muted" />
                <div className="h-5 w-16 skeleton rounded-full bg-surface-muted/60" />
              </div>
              <div className="grid grid-cols-4 gap-3">
                {[1, 2, 3, 4].map((j) => (
                  <div key={j} className="space-y-1">
                    <div className="h-3 w-10 skeleton rounded-full bg-surface-muted/40" />
                    <div className="h-5 w-12 skeleton rounded-full bg-surface-muted" />
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>

        {/* Form Panel */}
        <div className="rounded-2xl border border-border-subtle bg-surface p-5 space-y-4">
          <div className="h-5 w-28 skeleton rounded-full bg-surface-muted" />
          <div className="grid grid-cols-2 gap-3">
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <div key={i} className="h-11 skeleton rounded-xl bg-surface-muted/60" />
            ))}
          </div>
          <div className="h-20 skeleton rounded-xl bg-surface-muted/60" />
          <div className="flex justify-end">
            <div className="h-10 w-32 skeleton rounded-xl bg-surface-muted" />
          </div>
        </div>
      </div>
    </div>
  );
}


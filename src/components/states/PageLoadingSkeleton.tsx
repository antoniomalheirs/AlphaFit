import {
  APP_PAGE_CONTAINER_CLASS,
  STANDALONE_PAGE_CONTAINER_CLASS,
} from "@/components/appPageContainer";

type Variant = "grid" | "split" | "calendar" | "profile" | "list";
type Shell = "app" | "standalone";

export function PageLoadingSkeleton({
  variant = "grid",
  shell = "app",
}: {
  variant?: Variant;
  shell?: Shell;
}) {
  return (
    <div
      role="status"
      aria-label="Carregando conteúdo da página"
      aria-busy="true"
      className={shell === "app" ? APP_PAGE_CONTAINER_CLASS : STANDALONE_PAGE_CONTAINER_CLASS}
    >
      {shell === "app" ? (
        <div className="space-y-3">
          <div className="h-3 w-36 rounded-full bg-surface-muted/70 animate-pulse" />
          <div className="space-y-2 border-b border-border-subtle/40 pb-4 sm:pb-5">
            <div className="h-3 w-24 rounded-full bg-surface-muted/70 animate-pulse" />
            <div className="h-8 w-52 max-w-full rounded-full bg-surface-muted/80 animate-pulse" />
            <div className="h-4 w-80 max-w-full rounded-full bg-surface-muted/60 animate-pulse" />
          </div>
        </div>
      ) : (
        <div className="space-y-3 border-b border-border-subtle/40 pb-4 sm:pb-5">
          <div className="h-8 w-40 rounded-full bg-surface-muted/80 animate-pulse" />
          <div className="h-4 w-80 max-w-full rounded-full bg-surface-muted/60 animate-pulse" />
        </div>
      )}

      {/* Content skeleton */}
      {variant === "grid" && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <div
              key={i}
              className="rounded-2xl border border-border-subtle bg-surface p-5 shadow-sm space-y-3"
            >
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-xl bg-surface-muted/80 animate-pulse" />
                <div className="flex-1 space-y-2">
                  <div className="h-4 w-2/3 rounded-full bg-surface-muted/80 animate-pulse" />
                  <div className="h-3 w-1/2 rounded-full bg-surface-muted/60 animate-pulse" />
                </div>
              </div>
              <div className="h-3 w-full rounded-full bg-surface-muted/50 animate-pulse" />
              <div className="h-3 w-4/5 rounded-full bg-surface-muted/50 animate-pulse" />
            </div>
          ))}
        </div>
      )}

      {variant === "split" && (
        <div className="grid gap-6 lg:grid-cols-[340px_1fr]">
          <div className="rounded-2xl border border-border-subtle bg-surface p-4 shadow-sm space-y-3">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="h-14 rounded-xl bg-surface-muted/60 animate-pulse" />
            ))}
          </div>
          <div className="rounded-2xl border border-border-subtle bg-surface p-6 shadow-sm space-y-4 min-h-[360px]">
            <div className="h-5 w-48 rounded-full bg-surface-muted/80 animate-pulse" />
            <div className="h-24 w-full rounded-xl bg-surface-muted/50 animate-pulse" />
            <div className="h-24 w-4/5 rounded-xl bg-surface-muted/50 animate-pulse" />
          </div>
        </div>
      )}

      {variant === "calendar" && (
        <div className="rounded-2xl border border-border-subtle bg-surface p-5 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <div className="h-6 w-40 rounded-full bg-surface-muted/80 animate-pulse" />
            <div className="flex gap-2">
              <div className="h-8 w-20 rounded-lg bg-surface-muted/70 animate-pulse" />
              <div className="h-8 w-20 rounded-lg bg-surface-muted/70 animate-pulse" />
            </div>
          </div>
          <div className="grid grid-cols-7 gap-2">
            {Array.from({ length: 35 }).map((_, i) => (
              <div key={i} className="h-20 rounded-xl bg-surface-muted/50 animate-pulse" />
            ))}
          </div>
        </div>
      )}

      {variant === "profile" && (
        <div className="space-y-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div
              key={i}
              className="rounded-2xl border border-border-subtle bg-surface p-5 shadow-sm space-y-3"
            >
              <div className="h-5 w-44 rounded-full bg-surface-muted/80 animate-pulse" />
              <div className="h-10 w-full rounded-xl bg-surface-muted/50 animate-pulse" />
            </div>
          ))}
        </div>
      )}

      {variant === "list" && (
        <div className="space-y-4">
          <div className="h-12 rounded-xl bg-surface-muted/60 animate-pulse" />
          <div className="space-y-2">
            {Array.from({ length: 5 }).map((_, i) => (
              <div
                key={i}
                className="flex items-center gap-3 rounded-xl border border-border-subtle bg-surface-muted/40 p-3"
              >
                <div className="h-8 w-8 rounded-full bg-surface-muted/80 animate-pulse" />
                <div className="h-10 w-10 rounded-full bg-surface-muted/80 animate-pulse" />
                <div className="h-4 flex-1 rounded-full bg-surface-muted/70 animate-pulse" />
                <div className="h-4 w-14 rounded-full bg-surface-muted/70 animate-pulse" />
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

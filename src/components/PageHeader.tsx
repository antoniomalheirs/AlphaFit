import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

type Props = {
  eyebrow?: string;
  title: string;
  description?: string;
  rightSlot?: ReactNode;
  className?: string;
};

export default function PageHeader({
  eyebrow,
  title,
  description,
  rightSlot,
  className = "",
}: Props) {
  return (
    <header
      className={cn(
        "flex flex-col gap-3 sm:gap-4 border-b border-border-subtle/40 pb-4 sm:pb-5 sm:flex-row sm:items-end sm:justify-between",
        className
      )}
    >
      <div className="space-y-1 sm:space-y-2 min-w-0">
        {/* Eyebrow - smaller on mobile */}
        {eyebrow && (
          <p className="inline-flex items-center gap-1 sm:gap-1.5 text-[10px] sm:text-xs font-bold uppercase tracking-[0.15em] sm:tracking-[0.18em] text-primary">
            <span className="h-1 w-1 sm:h-1.5 sm:w-1.5 rounded-full bg-primary" />
            {eyebrow}
          </p>
        )}

        {/* Title - responsive sizing */}
        <h1 className="text-xl sm:text-2xl lg:text-3xl font-bold tracking-tight text-foreground">
          {title}
        </h1>

        {/* Keep the page purpose visible on small screens as well. */}
        {description && (
          <p className="max-w-2xl text-xs leading-relaxed text-muted-foreground line-clamp-3 sm:text-sm sm:line-clamp-2">
            {description}
          </p>
        )}
      </div>

      {/* Right slot - stack on mobile */}
      {rightSlot && (
        <div className="flex shrink-0 items-center gap-2">
          {rightSlot}
        </div>
      )}
    </header>
  );
}

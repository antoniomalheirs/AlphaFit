import { Search } from "lucide-react";
import { SkeletonCardGrid } from "@/components/states/AsyncStates";

export default function ClientSelectorLoadingState() {
  return (
    <div className="space-y-6">
      <div
        aria-hidden="true"
        className="rounded-2xl border border-border-subtle bg-surface p-3 sm:p-4"
      >
        <div className="relative">
          <Search className="absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <div className="h-11 w-full animate-pulse rounded-xl bg-surface-muted sm:h-10" />
        </div>
      </div>
      <SkeletonCardGrid cards={6} className="xl:grid-cols-4" />
    </div>
  );
}

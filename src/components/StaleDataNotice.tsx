import { WifiOff } from "lucide-react";
import { cn } from "@/lib/utils";

export default function StaleDataNotice({ className }: { className?: string }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(
        "flex items-center gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 px-4 py-2 text-sm text-amber-600",
        className
      )}
    >
      <WifiOff aria-hidden="true" className="h-4 w-4 shrink-0" />
      <span>Exibindo dados salvos; algumas informações podem estar desatualizadas.</span>
    </div>
  );
}

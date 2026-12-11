import { cn } from "@/lib/utils";

export default function ClientResultsCount({
  count,
  total,
  className,
}: {
  count: number;
  total: number;
  className?: string;
}) {
  const label = (value: number) => `${value} ${value === 1 ? "aluno" : "alunos"}`;

  return (
    <p
      role="status"
      aria-live="polite"
      className={cn("text-sm text-muted-foreground", className)}
    >
      {count === total ? label(total) : `${count} de ${label(total)}`}
    </p>
  );
}

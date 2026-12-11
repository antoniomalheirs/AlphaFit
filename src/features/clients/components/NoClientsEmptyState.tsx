import Link from "next/link";
import { EmptyState } from "@/components/states/AsyncStates";

export default function NoClientsEmptyState({
  description,
  className = "py-16",
}: {
  description: string;
  className?: string;
}) {
  return (
    <EmptyState
      title="Nenhum aluno cadastrado"
      description={description}
      primaryAction={
        <Link
          href="/clients"
          className="inline-flex min-h-11 items-center rounded-xl bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
        >
          Cadastrar aluno
        </Link>
      }
      className={className}
    />
  );
}

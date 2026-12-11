import { EmptyState } from "@/components/states/AsyncStates";

export default function ClientSelectionEmptyState({
  description = "Volte à lista de alunos e selecione um aluno para continuar.",
  className = "py-16",
}: {
  description?: string;
  className?: string;
}) {
  return (
    <EmptyState
      title="Nenhum aluno selecionado"
      description={description}
      className={className}
    />
  );
}

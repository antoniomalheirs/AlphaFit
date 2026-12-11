import { EmptyState } from "@/components/states/AsyncStates";
import { Button } from "@/components/ui/button";

export default function ClientSearchEmptyState({
  onClear,
  className,
}: {
  onClear: () => void;
  className?: string;
}) {
  return (
    <EmptyState
      title="Nenhum aluno encontrado"
      description="Ajuste a busca ou limpe o termo para ver mais alunos."
      primaryAction={
        <Button variant="outline" onClick={onClear}>
          Limpar busca
        </Button>
      }
      className={className}
    />
  );
}

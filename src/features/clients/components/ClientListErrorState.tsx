import { ErrorState } from "@/components/states/AsyncStates";

export default function ClientListErrorState({
  onRetry,
}: {
  onRetry: () => void;
}) {
  return (
    <ErrorState
      title="Não foi possível carregar alunos"
      description="A lista não está disponível no momento."
      onRetry={onRetry}
    />
  );
}

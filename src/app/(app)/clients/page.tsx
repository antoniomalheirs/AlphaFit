import PageHeader from "@/components/PageHeader";
import { APP_PAGE_CONTAINER_CLASS } from "@/components/appPageContainer";
import PageBreadcrumbs from "@/components/PageBreadcrumbs";
import ErrorBoundary from "@/components/ErrorBoundary";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import dynamic from "next/dynamic";
import { type Role } from "@/features/auth/roles";
import { InlineLoadingState } from "@/components/states/AsyncStates";

// 🚀 Lazy loading: ClientsNew carrega lista + formulários pesados
const ClientsNew = dynamic(
  () => import("@/features/clients/components/ClientsNew"),
  {
    loading: () => <InlineLoadingState message="Carregando alunos..." />,
    ssr: true
  }
);

export default async function ClientsPage() {
  const session = await getServerSession(authOptions);
  if (!session) redirect("/login");


  const role = session.user.role as Role | undefined;

  // Se for CLIENT, manda para o dashboard (CLIENTs não gerenciam outros clientes)
  if (role === "CLIENT") {
    redirect("/app");
  }

  return (
    <div className={APP_PAGE_CONTAINER_CLASS}>
      <PageBreadcrumbs
        items={[
          { label: "Dashboard", href: "/app" },
          { label: "Alunos" },
        ]}
      />

      <PageHeader
        eyebrow="Gestão de alunos"
        title="Alunos"
        description="Cadastre, acompanhe e gerencie seus alunos de forma organizada."
      />

      <div className="anim-section">
        <ErrorBoundary errorMessage="Erro ao carregar alunos">
          <ClientsNew />
        </ErrorBoundary>
      </div>
    </div>
  );
}

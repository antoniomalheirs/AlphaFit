import PageHeader from "@/components/PageHeader";
import { APP_PAGE_CONTAINER_CLASS } from "@/components/appPageContainer";
import PageBreadcrumbs from "@/components/PageBreadcrumbs";
import ErrorBoundary from "@/components/ErrorBoundary";
import { InlineLoadingState } from "@/components/states/AsyncStates";
// src/app/client-assessments/page.tsx
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import AssessmentsNew from "@/features/assessments/components/AssessmentsNew";
import dynamicImport from "next/dynamic";

// Client-side component that works offline for CLIENT role
const ClientAssessmentsOffline = dynamicImport(
  () => import("@/features/assessments/components/ClientAssessmentsOffline"),
  {
    loading: () => <InlineLoadingState message="Carregando avaliações..." />,
    ssr: true // Component handles offline logic internally
  }
);

export default async function AssessmentsPage() {
  const session = await getServerSession(authOptions);

  if (!session?.user) {
    redirect("/login");
  }

  // CLIENT: Use client-side component that works offline
  if (session.user.role === "CLIENT") {
    return (
      <div className={APP_PAGE_CONTAINER_CLASS}>
        <PageBreadcrumbs
          items={[
            { label: "Dashboard", href: "/app" },
            { label: "Avaliações físicas" },
          ]}
        />

        <PageHeader
          eyebrow="Meu Progresso"
          title="Minhas Avaliações"
          description="Acompanhe sua evolução corporal e métricas ao longo do tempo."
        />

        <div className="anim-section">
          <ErrorBoundary errorMessage="Erro ao carregar avaliações">
            <ClientAssessmentsOffline />
          </ErrorBoundary>
        </div>
      </div>
    );
  }

  // Provider / Admin View
  return (
    <div className={APP_PAGE_CONTAINER_CLASS}>
      <PageBreadcrumbs
        items={[
          { label: "Dashboard", href: "/app" },
          { label: "Avaliações físicas" },
        ]}
      />

      <PageHeader
        eyebrow="Progresso físico"
        title="Avaliações dos clientes"
        description="Selecione um cliente, registre e acompanhe a evolução corporal ao longo do tempo."
      />

      <div className="anim-section">
        <ErrorBoundary errorMessage="Erro ao carregar avaliações">
          <AssessmentsNew />
        </ErrorBoundary>
      </div>
    </div>
  );
}

import PageHeader from "@/components/PageHeader";
import { APP_PAGE_CONTAINER_CLASS } from "@/components/appPageContainer";
import PageBreadcrumbs from "@/components/PageBreadcrumbs";
import ErrorBoundary from "@/components/ErrorBoundary";
import { InlineLoadingState } from "@/components/states/AsyncStates";
// src/app/client-tasks/page.tsx
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import dynamic from "next/dynamic";
import { type Role } from "@/features/auth/roles";

// 🚀 Lazy loading: Componentes de tarefas são pesados
const ClientTasksNew = dynamic(
  () => import("@/features/tasks/components/ClientTasksNew"),
  {
    loading: () => <InlineLoadingState message="Carregando tarefas..." />,
    ssr: true
  }
);

// Client-side component that works offline for CLIENT role
const ClientProviderTasksOffline = dynamic(
  () => import("@/features/tasks/components/ClientProviderTasksOffline"),
  {
    loading: () => <InlineLoadingState message="Carregando seus treinos..." />,
    ssr: true // Component handles offline logic internally
  }
);

export default async function ClientTasksPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user) redirect("/login");


  const role = session.user.role as Role | undefined;

  // CLIENT: mostra visão dedicada de treinos do aluno (client-side para offline)
  if (role === "CLIENT") {
    return (
      <div className={APP_PAGE_CONTAINER_CLASS}>
        <PageHeader
          eyebrow="Treinos e tarefas"
          title="Seu plano de treinos"
          description="Veja todas as rotinas criadas pelo seu treinador."
        />

        <div className="anim-section">
          <ErrorBoundary errorMessage="Erro ao carregar treinos">
            <ClientProviderTasksOffline />
          </ErrorBoundary>
        </div>
      </div>
    );
  }

  // PROVIDER/ADMIN: Nova interface com abas
  return (
    <div className={APP_PAGE_CONTAINER_CLASS}>
      <PageBreadcrumbs
        items={[
          { label: "Dashboard", href: "/app" },
          { label: "Tarefas" },
        ]}
      />

      <PageHeader
        eyebrow="Planejamento semanal"
        title="Tarefas dos clientes"
        description="Crie e acompanhe as rotinas de treino e os exercícios de cada aluno."
      />

      <div className="anim-section">
        <ErrorBoundary errorMessage="Erro ao carregar tarefas">
          <ClientTasksNew />
        </ErrorBoundary>
      </div>
    </div>
  );
}

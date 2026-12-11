// src/app/feedback/page.tsx
import PageHeader from "@/components/PageHeader";
import { APP_PAGE_CONTAINER_CLASS } from "@/components/appPageContainer";
import PageBreadcrumbs from "@/components/PageBreadcrumbs";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { type Role } from "@/features/auth/roles";
import ErrorBoundary from "@/components/ErrorBoundary";
import FeedbackNew from "@/features/feedback/components/FeedbackNew";

export default async function FeedbackPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user) redirect("/login");

  const user = session.user as {
    id?: string;
    role?: Role | null;
    [key: string]: unknown;
  };

  if (!user.id) {
    redirect("/login");
  }

  const role: Role = user.role ?? "PROVIDER";
  const isClient = role === "CLIENT";

  // Textos personalizados baseados no role
  const title = isClient ? "Fale com seu Treinador" : "Central de Feedback";
  const description = isClient
    ? "Inicie conversas com seu treinador sobre seus treinos e exercícios."
    : "Gerencie conversas de feedback com seus alunos sobre treinos e exercícios.";
  return (
    <div className={APP_PAGE_CONTAINER_CLASS}>
      <PageBreadcrumbs
        items={[
          { label: "Dashboard", href: "/app" },
          { label: "Feedback" },
        ]}
      />

      <PageHeader
        eyebrow="Comunicação"
        title={title}
        description={description}
      />

      <div className="anim-section">
        <ErrorBoundary errorMessage="Erro ao carregar feedback">
          <FeedbackNew role={role} />
        </ErrorBoundary>
      </div>
    </div>
  );
}



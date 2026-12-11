import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import PageHeader from "@/components/PageHeader";
import { APP_PAGE_CONTAINER_CLASS } from "@/components/appPageContainer";
import PageBreadcrumbs from "@/components/PageBreadcrumbs";
import ProfileNew from "@/features/profile/components/ProfileNew";
import ErrorBoundary from "@/components/ErrorBoundary";
import { type Role } from "@/features/auth/roles";

export default async function ProfilePage() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) redirect("/login");

  // Fetch fresh data from DB (session can be stale for emailVerified)
  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: {
      id: true,
      name: true,
      email: true,
      image: true,
      role: true,
      emailVerified: true,
      twoFactorEnabled: true,
    },
  });

  if (!user) redirect("/login");

  return (
    <div className={APP_PAGE_CONTAINER_CLASS}>
      <PageBreadcrumbs
        items={[
          { label: "Dashboard", href: "/app" },
          { label: "Perfil" },
        ]}
      />

      <PageHeader
        eyebrow="Conta"
        title="Seu perfil"
        description="Gerencie suas informações pessoais, segurança e preferências."
      />

      <div className="max-w-4xl mx-auto">
        <ErrorBoundary errorMessage="Erro ao carregar perfil">
          <ProfileNew
            name={user.name ?? ""}
            email={user.email ?? ""}
            image={user.image}
            role={(user.role as Role) ?? "PROVIDER"}
            emailVerified={Boolean(user.emailVerified)}
            twoFactorEnabled={user.twoFactorEnabled}
          />
        </ErrorBoundary>
      </div>
    </div>
  );
}


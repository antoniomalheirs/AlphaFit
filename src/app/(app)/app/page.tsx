import { Suspense } from "react";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { type Role, isClient, isAdmin, isProvider } from "@/features/auth/roles";
import ProviderDashboard from "@/features/dashboard/components/ProviderDashboard";
import ClientDashboard from "@/features/dashboard/components/ClientDashboard";
import { InlineLoadingState } from "@/components/states/AsyncStates";
import { APP_PAGE_CONTAINER_CLASS } from "@/components/appPageContainer";

function DashboardSkeleton() {
  return <InlineLoadingState message="Carregando seu dashboard..." className="min-h-[60vh]" />;
}

export default async function Home() {
  const session = await getServerSession(authOptions);
  if (!session?.user) redirect("/login");

  const user = session.user as {
    id?: string;
    role?: Role;
    name?: string | null;
    email?: string | null;
    image?: string | null;
  };

  const role: Role = (user.role ?? "PROVIDER") as Role;
  const isClientUser = isClient(role);
  const isAdminUser = isAdmin(role);
  const isProviderUser = isProvider(role);
  const userId = user.id ?? null;
  const userName = user.name;

  return (
    <div className={APP_PAGE_CONTAINER_CLASS}>
      <Suspense fallback={<DashboardSkeleton />}>
        {/* PROVIDER / ADMIN Dashboard */}
        {(isAdminUser || isProviderUser) && userId && (
          <ProviderDashboard
            userId={userId}
            role={role}
            userName={userName}
          />
        )}

        {/* CLIENT Dashboard */}
        {isClientUser && userId && (
          <ClientDashboard
            userId={userId}
            userName={userName}
          />
        )}
      </Suspense>
    </div>
  );
}




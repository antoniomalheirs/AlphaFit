import PageHeader from "@/components/PageHeader";
import { APP_PAGE_CONTAINER_CLASS } from "@/components/appPageContainer";
import PageBreadcrumbs from "@/components/PageBreadcrumbs";
import ErrorBoundary from "@/components/ErrorBoundary";
import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import dynamic from "next/dynamic";
import { type Role } from "@/features/auth/roles";
import type { ExerciseTemplate as ExerciseTemplateDTO } from "@/features/exercises/api";
import type { MuscleGroup } from "@/lib/muscleTypes";
import { InlineLoadingState } from "@/components/states/AsyncStates";

// 🚀 Lazy loading: ExercisesNew carrega ExercisesLibrary (26KB) + modais
const ExercisesNew = dynamic(
  () => import("@/features/exercises/components/ExercisesNew"),
  {
    loading: () => <InlineLoadingState message="Carregando exercícios..." />,
    ssr: true
  }
);

export default async function ExercisesPage() {
  const session = await getServerSession(authOptions);
  if (!session) redirect("/login");


  const role = session.user.role as Role | undefined;

  if (role !== "ADMIN" && role !== "PROVIDER") {
    redirect("/");
  }

  const sessionUserId = (session.user as { id?: string }).id;
  const email = session.user.email!;

  const [user, templates] = sessionUserId
    ? await Promise.all([
        prisma.user.findUnique({
          where: { email },
          select: { id: true },
        }),
        prisma.exerciseTemplate.findMany({
          where: { OR: [{ ownerId: sessionUserId }, { isPublic: true }] },
          orderBy: { name: "asc" },
        }),
      ])
    : await (async () => {
        const u = await prisma.user.findUnique({
          where: { email },
          select: { id: true },
        });
        if (!u) return [null, []] as const;
        const t = await prisma.exerciseTemplate.findMany({
          where: { OR: [{ ownerId: u.id }, { isPublic: true }] },
          orderBy: { name: "asc" },
        });
        return [u, t] as const;
      })();

  if (!user) {
    redirect("/login");
  }

  // Mapeamento corrigido para bater com a tipagem ExerciseTemplateDTO (api.ts)
  const normalizedTemplates: ExerciseTemplateDTO[] = templates.map((t) => ({
    id: t.id,
    name: t.name,
    description: t.description,
    videoUrl: t.videoUrl,
    imageUrl: t.imageUrl,
    tips: t.tips,
    primaryMuscle: t.primaryMuscle as MuscleGroup,
    // Normalização básica de secondaryMuscles (string -> array)
    secondaryMuscles: t.secondaryMuscles
      ? (typeof t.secondaryMuscles === "string" ? t.secondaryMuscles.split(",") as MuscleGroup[] : t.secondaryMuscles)
      : [],
    isPublic: t.isPublic,
    // Campos obrigatórios adicionados:
    ownerId: t.ownerId,
    createdAt: t.createdAt.toISOString(),
    updatedAt: t.updatedAt.toISOString(),
    // Novos campos de tipo
    exerciseType: t.exerciseType,
    exerciseTypeConfig: t.exerciseTypeConfig as Record<string, unknown> | null,
  }));

  return (
    <div className={APP_PAGE_CONTAINER_CLASS}>
      <PageBreadcrumbs
        items={[
          { label: "Dashboard", href: "/app" },
          { label: "Exercícios" },
        ]}
      />

      <PageHeader
        eyebrow="Biblioteca de exercícios"
        title="Exercícios"
        description="Organize seus exercícios de base por grupo muscular para montar treinos mais profissionais."
      />

      <div className="anim-section">
        <ErrorBoundary errorMessage="Erro ao carregar exercícios">
          <ExercisesNew initialTemplates={normalizedTemplates} role={role === "ADMIN" ? "ADMIN" : "PROVIDER"} />
        </ErrorBoundary>
      </div>
    </div>
  );
}


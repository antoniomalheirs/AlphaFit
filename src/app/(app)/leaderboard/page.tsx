// src/app/(protected)/leaderboard/page.tsx
// Leaderboard page - shows ranking of users by streak and workouts

import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";

import { authOptions } from "@/lib/auth";
import PageHeader from "@/components/PageHeader";
import { APP_PAGE_CONTAINER_CLASS } from "@/components/appPageContainer";
import { LeaderboardClient } from "./LeaderboardClient";

export const metadata = {
    title: "Ranking | AlphaFit",
    description: "Veja o ranking dos alunos",
};

export default async function LeaderboardPage() {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
        redirect("/login");
    }

    return (
        <div className={APP_PAGE_CONTAINER_CLASS}>
            <PageHeader
                eyebrow="Desempenho"
                title="Ranking"
                description="Acompanhe sua posição nos rankings de sequência e treinos."
            />

            <LeaderboardClient />
        </div>
    );
}

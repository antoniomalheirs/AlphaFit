// src/app/(protected)/conquistas/page.tsx
// Achievements/Conquistas page - shows badges and streak stats

import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";

import { authOptions } from "@/lib/auth";
import PageHeader from "@/components/PageHeader";
import { APP_PAGE_CONTAINER_CLASS } from "@/components/appPageContainer";
import { AchievementsClient } from "./AchievementsClient";

export const metadata = {
    title: "Conquistas | AlphaFit",
    description: "Veja suas conquistas e badges",
};

export default async function ConquistasPage() {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
        redirect("/login");
    }

    return (
        <div className={APP_PAGE_CONTAINER_CLASS}>
            <PageHeader
                eyebrow="Progresso e recompensas"
                title="Conquistas"
                description="Acompanhe seu progresso e desbloqueie conquistas"
            />

            <AchievementsClient />
        </div>
    );
}

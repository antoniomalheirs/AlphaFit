// src/app/(app)/calendar/page.tsx
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import CalendarPageClient from "./CalendarPageClient";
import type { Role } from "@/generated/prisma/client";

export const metadata = {
    title: "Calendário | AlphaFit",
    description: "Visualize e gerencie seus treinos no calendário",
};

export default async function CalendarPage() {
    const session = await getServerSession(authOptions);

    if (!session?.user?.id) {
        redirect("/login");
    }

    return (
        <Suspense fallback={<CalendarLoading />}>
            <CalendarPageClient userRole={session.user.role as Role} />
        </Suspense>
    );
}

function CalendarLoading() {
    return (
        <div className="flex items-center justify-center min-h-[400px]">
            <div className="text-center">
                <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-2" />
                <p className="text-muted-foreground">Carregando calendário...</p>
            </div>
        </div>
    );
}

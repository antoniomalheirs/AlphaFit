// src/features/dashboard/components/ProviderDashboard.tsx
"use client";

import { motion } from "framer-motion";
import Link from "next/link";
import {
    Users,
    MessageSquare,
    Activity,
    Dumbbell,
    Plus,
    UserPlus,
    ClipboardPenLine,
    ArrowRight,
    CheckCircle,
    Loader2,
} from "lucide-react";
import { type Role } from "@/features/auth/roles";
import useSWR from "swr";
import { getProviderClientTaskStats } from "@/features/clients/api";
import { useFeedbackThreads } from "@/features/feedback/useFeedbackThreads";
import TodoClient from "@/components/TodoClient";
import { ErrorState } from "@/components/states/AsyncStates";

type Props = {
    userId: string;
    role: Role;
    userName?: string | null;
};

const QUICK_ACTIONS = [
    { label: "Criar treino", mobileLabel: "Treino", href: "/client-tasks", icon: Plus, color: "primary" },
    { label: "Cadastrar aluno", mobileLabel: "Aluno", href: "/clients", icon: UserPlus, color: "emerald" },
    { label: "Nova avaliação", mobileLabel: "Avaliação", href: "/client-assessments", icon: ClipboardPenLine, color: "amber" },
];

export default function ProviderDashboard({ userId, userName }: Props) {
    const greeting = getGreeting();

    const {
        data: dashboardStats,
        error: statsError,
        isLoading: loadingClients,
        mutate: refreshStats,
    } = useSWR(
        ["provider-dashboard-stats", userId],
        getProviderClientTaskStats
    );
    const {
        threads,
        hasData: hasFeedbackData,
        loading: loadingFeedback,
        error: feedbackError,
        refresh: refreshFeedback,
    } = useFeedbackThreads();

    const statsUnavailable = Boolean(statsError && !dashboardStats);
    const feedbackUnavailable = Boolean(feedbackError && !hasFeedbackData);

    const activeClients = dashboardStats?.activeClients ?? 0;
    const totalClients = dashboardStats?.totalClients ?? 0;
    const totalTasks = dashboardStats?.totalTasks ?? 0;
    const pendingTasks = dashboardStats?.pendingTasks ?? 0;
    const completedTasks = dashboardStats?.completedTasks ?? 0;
    const completedTaskPercent = totalTasks > 0
        ? Math.round((completedTasks / totalTasks) * 100)
        : 0;

    // Unread feedback (messages from clients that haven't been replied)
    const unreadFeedback = threads.filter(t => t.messages?.[0]?.isFromClient).length;

    // Recent activity from feedback threads
    const recentActivity = threads.slice(0, 3).map((thread) => {
        const latestMessage = thread.messages?.[0];
        const needsReply = Boolean(latestMessage?.isFromClient);
        const studentName = thread.client?.name ?? "Aluno";

        return {
            id: thread.id,
            type: needsReply ? "feedback" : "replied",
            text: needsReply ? `Novo feedback de ${studentName}` : `Resposta enviada para ${studentName}`,
            detail: thread.clientTask?.title ?? "Conversa geral",
            time: latestMessage?.createdAt ? formatRelativeTime(latestMessage.createdAt) : null,
        };
    });

    return (
        <div className="space-y-4 lg:space-y-8">
            {/* Hero Section */}
            <motion.section
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                className="rounded-xl border border-primary/20 bg-gradient-to-br from-primary/5 via-surface to-surface p-4 lg:rounded-2xl lg:p-8"
            >
                <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                    <div className="space-y-2 sm:space-y-3">
                        <motion.div
                            initial={{ opacity: 0, scale: 0.9 }}
                            animate={{ opacity: 1, scale: 1 }}
                            transition={{ delay: 0.1 }}
                            className="inline-flex items-center gap-1.5 sm:gap-2 rounded-full bg-primary/10 px-2.5 py-1 text-[10px] sm:text-xs font-semibold text-primary"
                        >
                            <Activity className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
                            Painel do Treinador
                        </motion.div>
                        <h1 className="text-xl sm:text-2xl lg:text-3xl font-bold text-foreground">
                            {greeting}, {userName ?? "Coach"}! 👋
                        </h1>
                        <p className="text-sm text-muted-foreground max-w-xl hidden sm:block">
                            Gerencie seus alunos, acompanhe treinos e monitore a evolução de cada um.
                        </p>
                    </div>

                    {/* Quick Actions - horizontal scroll on mobile */}
                    <div className="flex gap-2 overflow-x-auto pb-1 -mb-1 scrollbar-none">
                        {QUICK_ACTIONS.map((action, index) => {
                            const Icon = action.icon;
                            return (
                                <motion.div
                                    key={action.label}
                                    initial={{ opacity: 0, y: 10 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    transition={{ delay: 0.15 + index * 0.05 }}
                                    className="shrink-0"
                                >
                                    <Link
                                        href={action.href}
                                        className={`inline-flex min-h-11 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-2 text-xs font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 active:scale-95 sm:gap-2 sm:rounded-xl sm:px-4 sm:text-sm ${action.color === "primary"
                                            ? "bg-primary text-primary-foreground shadow-lg shadow-primary/25"
                                            : action.color === "emerald"
                                                ? "bg-emerald-500/10 text-emerald-600 border border-emerald-500/30"
                                                : "bg-amber-500/10 text-amber-600 border border-amber-500/30"
                                            }`}
                                    >
                                        <Icon className="h-4 w-4" />
                                        <span className="hidden sm:inline">{action.label}</span>
                                        <span className="sm:hidden">{action.mobileLabel}</span>
                                    </Link>
                                </motion.div>
                            );
                        })}
                    </div>
                </div>
            </motion.section>

            {/* Stats Grid - 2x2 on mobile */}
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 sm:gap-4">
                <StatsCard
                    icon={Users}
                    label="Alunos ativos"
                    fullLabel="Alunos ativos"
                    value={statsUnavailable ? "—" : activeClients}
                    trend={statsUnavailable ? undefined : `${totalClients} no total`}
                    color="primary"
                    delay={0.05}
                    loading={loadingClients}
                />
                <StatsCard
                    icon={Dumbbell}
                    label="Treinos concluídos"
                    fullLabel="Progresso dos treinos"
                    value={statsUnavailable ? "—" : `${completedTasks}/${totalTasks}`}
                    trend={statsUnavailable
                        ? undefined
                        : totalTasks > 0
                            ? `${pendingTasks} pendentes · ${completedTaskPercent}% concluídos`
                            : "Nenhum treino cadastrado"}
                    color="emerald"
                    delay={0.1}
                    loading={loadingClients}
                />
                <StatsCard
                    icon={MessageSquare}
                    label="Responder"
                    fullLabel="Feedback aguardando resposta"
                    value={feedbackUnavailable ? "—" : unreadFeedback}
                    color="rose"
                    delay={0.15}
                    loading={loadingFeedback}
                />
            </div>

            {statsUnavailable && (
                <ErrorState
                    title="Não foi possível carregar os indicadores do painel."
                    description="Tente atualizar os dados para ver os números de alunos e treinos."
                    onRetry={() => void refreshStats()}
                />
            )}

            {/* Main Content Grid - stack on mobile */}
            <div className="grid gap-4 lg:gap-6 lg:grid-cols-[2fr_1fr]">
                {/* Activity Section */}
                <motion.section
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.25 }}
                    className="rounded-xl border border-border-subtle bg-surface p-4 lg:rounded-2xl lg:p-6"
                >
                    <div className="flex items-center justify-between mb-4 sm:mb-6">
                        <div className="flex items-center gap-2 sm:gap-3">
                            <div className="h-8 w-8 sm:h-10 sm:w-10 rounded-lg sm:rounded-xl bg-primary/10 flex items-center justify-center">
                                <Activity className="h-4 w-4 sm:h-5 sm:w-5 text-primary" />
                            </div>
                            <div>
                                <h2 className="font-semibold text-sm sm:text-base text-foreground">Conversas recentes</h2>
                                <p className="text-[10px] sm:text-xs text-muted-foreground hidden sm:block">Feedback de alunos e respostas enviadas</p>
                            </div>
                        </div>
                        <Link
                            href="/feedback"
                            className="inline-flex min-h-11 items-center gap-1 rounded-lg px-2 text-sm font-medium text-primary transition hover:bg-primary/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 active:text-primary/70"
                        >
                            Ver mensagens <ArrowRight aria-hidden="true" className="h-3 w-3" />
                        </Link>
                    </div>

                    {loadingFeedback ? (
                        <div role="status" className="flex items-center justify-center gap-2 py-6 text-sm text-muted-foreground sm:py-8">
                            <Loader2 aria-hidden="true" className="h-5 w-5 animate-spin sm:h-6 sm:w-6" />
                            Carregando atividade...
                        </div>
                    ) : feedbackUnavailable ? (
                        <ErrorState
                            title="Não foi possível carregar a atividade recente."
                            description="Tente novamente para buscar as últimas atualizações dos alunos."
                            onRetry={() => void refreshFeedback()}
                        />
                    ) : recentActivity.length === 0 ? (
                        <div role="status" className="py-6 text-center sm:py-8">
                            <p className="text-sm text-muted-foreground">Ainda não há conversas recentes.</p>
                            <Link href="/feedback" className="mt-3 inline-flex min-h-11 items-center rounded-lg px-3 text-sm font-medium text-primary transition hover:bg-primary/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
                                Abrir mensagens
                            </Link>
                        </div>
                    ) : (
                        <div className="space-y-2 sm:space-y-3">
                            {recentActivity.map((activity, index) => (
                                <motion.div
                                    key={activity.id}
                                    initial={{ opacity: 0, x: -10 }}
                                    animate={{ opacity: 1, x: 0 }}
                                    transition={{ delay: 0.3 + index * 0.05 }}
                                    className="flex items-center gap-3 rounded-lg sm:rounded-xl border border-border-subtle/60 bg-surface-muted/30 p-3 sm:p-4"
                                >
                                    <div className={`h-8 w-8 sm:h-10 sm:w-10 rounded-lg sm:rounded-xl flex items-center justify-center shrink-0 ${activity.type === "feedback" ? "bg-primary/10" : "bg-emerald-500/10"
                                        }`}>
                                        {activity.type === "feedback" ? (
                                            <MessageSquare className="h-4 w-4 sm:h-5 sm:w-5 text-primary" />
                                        ) : (
                                            <CheckCircle className="h-4 w-4 sm:h-5 sm:w-5 text-emerald-500" />
                                        )}
                                    </div>
                                    <div className="flex-1 min-w-0">
                                        <p className="text-xs sm:text-sm text-foreground truncate">{activity.text}</p>
                                        <p className="text-xs text-muted-foreground truncate">
                                            {activity.detail}{activity.time ? ` · ${activity.time}` : ""}
                                        </p>
                                    </div>
                                </motion.div>
                            ))}
                        </div>
                    )}
                </motion.section>

                <div className="space-y-4 lg:space-y-6">
                    <motion.div
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.28 }}
                    >
                        <TodoClient />
                    </motion.div>

                </div>
            </div>
        </div>
    );
}

// Helper Components
function StatsCard({
    icon: Icon,
    label,
    fullLabel,
    value,
    trend,
    color,
    delay,
    loading,
}: {
    icon: React.ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
    label: string;
    fullLabel: string;
    value: number | string;
    trend?: string;
    color: string;
    delay: number;
    loading?: boolean;
}) {
    const colorClasses: Record<string, string> = {
        primary: "bg-primary/10 text-primary border-primary/20",
        emerald: "bg-emerald-500/10 text-emerald-500 border-emerald-500/20",
        amber: "bg-amber-500/10 text-amber-500 border-amber-500/20",
        rose: "bg-rose-500/10 text-rose-500 border-rose-500/20",
    };

    return (
        <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay }}
            className={`rounded-xl border ${colorClasses[color]} p-3 lg:rounded-2xl lg:p-5`}
        >
            <div className="flex items-center gap-2 sm:gap-3 mb-2 sm:mb-3">
                <Icon aria-hidden={true} className="h-4 w-4 sm:h-5 sm:w-5" />
                <span className="text-xs font-medium text-muted-foreground sm:hidden">{label}</span>
                <span className="text-xs font-medium text-muted-foreground hidden sm:inline">{fullLabel}</span>
            </div>
            {loading ? (
                <div role="status" className="flex items-center gap-2">
                    <Loader2 aria-hidden="true" className="h-5 w-5 animate-spin sm:h-6 sm:w-6" />
                    <span className="sr-only">Carregando {fullLabel.toLowerCase()}</span>
                </div>
            ) : (
                <p className="text-2xl sm:text-3xl font-bold text-foreground">{value}</p>
            )}
            {trend && !loading && <p className="text-xs text-muted-foreground mt-0.5 sm:mt-1 truncate">{trend}</p>}
        </motion.div>
    );
}

function getGreeting(): string {
    const hour = new Date().getHours();
    if (hour < 12) return "Bom dia";
    if (hour < 18) return "Boa tarde";
    return "Boa noite";
}

function formatRelativeTime(date: Date | string): string {
    const now = new Date();
    const d = new Date(date);
    const diffMs = now.getTime() - d.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMins / 60);
    const diffDays = Math.floor(diffHours / 24);

    if (diffMins < 1) return "agora";
    if (diffMins < 60) return `há ${diffMins}min`;
    if (diffHours < 24) return `há ${diffHours}h`;
    if (diffDays === 1) return "ontem";
    return `há ${diffDays} dias`;
}

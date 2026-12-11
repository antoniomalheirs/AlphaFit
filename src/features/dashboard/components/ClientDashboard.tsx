// src/features/dashboard/components/ClientDashboard.tsx
"use client";

import { motion, AnimatePresence } from "framer-motion";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import useSWR from "swr";
import {
    Dumbbell,
    Calendar,
    TrendingUp,
    MessageSquare,
    Activity,
    Clock,
    CheckCircle,
    Target,
    ArrowRight,
    Star,
    Trophy,
    Loader2,
    X,
} from "lucide-react";
import { useMyTasks } from "@/features/tasks/useMyTasks";
import { useFeedbackThreads } from "@/features/feedback/useFeedbackThreads";
import { ErrorState } from "@/components/states/AsyncStates";
import TodoClient from "@/components/TodoClient";
import type { DayKey, ClientTask } from "@/features/tasks/types";
import { apiGet } from "@/lib/apiClient";

type Props = {
    userId: string;
    userName?: string | null;
};

const DAY_KEYS: DayKey[] = ["MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY", "SUNDAY"];
const DAY_LABELS = ["Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado", "Domingo"];
const DAY_LABELS_SHORT = ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"];

type CalendarSessionSummary = {
    scheduledAt: string;
    status: string;
    taskTitle: string;
};

type CalendarSessionResponse = {
    days: Array<{ sessions: CalendarSessionSummary[] }>;
};

function formatCalendarDateKey(date: Date) {
    return date.toISOString().slice(0, 10);
}

function formatLocalDateKey(date: Date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
}

function formatSessionDateTime(dateIso: string) {
    const date = new Date(dateIso);
    const day = date.toLocaleDateString("pt-BR", {
        weekday: "long",
        day: "2-digit",
        month: "long",
    });
    const time = date.toLocaleTimeString("pt-BR", {
        hour: "2-digit",
        minute: "2-digit",
    });
    return `${day} às ${time}`;
}

function getTodayKey(): DayKey {
    const day = new Date().getDay();
    const map: Record<number, DayKey> = {
        0: "SUNDAY",
        1: "MONDAY",
        2: "TUESDAY",
        3: "WEDNESDAY",
        4: "THURSDAY",
        5: "FRIDAY",
        6: "SATURDAY",
    };
    return map[day] ?? "MONDAY";
}

export default function ClientDashboard({ userName }: Props) {
    const router = useRouter();
    const greeting = getGreeting();
    const todayKey = getTodayKey();
    const todayDateKey = formatLocalDateKey(new Date());

    // Modal state for task selection
    const [showTaskModal, setShowTaskModal] = useState(false);
    const taskModalRef = useRef<HTMLDivElement>(null);
    const closeTaskModalRef = useRef<HTMLButtonElement>(null);

    useEffect(() => {
        if (!showTaskModal) return;

        const previouslyFocused = document.activeElement instanceof HTMLElement
            ? document.activeElement
            : null;
        closeTaskModalRef.current?.focus();

        function handleModalKeyDown(event: KeyboardEvent) {
            if (event.key === "Escape") {
                event.preventDefault();
                setShowTaskModal(false);
                return;
            }

            if (event.key !== "Tab" || !taskModalRef.current) return;
            const focusable = taskModalRef.current.querySelectorAll<HTMLElement>(
                'button:not([disabled]), a[href], input:not([disabled]), [tabindex]:not([tabindex="-1"])'
            );
            if (focusable.length === 0) return;

            const first = focusable[0];
            const last = focusable[focusable.length - 1];
            if (event.shiftKey && document.activeElement === first) {
                event.preventDefault();
                last.focus();
            } else if (!event.shiftKey && document.activeElement === last) {
                event.preventDefault();
                first.focus();
            }
        }

        document.addEventListener("keydown", handleModalKeyDown);
        return () => {
            document.removeEventListener("keydown", handleModalKeyDown);
            previouslyFocused?.focus();
        };
    }, [showTaskModal]);

    // Real data hooks
    const {
        tasks,
        hasData: hasTasksData,
        loading: loadingTasks,
        error: tasksError,
        refresh: refreshTasks,
    } = useMyTasks();
    const {
        threads,
        hasData: hasFeedbackData,
        loading: loadingFeedback,
        error: feedbackError,
        refresh: refreshFeedback,
    } = useFeedbackThreads();
    const tasksUnavailable = Boolean(tasksError && !hasTasksData);
    const feedbackUnavailable = Boolean(feedbackError && !hasFeedbackData);

    const calendarRange = useMemo(() => {
        const start = new Date();
        start.setUTCHours(0, 0, 0, 0);
        const end = new Date(start);
        end.setUTCDate(end.getUTCDate() + 14);
        return {
            start: formatCalendarDateKey(start),
            end: formatCalendarDateKey(end),
        };
    }, []);
    const calendarKey = `/api/calendar?startDate=${calendarRange.start}&endDate=${calendarRange.end}`;
    const { data: calendarData, error: calendarError } = useSWR<CalendarSessionResponse>(
        calendarKey,
        (url: string) => apiGet<CalendarSessionResponse>(url),
        { revalidateOnFocus: true }
    );

    // Calculate week progress
    const weekProgress = useMemo(() => {
        return DAY_KEYS.map((dayKey, index) => {
            const isToday = dayKey === todayKey;
            const tasksForDay = tasks.filter(t => t.daysOfWeek?.includes(dayKey));
            const completed = tasksForDay.every(t => {
                const dailyDone = t.dailyDone as Record<string, boolean> | null;
                return dailyDone?.[dayKey] === true;
            }) && tasksForDay.length > 0;

            return {
                day: DAY_LABELS[index],
                dayShort: DAY_LABELS_SHORT[index],
                completed,
                isToday,
                hasTasks: tasksForDay.length > 0,
            };
        });
    }, [tasks, todayKey]);

    // Calculate stats
    const completedThisMonth = useMemo(() => {
        return tasks.filter(t => t.done).length;
    }, [tasks]);

    // Today's tasks
    const allTodaysTasks = useMemo(() => {
        return tasks.filter(t => t.daysOfWeek?.includes(todayKey));
    }, [tasks, todayKey]);
    const todaysTasks = useMemo(() => allTodaysTasks
        .slice()
        .sort((a, b) => Number(a.dailyDone?.[todayKey] === true) - Number(b.dailyDone?.[todayKey] === true))
        .slice(0, 4), [allTodaysTasks, todayKey]);

    const nextWorkout = (() => {
        const todayIndex = DAY_KEYS.indexOf(todayKey);

        for (let offset = 1; offset <= DAY_KEYS.length; offset += 1) {
            const dayIndex = (todayIndex + offset) % DAY_KEYS.length;
            const dayKey = DAY_KEYS[dayIndex];
            const dayTasks = tasks.filter((task) => task.daysOfWeek?.includes(dayKey));

            if (dayTasks.length > 0) {
                const [year, month, day] = todayDateKey.split("-").map(Number);
                const dateKey = formatLocalDateKey(new Date(year, month - 1, day + offset));
                const relativeDay = offset === 1
                    ? "amanhã"
                    : offset === DAY_KEYS.length
                        ? "na próxima semana"
                        : `em ${offset} dias`;

                return {
                    dayLabel: DAY_LABELS[dayIndex],
                    relativeDay,
                    dateKey,
                    tasks: dayTasks,
                };
            }
        }

        return null;
    })();

    const now = new Date().valueOf();
    const nextAgendaSession = useMemo(() => {
        return calendarData?.days
            .flatMap((day) => day.sessions)
            .filter((session) =>
                (session.status === "SCHEDULED" || session.status === "RESCHEDULED") &&
                new Date(session.scheduledAt).getTime() >= now
            )
            .sort((a, b) => new Date(a.scheduledAt).getTime() - new Date(b.scheduledAt).getTime())[0] ?? null;
    }, [calendarData, now]);
    const showAgendaSession = Boolean(
        nextAgendaSession &&
        (!nextWorkout || formatLocalDateKey(new Date(nextAgendaSession.scheduledAt)) <= nextWorkout.dateKey)
    );

    // Pending feedback count
    const pendingFeedback = threads.filter(t =>
        t.messages?.[0]?.isFromClient === false
    ).length;

    // Handle task selection for feedback
    const handleTaskSelect = (task: ClientTask) => {
        setShowTaskModal(false);
        router.push(`/feedback?taskId=${task.id}`);
    };

    return (
        <div className="space-y-4 lg:space-y-6">
            {/* Hero Section - Compact on mobile */}
            <motion.section
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                className="rounded-xl border border-primary/20 bg-gradient-to-br from-primary/10 via-surface to-surface p-4 lg:rounded-2xl lg:p-8"
            >
                <div className="flex items-start justify-between gap-4">
                    <div className="space-y-1.5 sm:space-y-3 min-w-0">
                        <motion.div
                            initial={{ opacity: 0, scale: 0.9 }}
                            animate={{ opacity: 1, scale: 1 }}
                            transition={{ delay: 0.1 }}
                            className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-2 py-0.5 sm:px-3 sm:py-1 text-[10px] sm:text-xs font-semibold text-primary"
                        >
                            <Activity className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
                            Portal do Aluno
                        </motion.div>
                        <h1 className="text-lg sm:text-2xl lg:text-3xl font-bold text-foreground">
                            {greeting}, {userName ?? "Aluno"}! 💪
                        </h1>
                        <p className="text-xs sm:text-sm text-muted-foreground max-w-xl hidden sm:block">
                            Acompanhe seus treinos e mantenha a consistência para atingir seus objetivos.
                        </p>
                    </div>

                    {/* Gamification details already appear in the shared header; use this space for a direct path to goals. */}
                    <Link
                        href="/conquistas"
                        aria-label="Ver conquistas, sequência e próximos marcos"
                        className="inline-flex min-h-12 shrink-0 items-center gap-2 rounded-xl border border-primary/30 bg-primary/5 px-3 text-primary transition hover:bg-primary/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 sm:gap-3 sm:rounded-2xl sm:px-4"
                    >
                        <Trophy aria-hidden="true" className="h-4 w-4 sm:h-5 sm:w-5" />
                        <span className="text-left text-xs font-semibold sm:text-sm">
                            <span className="block">Metas e conquistas</span>
                            <span className="block text-[10px] font-normal text-muted-foreground sm:text-xs">Ver próximos marcos</span>
                        </span>
                        <ArrowRight aria-hidden="true" className="h-3.5 w-3.5" />
                    </Link>
                </div>
            </motion.section>

            {/* Week Progress - Compact on mobile */}
            <motion.section
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.15 }}
                className="rounded-xl border border-border-subtle bg-surface p-3 lg:rounded-2xl lg:p-6"
            >
                <div className="flex items-center justify-between mb-3 sm:mb-4">
                    <div className="flex items-center gap-2 sm:gap-3">
                        <div className="h-8 w-8 sm:h-10 sm:w-10 rounded-lg sm:rounded-xl bg-primary/10 flex items-center justify-center">
                            <Calendar className="h-4 w-4 sm:h-5 sm:w-5 text-primary" />
                        </div>
                        <div>
                            <h2 className="font-semibold text-sm sm:text-base text-foreground">Treinos da semana</h2>
                            <p className="text-[10px] sm:text-xs text-muted-foreground">Programação semanal</p>
                        </div>
                    </div>
                    <Link
                        href="/calendar"
                        className="inline-flex min-h-11 shrink-0 items-center gap-1 rounded-lg px-2 text-xs font-medium text-primary transition hover:bg-primary/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary sm:gap-1.5 sm:px-3 sm:text-sm"
                    >
                        Ver agenda
                        <ArrowRight aria-hidden="true" className="h-3.5 w-3.5" />
                    </Link>
                </div>

                <div
                    role="list"
                    aria-label="Progresso dos treinos na semana"
                    aria-busy={loadingTasks}
                    className="grid grid-cols-7 gap-1.5 sm:gap-2"
                >
                    {weekProgress.map((day, index) => (
                        <motion.div
                            key={day.day}
                            role="listitem"
                            aria-label={`${day.day}${day.isToday ? ", hoje" : ""}${loadingTasks ? "" : `: ${tasksUnavailable ? "dados indisponíveis" : day.completed ? "treino concluído" : day.hasTasks ? "treino pendente" : "sem treino"}`}`}
                            initial={{ opacity: 0, y: 10 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ delay: 0.2 + index * 0.03 }}
                            className={`rounded-lg sm:rounded-xl p-2 sm:p-3 text-center transition ${tasksUnavailable
                                ? "bg-surface-muted/50 border border-border-subtle"
                                : day.completed
                                ? "bg-emerald-500/10 border border-emerald-500/30"
                                : day.isToday
                                    ? "bg-primary/10 border-2 border-primary"
                                    : day.hasTasks
                                        ? "bg-surface-muted/50 border border-amber-500/30"
                                        : "bg-surface-muted/50 border border-border-subtle"
                                }`}
                        >
                            <p className="text-[10px] sm:text-xs font-medium text-muted-foreground mb-0.5 sm:mb-1">
                                <span className="hidden sm:inline">{day.day}</span>
                                <span className="sm:hidden">{day.dayShort}</span>
                            </p>
                            {loadingTasks ? (
                                <div aria-hidden="true" className="mx-auto h-3 w-3 rounded-full bg-surface-muted animate-pulse sm:h-4 sm:w-4" />
                            ) : tasksUnavailable ? (
                                <span aria-hidden="true" className="text-muted-foreground">—</span>
                            ) : day.completed ? (
                                <CheckCircle className="h-4 w-4 sm:h-5 sm:w-5 text-emerald-500 mx-auto" />
                            ) : day.isToday ? (
                                <Target className="h-4 w-4 sm:h-5 sm:w-5 text-primary mx-auto" />
                            ) : day.hasTasks ? (
                                <Clock className="h-4 w-4 sm:h-5 sm:w-5 text-amber-500 mx-auto" />
                            ) : (
                                <Clock className="h-4 w-4 sm:h-5 sm:w-5 text-muted-foreground/40 mx-auto" />
                            )}
                        </motion.div>
                    ))}
                </div>
            </motion.section>

            {/* Stats Row - 3 columns on mobile too */}
            <div aria-busy={loadingTasks || loadingFeedback} className="grid grid-cols-3 gap-2 sm:gap-4">
                <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.25 }}
                    className="rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-3 lg:rounded-2xl lg:p-5"
                >
                    <div className="flex items-center gap-2 mb-2 sm:mb-3">
                        <div className="h-7 w-7 sm:h-10 sm:w-10 rounded-lg sm:rounded-xl bg-emerald-500/10 flex items-center justify-center">
                            <CheckCircle className="h-4 w-4 sm:h-5 sm:w-5 text-emerald-500" />
                        </div>
                    </div>
                    {loadingTasks ? (
                        <div aria-hidden="true" className="h-8 w-10 rounded-lg bg-surface-muted animate-pulse" />
                    ) : tasksUnavailable ? (
                        <span aria-label="Dados de treino indisponíveis" className="text-2xl font-bold text-foreground">—</span>
                    ) : (
                        <p className="text-2xl sm:text-3xl font-bold text-foreground">{tasks.length}</p>
                    )}
                    <p className="text-[11px] sm:text-xs text-muted-foreground mt-0.5">Treinos</p>
                </motion.div>

                <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.3 }}
                    className="rounded-xl border border-primary/30 bg-primary/5 p-3 lg:rounded-2xl lg:p-5"
                >
                    <div className="flex items-center gap-2 mb-2 sm:mb-3">
                        <div className="h-7 w-7 sm:h-10 sm:w-10 rounded-lg sm:rounded-xl bg-primary/10 flex items-center justify-center">
                            <TrendingUp className="h-4 w-4 sm:h-5 sm:w-5 text-primary" />
                        </div>
                    </div>
                    {loadingTasks ? (
                        <div aria-hidden="true" className="h-8 w-10 rounded-lg bg-surface-muted animate-pulse" />
                    ) : tasksUnavailable ? (
                        <span aria-label="Dados de treino indisponíveis" className="text-2xl font-bold text-foreground">—</span>
                    ) : (
                        <p className="text-2xl sm:text-3xl font-bold text-foreground">{completedThisMonth}</p>
                    )}
                    <p className="text-[11px] sm:text-xs text-muted-foreground mt-0.5">Concluídos</p>
                </motion.div>

                <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.35 }}
                    className="rounded-xl sm:rounded-2xl border border-amber-500/30 bg-amber-500/5 transition-colors hover:border-amber-500/50"
                >
                    <Link
                        href="/feedback"
                        aria-label="Abrir conversas e respostas pendentes"
                        className="block rounded-xl p-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-inset lg:rounded-2xl lg:p-5"
                    >
                        <div className="flex items-center gap-2 mb-2 sm:mb-3">
                            <div className="h-7 w-7 sm:h-10 sm:w-10 rounded-lg sm:rounded-xl bg-amber-500/10 flex items-center justify-center">
                                <MessageSquare className="h-4 w-4 sm:h-5 sm:w-5 text-amber-500" />
                            </div>
                        </div>
                        {loadingFeedback ? (
                            <div aria-hidden="true" className="h-8 w-10 rounded-lg bg-surface-muted animate-pulse" />
                        ) : feedbackUnavailable ? (
                            <span aria-label="Dados de mensagens indisponíveis" className="text-2xl font-bold text-foreground">—</span>
                        ) : (
                            <p className="text-2xl sm:text-3xl font-bold text-foreground">{pendingFeedback}</p>
                        )}
                        <p className="text-[11px] sm:text-xs text-muted-foreground mt-0.5">Para responder</p>
                    </Link>
                </motion.div>
            </div>

            {feedbackUnavailable && (
                <ErrorState
                    title="Não foi possível carregar mensagens"
                    description="Suas conversas não estão disponíveis no momento."
                    onRetry={() => void refreshFeedback()}
                />
            )}

            {/* Today's Workout - Full width on mobile */}
            <motion.section
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.4 }}
                className="rounded-xl border border-border-subtle bg-surface p-4 lg:rounded-2xl lg:p-6"
            >
                <div className="flex items-center justify-between mb-4 sm:mb-6">
                    <div className="flex items-center gap-2 sm:gap-3">
                        <div className="h-8 w-8 sm:h-10 sm:w-10 rounded-lg sm:rounded-xl bg-primary/10 flex items-center justify-center">
                            <Dumbbell className="h-4 w-4 sm:h-5 sm:w-5 text-primary" />
                        </div>
                        <div>
                            <h2 className="font-semibold text-sm sm:text-base text-foreground">Treino de Hoje</h2>
                            {!loadingTasks && allTodaysTasks.length > todaysTasks.length && (
                                <p className="text-[10px] sm:text-xs text-muted-foreground">
                                    Mostrando {todaysTasks.length} de {allTodaysTasks.length} treinos; pendentes primeiro.
                                </p>
                            )}
                        </div>
                    </div>
                    <Link
                        href="/client-tasks"
                        className="inline-flex min-h-11 items-center gap-1.5 rounded-lg bg-primary px-3 text-xs font-medium text-primary-foreground transition hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 sm:gap-2 sm:rounded-xl sm:px-4 sm:text-sm"
                    >
                        Ver todos
                        <ArrowRight className="h-3 w-3 sm:h-4 sm:w-4" />
                    </Link>
                </div>

                {loadingTasks ? (
                    <div className="flex items-center justify-center py-6 sm:py-8">
                        <Loader2 className="h-5 w-5 sm:h-6 sm:w-6 animate-spin text-muted-foreground" />
                    </div>
                ) : tasksUnavailable ? (
                    <ErrorState
                        title="Não foi possível carregar treinos"
                        description="Os treinos de hoje não estão disponíveis no momento."
                        onRetry={() => void refreshTasks()}
                    />
                ) : todaysTasks.length === 0 ? (
                    <div className="rounded-xl border border-border-subtle/60 bg-surface-muted/30 px-4 py-5 text-center sm:py-6">
                        {showAgendaSession && nextAgendaSession ? (
                            <>
                                <p className="text-sm font-semibold text-foreground">Próxima sessão na agenda</p>
                                <p className="mt-1 text-xs capitalize text-muted-foreground">
                                    {formatSessionDateTime(nextAgendaSession.scheduledAt)}
                                </p>
                                <p className="mt-1 text-sm text-foreground">{nextAgendaSession.taskTitle}</p>
                                <Link
                                    href="/calendar"
                                    className="mt-3 inline-flex min-h-11 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold text-primary transition hover:bg-primary/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary sm:text-sm"
                                >
                                    Abrir agenda
                                    <ArrowRight aria-hidden="true" className="h-3.5 w-3.5" />
                                </Link>
                            </>
                        ) : nextWorkout ? (
                            <>
                                <p className="text-sm font-semibold text-foreground">
                                    Próximo treino: {nextWorkout.dayLabel} ({nextWorkout.relativeDay})
                                </p>
                                <p className="mt-1 text-xs text-muted-foreground">
                                    {nextWorkout.tasks.slice(0, 2).map((task) => task.title).join(" · ")}
                                    {nextWorkout.tasks.length > 2 ? ` e outros ${nextWorkout.tasks.length - 2} treinos` : ""}
                                </p>
                                {calendarError && (
                                    <p className="mt-2 text-xs text-muted-foreground">
                                        Não foi possível atualizar as sessões da agenda; esta é a rotina semanal.
                                    </p>
                                )}
                            </>
                        ) : (
                            <div className="space-y-2">
                                <p className="text-xs text-muted-foreground sm:text-sm">
                                    {calendarError
                                        ? "Não foi possível consultar as sessões da agenda agora."
                                        : tasks.length === 0
                                    ? "Seu treinador ainda não atribuiu treinos."
                                            : "Não há treinos programados para os próximos dias. Consulte seu plano pelo botão acima."}
                                </p>
                                <Link
                                    href="/calendar"
                                    className="inline-flex min-h-11 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold text-primary transition hover:bg-primary/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary sm:text-sm"
                                >
                                    Conferir agenda
                                    <ArrowRight aria-hidden="true" className="h-3.5 w-3.5" />
                                </Link>
                            </div>
                        )}
                    </div>
                ) : (
                    <div className="space-y-2 sm:space-y-3">
                        {todaysTasks.map((task) => (
                        <WorkoutTask key={task.id} title={task.title} done={task.dailyDone?.[todayKey] === true} />
                        ))}
                    </div>
                )}
            </motion.section>

            {/* Personal Todos - Added for E2E Coverage & Feature Completeness */}
            <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.42 }}
            >
                <TodoClient />
            </motion.div>

            {/* Quick Actions - Horizontal scroll on mobile */}
            <motion.section
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.45 }}
                className="rounded-xl border border-border-subtle bg-surface p-4 lg:rounded-2xl lg:p-6"
            >
                <h3 className="mb-3 text-sm font-semibold text-foreground sm:mb-4 sm:text-base">Tem uma dúvida sobre um treino?</h3>
                <button
                    type="button"
                    onClick={() => setShowTaskModal(true)}
                    className="inline-flex min-h-12 items-center gap-2 rounded-xl border border-border-subtle/60 bg-surface-muted/30 p-3 transition hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
                >
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-500">
                        <MessageSquare className="h-4 w-4" />
                    </div>
                    <span className="text-sm font-medium text-foreground">Escolher treino</span>
                </button>
            </motion.section>

            {/* Motivation - Hidden on very small screens */}
            <motion.section
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.5 }}
                className="hidden lg:block rounded-2xl border border-emerald-500/30 bg-gradient-to-br from-emerald-500/10 to-transparent p-6"
            >
                <div className="flex items-center gap-3 mb-3">
                    <Star className="h-5 w-5 text-emerald-500" />
                    <h3 className="font-semibold text-foreground">Continue Assim!</h3>
                </div>
                <p className="text-sm text-muted-foreground">
                    Você está no caminho certo! Manter a consistência é o segredo para resultados duradouros.
                </p>
            </motion.section>

            {/* Task Selection Modal - Full screen on mobile */}
            <AnimatePresence>
                {showTaskModal && (
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center bg-black/60"
                        onClick={() => setShowTaskModal(false)}
                    >
                        <motion.div
                            ref={taskModalRef}
                            role="dialog"
                            aria-modal="true"
                            aria-labelledby="contact-trainer-title"
                            initial={{ opacity: 0, y: 100 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: 100 }}
                            transition={{ duration: 0.2 }}
                            className="w-full sm:max-w-md rounded-t-2xl sm:rounded-2xl border border-border-subtle bg-surface p-4 sm:p-6 shadow-xl max-h-[80vh] overflow-hidden flex flex-col"
                            style={{ paddingBottom: "env(safe-area-inset-bottom, 16px)" }}
                            onClick={(e) => e.stopPropagation()}
                        >
                            {/* Handle bar for mobile */}
                            <div className="w-10 h-1 bg-border-subtle rounded-full mx-auto mb-3 sm:hidden" />

                            <div className="flex items-center justify-between mb-4">
                                <div className="flex items-center gap-2 sm:gap-3">
                                    <div className="h-8 w-8 sm:h-10 sm:w-10 rounded-lg sm:rounded-xl bg-emerald-500/10 flex items-center justify-center">
                                        <MessageSquare className="h-4 w-4 sm:h-5 sm:w-5 text-emerald-500" />
                                    </div>
                                    <div>
                                        <h2 id="contact-trainer-title" className="font-semibold text-sm sm:text-base text-foreground">Falar com Treinador</h2>
                                        <p className="text-[10px] sm:text-xs text-muted-foreground">Selecione o treino</p>
                                    </div>
                                </div>
                                <button
                                    ref={closeTaskModalRef}
                                    type="button"
                                    onClick={() => setShowTaskModal(false)}
                                    aria-label="Fechar janela de contato"
                                    className="flex min-h-11 min-w-11 items-center justify-center rounded-lg transition hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                                >
                                    <X className="h-5 w-5 text-muted-foreground" />
                                </button>
                            </div>

                            <div className="overflow-y-auto flex-1 -mx-4 px-4 sm:mx-0 sm:px-0">
                                {loadingTasks ? (
                                    <div role="status" className="flex items-center justify-center gap-2 py-8 text-sm text-muted-foreground">
                                        <Loader2 aria-hidden="true" className="h-6 w-6 animate-spin text-primary" />
                                        Carregando treinos...
                                    </div>
                                ) : tasksUnavailable ? (
                                    <ErrorState
                                        title="Não foi possível carregar treinos"
                                        description="Os treinos não estão disponíveis no momento."
                                        onRetry={() => void refreshTasks()}
                                    />
                                ) : tasks.length === 0 ? (
                                    <div role="status" className="text-center py-8 text-sm text-muted-foreground">
                                        Nenhum treino atribuído.
                                    </div>
                                ) : (
                                    <div className="space-y-2">
                                        {tasks.map((task) => (
                                            <button
                                                type="button"
                                                key={task.id}
                                                onClick={() => handleTaskSelect(task)}
                                                className="flex min-h-14 w-full items-center gap-3 rounded-xl border border-border-subtle/60 bg-surface-muted/30 p-3 text-left transition hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 sm:p-4"
                                            >
                                                <div className={`h-9 w-9 sm:h-10 sm:w-10 rounded-lg flex items-center justify-center shrink-0 ${task.done ? "bg-emerald-500/10" : "bg-primary/10"
                                                    }`}>
                                                    <Dumbbell className={`h-4 w-4 sm:h-5 sm:w-5 ${task.done ? "text-emerald-500" : "text-primary"}`} />
                                                </div>
                                                <div className="flex-1 min-w-0">
                                                    <p className="text-sm font-medium text-foreground truncate">{task.title}</p>
                                                    <p className="text-[10px] sm:text-xs text-muted-foreground">
                                                        {task.done ? "Concluído" : "Em andamento"}
                                                    </p>
                                                </div>
                                                <ArrowRight className="h-4 w-4 text-muted-foreground shrink-0" />
                                            </button>
                                        ))}
                                    </div>
                                )}
                            </div>
                        </motion.div>
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
}

// Helper Components
function WorkoutTask({ title, done }: { title: string; done: boolean }) {
    return (
        <Link
            href="/client-tasks"
            aria-label={`${title}. ${done ? "Treino concluído" : "Treino pendente"}. Abrir treinos`}
            className="flex min-h-14 items-center gap-3 rounded-lg border border-border-subtle/60 bg-surface-muted/30 p-3 transition-colors hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 sm:rounded-xl sm:p-4"
        >
            <div className={`h-8 w-8 sm:h-10 sm:w-10 rounded-lg flex items-center justify-center shrink-0 ${done ? "bg-emerald-500/10" : "bg-primary/10"
                }`}>
                {done ? (
                    <CheckCircle className="h-4 w-4 sm:h-5 sm:w-5 text-emerald-500" />
                ) : (
                    <Dumbbell className="h-4 w-4 sm:h-5 sm:w-5 text-primary" />
                )}
            </div>
            <div className="flex-1 min-w-0">
                <p className={`text-sm font-medium truncate ${done ? "text-muted-foreground line-through" : "text-foreground"}`}>
                    {title}
                </p>
            </div>
            <span className={`shrink-0 text-xs font-medium ${done ? "text-emerald-600 dark:text-emerald-400" : "text-primary"}`}>
                {done ? "Concluído" : "Abrir treino"}
            </span>
        </Link>
    );
}

function getGreeting(): string {
    const hour = new Date().getHours();
    if (hour < 12) return "Bom dia";
    if (hour < 18) return "Boa tarde";
    return "Boa noite";
}

// src/features/tasks/components/TrainingCalendar.tsx
"use client";

import { Fragment, useState, useMemo, useCallback, useEffect, useRef } from "react";
import useSWR from "swr";
import { motion, AnimatePresence } from "framer-motion";
import {
    ChevronLeft,
    ChevronRight,
    Calendar as CalendarIcon,
    Plus,
    Clock,
    CheckCircle2,
    XCircle,
    RefreshCw,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/Skeleton";
import { ErrorState } from "@/components/states/AsyncStates";
import {
    SessionStatus,
    SESSION_STATUS_COLORS,
    SESSION_STATUS_LABELS,
} from "@/features/tasks/types";
import {
    TRAINING_TYPE_EMOJI,
    TrainingType,
} from "@/lib/trainingTypes";
import { formatDateISO, getMonthDates, getWeekDates, isSameDay, isToday } from "@/components/ui/Calendar";

export type CalendarView = "month" | "week" | "day";

export type CalendarSession = {
    id: number;
    scheduledAt: string;
    status: SessionStatus;
    clientTaskId: number;
    taskTitle: string;
    trainingType: string;
    clientName?: string;
    durationMinutes: number | null;
    exercises?: Array<{
        id: number;
        name: string;
        sets: number;
        reps: string;
        templateName?: string;
    }>;
};

type DaySummary = {
    date: string;
    sessions: CalendarSession[];
    totalSessions: number;
    completedCount: number;
    scheduledCount: number;
};

// Tipo da resposta interna (dentro de data)
type CalendarDataInner = {
    days: DaySummary[];
    summary: {
        total: number;
        completed: number;
        scheduled: number;
        skipped: number;
        cancelled: number;
        adherenceRate: number; // 0-100%
    };
};

// Tipo da resposta da API (envolta pelo httpResponses)
type CalendarApiResponse = {
    ok: boolean;
    requestId?: string;
    data: CalendarDataInner;
} | CalendarDataInner; // Suportar ambos formatos

const MONTHS_PT = [
    "Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho",
    "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"
];

const WEEKDAYS_PT = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
const WEEKDAYS_FULL_PT = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];
const SESSION_STATUS_DOT_COLORS: Record<SessionStatus, string> = {
    SCHEDULED: "bg-blue-400",
    COMPLETED: "bg-green-400",
    SKIPPED: "bg-amber-400",
    RESCHEDULED: "bg-purple-400",
    CANCELLED: "bg-red-400",
};

type TrainingCalendarProps = {
    clientId?: number;
    refreshTrigger?: number;
    onSessionClick?: (session: CalendarSession) => void;
    onAddSession?: (date: Date) => void;
    emptyStateDescription?: string;
    showClientName?: boolean;
};

import { getOfflineCalendarDays, isOfflineStorageAvailable, type OfflineCalendarDay } from "@/lib/offlineStore";

// Fetcher com fallback offline
async function fetcher(url: string) {
    try {
        const res = await fetch(url);
        if (!res.ok) throw new Error("Erro ao carregar calendário");
        return res.json();
    } catch (error) {
        // 📅 Offline fallback: try to load from IndexedDB
        if (isOfflineStorageAvailable()) {
            const urlParams = new URL(url, window.location.origin).searchParams;
            const startDate = urlParams.get('startDate') || undefined;
            const endDate = urlParams.get('endDate') || undefined;
            const clientIdParam = urlParams.get('clientId');
            const clientId = clientIdParam ? Number(clientIdParam) : undefined;

            const offlineDays = await getOfflineCalendarDays(startDate, endDate);

            if (offlineDays.length > 0) {
                // Filter sessions and recalculate counts
                const mappedDays = offlineDays.map((d: OfflineCalendarDay) => {
                    // Safety check for encrypted/malformed data
                    if (!d.sessions || !Array.isArray(d.sessions)) {
                        console.warn('[TrainingCalendar] Invalid day session data:', d.date);
                        return {
                            date: d.date,
                            sessions: [],
                            totalSessions: 0,
                            completedCount: 0,
                            scheduledCount: 0
                        };
                    }

                    const filteredSessions: OfflineCalendarDay["sessions"] = [];
                    let completedCount = 0;
                    let scheduledCount = 0;
                    for (const session of d.sessions) {
                        if (clientId && session.clientId !== clientId) continue;
                        filteredSessions.push(session);
                        if (session.status === "COMPLETED") completedCount++;
                        else if (session.status === "SCHEDULED") scheduledCount++;
                    }

                    return {
                        date: d.date,
                        sessions: filteredSessions,
                        totalSessions: filteredSessions.length,
                        completedCount,
                        scheduledCount,
                    };
                });

                const summary = mappedDays.reduce((totals, day) => ({
                    total: totals.total + day.totalSessions,
                    completed: totals.completed + day.completedCount,
                    scheduled: totals.scheduled + day.scheduledCount,
                }), { total: 0, completed: 0, scheduled: 0 });

                // Transform to API response format
                return {
                    days: mappedDays,
                    summary: {
                        total: summary.total,
                        completed: summary.completed,
                        scheduled: summary.scheduled,
                        skipped: 0,
                        cancelled: 0,
                        adherenceRate: 0,
                    }
                };
            }
        }
        throw error; // Re-throw if no offline data
    }
}

export default function TrainingCalendar({
    clientId,
    refreshTrigger = 0,
    onSessionClick,
    onAddSession,
    emptyStateDescription,
    showClientName = true,
}: TrainingCalendarProps) {
    const [view, setView] = useState<CalendarView>("month");
    const [displayDate, setDisplayDate] = useState(new Date());
    const [selectedDate, setSelectedDate] = useState<Date | null>(null);
    const selectedDayPanelRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (!selectedDate || view === "day" || !window.matchMedia("(max-width: 639px)").matches) return;
        const frame = window.requestAnimationFrame(() => {
            selectedDayPanelRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
        });
        return () => window.cancelAnimationFrame(frame);
    }, [selectedDate, view]);

    // Calcular range de datas baseado na view
    const dateRange = useMemo(() => {
        const year = displayDate.getFullYear();
        const month = displayDate.getMonth();

        if (view === "month") {
            // Buscar todo o mês + dias adjacentes
            const start = new Date(year, month, 1);
            start.setDate(start.getDate() - start.getDay()); // Início da semana
            const end = new Date(year, month + 1, 0);
            end.setDate(end.getDate() + (6 - end.getDay())); // Fim da semana
            return { start: formatDateISO(start), end: formatDateISO(end) };
        } else if (view === "week") {
            const week = getWeekDates(displayDate);
            return { start: formatDateISO(week[0]), end: formatDateISO(week[6]) };
        } else {
            return { start: formatDateISO(displayDate), end: formatDateISO(displayDate) };
        }
    }, [displayDate, view]);

    // Buscar dados do calendário
    const { data: rawData, error, isLoading, mutate } = useSWR<CalendarApiResponse>(
        `/api/calendar?startDate=${dateRange.start}&endDate=${dateRange.end}${clientId ? `&clientId=${clientId}` : ""}`,
        fetcher,
        { revalidateOnFocus: false }
    );

    useEffect(() => {
        if (refreshTrigger > 0) void mutate();
    }, [refreshTrigger, mutate]);

    // Extrair dados reais (API pode retornar { ok, data: {...} } ou diretamente {...})
    const calendarData = useMemo((): CalendarDataInner | null => {
        if (!rawData) return null;
        // Se tem 'data' como propriedade, é resposta envolta
        if ('data' in rawData && rawData.data) {
            return rawData.data;
        }
        // Senão, é resposta direta
        if ('days' in rawData) {
            return rawData as CalendarDataInner;
        }
        return null;
    }, [rawData]);

    // Mapear sessões por data
    const sessionsByDate = useMemo(() => {
        const map = new Map<string, DaySummary>();
        if (calendarData?.days && Array.isArray(calendarData.days)) {
            calendarData.days.forEach((day) => {
                map.set(day.date, day);
            });
        }
        return map;
    }, [calendarData]);

    const navigate = (direction: -1 | 1) => {
        const newDate = new Date(displayDate);
        if (view === "month") {
            newDate.setMonth(newDate.getMonth() + direction);
        } else if (view === "week") {
            newDate.setDate(newDate.getDate() + direction * 7);
        } else {
            newDate.setDate(newDate.getDate() + direction);
        }
        setDisplayDate(newDate);
        setSelectedDate(null);
    };

    const goToToday = () => {
        const today = new Date();
        setDisplayDate(today);
        setSelectedDate(today);
    };

    const dates = useMemo(() => {
        if (view === "month") {
            return getMonthDates(displayDate.getFullYear(), displayDate.getMonth());
        } else if (view === "week") {
            return getWeekDates(displayDate);
        } else {
            return [displayDate];
        }
    }, [displayDate, view]);

    const headerLabel = useMemo(() => {
        if (view === "month") {
            return `${MONTHS_PT[displayDate.getMonth()]} ${displayDate.getFullYear()}`;
        } else if (view === "week") {
            const weekDates = getWeekDates(displayDate);
            const start = weekDates[0];
            const end = weekDates[6];
            if (start.getMonth() === end.getMonth()) {
                return `${start.getDate()} - ${end.getDate()} de ${MONTHS_PT[start.getMonth()]}`;
            }
            return `${start.getDate()} ${MONTHS_PT[start.getMonth()].slice(0, 3)} - ${end.getDate()} ${MONTHS_PT[end.getMonth()].slice(0, 3)}`;
        } else {
            return `${WEEKDAYS_FULL_PT[displayDate.getDay()]}, ${displayDate.getDate()} de ${MONTHS_PT[displayDate.getMonth()]}`;
        }
    }, [displayDate, view]);

    const renderDayCell = useCallback((date: Date, isCurrentMonth: boolean) => {
        const dateKey = formatDateISO(date);
        const daySummary = sessionsByDate.get(dateKey);
        const sessions = daySummary?.sessions || [];
        const isTodayDate = isToday(date);
        const isSelected = selectedDate && isSameDay(date, selectedDate);

        return (
            <div
                className={`
          group/cell relative min-h-[72px] p-1 rounded-lg border transition-all sm:min-h-[100px]
          ${isCurrentMonth ? "bg-surface" : "bg-surface-muted/50"}
          ${isTodayDate ? "ring-2 ring-primary" : "border-border-subtle"}
          ${isSelected ? "ring-2 ring-accent shadow-lg" : ""}
          hover:bg-surface-muted
        `}
            >
                {/* Número do dia */}
                <div className="flex items-center justify-between mb-1">
                    <button
                        type="button"
                        aria-label={`Selecionar ${date.toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" })}`}
                        aria-pressed={Boolean(isSelected)}
                        aria-current={isTodayDate ? "date" : undefined}
                        onClick={() => setSelectedDate(date)}
                        className={`
              inline-flex min-h-11 min-w-11 items-center justify-center rounded-full px-1 text-xs font-medium transition focus-visible:z-10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary
              ${isTodayDate ? "bg-primary text-primary-foreground" : ""}
              ${!isCurrentMonth ? "text-muted-foreground/50" : "text-foreground"}
              ${isSelected ? "ring-2 ring-accent" : ""}
            `}
                    >
                        {date.getDate()}
                    </button>

                    {onAddSession && isCurrentMonth && (
                        <button
                            type="button"
                            aria-label={`Agendar treino em ${date.toLocaleDateString("pt-BR", { day: "numeric", month: "long" })}`}
                            onClick={(e) => {
                                e.stopPropagation();
                                onAddSession(date);
                            }}
                            className="hidden h-11 w-11 items-center justify-center rounded text-muted-foreground transition-opacity hover:bg-primary/20 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary sm:inline-flex sm:opacity-0 sm:group-hover/cell:opacity-100 sm:group-focus-within/cell:opacity-100"
                        >
                            <Plus className="w-3 h-3" />
                        </button>
                    )}
                </div>

                {/* Indicadores de sessões */}
                {sessions.length > 0 && (
                    <div className="flex flex-wrap gap-0.5 sm:flex-col sm:gap-0.5">
                        {sessions.slice(0, 3).map((session) => (
                            <Fragment key={session.id}>
                                <span
                                    aria-hidden="true"
                                    className={`h-2 w-2 shrink-0 rounded-full sm:hidden ${SESSION_STATUS_DOT_COLORS[session.status as SessionStatus]}`}
                                />
                                <button
                                    type="button"
                                    onClick={(event) => {
                                        event.stopPropagation();
                                        onSessionClick?.(session);
                                    }}
                                    className={`
                    hidden relative overflow-hidden rounded border px-1 py-0.5 text-left text-[10px] transition-opacity hover:opacity-80 focus-visible:z-10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary sm:block
                    ${SESSION_STATUS_COLORS[session.status as SessionStatus]}
                  `}
                                    aria-label={`${session.taskTitle} - ${SESSION_STATUS_LABELS[session.status as SessionStatus]}`}
                                    title={`${session.taskTitle} - ${SESSION_STATUS_LABELS[session.status as SessionStatus]}`}
                                >
                                    {TRAINING_TYPE_EMOJI[session.trainingType as TrainingType] || "💪"}{" "}
                                    {session.taskTitle.slice(0, 18)}
                                    {session.taskTitle.length > 18 ? "..." : ""}
                                </button>
                            </Fragment>
                        ))}
                        {sessions.length > 3 && (
                            <div className="text-[10px] text-muted-foreground text-center">
                                +{sessions.length - 3} mais
                            </div>
                        )}
                    </div>
                )}
            </div>
        );
    }, [sessionsByDate, selectedDate, onSessionClick, onAddSession]);

    const renderDayView = () => {
        const dateKey = formatDateISO(displayDate);
        const daySummary = sessionsByDate.get(dateKey);
        const sessions = daySummary?.sessions || [];

        return (
            <div className="space-y-4">
                {sessions.length === 0 ? (
                    <div className="text-center py-12 text-muted-foreground">
                        <CalendarIcon className="w-12 h-12 mx-auto mb-2 opacity-50" />
                        <p>Nenhum treino agendado para este dia</p>
                        {onAddSession && (
                            <Button
                                variant="outline"
                                size="md"
                                className="mt-4"
                                type="button"
                                onClick={() => onAddSession(displayDate)}
                            >
                                <Plus className="w-4 h-4 mr-1" />
                                Agendar treino
                            </Button>
                        )}
                    </div>
                ) : (
                    sessions.map((session) => (
                        <SessionCard
                            key={session.id}
                            session={session}
                            showClientName={showClientName}
                            onClick={() => onSessionClick?.(session)}
                        />
                    ))
                )}
            </div>
        );
    };

    if (error && !calendarData) {
        return (
            <ErrorState title="Erro ao carregar calendário" onRetry={() => mutate()} />
        );
    }

    return (
        <div className="flex flex-col gap-3 lg:gap-4">
            {error && calendarData && (
                <ErrorState
                    title="Não foi possível atualizar o calendário."
                    description="O calendário abaixo mostra os últimos dados carregados."
                    onRetry={() => void mutate()}
                />
            )}

            {/* Header com navegação */}
            <div className="flex flex-wrap items-center justify-between gap-2 lg:gap-4">
                <div className="flex items-center gap-2">
                    <Button type="button" variant="outline" size="md" aria-label="Período anterior" onClick={() => navigate(-1)}>
                        <ChevronLeft className="h-4 w-4" />
                    </Button>
                    <Button type="button" variant="outline" size="md" aria-label="Próximo período" onClick={() => navigate(1)}>
                        <ChevronRight className="h-4 w-4" />
                    </Button>
                    <h2 aria-live="polite" aria-atomic="true" className="text-lg font-semibold text-foreground ml-2">
                        {headerLabel}
                    </h2>
                </div>

                <div className="flex items-center gap-2">
                    <Button type="button" variant="ghost" size="md" onClick={goToToday}>
                        <CalendarIcon className="h-4 w-4 mr-1" />
                        Hoje
                    </Button>
                    <Button type="button" variant="ghost" size="md" aria-label="Atualizar calendário" onClick={() => void mutate()}>
                        <RefreshCw className="h-4 w-4" />
                    </Button>

                    {/* Toggle de visualização */}
                    <div role="group" aria-label="Visualização do calendário" className="flex border border-border-subtle rounded-lg overflow-hidden">
                        {(["month", "week", "day"] as CalendarView[]).map((v) => (
                            <button
                                key={v}
                                type="button"
                                aria-pressed={view === v}
                                onClick={() => { setView(v); setSelectedDate(null); }}
                                className={`min-h-11 px-3 py-1.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${view === v
                                    ? "bg-primary text-primary-foreground"
                                    : "bg-surface text-muted-foreground hover:bg-surface-muted"
                                    }`}
                            >
                                {v === "month" ? "Mês" : v === "week" ? "Semana" : "Dia"}
                            </button>
                        ))}
                    </div>
                </div>
            </div>

            {/* Resumo */}
            {calendarData && calendarData.summary && typeof calendarData.summary === 'object' && view !== "day" && (
                <div className="flex flex-wrap items-center gap-2 text-sm lg:gap-4">
                    <div className="flex items-center gap-1.5 text-muted-foreground">
                        <div className="w-2 h-2 rounded-full bg-blue-500" />
                        <span>{calendarData.summary.scheduled || 0} agendados</span>
                    </div>
                    <div className="flex items-center gap-1.5 text-muted-foreground">
                        <div className="w-2 h-2 rounded-full bg-green-500" />
                        <span>{calendarData.summary.completed || 0} concluídos</span>
                    </div>
                    {(calendarData.summary.skipped || 0) > 0 && (
                        <div className="flex items-center gap-1.5 text-muted-foreground">
                            <div className="w-2 h-2 rounded-full bg-amber-500" />
                            <span>{calendarData.summary.skipped} pulados</span>
                        </div>
                    )}

                    {/* Indicador de Aderência */}
                    {calendarData.summary.adherenceRate !== undefined && (
                        <div className="flex items-center gap-2 ml-auto">
                            <span className="text-xs text-muted-foreground">Aderência:</span>
                            <div className="flex items-center gap-2">
                                <div className="w-24 h-2 bg-surface-muted rounded-full overflow-hidden">
                                    <div
                                        className={`h-full rounded-full transition-all ${calendarData.summary.adherenceRate >= 80
                                            ? 'bg-green-500'
                                            : calendarData.summary.adherenceRate >= 50
                                                ? 'bg-amber-500'
                                                : 'bg-red-500'
                                            }`}
                                        style={{ width: `${calendarData.summary.adherenceRate}%` }}
                                    />
                                </div>
                                <span className={`text-xs font-bold ${calendarData.summary.adherenceRate >= 80
                                    ? 'text-green-500'
                                    : calendarData.summary.adherenceRate >= 50
                                        ? 'text-amber-500'
                                        : 'text-red-500'
                                    }`}>
                                    {calendarData.summary.adherenceRate}%
                                </span>
                            </div>
                        </div>
                    )}
                </div>
            )}

            {calendarData?.summary.total === 0 && view !== "day" && !selectedDate && (
                <div
                    role="status"
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-dashed border-border-subtle bg-surface-muted/30 p-3 lg:gap-4 lg:p-4"
                >
                    <div>
                        <p className="font-medium text-foreground">Nenhuma sessão agendada neste período.</p>
                        <p className="mt-1 text-sm text-muted-foreground">
                            {emptyStateDescription ?? (onAddSession
                                ? "As tarefas só aparecem aqui depois que você agenda ou gera as sessões."
                                : "As sessões agendadas pelo seu treinador aparecerão aqui.")}
                        </p>
                    </div>
                    {onAddSession && (
                        <Button variant="outline" size="sm" onClick={() => onAddSession(displayDate)}>
                            <CalendarIcon className="mr-2 h-4 w-4" />
                            Agendar sessão
                        </Button>
                    )}
                </div>
            )}

            {/* Detalhes do dia selecionado aparecem antes da grade para ficarem acessíveis sem rolar até o fim. */}
            {selectedDate && view !== "day" && (
                <div ref={selectedDayPanelRef} className="scroll-mt-4">
                    <SelectedDayPanel
                        date={selectedDate}
                        sessions={sessionsByDate.get(formatDateISO(selectedDate))?.sessions || []}
                        onClose={() => setSelectedDate(null)}
                        onSessionClick={onSessionClick}
                        onAddSession={onAddSession}
                        showClientName={showClientName}
                    />
                </div>
            )}

            {/* Grid do calendário */}
            <AnimatePresence mode="wait">
                <motion.div
                    key={`${view}-${displayDate.toISOString()}`}
                    initial={{ opacity: 0, x: 20 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -20 }}
                    transition={{ duration: 0.2 }}
                >
                    {isLoading ? (
                        <CalendarSkeleton view={view} />
                    ) : view === "day" ? (
                        renderDayView()
                    ) : (
                        <>
                            <div className="grid grid-cols-7 gap-1 mb-2">
                                {WEEKDAYS_PT.map((day) => (
                                    <div
                                        key={day}
                                        className="text-center text-xs font-medium text-muted-foreground py-2"
                                    >
                                        {day}
                                    </div>
                                ))}
                            </div>

                            <div className="grid grid-cols-7 gap-1 group">
                                {dates.map((date, index) => {
                                    const isCurrentMonth = date.getMonth() === displayDate.getMonth();
                                    return (
                                        <div key={index}>
                                            {renderDayCell(date, isCurrentMonth)}
                                        </div>
                                    );
                                })}
                            </div>
                        </>
                    )}
                </motion.div>
            </AnimatePresence>

        </div>
    );
}

// Componentes auxiliares

function SessionCard({
    session,
    showClientName,
    onClick,
}: {
    session: CalendarSession;
    showClientName: boolean;
    onClick: () => void;
}) {
    const time = new Date(session.scheduledAt).toLocaleTimeString("pt-BR", {
        hour: "2-digit",
        minute: "2-digit",
    });

    const StatusIcon = session.status === "COMPLETED"
        ? CheckCircle2
        : session.status === "SKIPPED"
            ? XCircle
            : Clock;

    return (
        <motion.button
            type="button"
            aria-label={`Abrir sessão ${session.taskTitle}, ${SESSION_STATUS_LABELS[session.status as SessionStatus]}`}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className={`w-full text-left p-4 rounded-xl border transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary
        ${SESSION_STATUS_COLORS[session.status as SessionStatus]}
        hover:shadow-lg hover:scale-[1.02]
      `}
            onClick={onClick}
        >
            <div className="flex items-start justify-between gap-2">
                <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                        <span className="text-lg">
                            {TRAINING_TYPE_EMOJI[session.trainingType as TrainingType] || "💪"}
                        </span>
                        <h4 className="font-medium truncate">{session.taskTitle}</h4>
                    </div>
                    {showClientName && session.clientName && (
                        <p className="text-sm text-muted-foreground truncate">
                            {session.clientName}
                        </p>
                    )}
                    <div className="flex items-center gap-2 mt-2 text-sm">
                        <Clock className="w-4 h-4" />
                        <span>{time}</span>
                        {session.durationMinutes && (
                            <span className="text-muted-foreground">
                                · {session.durationMinutes} min
                            </span>
                        )}
                    </div>
                </div>
                <StatusIcon aria-hidden="true" className="w-5 h-5 flex-shrink-0" />
            </div>
        </motion.button>
    );
}

function SelectedDayPanel({
    date,
    sessions,
    onClose,
    onSessionClick,
    onAddSession,
    showClientName,
}: {
    date: Date;
    sessions: CalendarSession[];
    onClose: () => void;
    onSessionClick?: (session: CalendarSession) => void;
    onAddSession?: (date: Date) => void;
    showClientName: boolean;
}) {
    return (
        <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="border border-border-subtle rounded-xl p-4 bg-surface"
        >
            <div className="flex items-center justify-between mb-4">
                <h3 className="font-semibold">
                    {date.toLocaleDateString("pt-BR", {
                        weekday: "long",
                        day: "numeric",
                        month: "long",
                    })}
                </h3>
                <div className="flex items-center gap-2">
                    {onAddSession && (
                    <Button type="button" variant="outline" size="md" onClick={() => onAddSession(date)}>
                            <Plus className="w-4 h-4 mr-1" />
                            Agendar
                        </Button>
                    )}
                    <Button type="button" variant="ghost" size="md" aria-label="Fechar detalhes do dia" onClick={onClose}>
                        ✕
                    </Button>
                </div>
            </div>

            {sessions.length === 0 ? (
                <p className="text-muted-foreground text-center py-4">
                    Nenhum treino agendado
                </p>
            ) : (
                <div className="space-y-2">
                    {sessions.map((session) => (
                        <SessionCard
                            key={session.id}
                            session={session}
                            showClientName={showClientName}
                            onClick={() => onSessionClick?.(session)}
                        />
                    ))}
                </div>
            )}
        </motion.div>
    );
}

function CalendarSkeleton({ view }: { view: CalendarView }) {
    if (view === "day") {
        return (
            <div className="space-y-4">
                {[1, 2].map((i) => (
                    <Skeleton key={i} className="h-24 rounded-xl" />
                ))}
            </div>
        );
    }

    return (
        <div className="grid grid-cols-7 gap-1">
            {Array.from({ length: view === "week" ? 7 : 35 }).map((_, i) => (
                <Skeleton key={i} className="aspect-square rounded-lg" />
            ))}
        </div>
    );
}

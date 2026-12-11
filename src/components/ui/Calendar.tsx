// src/components/ui/Calendar.tsx
"use client";

import { useState, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { ChevronLeft, ChevronRight, Calendar as CalendarIcon } from "lucide-react";
import { Button } from "./button";

export type CalendarView = "month" | "week" | "day";

type CalendarProps = {
    selectedDate: Date;
    onDateChange: (date: Date) => void;
    view: CalendarView;
    onViewChange: (view: CalendarView) => void;
    renderDay?: (date: Date, isCurrentMonth: boolean) => React.ReactNode;
    renderHeader?: () => React.ReactNode;
};

const MONTHS_PT = [
    "Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho",
    "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"
];

const WEEKDAYS_PT = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
const WEEKDAYS_FULL_PT = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];

export function formatDateBR(date: Date): string {
    return date.toLocaleDateString("pt-BR", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
    });
}

export function formatDateISO(date: Date): string {
    return date.toISOString().split("T")[0];
}

export function getWeekDates(date: Date): Date[] {
    const startOfWeek = new Date(date);
    const day = startOfWeek.getDay();
    startOfWeek.setDate(startOfWeek.getDate() - day);

    const week: Date[] = [];
    for (let i = 0; i < 7; i++) {
        const d = new Date(startOfWeek);
        d.setDate(d.getDate() + i);
        week.push(d);
    }
    return week;
}

export function getMonthDates(year: number, month: number): Date[] {
    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);

    // Preencher com dias do mês anterior para começar no domingo
    const startDayOfWeek = firstDay.getDay();
    const dates: Date[] = [];

    // Dias do mês anterior
    for (let i = startDayOfWeek - 1; i >= 0; i--) {
        const d = new Date(year, month, -i);
        dates.push(d);
    }

    // Dias do mês atual
    for (let day = 1; day <= lastDay.getDate(); day++) {
        dates.push(new Date(year, month, day));
    }

    // Preencher com dias do próximo mês para completar 6 semanas
    const remaining = 42 - dates.length; // 6 semanas * 7 dias
    for (let i = 1; i <= remaining; i++) {
        dates.push(new Date(year, month + 1, i));
    }

    return dates;
}

export function isSameDay(d1: Date, d2: Date): boolean {
    return (
        d1.getFullYear() === d2.getFullYear() &&
        d1.getMonth() === d2.getMonth() &&
        d1.getDate() === d2.getDate()
    );
}

export function isToday(date: Date): boolean {
    return isSameDay(date, new Date());
}

export default function Calendar({
    selectedDate,
    onDateChange,
    view,
    onViewChange,
    renderDay,
    renderHeader,
}: CalendarProps) {
    const [displayDate, setDisplayDate] = useState(selectedDate);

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
    };

    const goToToday = () => {
        const today = new Date();
        setDisplayDate(today);
        onDateChange(today);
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

    return (
        <div className="flex flex-col gap-4">
            {/* Header com navegação */}
            <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                    <Button variant="outline" size="sm" onClick={() => navigate(-1)}>
                        <ChevronLeft className="h-4 w-4" />
                    </Button>
                    <Button variant="outline" size="sm" onClick={() => navigate(1)}>
                        <ChevronRight className="h-4 w-4" />
                    </Button>
                    <h2 className="text-lg font-semibold text-foreground ml-2">
                        {headerLabel}
                    </h2>
                </div>

                <div className="flex items-center gap-2">
                    <Button variant="ghost" size="sm" onClick={goToToday}>
                        <CalendarIcon className="h-4 w-4 mr-1" />
                        Hoje
                    </Button>

                    {/* Toggle de visualização */}
                    <div className="flex border border-border-subtle rounded-lg overflow-hidden">
                        {(["month", "week", "day"] as CalendarView[]).map((v) => (
                            <button
                                key={v}
                                onClick={() => onViewChange(v)}
                                className={`px-3 py-1.5 text-sm font-medium transition-colors ${view === v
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

            {renderHeader?.()}

            {/* Grid do calendário */}
            <AnimatePresence mode="wait">
                <motion.div
                    key={`${view}-${displayDate.toISOString()}`}
                    initial={{ opacity: 0, x: 20 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -20 }}
                    transition={{ duration: 0.2 }}
                >
                    {view !== "day" && (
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
                    )}

                    <div
                        className={
                            view === "day"
                                ? "min-h-[400px]"
                                : view === "week"
                                    ? "grid grid-cols-7 gap-1"
                                    : "grid grid-cols-7 gap-1"
                        }
                    >
                        {dates.map((date, index) => {
                            const isCurrentMonth = date.getMonth() === displayDate.getMonth();
                            const isSelected = isSameDay(date, selectedDate);
                            const isTodayDate = isToday(date);

                            if (renderDay) {
                                return (
                                    <div key={index} onClick={() => onDateChange(date)}>
                                        {renderDay(date, isCurrentMonth)}
                                    </div>
                                );
                            }

                            return (
                                <button
                                    key={index}
                                    onClick={() => onDateChange(date)}
                                    className={`
                    relative aspect-square flex flex-col items-center justify-start p-1
                    rounded-lg transition-all text-sm
                    ${isCurrentMonth ? "text-foreground" : "text-muted-foreground/50"}
                    ${isSelected ? "bg-primary/20 ring-2 ring-primary" : "hover:bg-surface-muted"}
                    ${isTodayDate && !isSelected ? "bg-accent/10 ring-1 ring-accent" : ""}
                  `}
                                >
                                    <span
                                        className={`
                      w-7 h-7 flex items-center justify-center rounded-full
                      ${isTodayDate ? "bg-primary text-primary-foreground font-bold" : ""}
                    `}
                                    >
                                        {date.getDate()}
                                    </span>
                                </button>
                            );
                        })}
                    </div>
                </motion.div>
            </AnimatePresence>
        </div>
    );
}

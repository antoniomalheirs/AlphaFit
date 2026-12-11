export const WEEK_DAYS = [
    { key: "MONDAY", label: "Segunda", short: "Seg" },
    { key: "TUESDAY", label: "Terça", short: "Ter" },
    { key: "WEDNESDAY", label: "Quarta", short: "Qua" },
    { key: "THURSDAY", label: "Quinta", short: "Qui" },
    { key: "FRIDAY", label: "Sexta", short: "Sex" },
    { key: "SATURDAY", label: "Sábado", short: "Sáb" },
    { key: "SUNDAY", label: "Domingo", short: "Dom" },
] as const;

export type DayKey = (typeof WEEK_DAYS)[number]["key"];

export type TaskExercise = {
    id: number;
    customName?: string;
    sets: number;
    repsMin: number;
    repsMax: number;
    restSeconds?: number;
    order: number;
};

export type ClientTask = {
    id: number;
    title: string;
    description?: string | null;
    done: boolean;
    daysOfWeek?: DayKey[] | null;
    dailyDone?: Record<string, boolean> | null;
    trainingType?: string | null;
    exercises?: TaskExercise[];
    exercisesCount?: number;
};

export type Session = {
    id: number;
    date: string;
    scheduledAt?: string;
    status: 'scheduled' | 'completed' | 'skipped' | 'rescheduled' | 'cancelled' | 'SCHEDULED' | 'COMPLETED' | 'SKIPPED';
    durationMinutes?: number;
    notes?: string;
    clientId?: number;
    taskId?: number;
    trainingType?: string; // Add this
    client?: { name: string };
    task?: { title: string; trainingType?: string };
    clientTask?: {
        id: number;
        title: string;
        trainingType?: string;
        clientId?: number; // Add this
        client?: { name: string };
    };
};

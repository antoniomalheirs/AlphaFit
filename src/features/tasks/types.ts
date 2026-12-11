// src/features/tasks/types.ts
import type { TrainingType } from "@/lib/trainingTypes";

/**
 * Dias da semana padrão do Alphit.
 * Usa as mesmas chaves usadas no banco (ex: MONDAY, TUESDAY, etc.)
 */
export const WEEK_DAYS = [
  { key: "MONDAY", label: "Segunda-feira", short: "Seg" },
  { key: "TUESDAY", label: "Terça-feira", short: "Ter" },
  { key: "WEDNESDAY", label: "Quarta-feira", short: "Qua" },
  { key: "THURSDAY", label: "Quinta-feira", short: "Qui" },
  { key: "FRIDAY", label: "Sexta-feira", short: "Sex" },
  { key: "SATURDAY", label: "Sábado", short: "Sáb" },
  { key: "SUNDAY", label: "Domingo", short: "Dom" },
] as const;

export type DayKey = (typeof WEEK_DAYS)[number]["key"];

/**
 * Status possíveis de uma sessão de treino no calendário
 */
export const SESSION_STATUSES = [
  "SCHEDULED",
  "COMPLETED",
  "SKIPPED",
  "RESCHEDULED",
  "CANCELLED",
] as const;

export type SessionStatus = (typeof SESSION_STATUSES)[number];

export const SESSION_STATUS_LABELS: Record<SessionStatus, string> = {
  SCHEDULED: "Agendado",
  COMPLETED: "Concluído",
  SKIPPED: "Pulado",
  RESCHEDULED: "Reagendado",
  CANCELLED: "Cancelado",
};

export const SESSION_STATUS_COLORS: Record<SessionStatus, string> = {
  SCHEDULED: "bg-blue-500/20 text-blue-400 border-blue-500/30",
  COMPLETED: "bg-green-500/20 text-green-400 border-green-500/30",
  SKIPPED: "bg-amber-500/20 text-amber-400 border-amber-500/30",
  RESCHEDULED: "bg-purple-500/20 text-purple-400 border-purple-500/30",
  CANCELLED: "bg-red-500/20 text-red-400 border-red-500/30",
};

/**
 * Representa uma sessão de treino agendada no calendário
 */
export type TrainingSession = {
  id: number;
  clientTaskId: number;

  // Data e hora agendada (ISO string)
  scheduledAt: string;

  // Data e hora de conclusão (ISO string, null se não completado)
  completedAt: string | null;

  // Status da sessão
  status: SessionStatus;

  // Notas sobre esta sessão específica
  notes: string | null;

  // Duração em minutos (após conclusão)
  durationMinutes: number | null;

  createdAt: string;
  updatedAt: string;

  // Dados da tarefa (quando incluídos via join)
  clientTask?: ClientTask;

  // Título da tarefa (vem direto do calendário)
  taskTitle?: string;

  // Tipo de treino (vem direto do calendário)
  trainingType?: string;

  // Nome do cliente (vem direto do calendário)
  clientName?: string;

  // Exercícios da tarefa (quando incluídos)
  exercises?: Array<{
    id: number;
    name: string;
    sets: number;
    reps: string;
    templateName?: string;
  }>;
};

/**
 * Representa uma tarefa de treino do cliente.
 * Mantém bem genérico pra caber em ProviderTasksSummary, ClientTasksManager etc.
 */
export type ClientTask = {
  id: number;
  title: string;
  description?: string | null;
  done: boolean;
  createdAt: string;

  clientId: number;
  clientName?: string; // útil em resumos de provider

  // Dias da semana atribuídos a essa tarefa
  daysOfWeek?: DayKey[] | null;

  // Mapa de conclusão por dia (MONDAY, TUESDAY, etc.)
  dailyDone?: Record<string, boolean> | null;

  // Tipo de treino (HIIT, força, etc.)
  trainingType?: TrainingType | null;

  // Campos extras que algumas telas usam
  weekStartDate?: string | null;
  weekEndDate?: string | null;

  // Sessões agendadas no calendário (quando incluídas)
  sessions?: TrainingSession[];

  // Próxima sessão agendada (conveniência)
  nextSession?: TrainingSession | null;

  // Resumo da conversa de feedback (se existir)
  feedbackSummary?: {
    threadId: number;
    lastMessageContent: string;
    lastMessageIsFromClient: boolean;
    lastMessageAt: string;
    trainerName?: string | null;
  } | null;

  // Gamification data (returned when workout is marked as done)
  gamification?: {
    streak?: {
      current: number;
      longest: number;
      isNew: boolean;
      milestoneReached: number | null;
    };
    totalWorkouts: number;
    newBadges: Array<{
      type: string;
      name: string;
      description: string;
      icon: string;
    }>;
    xp?: {
      awarded: number;
      total: number;
      level: number;
      leveledUp: boolean;
      previousLevel: number;
      levelTitle: string;
      progress?: {
        currentLevelXP: number;
        nextLevelXP: number;
        progressXP: number;
        progressPercent: number;
      };
    };
  } | null;
};

/**
 * Payload para criar uma nova sessão de treino
 */
export type CreateSessionPayload = {
  clientTaskId: number;
  scheduledAt: string; // ISO date-time
  notes?: string | null;
};

/**
 * Payload para atualizar uma sessão de treino
 */
export type UpdateSessionPayload = {
  scheduledAt?: string;
  status?: SessionStatus;
  notes?: string | null;
  durationMinutes?: number | null;
  completedAt?: string | null;
};

/**
 * Filtros para buscar sessões no calendário
 */
export type CalendarFilters = {
  startDate: string; // ISO date (YYYY-MM-DD)
  endDate: string;   // ISO date (YYYY-MM-DD)
  clientId?: number;
  status?: SessionStatus[];
};

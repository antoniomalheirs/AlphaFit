import {
    initDexieCrypto,
    clearDexieCrypto,
    restoreDexieCrypto,
    isDexieCryptoReady,
} from '../dexieCrypto';

export { initDexieCrypto, clearDexieCrypto, restoreDexieCrypto, isDexieCryptoReady };

// ==========================================
// TIPOS - Alinhados com Prisma schema.prisma
// ==========================================

export interface OfflineClient {
    localId?: number;
    id: number;
    name: string;
    email: string | null;
    phone: string | null;
    notes: string | null;
    avatarUrl: string | null;
    active: boolean;
    ownerId: string;
    syncedAt: Date;
    __encryptedData?: string;
}

export interface OfflineExercise {
    id: number;
    name: string;
    muscleGroup: string;
    exerciseType: string;
    equipment: string | null;
    notes: string | null;
    ownerId: string;
    syncedAt: Date;
    __encryptedData?: string;
}

export interface OfflineTask {
    id: number;
    title: string;
    description: string | null;
    trainingType: string;
    clientId: number;
    ownerId: string;
    date: string;
    completed: boolean;
    daysOfWeek: string[] | null;
    dailyDone: Record<string, boolean> | null;
    syncedAt: Date;
    __encryptedData?: string;
}

export interface OfflineAssessment {
    id: number;
    clientId: number;
    providerId: string;
    assessmentDate: string;
    weightKg: number | null;
    heightCm: number | null;
    bodyFatPct: number | null;
    bmi: number | null;
    chestCm: number | null;
    waistCm: number | null;
    hipCm: number | null;
    thighCm: number | null;
    armCm: number | null;
    notes: string | null;
    createdAt: string;
    syncedAt: Date;
    __encryptedData?: string;
}

export interface OfflineUser {
    id: string;
    name: string;
    email: string;
    image: string | null;
    role: string;
    syncedAt: Date;
    __encryptedData?: string;
}

export interface OfflineTodo {
    id: number;
    title: string;
    done: boolean;
    userId: string;
    createdAt: string;
    syncedAt: Date;
    __encryptedData?: string;
}

export interface OfflineFeedbackThread {
    id: number;
    clientId: number;
    providerId: string;
    clientTaskId: number | null;
    clientName: string | null;
    clientAvatarUrl: string | null;
    taskTitle: string | null;
    lastMessageContent: string | null;
    lastMessageIsFromClient: boolean | null;
    lastMessageCreatedAt: string | null;
    syncedAt: Date;
    __encryptedData?: string;
}

export interface OfflineTaskExercise {
    id: number;
    clientTaskId: number;
    exerciseTemplateId: number | null;
    customName: string;
    customDescription: string | null;
    sets: number;
    repsMin: number;
    repsMax: number;
    restSeconds: number | null;
    tempo: string | null;
    loadSuggestion: string | null;
    order: number;
    exerciseType: string | null;
    exerciseTypeConfig: Record<string, unknown> | null;
    supersetGroupId: string | null;
    supersetOrder: number | null;
    setsProgress: Record<string, boolean[]> | null;
    syncedAt: Date;
    __encryptedData?: string;
}

export interface OfflineClientHeatmap {
    clientId: number;
    volumes: Record<string, number>;
    maxCompleted: number;
    totalExercises: number;
    dateRange: { start: string; end: string } | null;
    syncedAt: Date;
    __encryptedData?: string;
}

export interface OfflineFeedbackMessage {
    id: number;
    threadId: number;
    content: string;
    isFromClient: boolean;
    authorName: string | null;
    createdAt: string;
    syncedAt: Date;
    __encryptedData?: string;
}

export interface OfflineCalendarSessionExercise {
    id: number;
    name: string;
    sets: number;
    reps: string;
    templateName?: string;
}

export interface OfflineCalendarSession {
    id: number;
    scheduledAt: string;
    status: string;
    clientTaskId: number;
    taskTitle: string;
    trainingType: string;
    clientName: string | null;
    clientId?: number;
    durationMinutes: number | null;
    notes: string | null;
    exercises: OfflineCalendarSessionExercise[];
}

export interface OfflineCalendarDay {
    id: string;
    date: string;
    sessions: OfflineCalendarSession[];
    totalSessions: number;
    completedCount: number;
    scheduledCount: number;
    syncedAt: Date;
    __encryptedData?: string;
}

export interface SyncStatus {
    id: string;
    table: string;
    lastSynced: Date;
    count: number;
    __encryptedData?: string;
}

export interface OfflineAchievements {
    id: string;
    streak: {
        current: number;
        longest: number;
        totalWorkouts: number;
        lastTrainingDate: string | null;
    };
    badges: Array<{
        type: string;
        info: { name: string; description: string; icon: string };
        earned: boolean;
        earnedAt: string | null;
    }>;
    xp: {
        xp: number;
        level: number;
        levelTitle: string;
        levelColor: string;
        progress: {
            currentLevelXP: number;
            nextLevelXP: number;
            progressXP: number;
            progressPercent: number;
        };
        nextLevelTitle: string | null;
    } | null;
    stats: {
        totalBadgesEarned: number;
        totalBadgesAvailable: number;
    };
    syncedAt: Date;
    __encryptedData?: string;
}

export interface OfflineLeaderboardEntry {
    rank: number;
    userId: string;
    name: string;
    image: string | null;
    value: number;
    isCurrentUser: boolean;
}

export interface OfflineLeaderboard {
    id: string;
    streakRanking: OfflineLeaderboardEntry[];
    workoutRanking: OfflineLeaderboardEntry[];
    currentUserStreakRank: number | null;
    currentUserWorkoutRank: number | null;
    syncedAt: Date;
    __encryptedData?: string;
}

export type MutationType = 'TASK_DAY_DONE' | 'TODO_TOGGLE' | 'SETS_PROGRESS';

export type MutationStatus = 'PENDING' | 'PROCESSING' | 'FAILED' | 'COMPLETED';

export interface OfflineMutation {
    id: string;
    type: MutationType;
    endpoint: string;
    method: 'POST' | 'PUT' | 'PATCH' | 'DELETE';
    payload: Record<string, unknown>;
    status: MutationStatus;
    retryCount: number;
    maxRetries: number;
    createdAt: Date;
    lastAttempt: Date | null;
    error: string | null;
    rollbackData?: Record<string, unknown>;
    __encryptedData?: string;
}

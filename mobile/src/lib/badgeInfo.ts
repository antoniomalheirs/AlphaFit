// mobile/src/lib/badgeInfo.ts
// Badge info constants - shared between client and server

export type BadgeType =
    | 'FIRST_WORKOUT'
    | 'STREAK_7'
    | 'STREAK_14'
    | 'STREAK_30'
    | 'STREAK_100'
    | 'WORKOUTS_10'
    | 'WORKOUTS_50'
    | 'WORKOUTS_100'
    | 'EARLY_BIRD'
    | 'NIGHT_OWL'
    | 'MASTER_COSTAS'
    | 'MASTER_PEITO'
    | 'MASTER_PERNAS'
    | 'MASTER_OMBRO'
    | 'MASTER_BRACOS'
    | 'MASTER_CORE';

export type BadgeInfo = {
    name: string;
    description: string;
    icon: string;
};

// Badge definitions with display info
export const BADGE_INFO: Record<BadgeType, BadgeInfo> = {
    FIRST_WORKOUT: {
        name: 'Primeiro Treino',
        description: 'Completou seu primeiro treino',
        icon: '🎯',
    },
    STREAK_7: {
        name: 'Semana em Chamas',
        description: '7 dias seguidos de treino',
        icon: '🔥',
    },
    STREAK_14: {
        name: 'Duas Semanas',
        description: '14 dias seguidos de treino',
        icon: '💪',
    },
    STREAK_30: {
        name: 'Mês de Fogo',
        description: '30 dias seguidos de treino',
        icon: '🏆',
    },
    STREAK_100: {
        name: 'Centenário',
        description: '100 dias seguidos de treino',
        icon: '👑',
    },
    WORKOUTS_10: {
        name: 'Iniciante',
        description: '10 treinos completados',
        icon: '⭐',
    },
    WORKOUTS_50: {
        name: 'Veterano',
        description: '50 treinos completados',
        icon: '🌟',
    },
    WORKOUTS_100: {
        name: 'Lenda',
        description: '100 treinos completados',
        icon: '✨',
    },
    EARLY_BIRD: {
        name: 'Madrugador',
        description: 'Treinou antes das 7h',
        icon: '🌅',
    },
    NIGHT_OWL: {
        name: 'Coruja da Noite',
        description: 'Treinou após as 22h',
        icon: '🦉',
    },
    MASTER_COSTAS: {
        name: 'Mestre das Costas',
        description: '10 treinos de costas completados',
        icon: '🟦',
    },
    MASTER_PEITO: {
        name: 'Mestre do Peito',
        description: '10 treinos de peito completados',
        icon: '🟥',
    },
    MASTER_PERNAS: {
        name: 'Mestre das Pernas',
        description: '10 treinos de pernas completados',
        icon: '🟩',
    },
    MASTER_OMBRO: {
        name: 'Mestre dos Ombros',
        description: '10 treinos de ombro completados',
        icon: '🟧',
    },
    MASTER_BRACOS: {
        name: 'Mestre dos Braços',
        description: '10 treinos de braços completados',
        icon: '🟪',
    },
    MASTER_CORE: {
        name: 'Mestre do Core',
        description: '10 treinos de core completados',
        icon: '🟫',
    },
};

/**
 * Get badge info by type
 */
export function getBadgeInfo(type: BadgeType | string): BadgeInfo | null {
    return BADGE_INFO[type as BadgeType] || null;
}

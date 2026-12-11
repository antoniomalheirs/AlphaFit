import React, { useState } from 'react';
import {
    View, Text, StyleSheet, TouchableOpacity, ActivityIndicator, ScrollView, useWindowDimensions
} from 'react-native';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { useTheme } from '../contexts/ThemeContext';
import api from '../lib/api';
import DismissableModal from './DismissableModal';

export type DailyBonusStatus = {
    streak: number;
    lastClaimAt: string | null;
    canClaim: boolean;
    nextReward: number;
    rewards: number[];
    todayIndex: number;
};

type ClaimResult = {
    success: boolean;
    xpAwarded: number;
    newStreak: number;
    isWeekComplete: boolean;
};

type Props = {
    visible: boolean;
    status: DailyBonusStatus | null;
    onClose: () => void;
    onClaimed: (result: ClaimResult) => void;
};

const DAY_NAMES = ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"];

export default function DailyBonusModal({ visible, status, onClose, onClaimed }: Props) {
    const { theme } = useTheme();
    const { width } = useWindowDimensions();
    const styles = getStyles(theme, width);
    const [claiming, setClaiming] = useState(false);
    const [claimedData, setClaimedData] = useState<ClaimResult | null>(null);

    if (!status) return null;

    const handleClaim = async () => {
        if (!status.canClaim || claiming) return;

        setClaiming(true);
        try {
            // Using POST /me/daily-bonus based on web implementation
            const res = await api.post('/me/daily-bonus', {});
            // Check if response has data property or is direct
            const data = res.data?.data || res.data;

            const result = {
                success: true,
                xpAwarded: data.xpAwarded || status.nextReward,
                newStreak: data.newStreak || status.streak + 1,
                isWeekComplete: data.isWeekComplete || false
            };

            setClaimedData(result);
            onClaimed(result);
        } catch (error) {
            // Optionally close on error
            onClose();
        } finally {
            setClaiming(false);
        }
    };

    const isClaimed = !!claimedData;
    const title = isClaimed ? "Bônus Coletado! 🎉" : "Bônus Diário";
    const subtitle = isClaimed
        ? `+${claimedData.xpAwarded} XP adicionados!`
        : "Colete seu bônus de hoje!";

    // Colors matched to Web (Yellow/Orange)
    const GOLD = '#f59e0b';
    const GREEN = '#22c55e';

    return (
        <DismissableModal
            visible={visible}
            onClose={onClose}
            contentStyle={[styles.content, isClaimed && styles.contentClaimed]}
        >
            <ScrollView showsVerticalScrollIndicator={false} bounces={false}>
                <View style={styles.body}>
                {/* HEADER ICON */}
                <View style={[styles.iconContainer, isClaimed && { backgroundColor: GREEN }]}>
                    {isClaimed ? (
                        <MaterialCommunityIcons name="party-popper" size={32} color="white" />
                    ) : (
                        <MaterialCommunityIcons name="gift-outline" size={32} color="white" />
                    )}
                </View>

                {/* TEXT */}
                <Text style={styles.title}>{title}</Text>
                <Text style={styles.subtitle}>{subtitle}</Text>

                {/* CALENDAR GRID */}
                <View style={styles.grid}>
                    {status.rewards.map((xp, index) => {
                        const isCompleted = index < status.streak;
                        const isToday = index === status.todayIndex;
                        const isCurrentReward = !isCompleted && isToday && !isClaimed;

                        return (
                            <View
                                key={index}
                                style={[
                                    styles.dayCard,
                                    isCompleted && styles.dayCardCompleted,
                                    isCurrentReward && styles.dayCardToday
                                ]}
                            >
                                <Text style={styles.dayName}>{DAY_NAMES[index]}</Text>
                                {isCompleted ? (
                                    <Feather name="check" size={12} color={GREEN} />
                                ) : (
                                    <Text style={[
                                        styles.xpText,
                                        isCurrentReward && { color: GOLD }
                                    ]}>{xp}</Text>
                                )}
                            </View>
                        )
                    })}
                </View>

                {/* NEXT REWARD HIGHLIGHT */}
                {!isClaimed && (
                    <View style={styles.rewardHighlight}>
                        <MaterialCommunityIcons name="lightning-bolt" size={24} color={GOLD} />
                        <Text style={styles.rewardText}>+{status.nextReward} XP</Text>
                    </View>
                )}

                {/* ACTION BUTTON */}
                {!isClaimed ? (
                    <TouchableOpacity
                        style={styles.claimButton}
                        onPress={handleClaim}
                        disabled={claiming}
                    >
                        {claiming ? (
                            <ActivityIndicator color="white" />
                        ) : (
                            <Text style={styles.claimButtonText}>Coletar Bônus! 🎁</Text>
                        )}
                    </TouchableOpacity>
                ) : (
                    <TouchableOpacity
                        style={styles.okButton}
                        onPress={onClose}
                    >
                        <Text style={styles.okButtonText}>Continuar</Text>
                    </TouchableOpacity>
                )}

                {/* STREAK INFO */}
                <Text style={styles.streakInfo}>
                    🔥 {isClaimed ? claimedData?.newStreak : status.streak} dia(s) seguidos
                </Text>

                </View>
            </ScrollView>
        </DismissableModal>
    );
}

const getStyles = (theme: any, width: number) => {
    const compact = width < 600;

    return StyleSheet.create({
    content: {
        backgroundColor: theme.colors.surface,
        width: '100%',
        // maxWidth: 360, // let it fill width
        // borderRadius: 24, // Handled by DismissableModal (top only)
        padding: compact ? 16 : 24,
        alignItems: 'stretch',
        // borderWidth: 1, // Optional, can keep or remove if fully modal
        // borderColor: theme.colors.border,
        // shadowColor: "#000",
        // shadowOffset: { width: 0, height: 10 },
        // shadowOpacity: 0.3,
        // shadowRadius: 20,
        // elevation: 10,
    },
    contentClaimed: {
        borderColor: '#22c55e',
        borderWidth: 2,
    },
    body: {
        width: '100%',
        alignItems: 'center',
    },
    iconContainer: {
        width: compact ? 56 : 64,
        height: compact ? 56 : 64,
        borderRadius: compact ? 18 : 20,
        backgroundColor: '#f59e0b', // Gold/Orange
        justifyContent: 'center',
        alignItems: 'center',
        marginBottom: compact ? 12 : 16,
        marginTop: 8
    },
    title: {
        fontSize: compact ? 18 : 20,
        fontWeight: 'bold',
        color: theme.colors.foreground,
        marginBottom: 4,
        textAlign: 'center'
    },
    subtitle: {
        fontSize: compact ? 13 : 14,
        color: theme.colors.muted,
        marginBottom: compact ? 16 : 24,
        textAlign: 'center'
    },
    grid: {
        flexDirection: 'row',
        gap: compact ? 4 : 6,
        marginBottom: compact ? 16 : 24,
        width: '100%',
        justifyContent: 'space-between'
    },
    dayCard: {
        flex: 1,
        alignItems: 'center',
        paddingVertical: compact ? 6 : 8,
        borderRadius: compact ? 10 : 12,
        borderWidth: 1,
        borderColor: theme.colors.border,
        backgroundColor: theme.colors.background,
    },
    dayCardCompleted: {
        backgroundColor: '#22c55e15',
        borderColor: '#22c55e50',
    },
    dayCardToday: {
        backgroundColor: '#f59e0b15',
        borderColor: '#f59e0b60', // Gold border
        borderWidth: 2,
        transform: [{ scale: compact ? 1.02 : 1.05 }]
    },
    dayName: {
        fontSize: compact ? 9 : 10,
        color: theme.colors.muted,
        marginBottom: 4
    },
    xpText: {
        fontSize: compact ? 11 : 12,
        fontWeight: 'bold',
        color: theme.colors.muted
    },
    rewardHighlight: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
        backgroundColor: '#f59e0b15',
        paddingVertical: compact ? 10 : 12,
        width: '100%',
        borderRadius: compact ? 12 : 16,
        marginBottom: compact ? 16 : 24,
        borderWidth: 1,
        borderColor: '#f59e0b30'
    },
    rewardText: {
        fontSize: compact ? 20 : 24,
        fontWeight: 'bold',
        color: '#f59e0b'
    },
    claimButton: {
        backgroundColor: '#f97316', // Orange
        width: '100%',
        minHeight: 44,
        paddingVertical: compact ? 11 : 14,
        borderRadius: 12,
        alignItems: 'center',
        justifyContent: 'center',
    },
    claimButtonText: {
        color: 'white',
        fontWeight: 'bold',
        fontSize: compact ? 15 : 16
    },
    okButton: {
        backgroundColor: theme.colors.background,
        width: '100%',
        minHeight: 44,
        paddingVertical: compact ? 11 : 14,
        borderRadius: 12,
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 1,
        borderColor: theme.colors.border
    },
    okButtonText: {
        color: theme.colors.foreground,
        fontWeight: '600'
    },
    streakInfo: {
        marginTop: compact ? 12 : 16,
        fontSize: compact ? 11 : 12,
        color: theme.colors.muted
    }
    });
};

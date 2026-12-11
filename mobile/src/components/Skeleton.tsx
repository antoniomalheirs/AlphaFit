// mobile/src/components/Skeleton.tsx
import React, { useEffect, useRef } from 'react';
import { View, StyleSheet, Animated, ViewStyle } from 'react-native';
import { useTheme } from '../contexts/ThemeContext';

type SkeletonProps = {
    width?: number | string;
    height?: number;
    borderRadius?: number;
    style?: ViewStyle;
};

/**
 * Skeleton loading placeholder with shimmer animation
 */
export function Skeleton({
    width = '100%',
    height = 16,
    borderRadius = 8,
    style
}: SkeletonProps) {
    const { theme } = useTheme();
    const shimmerAnim = useRef(new Animated.Value(0)).current;

    useEffect(() => {
        const animation = Animated.loop(
            Animated.sequence([
                Animated.timing(shimmerAnim, {
                    toValue: 1,
                    duration: 1000,
                    useNativeDriver: true,
                }),
                Animated.timing(shimmerAnim, {
                    toValue: 0,
                    duration: 1000,
                    useNativeDriver: true,
                }),
            ])
        );
        animation.start();
        return () => animation.stop();
    }, []);

    const opacity = shimmerAnim.interpolate({
        inputRange: [0, 1],
        outputRange: [0.3, 0.6],
    });

    return (
        <Animated.View
            style={[
                {
                    width: width as any,
                    height,
                    borderRadius,
                    backgroundColor: theme.colors.surfaceMuted,
                    opacity,
                },
                style,
            ]}
        />
    );
}

/**
 * Skeleton card for exercise/task items
 */
export function SkeletonCard() {
    const { theme } = useTheme();

    return (
        <View style={[styles.card, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
            <Skeleton width={28} height={28} borderRadius={14} />
            <View style={{ flex: 1, gap: 8 }}>
                <Skeleton width="70%" height={16} />
                <View style={{ flexDirection: 'row', gap: 6 }}>
                    <Skeleton width={60} height={22} borderRadius={11} />
                    <Skeleton width={40} height={22} borderRadius={11} />
                </View>
            </View>
            <Skeleton width={32} height={32} borderRadius={8} />
        </View>
    );
}

/**
 * Skeleton list with multiple cards
 */
export function SkeletonList({ count = 3 }: { count?: number }) {
    return (
        <View style={styles.list}>
            {Array.from({ length: count }).map((_, i) => (
                <SkeletonCard key={i} />
            ))}
        </View>
    );
}

/**
 * Skeleton for dashboard stat cards
 */
export function SkeletonStatCard() {
    const { theme } = useTheme();

    return (
        <View style={[styles.statCard, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
            <Skeleton width={40} height={40} borderRadius={12} />
            <View style={{ gap: 6 }}>
                <Skeleton width={60} height={12} />
                <Skeleton width={40} height={24} />
            </View>
        </View>
    );
}

/**
 * Skeleton for profile/hero section
 */
export function SkeletonProfile() {
    const { theme } = useTheme();

    return (
        <View style={[styles.profileCard, { backgroundColor: theme.colors.primary + '10', borderColor: theme.colors.primary + '30' }]}>
            <Skeleton width={72} height={72} borderRadius={16} />
            <View style={{ flex: 1, gap: 8 }}>
                <Skeleton width="60%" height={20} />
                <Skeleton width="80%" height={14} />
                <View style={{ flexDirection: 'row', gap: 8 }}>
                    <Skeleton width={60} height={22} borderRadius={11} />
                    <Skeleton width={70} height={22} borderRadius={11} />
                </View>
            </View>
        </View>
    );
}

/**
 * Skeleton for chat messages
 */
export function SkeletonMessage({ isOwn = false }: { isOwn?: boolean }) {
    const { theme } = useTheme();

    return (
        <View style={[styles.message, isOwn && styles.messageOwn]}>
            <Skeleton
                width={isOwn ? 180 : 220}
                height={50}
                borderRadius={16}
            />
        </View>
    );
}

const styles = StyleSheet.create({
    card: {
        flexDirection: 'row',
        alignItems: 'center',
        borderRadius: 16,
        borderWidth: 1,
        padding: 14,
        gap: 12,
        marginBottom: 12,
    },
    list: {
        padding: 16,
    },
    statCard: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        borderRadius: 16,
        borderWidth: 1,
        padding: 16,
        width: 140,
    },
    profileCard: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 16,
        borderRadius: 20,
        borderWidth: 1,
        padding: 20,
    },
    message: {
        alignSelf: 'flex-start',
        marginBottom: 8,
    },
    messageOwn: {
        alignSelf: 'flex-end',
    },
});

export default Skeleton;

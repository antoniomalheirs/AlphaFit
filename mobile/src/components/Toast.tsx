import React, { useEffect, useRef } from 'react';
import { Animated, Text, StyleSheet, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useTheme } from '../contexts/ThemeContext';

type ToastType = 'success' | 'error' | 'info' | 'warning';

type ToastProps = {
    visible: boolean;
    message: string;
    type?: ToastType;
    duration?: number;
    onHide: () => void;
};

const ICONS: Record<ToastType, keyof typeof Feather.glyphMap> = {
    success: 'check-circle',
    error: 'alert-circle',
    info: 'info',
    warning: 'alert-triangle',
};

const getColors = (theme: any): Record<ToastType, { bg: string; border: string; icon: string }> => ({
    success: {
        bg: '#22c55e20',
        border: '#22c55e40',
        icon: '#22c55e',
    },
    error: {
        bg: '#ef444420',
        border: '#ef444440',
        icon: '#ef4444',
    },
    info: {
        bg: theme.colors.primary + '20',
        border: theme.colors.primary + '40',
        icon: theme.colors.primary,
    },
    warning: {
        bg: '#f59e0b20',
        border: '#f59e0b40',
        icon: '#f59e0b',
    },
});

export default function Toast({
    visible,
    message,
    type = 'info',
    duration = 3000,
    onHide
}: ToastProps) {
    const { theme } = useTheme();
    const styles = getStyles(theme);
    const colors = getColors(theme)[type];
    const translateY = useRef(new Animated.Value(-100)).current;
    const opacity = useRef(new Animated.Value(0)).current;

    useEffect(() => {
        if (visible) {
            // Slide in
            Animated.parallel([
                Animated.spring(translateY, {
                    toValue: 0,
                    useNativeDriver: true,
                    tension: 80,
                    friction: 10,
                }),
                Animated.timing(opacity, {
                    toValue: 1,
                    duration: 200,
                    useNativeDriver: true,
                }),
            ]).start();

            // Auto-hide after duration
            const timer = setTimeout(() => {
                hideToast();
            }, duration);

            return () => clearTimeout(timer);
        }
    }, [visible]);

    const hideToast = () => {
        Animated.parallel([
            Animated.timing(translateY, {
                toValue: -100,
                duration: 200,
                useNativeDriver: true,
            }),
            Animated.timing(opacity, {
                toValue: 0,
                duration: 200,
                useNativeDriver: true,
            }),
        ]).start(() => {
            onHide();
        });
    };

    if (!visible) return null;

    const icon = ICONS[type];

    return (
        <Animated.View
            style={[
                styles.container,
                {
                    transform: [{ translateY }],
                    opacity,
                    backgroundColor: colors.bg,
                    borderColor: colors.border,
                },
            ]}
        >
            <View style={[styles.iconContainer, { backgroundColor: colors.icon + '20' }]}>
                <Feather name={icon} size={18} color={colors.icon} />
            </View>
            <Text style={styles.message} numberOfLines={2}>
                {message}
            </Text>
        </Animated.View>
    );
}

const getStyles = (theme: any) => StyleSheet.create({
    container: {
        position: 'absolute',
        top: 60,
        left: 16,
        right: 16,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        padding: 14,
        borderRadius: 14,
        borderWidth: 1,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.15,
        shadowRadius: 8,
        elevation: 5,
        zIndex: 9999,
    },
    iconContainer: {
        width: 32,
        height: 32,
        borderRadius: 8,
        alignItems: 'center',
        justifyContent: 'center',
    },
    message: {
        flex: 1,
        fontSize: 13,
        fontWeight: '600',
        color: theme.colors.foreground,
    },
});

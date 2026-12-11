// mobile/src/components/StreakFreezeToast.tsx
import React, { useEffect, useRef } from 'react';
import { View, Text, StyleSheet, Animated, Easing } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useTheme } from '../contexts/ThemeContext';

type Props = {
    visible: boolean;
    message?: string;
    onHide?: () => void;
    duration?: number;
};

/**
 * Toast notification for streak freeze events
 * Shows animated snowflake with message
 */
export default function StreakFreezeToast({
    visible,
    message = 'Freeze protegeu sua streak!',
    onHide,
    duration = 3000,
}: Props) {
    const { theme } = useTheme();
    const translateY = useRef(new Animated.Value(-100)).current;
    const scale = useRef(new Animated.Value(0.8)).current;
    const snowflakeRotation = useRef(new Animated.Value(0)).current;

    useEffect(() => {
        if (visible) {
            // Slide in and scale up
            Animated.parallel([
                Animated.spring(translateY, {
                    toValue: 0,
                    useNativeDriver: true,
                    friction: 8,
                }),
                Animated.spring(scale, {
                    toValue: 1,
                    useNativeDriver: true,
                    friction: 6,
                }),
            ]).start();

            // Rotate snowflake continuously
            Animated.loop(
                Animated.timing(snowflakeRotation, {
                    toValue: 1,
                    duration: 3000,
                    easing: Easing.linear,
                    useNativeDriver: true,
                })
            ).start();

            // Auto hide after duration
            const timer = setTimeout(() => {
                Animated.parallel([
                    Animated.timing(translateY, {
                        toValue: -100,
                        duration: 300,
                        useNativeDriver: true,
                    }),
                    Animated.timing(scale, {
                        toValue: 0.8,
                        duration: 300,
                        useNativeDriver: true,
                    }),
                ]).start(() => onHide?.());
            }, duration);

            return () => clearTimeout(timer);
        }
    }, [visible]);

    if (!visible) return null;

    const spin = snowflakeRotation.interpolate({
        inputRange: [0, 1],
        outputRange: ['0deg', '360deg'],
    });

    return (
        <Animated.View
            style={[
                styles.container,
                {
                    backgroundColor: '#0ea5e9',
                    transform: [{ translateY }, { scale }],
                },
            ]}
        >
            <Animated.View style={{ transform: [{ rotate: spin }] }}>
                <MaterialCommunityIcons name="snowflake" size={24} color="#fff" />
            </Animated.View>
            <View style={styles.textContainer}>
                <Text style={styles.title}>❄️ Streak Freeze!</Text>
                <Text style={styles.message}>{message}</Text>
            </View>
        </Animated.View>
    );
}

const styles = StyleSheet.create({
    container: {
        position: 'absolute',
        top: 60,
        left: 20,
        right: 20,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        padding: 16,
        borderRadius: 16,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.2,
        shadowRadius: 8,
        elevation: 6,
        zIndex: 1000,
    },
    textContainer: {
        flex: 1,
    },
    title: {
        fontSize: 15,
        fontWeight: '700',
        color: '#fff',
    },
    message: {
        fontSize: 13,
        color: 'rgba(255,255,255,0.9)',
        marginTop: 2,
    },
});

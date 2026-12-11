// mobile/src/components/LevelUpModal.tsx
import React, { useEffect, useRef } from 'react';
import {
    View, Text, StyleSheet, TouchableOpacity, Modal, Animated, Easing
} from 'react-native';
import { MaterialCommunityIcons, Feather } from '@expo/vector-icons';
import { useTheme } from '../contexts/ThemeContext';

type Props = {
    visible: boolean;
    onClose: () => void;
    newLevel: number;
    levelTitle: string;
    levelColor: string;
};

export default function LevelUpModal({
    visible,
    onClose,
    newLevel,
    levelTitle,
    levelColor,
}: Props) {
    const { theme } = useTheme();
    const styles = getStyles(theme, levelColor);

    const scaleAnim = useRef(new Animated.Value(0)).current;
    const fadeAnim = useRef(new Animated.Value(0)).current;
    const rotateAnim = useRef(new Animated.Value(0)).current;
    const badgeScaleAnim = useRef(new Animated.Value(0)).current;
    const sparkleRotate = useRef(new Animated.Value(0)).current;

    useEffect(() => {
        if (visible) {
            // Reset
            scaleAnim.setValue(0);
            fadeAnim.setValue(0);
            badgeScaleAnim.setValue(0);
            rotateAnim.setValue(0);

            // Animate in
            Animated.parallel([
                Animated.timing(fadeAnim, {
                    toValue: 1,
                    duration: 300,
                    useNativeDriver: true,
                }),
                Animated.spring(scaleAnim, {
                    toValue: 1,
                    friction: 6,
                    tension: 80,
                    useNativeDriver: true,
                }),
            ]).start();

            // Badge pop animation
            Animated.sequence([
                Animated.delay(300),
                Animated.spring(badgeScaleAnim, {
                    toValue: 1,
                    friction: 4,
                    tension: 100,
                    useNativeDriver: true,
                }),
            ]).start();

            // Sparkle rotation
            Animated.loop(
                Animated.timing(sparkleRotate, {
                    toValue: 1,
                    duration: 3000,
                    easing: Easing.linear,
                    useNativeDriver: true,
                })
            ).start();

            // Auto close after 5 seconds
            const timer = setTimeout(onClose, 5000);
            return () => clearTimeout(timer);
        } else {
            sparkleRotate.stopAnimation();
        }
    }, [visible]);

    const sparkleRotation = sparkleRotate.interpolate({
        inputRange: [0, 1],
        outputRange: ['0deg', '360deg'],
    });

    const reverseSparkleRotation = sparkleRotate.interpolate({
        inputRange: [0, 1],
        outputRange: ['0deg', '-360deg'],
    });

    return (
        <Modal
            visible={visible}
            transparent
            animationType="none"
            onRequestClose={onClose}
        >
            <Animated.View style={[styles.overlay, { opacity: fadeAnim }]}>
                <TouchableOpacity style={styles.backdrop} activeOpacity={1} onPress={onClose} />

                <Animated.View
                    style={[
                        styles.modal,
                        {
                            opacity: fadeAnim,
                            transform: [{ scale: scaleAnim }],
                        },
                    ]}
                >
                    {/* Background glow */}
                    <View style={styles.glow} />

                    {/* Sparkles */}
                    <Animated.View style={[styles.sparkleLeft, { transform: [{ rotate: sparkleRotation }] }]}>
                        <MaterialCommunityIcons name="shimmer" size={24} color={levelColor} />
                    </Animated.View>
                    <Animated.View style={[styles.sparkleRight, { transform: [{ rotate: reverseSparkleRotation }] }]}>
                        <MaterialCommunityIcons name="shimmer" size={24} color={levelColor} />
                    </Animated.View>

                    {/* Content */}
                    <View style={styles.content}>
                        {/* Level Up Text */}
                        <View style={styles.levelUpRow}>
                            <Feather name="chevron-up" size={20} color={levelColor} />
                            <Text style={styles.levelUpText}>LEVEL UP!</Text>
                            <Feather name="chevron-up" size={20} color={levelColor} />
                        </View>

                        {/* Level Badge */}
                        <Animated.View
                            style={[
                                styles.badgeContainer,
                                { transform: [{ scale: badgeScaleAnim }] },
                            ]}
                        >
                            <View style={[styles.badge, { backgroundColor: levelColor }]}>
                                <MaterialCommunityIcons name="star" size={20} color="#fff" />
                                <Text style={styles.badgeLevel}>{newLevel}</Text>
                            </View>
                        </Animated.View>

                        {/* Title */}
                        <Text style={[styles.levelTitle, { color: levelColor }]}>
                            {levelTitle}
                        </Text>

                        {/* Message */}
                        <Text style={styles.message}>
                            Parabéns! Você alcançou um novo nível! 🎉
                        </Text>

                        {/* Continue Button */}
                        <TouchableOpacity
                            style={[styles.continueBtn, { backgroundColor: levelColor }]}
                            onPress={onClose}
                            activeOpacity={0.8}
                        >
                            <Text style={styles.continueBtnText}>Continuar</Text>
                        </TouchableOpacity>
                    </View>
                </Animated.View>
            </Animated.View>
        </Modal>
    );
}

const getStyles = (theme: any, levelColor: string) => StyleSheet.create({
    overlay: {
        flex: 1,
        backgroundColor: 'rgba(0,0,0,0.6)',
        justifyContent: 'center',
        alignItems: 'center',
    },
    backdrop: {
        position: 'absolute', left: 0, right: 0, top: 0, bottom: 0,
    },
    modal: {
        backgroundColor: theme.colors.surface,
        borderRadius: 28,
        padding: 32,
        marginHorizontal: 32,
        alignItems: 'center',
        borderWidth: 1,
        borderColor: theme.colors.border,
        overflow: 'hidden',
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 10 },
        shadowOpacity: 0.4,
        shadowRadius: 20,
        elevation: 20,
    },
    glow: {
        position: 'absolute',
        top: -50,
        left: -50,
        right: -50,
        bottom: -50,
        backgroundColor: levelColor,
        opacity: 0.15,
    },
    sparkleLeft: {
        position: 'absolute',
        top: 16,
        left: 16,
    },
    sparkleRight: {
        position: 'absolute',
        top: 16,
        right: 16,
    },
    content: {
        alignItems: 'center',
        zIndex: 10,
    },
    levelUpRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        marginBottom: 16,
    },
    levelUpText: {
        fontSize: 12,
        fontWeight: '800',
        letterSpacing: 2,
        color: theme.colors.muted,
    },
    badgeContainer: {
        marginBottom: 16,
    },
    badge: {
        width: 80,
        height: 80,
        borderRadius: 20,
        alignItems: 'center',
        justifyContent: 'center',
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.3,
        shadowRadius: 8,
        elevation: 8,
    },
    badgeLevel: {
        fontSize: 28,
        fontWeight: '800',
        color: '#fff',
        marginTop: -4,
    },
    levelTitle: {
        fontSize: 28,
        fontWeight: '800',
        marginBottom: 8,
    },
    message: {
        fontSize: 14,
        color: theme.colors.muted,
        textAlign: 'center',
        marginBottom: 24,
    },
    continueBtn: {
        paddingHorizontal: 32,
        paddingVertical: 14,
        borderRadius: 99,
    },
    continueBtnText: {
        fontSize: 16,
        fontWeight: '700',
        color: '#fff',
    },
});

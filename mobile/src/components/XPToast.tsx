// mobile/src/components/XPToast.tsx
import React, { useEffect, useRef } from 'react';
import { View, Text, StyleSheet, Animated, Easing } from 'react-native';
import { Feather } from '@expo/vector-icons';

type Props = {
    xpAmount: number;
    visible: boolean;
    onHide: () => void;
};

export default function XPToast({ xpAmount, visible, onHide }: Props) {
    const slideAnim = useRef(new Animated.Value(100)).current;
    const fadeAnim = useRef(new Animated.Value(0)).current;
    const scaleAnim = useRef(new Animated.Value(0.8)).current;
    const flashAnim = useRef(new Animated.Value(0.3)).current;

    useEffect(() => {
        if (visible) {
            // Reset anims
            slideAnim.setValue(100);
            fadeAnim.setValue(0);
            scaleAnim.setValue(0.8);

            // Animate in
            Animated.parallel([
                Animated.spring(slideAnim, {
                    toValue: 0,
                    friction: 6,
                    tension: 80,
                    useNativeDriver: true,
                }),
                Animated.timing(fadeAnim, {
                    toValue: 1,
                    duration: 200,
                    useNativeDriver: true,
                }),
                Animated.spring(scaleAnim, {
                    toValue: 1,
                    friction: 6,
                    tension: 100,
                    useNativeDriver: true,
                }),
            ]).start();

            // Flash effect
            Animated.sequence([
                Animated.timing(flashAnim, {
                    toValue: 0.5,
                    duration: 100,
                    useNativeDriver: true,
                }),
                Animated.timing(flashAnim, {
                    toValue: 0,
                    duration: 400,
                    useNativeDriver: true,
                }),
            ]).start();

            // Auto hide after 2.5 seconds
            const timer = setTimeout(() => {
                Animated.parallel([
                    Animated.timing(slideAnim, {
                        toValue: 100,
                        duration: 300,
                        useNativeDriver: true,
                    }),
                    Animated.timing(fadeAnim, {
                        toValue: 0,
                        duration: 300,
                        useNativeDriver: true,
                    }),
                ]).start(() => {
                    onHide();
                });
            }, 2500);

            return () => clearTimeout(timer);
        }
    }, [visible]);

    if (!visible) return null;

    return (
        <Animated.View
            style={[
                styles.container,
                {
                    opacity: fadeAnim,
                    transform: [
                        { translateX: slideAnim },
                        { scale: scaleAnim },
                    ],
                },
            ]}
        >
            <View style={styles.content}>
                <Feather name="zap" size={18} color="#fff" />
                <Text style={styles.text}>+{xpAmount} XP</Text>
            </View>
            <Animated.View
                style={[
                    styles.flash,
                    { opacity: flashAnim },
                ]}
            />
        </Animated.View>
    );
}

const styles = StyleSheet.create({
    container: {
        position: 'absolute',
        top: 100,
        right: 16,
        zIndex: 1000,
        overflow: 'hidden',
        borderRadius: 99,
        shadowColor: '#f59e0b',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.4,
        shadowRadius: 8,
        elevation: 10,
    },
    content: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        paddingHorizontal: 16,
        paddingVertical: 10,
        backgroundColor: '#f59e0b', // amber-500
        borderRadius: 99,
    },
    text: {
        fontSize: 16,
        fontWeight: '800',
        color: '#fff',
    },
    flash: {
        position: 'absolute', left: 0, right: 0, top: 0, bottom: 0,
        backgroundColor: '#fff',
        borderRadius: 99,
    },
});

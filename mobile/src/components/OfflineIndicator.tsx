import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, Animated } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import NetInfo from '@react-native-community/netinfo';
import { Feather } from '@expo/vector-icons';
import { useTheme } from '../contexts/ThemeContext';

export default function OfflineIndicator() {
    const { theme } = useTheme();
    const styles = getStyles(theme);
    const insets = useSafeAreaInsets();
    const [isOffline, setIsOffline] = useState(false);
    const [heightAnim] = useState(new Animated.Value(0));

    useEffect(() => {
        const unsubscribe = NetInfo.addEventListener(state => {
            const offline = state.isConnected === false;
            setIsOffline(offline);

            Animated.timing(heightAnim, {
                toValue: offline ? 40 : 0,
                duration: 300,
                useNativeDriver: false,
            }).start();
        });

        return () => unsubscribe();
    }, []);

    if (!isOffline) return null;

    return (
        <Animated.View style={[styles.container, { height: heightAnim, paddingTop: insets.top }]}>
            <View style={styles.content}>
                <Feather name="wifi-off" size={14} color="#fff" />
                <Text style={styles.text}>Você está offline. Mutações desativadas.</Text>
            </View>
        </Animated.View>
    );
}

const getStyles = (theme: any) => StyleSheet.create({
    container: {
        backgroundColor: theme.colors.danger,
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        zIndex: 9999,
        overflow: 'hidden',
    },
    content: {
        height: 40,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
        paddingBottom: 4
    },
    text: {
        color: '#fff',
        fontSize: 12,
        fontWeight: '600',
    }
});

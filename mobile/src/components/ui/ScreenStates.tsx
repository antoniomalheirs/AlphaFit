import React from 'react';
import { View, Text, StyleSheet, ActivityIndicator, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { useTheme } from '../../contexts/ThemeContext';

export function LoadingScreenState({ message }: { message?: string }) {
    const { theme } = useTheme();

    return (
        <SafeAreaView style={[styles.loadingContainer, { backgroundColor: theme.colors.background }]}>
            <ActivityIndicator size="large" color={theme.colors.primary} />
            {message ? (
                <Text style={[styles.loadingText, { color: theme.colors.muted }]}>{message}</Text>
            ) : null}
        </SafeAreaView>
    );
}

export function InlineErrorBanner({
    message,
    onRetry,
    retryLabel = 'Tentar novamente',
}: {
    message: string;
    onRetry?: () => void;
    retryLabel?: string;
}) {
    const { theme } = useTheme();

    return (
        <View
            accessibilityRole="alert"
            style={[
                styles.errorBanner,
                {
                    backgroundColor: theme.colors.danger + '15',
                    borderColor: theme.colors.danger + '40',
                },
            ]}
        >
            <View style={styles.errorRow}>
                <Feather name="alert-circle" size={18} color={theme.colors.danger} />
                <Text style={[styles.errorText, { color: theme.colors.foreground }]}>{message}</Text>
            </View>
            {onRetry ? (
                <TouchableOpacity
                    onPress={onRetry}
                    accessibilityRole="button"
                    accessibilityLabel={retryLabel}
                    style={[styles.retryButton, { borderColor: theme.colors.danger + '50' }]}
                >
                    <Text style={[styles.retryText, { color: theme.colors.danger }]}>{retryLabel}</Text>
                </TouchableOpacity>
            ) : null}
        </View>
    );
}

const styles = StyleSheet.create({
    loadingContainer: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        padding: 24,
        gap: 12,
    },
    loadingText: {
        fontSize: 14,
        textAlign: 'center',
    },
    errorBanner: {
        borderRadius: 12,
        borderWidth: 1,
        padding: 12,
        marginBottom: 16,
        gap: 10,
    },
    errorRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
    },
    errorText: {
        flex: 1,
        fontSize: 13,
        lineHeight: 18,
    },
    retryButton: {
        alignSelf: 'flex-start',
        minHeight: 44,
        paddingHorizontal: 14,
        justifyContent: 'center',
        borderRadius: 10,
        borderWidth: 1,
    },
    retryText: {
        fontSize: 13,
        fontWeight: '700',
    },
});

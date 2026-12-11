// mobile/src/components/ErrorBoundary.tsx
import React, { Component, ReactNode } from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Feather } from '@expo/vector-icons';

type Props = {
    children: ReactNode;
    fallback?: ReactNode;
};

type State = {
    hasError: boolean;
};

/**
 * Error Boundary component
 * Catches JavaScript errors in child component tree
 * Shows fallback UI instead of crashing the app
 */
export default class ErrorBoundary extends Component<Props, State> {
    constructor(props: Props) {
        super(props);
        this.state = {
            hasError: false,
        };
    }

    static getDerivedStateFromError(): Partial<State> {
        return { hasError: true };
    }

    handleRetry = () => {
        this.setState({
            hasError: false,
        });
    };

    render() {
        if (this.state.hasError) {
            if (this.props.fallback) {
                return this.props.fallback;
            }

            return (
                <View style={styles.container}>
                    <View style={styles.content}>
                        <View style={styles.iconBox}>
                            <Feather name="alert-triangle" size={48} color="#ef4444" />
                        </View>

                        <Text style={styles.title}>Algo deu errado</Text>
                        <Text style={styles.subtitle}>
                            Ocorreu um erro inesperado. Tente novamente ou reinicie o app.
                        </Text>

                        <TouchableOpacity
                            style={styles.retryBtn}
                            onPress={this.handleRetry}
                            accessibilityRole="button"
                            accessibilityLabel="Tentar novamente"
                        >
                            <Feather name="refresh-cw" size={18} color="#fff" />
                            <Text style={styles.retryBtnText}>Tentar Novamente</Text>
                        </TouchableOpacity>

                    </View>
                </View>
            );
        }

        return this.props.children;
    }
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#0f0f0f',
        justifyContent: 'center',
        alignItems: 'center',
        padding: 24,
    },
    content: {
        alignItems: 'center',
        maxWidth: 320,
    },
    iconBox: {
        width: 96,
        height: 96,
        borderRadius: 48,
        backgroundColor: 'rgba(239, 68, 68, 0.15)',
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: 24,
    },
    title: {
        fontSize: 24,
        fontWeight: '700',
        color: '#fff',
        marginBottom: 12,
        textAlign: 'center',
    },
    subtitle: {
        fontSize: 15,
        color: '#9ca3af',
        textAlign: 'center',
        lineHeight: 22,
        marginBottom: 32,
    },
    retryBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        backgroundColor: '#22c55e',
        paddingHorizontal: 28,
        paddingVertical: 14,
        borderRadius: 14,
    },
    retryBtnText: {
        fontSize: 16,
        fontWeight: '600',
        color: '#fff',
    },
});

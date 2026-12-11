// mobile/src/components/EmptyState.tsx
import React, { ReactNode, useEffect, useRef } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Animated } from 'react-native';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { useTheme } from '../contexts/ThemeContext';

type EmptyStateVariant =
    | 'default'
    | 'search'
    | 'clients'
    | 'tasks'
    | 'exercises'
    | 'feedback'
    | 'analytics';

type Props = {
    variant?: EmptyStateVariant;
    icon?: string;
    title?: string;
    description?: string;
    action?: {
        label: string;
        onPress: () => void;
    };
    secondaryAction?: {
        label: string;
        onPress: () => void;
    };
    children?: ReactNode;
    compact?: boolean;
};

const VARIANTS: Record<EmptyStateVariant, { icon: string; iconSet: 'feather' | 'mci'; title: string; description: string }> = {
    default: {
        icon: 'inbox',
        iconSet: 'feather',
        title: 'Nada por aqui',
        description: 'Ainda não há dados para exibir.',
    },
    search: {
        icon: 'search',
        iconSet: 'feather',
        title: 'Nenhum resultado',
        description: 'Tente ajustar os filtros ou termos de busca.',
    },
    clients: {
        icon: 'user-x',
        iconSet: 'feather',
        title: 'Nenhum cliente',
        description: 'Adicione seu primeiro cliente para começar.',
    },
    tasks: {
        icon: 'calendar',
        iconSet: 'feather',
        title: 'Sem tarefas',
        description: 'Crie uma tarefa para seus clientes.',
    },
    exercises: {
        icon: 'dumbbell',
        iconSet: 'mci',
        title: 'Biblioteca vazia',
        description: 'Adicione exercícios à sua biblioteca.',
    },
    feedback: {
        icon: 'message-square',
        iconSet: 'feather',
        title: 'Sem mensagens',
        description: 'Nenhuma conversa iniciada ainda.',
    },
    analytics: {
        icon: 'bar-chart-2',
        iconSet: 'feather',
        title: 'Sem dados',
        description: 'Dados aparecerão conforme treinos forem registrados.',
    },
};

/**
 * Empty state component with preset variants
 * Shows icon, title, description, and optional action buttons
 */
export default function EmptyState({
    variant = 'default',
    icon: customIcon,
    title: customTitle,
    description: customDescription,
    action,
    secondaryAction,
    children,
    compact = false,
}: Props) {
    const { theme } = useTheme();
    const styles = getStyles(theme);

    const scaleAnim = useRef(new Animated.Value(0.8)).current;
    const opacityAnim = useRef(new Animated.Value(0)).current;

    const config = VARIANTS[variant];
    const iconName = customIcon || config.icon;
    const title = customTitle || config.title;
    const description = customDescription || config.description;

    useEffect(() => {
        Animated.parallel([
            Animated.spring(scaleAnim, {
                toValue: 1,
                useNativeDriver: true,
                friction: 8,
            }),
            Animated.timing(opacityAnim, {
                toValue: 1,
                duration: 300,
                useNativeDriver: true,
            }),
        ]).start();
    }, []);

    const renderIcon = () => {
        const iconConfig = customIcon ? { icon: customIcon, iconSet: 'feather' as const } : config;

        if (iconConfig.iconSet === 'mci') {
            return <MaterialCommunityIcons name={iconConfig.icon as any} size={compact ? 20 : 28} color={theme.colors.primary} />;
        }
        return <Feather name={iconConfig.icon as any} size={compact ? 20 : 28} color={theme.colors.primary} />;
    };

    if (compact) {
        return (
            <View style={styles.compactContainer}>
                <View style={styles.compactIconBox}>
                    {renderIcon()}
                </View>
                <Text style={styles.compactTitle}>{title}</Text>
                <Text style={styles.compactDesc}>{description}</Text>
                {action && (
                    <TouchableOpacity style={styles.compactBtn} onPress={action.onPress}>
                        <Text style={styles.compactBtnText}>{action.label}</Text>
                    </TouchableOpacity>
                )}
            </View>
        );
    }

    return (
        <Animated.View
            style={[
                styles.container,
                { opacity: opacityAnim, transform: [{ scale: scaleAnim }] },
            ]}
        >
            {/* Icon with decorative rings */}
            <View style={styles.iconWrapper}>
                <View style={[styles.iconRing, styles.iconRingOuter]} />
                <View style={[styles.iconRing, styles.iconRingInner]} />
                <View style={styles.iconBox}>
                    {renderIcon()}
                </View>
            </View>

            <Text style={styles.title}>{title}</Text>
            <Text style={styles.description}>{description}</Text>

            {/* Actions */}
            {(action || secondaryAction) && (
                <View style={styles.actions}>
                    {action && (
                        <TouchableOpacity style={styles.primaryBtn} onPress={action.onPress}>
                            <Text style={styles.primaryBtnText}>{action.label}</Text>
                        </TouchableOpacity>
                    )}
                    {secondaryAction && (
                        <TouchableOpacity style={styles.secondaryBtn} onPress={secondaryAction.onPress}>
                            <Text style={styles.secondaryBtnText}>{secondaryAction.label}</Text>
                        </TouchableOpacity>
                    )}
                </View>
            )}

            {children}
        </Animated.View>
    );
}

const getStyles = (theme: any) => StyleSheet.create({
    container: {
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: 48,
        paddingHorizontal: 24,
    },
    iconWrapper: {
        position: 'relative',
        marginBottom: 24,
        alignItems: 'center',
        justifyContent: 'center',
    },
    iconRing: {
        position: 'absolute',
        borderRadius: 999,
        backgroundColor: theme.colors.primary + '08',
    },
    iconRingOuter: {
        width: 96,
        height: 96,
    },
    iconRingInner: {
        width: 80,
        height: 80,
        backgroundColor: theme.colors.primary + '12',
    },
    iconBox: {
        width: 64,
        height: 64,
        borderRadius: 32,
        backgroundColor: theme.colors.primary + '20',
        borderWidth: 1,
        borderColor: theme.colors.primary + '30',
        alignItems: 'center',
        justifyContent: 'center',
    },
    title: {
        fontSize: 20,
        fontWeight: '600',
        color: theme.colors.foreground,
        marginBottom: 8,
        textAlign: 'center',
    },
    description: {
        fontSize: 14,
        color: theme.colors.muted,
        textAlign: 'center',
        maxWidth: 280,
        marginBottom: 24,
        lineHeight: 20,
    },
    actions: {
        flexDirection: 'row',
        gap: 12,
    },
    primaryBtn: {
        backgroundColor: theme.colors.primary,
        paddingHorizontal: 20,
        paddingVertical: 12,
        borderRadius: 12,
    },
    primaryBtnText: {
        fontSize: 14,
        fontWeight: '600',
        color: '#fff',
    },
    secondaryBtn: {
        backgroundColor: theme.colors.surfaceMuted,
        paddingHorizontal: 20,
        paddingVertical: 12,
        borderRadius: 12,
        borderWidth: 1,
        borderColor: theme.colors.border,
    },
    secondaryBtnText: {
        fontSize: 14,
        fontWeight: '600',
        color: theme.colors.foreground,
    },
    // Compact styles
    compactContainer: {
        alignItems: 'center',
        paddingVertical: 32,
        paddingHorizontal: 16,
    },
    compactIconBox: {
        width: 40,
        height: 40,
        borderRadius: 12,
        backgroundColor: theme.colors.surfaceMuted,
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: 12,
    },
    compactTitle: {
        fontSize: 14,
        fontWeight: '600',
        color: theme.colors.foreground,
        marginBottom: 4,
    },
    compactDesc: {
        fontSize: 12,
        color: theme.colors.muted,
        textAlign: 'center',
    },
    compactBtn: {
        marginTop: 12,
        paddingHorizontal: 16,
        paddingVertical: 8,
        borderRadius: 8,
        borderWidth: 1,
        borderColor: theme.colors.border,
    },
    compactBtnText: {
        fontSize: 12,
        fontWeight: '500',
        color: theme.colors.foreground,
    },
});

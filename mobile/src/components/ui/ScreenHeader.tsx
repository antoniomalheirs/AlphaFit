import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ViewStyle } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useTheme } from '../../contexts/ThemeContext';
import { useResponsive } from '../../hooks/useResponsive';

type ScreenHeaderProps = {
    eyebrow: string;
    title: string;
    subtitle?: string;
    onBack?: () => void;
    rightAction?: React.ReactNode;
    bordered?: boolean;
    style?: ViewStyle;
};

export function ScreenHeader({
    eyebrow,
    title,
    subtitle,
    onBack,
    rightAction,
    bordered = false,
    style,
}: ScreenHeaderProps) {
    const { theme } = useTheme();
    const { isSmallPhone, horizontalPadding, pageContainerStyle } = useResponsive();

    return (
        <View
            style={[
                styles.wrapper,
                bordered && { borderBottomWidth: 1, borderBottomColor: theme.colors.border },
            ]}
        >
            <View
                style={[
                    styles.container,
                    pageContainerStyle,
                    {
                        paddingHorizontal: horizontalPadding,
                        paddingTop: isSmallPhone ? 10 : 14,
                        paddingBottom: bordered ? 14 : 10,
                    },
                    style,
                ]}
            >
                <View style={styles.left}>
                    {onBack && (
                        <TouchableOpacity
                            onPress={onBack}
                            style={[styles.backButton, { backgroundColor: theme.colors.surfaceMuted }]}
                            accessibilityRole="button"
                            accessibilityLabel="Voltar"
                            hitSlop={{ top: 4, bottom: 4, left: 4, right: 4 }}
                        >
                            <Feather name="arrow-left" size={20} color={theme.colors.foreground} />
                        </TouchableOpacity>
                    )}
                    <View style={styles.titleBlock}>
                        <Text style={[styles.eyebrow, { color: theme.colors.primary }]} numberOfLines={1}>
                            {eyebrow.toUpperCase()}
                        </Text>
                        <Text
                            style={[
                                styles.title,
                                {
                                    color: theme.colors.foreground,
                                    fontSize: isSmallPhone ? 21 : 24,
                                },
                            ]}
                            numberOfLines={1}
                        >
                            {title}
                        </Text>
                        {subtitle ? (
                            <Text style={[styles.subtitle, { color: theme.colors.muted }]} numberOfLines={2}>
                                {subtitle}
                            </Text>
                        ) : null}
                    </View>
                </View>

                {rightAction ? <View style={styles.right}>{rightAction}</View> : null}
            </View>
        </View>
    );
}

type HeaderActionButtonProps = {
    icon: keyof typeof Feather.glyphMap;
    onPress: () => void;
    accessibilityLabel: string;
    variant?: 'primary' | 'secondary';
};

export function HeaderActionButton({
    icon,
    onPress,
    accessibilityLabel,
    variant = 'primary',
}: HeaderActionButtonProps) {
    const { theme } = useTheme();
    const isPrimary = variant === 'primary';

    return (
        <TouchableOpacity
            onPress={onPress}
            accessibilityRole="button"
            accessibilityLabel={accessibilityLabel}
            style={[
                styles.actionButton,
                {
                    backgroundColor: isPrimary ? theme.colors.primary : theme.colors.surfaceMuted,
                    borderWidth: isPrimary ? 0 : 1,
                    borderColor: theme.colors.border,
                },
            ]}
        >
            <Feather
                name={icon}
                size={20}
                color={isPrimary ? theme.colors.primaryForeground : theme.colors.foreground}
            />
        </TouchableOpacity>
    );
}

const styles = StyleSheet.create({
    wrapper: {
        width: '100%',
    },
    container: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 12,
    },
    left: {
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        minWidth: 0,
    },
    backButton: {
        width: 44,
        height: 44,
        borderRadius: 12,
        alignItems: 'center',
        justifyContent: 'center',
    },
    titleBlock: {
        flex: 1,
        minWidth: 0,
    },
    eyebrow: {
        fontSize: 10,
        fontWeight: '700',
        letterSpacing: 1,
        marginBottom: 2,
    },
    title: {
        fontWeight: '800',
        letterSpacing: -0.5,
    },
    subtitle: {
        fontSize: 13,
        marginTop: 2,
    },
    right: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        flexShrink: 0,
    },
    actionButton: {
        width: 44,
        height: 44,
        borderRadius: 12,
        alignItems: 'center',
        justifyContent: 'center',
    },
});

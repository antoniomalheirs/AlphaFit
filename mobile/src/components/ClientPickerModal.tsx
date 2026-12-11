import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useTheme } from '../contexts/ThemeContext';
import DismissableModal from './DismissableModal';

type Client = {
    id: number;
    name: string;
};

type Props = {
    visible: boolean;
    clients: Client[];
    selectedClientId?: number;
    baseClientId?: number; // The "initial" client passed from route/params
    onSelect: (client: Client) => void;
    onClose: () => void;
};

export default function ClientPickerModal({
    visible,
    clients,
    selectedClientId,
    onSelect,
    onClose
}: Props) {
    const { theme } = useTheme();
    const styles = getStyles(theme);

    return (
        <DismissableModal
            visible={visible}
            onClose={onClose}
            contentStyle={styles.container}
        >
            <View style={styles.header}>
                <Text style={styles.title}>Selecione um cliente</Text>
                <TouchableOpacity onPress={onClose} accessibilityRole="button" accessibilityLabel="Fechar">
                    <Feather name="x" size={24} color={theme.colors.muted} />
                </TouchableOpacity>
            </View>
            <ScrollView style={styles.content} contentContainerStyle={{ paddingBottom: 20 }}>
                {clients.map(client => (
                    <TouchableOpacity
                        key={client.id}
                        style={[
                            styles.option,
                            selectedClientId === client.id && styles.optionSelected
                        ]}
                        onPress={() => {
                            onSelect(client);
                            onClose();
                        }}
                    >
                        <View style={styles.avatar}>
                            <Text style={styles.avatarText}>
                                {client.name?.charAt(0)?.toUpperCase() || '?'}
                            </Text>
                        </View>
                        <Text style={styles.name}>{client.name}</Text>
                        {selectedClientId === client.id && (
                            <Feather name="check" size={18} color={theme.colors.primary} />
                        )}
                    </TouchableOpacity>
                ))}
            </ScrollView>
        </DismissableModal>
    );
}

const getStyles = (theme: any) => StyleSheet.create({
    container: {
        backgroundColor: theme.colors.surface,
        borderTopLeftRadius: 24,
        borderTopRightRadius: 24,
        maxHeight: '70%',
    },
    header: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        padding: 20,
        borderBottomWidth: 1,
        borderBottomColor: theme.colors.border,
    },
    title: {
        fontSize: 18,
        fontWeight: '700',
        color: theme.colors.foreground,
    },
    content: {
        padding: 16,
    },
    option: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        padding: 12,
        borderRadius: 12,
        marginBottom: 8,
        backgroundColor: theme.colors.surfaceMuted + '50', // slight bg
    },
    optionSelected: {
        backgroundColor: theme.colors.primary + '15',
    },
    avatar: {
        width: 36,
        height: 36,
        borderRadius: 8,
        backgroundColor: theme.colors.primary + '20',
        alignItems: 'center',
        justifyContent: 'center',
    },
    avatarText: {
        fontSize: 14,
        fontWeight: '700',
        color: theme.colors.primary,
    },
    name: {
        flex: 1,
        fontSize: 14,
        fontWeight: '500',
        color: theme.colors.foreground,
    },
});

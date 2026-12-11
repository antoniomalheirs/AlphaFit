import React, { useState, useEffect } from 'react';
import {
    View, Text, StyleSheet, Modal, TextInput, TouchableOpacity,
    KeyboardAvoidingView, Platform, TouchableWithoutFeedback, Keyboard
} from 'react-native';
import { useTheme } from '../contexts/ThemeContext';
import { Feather } from '@expo/vector-icons';
import DismissableModal from './DismissableModal';

type Props = {
    visible: boolean;
    title: string;
    placeholder?: string;
    initialValue?: string;
    onSave: (value: string) => void;
    onCancel: () => void;
    inputProps?: any;
};

export default function InputModal({
    visible, title, placeholder, initialValue = '', onSave, onCancel, inputProps
}: Props) {
    const { theme } = useTheme();
    const styles = getStyles(theme);
    const [value, setValue] = useState(initialValue);

    useEffect(() => {
        if (visible) {
            setValue(initialValue);
        }
    }, [visible, initialValue]);

    const handleSave = () => {
        onSave(value);
        setValue('');
    };

    if (!visible) return null;

    return (
        <DismissableModal
            visible={visible}
            onClose={onCancel}
            contentStyle={styles.modal}
        >
            <KeyboardAvoidingView
                behavior={Platform.OS === 'ios' ? 'padding' : undefined}
                style={{ width: '100%' }}
            >
                <View style={styles.container}>
                    <View style={styles.header}>
                        <Text style={styles.title}>{title}</Text>
                        <TouchableOpacity onPress={onCancel} accessibilityRole="button" accessibilityLabel="Fechar">
                            <Feather name="x" size={24} color={theme.colors.muted} />
                        </TouchableOpacity>
                    </View>

                    <TextInput
                        style={styles.input}
                        value={value}
                        onChangeText={setValue}
                        placeholder={placeholder}
                        placeholderTextColor={theme.colors.muted}
                        autoFocus
                        selectionColor={theme.colors.primary}
                        {...inputProps}
                    />

                    <View style={styles.footer}>
                        <TouchableOpacity style={styles.cancelBtn} onPress={onCancel}>
                            <Text style={styles.cancelText}>Cancelar</Text>
                        </TouchableOpacity>
                        <TouchableOpacity style={styles.saveBtn} onPress={handleSave}>
                            <Text style={styles.saveText}>Salvar</Text>
                        </TouchableOpacity>
                    </View>
                </View>
            </KeyboardAvoidingView>
        </DismissableModal>
    );
}

const getStyles = (theme: any) => StyleSheet.create({
    modal: {
        backgroundColor: theme.colors.surface,
        borderTopLeftRadius: 24,
        borderTopRightRadius: 24,
    },
    container: {
        padding: 20,
        paddingBottom: Platform.OS === 'ios' ? 40 : 20,
    },
    header: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 16,
    },
    title: {
        fontSize: 18,
        fontWeight: '700',
        color: theme.colors.foreground,
    },
    input: {
        backgroundColor: theme.colors.surfaceMuted,
        borderRadius: 12,
        padding: 14,
        fontSize: 16,
        color: theme.colors.foreground,
        borderWidth: 1,
        borderColor: theme.colors.border,
        marginBottom: 24,
    },
    footer: {
        flexDirection: 'row',
        justifyContent: 'flex-end',
        gap: 12,
    },
    cancelBtn: {
        paddingVertical: 10,
        paddingHorizontal: 16,
    },
    cancelText: {
        fontSize: 14,
        fontWeight: '600',
        color: theme.colors.muted,
    },
    saveBtn: {
        backgroundColor: theme.colors.primary,
        paddingVertical: 10,
        paddingHorizontal: 20,
        borderRadius: 8,
    },
    saveText: {
        fontSize: 14,
        fontWeight: '700',
        color: theme.colors.primaryForeground,
    },
});

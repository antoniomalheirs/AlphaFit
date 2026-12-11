import React, { useState } from 'react';
import {
    View, Text, StyleSheet, ScrollView, TouchableOpacity,
    TextInput, Modal, Alert, ActivityIndicator
} from 'react-native';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import api from '../lib/api';
import { useTheme } from '../contexts/ThemeContext';
import DismissableModal from './DismissableModal';
import { useHapticFeedback } from '../hooks';

type Todo = {
    id: number;
    title: string;
    done: boolean;
};

type Props = {
    visible: boolean;
    onClose: () => void;
};

export default function TodosModal({ visible, onClose }: Props) {
    const { theme } = useTheme();
    const styles = getStyles(theme);
    const haptic = useHapticFeedback();
    const [todos, setTodos] = useState<Todo[]>([]);
    const [loading, setLoading] = useState(true);
    const [newTitle, setNewTitle] = useState('');
    const [adding, setAdding] = useState(false);

    React.useEffect(() => {
        if (visible) {
            fetchTodos();
        }
    }, [visible]);

    const fetchTodos = async () => {
        setLoading(true);
        try {
            const res = await api.get('/todos');
            // Handle API wrapper: { ok: true, data: [...] }
            const data = res.data?.data || res.data;
            setTodos(Array.isArray(data) ? data : []);
        } catch (error) {
        } finally {
            setLoading(false);
        }
    };

    const handleAdd = async () => {
        if (!newTitle.trim()) return;
        setAdding(true);
        haptic.light();
        try {
            await api.post('/todos', { title: newTitle.trim() });
            setNewTitle('');
            haptic.success();
            fetchTodos();
        } catch (error) {
            haptic.error();
            Alert.alert('Erro', 'Falha ao criar');
        } finally {
            setAdding(false);
        }
    };

    const handleToggle = async (todo: Todo) => {
        // Immediate haptic feedback
        haptic.success();

        // Optimistic update
        setTodos(prev => prev.map(t =>
            t.id === todo.id ? { ...t, done: !t.done } : t
        ));

        try {
            await api.patch(`/todos/${todo.id}`, { done: !todo.done });
        } catch (error) {
            // Revert on error
            setTodos(prev => prev.map(t =>
                t.id === todo.id ? { ...t, done: todo.done } : t
            ));
            haptic.error();
            Alert.alert('Erro', 'Falha ao atualizar');
        }
    };

    const handleDelete = async (id: number) => {
        Alert.alert('Excluir?', 'Esta ação não pode ser desfeita.', [
            { text: 'Cancelar', style: 'cancel' },
            {
                text: 'Excluir',
                style: 'destructive',
                onPress: async () => {
                    try {
                        await api.delete(`/todos/${id}`);
                        setTodos(prev => prev.filter(t => t.id !== id));
                    } catch (error) {
                        Alert.alert('Erro', 'Falha ao excluir');
                    }
                }
            }
        ]);
    };

    const pendingTodos = todos.filter(t => !t.done);
    const doneTodos = todos.filter(t => t.done);

    return (
        <DismissableModal
            visible={visible}
            onClose={onClose}
            contentStyle={styles.modal}
        >
            <View>
                {/* Header */}
                <View style={styles.header}>
                    <View style={styles.headerIcon}>
                        <Feather name="check-square" size={20} color={theme.colors.primary} />
                    </View>
                    <Text style={styles.title}>Meus Lembretes</Text>
                    <TouchableOpacity onPress={onClose} accessibilityRole="button" accessibilityLabel="Fechar">
                        <Feather name="x" size={24} color={theme.colors.muted} />
                    </TouchableOpacity>
                </View>

                {/* Add Input */}
                <View style={styles.addSection}>
                    <TextInput
                        style={styles.addInput}
                        value={newTitle}
                        onChangeText={setNewTitle}
                        placeholder="Novo lembrete..."
                        placeholderTextColor={theme.colors.muted}
                        onSubmitEditing={handleAdd}
                        returnKeyType="done"
                    />
                    <TouchableOpacity
                        style={[styles.addBtn, adding && styles.addBtnDisabled]}
                        onPress={handleAdd}
                        disabled={adding || !newTitle.trim()}
                     accessibilityRole="button" accessibilityLabel="Adicionar">
                        {adding ? (
                            <ActivityIndicator size="small" color={theme.colors.primaryForeground} />
                        ) : (
                            <Feather name="plus" size={20} color={theme.colors.primaryForeground} />
                        )}
                    </TouchableOpacity>
                </View>

                <ScrollView style={styles.content}>
                    {loading ? (
                        <ActivityIndicator color={theme.colors.primary} style={{ marginTop: 20 }} />
                    ) : todos.length === 0 ? (
                        <View style={styles.emptyState}>
                            <Feather name="check-circle" size={48} color={theme.colors.muted} />
                            <Text style={styles.emptyTitle}>Nenhum lembrete</Text>
                            <Text style={styles.emptySubtitle}>Adicione tarefas pessoais acima</Text>
                        </View>
                    ) : (
                        <>
                            {/* Pending */}
                            {pendingTodos.length > 0 && (
                                <View style={styles.section}>
                                    <Text style={styles.sectionTitle}>Pendentes ({pendingTodos.length})</Text>
                                    {pendingTodos.map(todo => (
                                        <View key={todo.id} style={styles.todoItem}>
                                            <TouchableOpacity
                                                style={styles.checkbox}
                                                onPress={() => handleToggle(todo)}
                                             accessibilityRole="button" accessibilityLabel="Alterar status do lembrete">
                                                <Feather name="circle" size={20} color={theme.colors.primary} />
                                            </TouchableOpacity>
                                            <Text style={styles.todoTitle}>{todo.title}</Text>
                                            <TouchableOpacity onPress={() => handleDelete(todo.id)} accessibilityRole="button" accessibilityLabel={`Excluir lembrete ${todo.title}`}>
                                                <Feather name="trash-2" size={16} color={theme.colors.danger} />
                                            </TouchableOpacity>
                                        </View>
                                    ))}
                                </View>
                            )}

                            {/* Done */}
                            {doneTodos.length > 0 && (
                                <View style={styles.section}>
                                    <Text style={styles.sectionTitle}>Concluídos ({doneTodos.length})</Text>
                                    {doneTodos.map(todo => (
                                        <View key={todo.id} style={[styles.todoItem, styles.todoItemDone]}>
                                            <TouchableOpacity
                                                style={styles.checkbox}
                                                onPress={() => handleToggle(todo)}
                                             accessibilityRole="button" accessibilityLabel="Alterar status do lembrete">
                                                <Feather name="check-circle" size={20} color={theme.colors.success} />
                                            </TouchableOpacity>
                                            <Text style={[styles.todoTitle, styles.todoTitleDone]}>{todo.title}</Text>
                                            <TouchableOpacity onPress={() => handleDelete(todo.id)} accessibilityRole="button" accessibilityLabel={`Excluir lembrete ${todo.title}`}>
                                                <Feather name="trash-2" size={16} color={theme.colors.muted} />
                                            </TouchableOpacity>
                                        </View>
                                    ))}
                                </View>
                            )}
                        </>
                    )}
                </ScrollView>
            </View>
        </DismissableModal>
    );
}

const getStyles = (theme: any) => StyleSheet.create({
    modal: {
        backgroundColor: theme.colors.surface,
        // borderTopLeftRadius: 24, // Handled by DismissableModal
        // borderTopRightRadius: 24,
        maxHeight: '80%',
    },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        padding: 16,
        borderBottomWidth: 1,
        borderBottomColor: theme.colors.border,
    },
    headerIcon: {
        width: 36,
        height: 36,
        borderRadius: 10,
        backgroundColor: theme.colors.primary + '20',
        alignItems: 'center',
        justifyContent: 'center',
    },
    title: {
        flex: 1,
        fontSize: 18,
        fontWeight: '700',
        color: theme.colors.foreground,
    },
    addSection: {
        flexDirection: 'row',
        padding: 16,
        gap: 10,
        borderBottomWidth: 1,
        borderBottomColor: theme.colors.border,
    },
    addInput: {
        flex: 1,
        backgroundColor: theme.colors.surfaceMuted,
        borderRadius: 10,
        paddingHorizontal: 14,
        paddingVertical: 12,
        fontSize: 14,
        color: theme.colors.foreground,
    },
    addBtn: {
        width: 44,
        height: 44,
        borderRadius: 10,
        backgroundColor: theme.colors.primary,
        alignItems: 'center',
        justifyContent: 'center',
    },
    addBtnDisabled: {
        opacity: 0.6,
    },
    content: {
        padding: 16,
    },
    emptyState: {
        alignItems: 'center',
        paddingVertical: 40,
    },
    emptyTitle: {
        fontSize: 16,
        fontWeight: '600',
        color: theme.colors.foreground,
        marginTop: 16,
    },
    emptySubtitle: {
        fontSize: 13,
        color: theme.colors.muted,
        marginTop: 4,
    },
    section: {
        marginBottom: 20,
    },
    sectionTitle: {
        fontSize: 12,
        fontWeight: '600',
        color: theme.colors.muted,
        marginBottom: 10,
    },
    todoItem: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        backgroundColor: theme.colors.surfaceMuted + '60',
        borderRadius: 10,
        padding: 12,
        marginBottom: 8,
    },
    todoItemDone: {
        opacity: 0.6,
    },
    checkbox: {
        width: 24,
        height: 24,
        alignItems: 'center',
        justifyContent: 'center',
    },
    todoTitle: {
        flex: 1,
        fontSize: 14,
        color: theme.colors.foreground,
    },
    todoTitleDone: {
        textDecorationLine: 'line-through',
        color: theme.colors.muted,
    },
});

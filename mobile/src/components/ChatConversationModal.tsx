import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
    View, Text, StyleSheet, ScrollView, TouchableOpacity,
    TextInput, Modal, ActivityIndicator, KeyboardAvoidingView, Platform, AppState, Alert
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import api from '../lib/api';
import { useTheme } from '../contexts/ThemeContext';
import DismissableModal from './DismissableModal';

type Message = {
    id: number;
    content: string;
    createdAt: string;
    isFromClient: boolean;
};

type Thread = {
    id: number;
    client?: { id: number; name: string };
    clientTask?: { id: number; title: string };
    trainer?: { id: string; name: string };
    messages?: Message[];
};

type Props = {
    visible: boolean;
    thread: Thread | null;
    onClose: () => void;
    onMessageSent?: () => void;
};

export default function ChatConversationModal({ visible, thread, onClose, onMessageSent }: Props) {
    const { theme } = useTheme();
    const styles = getStyles(theme);
    const [messages, setMessages] = useState<Message[]>([]);
    const [loading, setLoading] = useState(true);
    const [sending, setSending] = useState(false);
    const [input, setInput] = useState('');
    const [loadFailed, setLoadFailed] = useState(false);
    const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
    const requestInFlight = useRef(false);

    const fetchMessages = useCallback(async (showLoading = true) => {
        if (!thread || requestInFlight.current) return;
        requestInFlight.current = true;
        if (showLoading) setLoading(true);
        try {
            const res = await api.get(`/feedback/${thread.id}`);
            let data: any[] = [];
            if (res.data?.data?.messages && Array.isArray(res.data.data.messages)) {
                data = res.data.data.messages;
            } else if (res.data?.messages && Array.isArray(res.data.messages)) {
                data = res.data.messages;
            }
            setMessages([...data].reverse());
            const headers = res.headers as (Record<string, unknown> & { get?: (name: string) => unknown }) | undefined;
            const cacheMarker = headers?.get?.('x-alphafit-cache') ?? headers?.['x-alphafit-cache'];
            setLoadFailed(String(cacheMarker || '').toLowerCase() === 'stale');
        } catch {
            setLoadFailed(true);
            setMessages([...(thread.messages || [])].reverse());
        } finally {
            requestInFlight.current = false;
            if (showLoading) setLoading(false);
        }
    }, [thread]);

    useEffect(() => {
        if (!visible || !thread) return;
        void fetchMessages();
        const interval = setInterval(() => {
            if (AppState.currentState === 'active') void fetchMessages(false);
        }, 15_000);
        const appStateSubscription = AppState.addEventListener('change', state => {
            if (state === 'active') void fetchMessages(false);
        });

        return () => {
            clearInterval(interval);
            appStateSubscription.remove();
        };
    }, [visible, thread?.id, fetchMessages]);

    const handleSend = async () => {
        if (!input.trim() || !thread || sending) return;

        setSending(true);
        try {
            await api.post(`/feedback/${thread.id}`, {
                content: input.trim(),
            });
            setInput('');
            // Don't show loading spinner when refreshing after send
            await fetchMessages(false);
            onMessageSent?.();
        } catch {
            Alert.alert('Mensagem não enviada', 'Verifique sua conexão e tente novamente.');
        } finally {
            setSending(false);
        }
    };

    const formatTime = (dateStr: string) => {
        const d = new Date(dateStr);
        return d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
    };

    const formatDate = (dateStr: string) => {
        const d = new Date(dateStr);
        return d.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' });
    };

    if (!thread) return null;

    return (
        <DismissableModal
            visible={visible}
            onClose={onClose}
            contentStyle={{ flex: 1, backgroundColor: theme.colors.background }}
        >
            <KeyboardAvoidingView
                style={styles.container}
                behavior={Platform.OS === 'ios' ? 'padding' : undefined}
            >
                {/* Header */}
                <View style={styles.header}>
                    <TouchableOpacity onPress={onClose} style={styles.backBtn} accessibilityRole="button" accessibilityLabel="Fechar">
                        <Feather name="arrow-left" size={24} color={theme.colors.foreground} />
                    </TouchableOpacity>
                    <View style={styles.headerInfo}>
                        <View style={styles.headerAvatar}>
                            <Text style={styles.headerAvatarText}>
                                {thread.client?.name?.charAt(0)?.toUpperCase() || '?'}
                            </Text>
                        </View>
                        <View>
                            <Text style={styles.headerName}>{thread.client?.name || 'Cliente'}</Text>
                            <Text style={styles.headerTask}>{thread.clientTask?.title || 'Treino'}</Text>
                        </View>
                    </View>
                </View>

                {/* Messages */}
                {loading ? (
                    <View style={styles.loadingContainer}>
                        <ActivityIndicator size="large" color={theme.colors.primary} />
                    </View>
                ) : (
                    <ScrollView
                        ref={scrollRef}
                        style={styles.messagesContainer}
                        contentContainerStyle={styles.messagesContent}
                        onContentSizeChange={() => scrollRef.current?.scrollToEnd({ animated: true })}
                    >
                        {loadFailed ? (
                            <TouchableOpacity style={styles.retryNotice} onPress={() => void fetchMessages()}>
                                <Text style={styles.retryText}>Sem atualização. Toque para tentar novamente.</Text>
                            </TouchableOpacity>
                        ) : null}
                        {messages.length === 0 ? (
                            <View style={styles.emptyState}>
                                <Feather name="message-circle" size={48} color={theme.colors.muted} />
                                <Text style={styles.emptyText}>Nenhuma mensagem ainda</Text>
                                <Text style={styles.emptySubtext}>Envie a primeira mensagem!</Text>
                            </View>
                        ) : (
                            messages.map((msg, index) => {
                                const showDate = index === 0 ||
                                    formatDate(msg.createdAt) !== formatDate(messages[index - 1].createdAt);

                                return (
                                    <View key={msg.id}>
                                        {showDate && (
                                            <View style={styles.dateDivider}>
                                                <Text style={styles.dateDividerText}>
                                                    {formatDate(msg.createdAt)}
                                                </Text>
                                            </View>
                                        )}
                                        <View style={[
                                            styles.messageBubble,
                                            msg.isFromClient ? styles.clientBubble : styles.trainerBubble
                                        ]}>
                                            <Text style={[
                                                styles.messageText,
                                                msg.isFromClient ? styles.clientText : styles.trainerText
                                            ]}>
                                                {msg.content}
                                            </Text>
                                            <Text style={[
                                                styles.messageTime,
                                                msg.isFromClient ? styles.clientTime : styles.trainerTime
                                            ]}>
                                                {formatTime(msg.createdAt)}
                                            </Text>
                                        </View>
                                    </View>
                                );
                            })
                        )}
                    </ScrollView>
                )}

                {/* Quick Responses */}
                <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    style={styles.quickResponses}
                    contentContainerStyle={styles.quickResponsesContent}
                >
                    {['👍 Ótimo!', '💪 Continue assim!', 'Como foi o treino?', 'Alguma dificuldade?'].map((quick) => (
                        <TouchableOpacity
                            key={quick}
                            style={styles.quickBtn}
                            onPress={() => setInput(quick)}
                        >
                            <Text style={styles.quickBtnText}>{quick}</Text>
                        </TouchableOpacity>
                    ))}
                </ScrollView>

                {/* Input */}
                <View style={styles.inputContainer}>
                    <TextInput
                        style={styles.input}
                        value={input}
                        onChangeText={setInput}
                        placeholder="Digite sua mensagem..."
                        placeholderTextColor={theme.colors.muted}
                        multiline
                        maxLength={1000}
                    />
                    <TouchableOpacity
                        style={[styles.sendBtn, !input.trim() && styles.sendBtnDisabled]}
                        onPress={handleSend}
                        disabled={!input.trim() || sending}
                     accessibilityRole="button" accessibilityLabel="Enviar mensagem">
                        {sending ? (
                            <ActivityIndicator size="small" color="#fff" />
                        ) : (
                            <Feather name="send" size={20} color="#fff" />
                        )}
                    </TouchableOpacity>
                </View>
            </KeyboardAvoidingView>
        </DismissableModal>
    );
}

const getStyles = (theme: any) => StyleSheet.create({
    container: { flex: 1, backgroundColor: theme.colors.background },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        padding: 16,
        paddingTop: 50,
        borderBottomWidth: 1,
        borderBottomColor: theme.colors.border,
        backgroundColor: theme.colors.surface,
    },
    backBtn: { marginRight: 12 },
    headerInfo: { flexDirection: 'row', alignItems: 'center', gap: 12 },
    headerAvatar: {
        width: 40,
        height: 40,
        borderRadius: 20,
        backgroundColor: theme.colors.primary + '20',
        alignItems: 'center',
        justifyContent: 'center'
    },
    headerAvatarText: { fontSize: 16, fontWeight: '700', color: theme.colors.primary },
    headerName: { fontSize: 16, fontWeight: '600', color: theme.colors.foreground },
    headerTask: { fontSize: 12, color: theme.colors.muted },
    loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },
    messagesContainer: { flex: 1 },
    messagesContent: { padding: 16, paddingBottom: 20 },
    emptyState: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingTop: 100 },
    emptyText: { fontSize: 16, fontWeight: '600', color: theme.colors.foreground, marginTop: 16 },
    emptySubtext: { fontSize: 13, color: theme.colors.muted, marginTop: 4 },
    retryNotice: { alignSelf: 'center', paddingHorizontal: 12, paddingVertical: 8, marginBottom: 12, borderRadius: 10, backgroundColor: theme.colors.surfaceMuted },
    retryText: { fontSize: 12, color: theme.colors.muted },
    dateDivider: { alignItems: 'center', marginVertical: 16 },
    dateDividerText: { fontSize: 11, color: theme.colors.muted, backgroundColor: theme.colors.background, paddingHorizontal: 12, paddingVertical: 4, borderRadius: 99 },
    messageBubble: { maxWidth: '80%', padding: 12, borderRadius: 16, marginBottom: 8 },
    clientBubble: { alignSelf: 'flex-start', backgroundColor: theme.colors.surfaceMuted, borderBottomLeftRadius: 4 },
    trainerBubble: { alignSelf: 'flex-end', backgroundColor: theme.colors.primary, borderBottomRightRadius: 4 },
    messageText: { fontSize: 14, lineHeight: 20 },
    clientText: { color: theme.colors.foreground },
    trainerText: { color: '#fff' },
    messageTime: { fontSize: 10, marginTop: 4 },
    clientTime: { color: theme.colors.muted },
    trainerTime: { color: 'rgba(255,255,255,0.7)' },
    quickResponses: { maxHeight: 44, borderTopWidth: 1, borderTopColor: theme.colors.border },
    quickResponsesContent: { padding: 8, gap: 8 },
    quickBtn: { backgroundColor: theme.colors.surfaceMuted, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 99 },
    quickBtnText: { fontSize: 12, color: theme.colors.foreground },
    inputContainer: {
        flexDirection: 'row',
        alignItems: 'flex-end',
        padding: 12,
        paddingBottom: 30,
        backgroundColor: theme.colors.surface,
        borderTopWidth: 1,
        borderTopColor: theme.colors.border,
        gap: 8,
    },
    input: {
        flex: 1,
        backgroundColor: theme.colors.surfaceMuted,
        borderRadius: 20,
        paddingHorizontal: 16,
        paddingVertical: 10,
        fontSize: 14,
        color: theme.colors.foreground,
        maxHeight: 100,
    },
    sendBtn: {
        width: 44,
        height: 44,
        borderRadius: 22,
        backgroundColor: theme.colors.primary,
        alignItems: 'center',
        justifyContent: 'center'
    },
    sendBtnDisabled: { backgroundColor: theme.colors.muted },
});

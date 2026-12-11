import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, Linking } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useTheme } from '../contexts/ThemeContext';
import DismissableModal from './DismissableModal';

type Question = {
    question: string;
    answer: string;
};

type Props = {
    visible: boolean;
    onClose: () => void;
};

const FAQ_ITEMS: Question[] = [
    {
        question: 'Como funciona a assinatura?',
        answer: 'A assinatura é mensal e renovada automaticamente. Você pode cancelar a qualquer momento sem multa ou compromisso.',
    },
    {
        question: 'Quais formas de pagamento são aceitas?',
        answer: 'Aceitamos cartões de crédito (Visa, Mastercard, Amex, Elo), cartão de débito, PIX e boleto bancário.',
    },
    {
        question: 'Posso cancelar a qualquer momento?',
        answer: 'Sim! Você pode cancelar sua assinatura quando quiser. O acesso permanece ativo até o fim do período pago.',
    },
    {
        question: 'Existe período de teste?',
        answer: 'Sim, oferecemos 7 dias de teste grátis para novos usuários experimentarem todas as funcionalidades.',
    },
    {
        question: 'Como faço para alterar meu plano?',
        answer: 'Você pode fazer upgrade ou downgrade do seu plano a qualquer momento. A diferença será calculada proporcionalmente.',
    },
    {
        question: 'Os pagamentos são seguros?',
        answer: 'Sim! Utilizamos a Stripe, líder mundial em processamento de pagamentos, com certificação PCI DSS Level 1.',
    },
    {
        question: 'Como funciona o suporte?',
        answer: 'Oferecemos suporte por email e chat. Usuários PRO têm acesso a suporte prioritário com resposta em até 24h.',
    },
    {
        question: 'Posso ter reembolso?',
        answer: 'Sim, oferecemos reembolso integral em até 7 dias após a contratação, sem perguntas.',
    },
];

export default function SubscriptionFAQ({ visible, onClose }: Props) {
    const { theme } = useTheme();
    const styles = getStyles(theme);
    const [expanded, setExpanded] = React.useState<number | null>(null);

    const toggleQuestion = (index: number) => {
        setExpanded(expanded === index ? null : index);
    };

    return (
        <DismissableModal visible={visible} onClose={onClose} contentStyle={styles.modal}>
            <View style={{ flex: 1 }}>
                {/* Header */}
                <View style={styles.header}>
                    <View style={styles.headerIcon}>
                        <Feather name="help-circle" size={20} color={theme.colors.primary} />
                    </View>
                    <View style={{ flex: 1 }}>
                        <Text style={styles.title}>Perguntas Frequentes</Text>
                        <Text style={styles.subtitle}>Dúvidas sobre assinatura</Text>
                    </View>
                    <TouchableOpacity onPress={onClose} accessibilityRole="button" accessibilityLabel="Fechar">
                        <Feather name="x" size={24} color={theme.colors.muted} />
                    </TouchableOpacity>
                </View>

                {/* FAQ List */}
                <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
                    {FAQ_ITEMS.map((item, index) => (
                        <TouchableOpacity
                            key={index}
                            style={styles.faqItem}
                            onPress={() => toggleQuestion(index)}
                            activeOpacity={0.7}
                        >
                            <View style={styles.questionRow}>
                                <Text style={styles.question}>{item.question}</Text>
                                <Feather
                                    name={expanded === index ? 'chevron-up' : 'chevron-down'}
                                    size={18}
                                    color={theme.colors.muted}
                                />
                            </View>
                            {expanded === index && (
                                <Text style={styles.answer}>{item.answer}</Text>
                            )}
                        </TouchableOpacity>
                    ))}

                    {/* Contact Support */}
                    <View style={styles.supportSection}>
                        <Text style={styles.supportTitle}>Ainda tem dúvidas?</Text>
                        <TouchableOpacity
                            style={styles.supportButton}
                            onPress={() => Linking.openURL('mailto:suporte@alphafit.com')}
                        >
                            <Feather name="mail" size={18} color={theme.colors.primary} />
                            <Text style={styles.supportButtonText}>Falar com Suporte</Text>
                        </TouchableOpacity>
                    </View>
                </ScrollView>
            </View>
        </DismissableModal>
    );
}

const getStyles = (theme: any) => StyleSheet.create({
    modal: {
        backgroundColor: theme.colors.surface,
        borderTopLeftRadius: 24,
        borderTopRightRadius: 24,
        minHeight: '52%',
        maxHeight: '90%',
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
        width: 40,
        height: 40,
        borderRadius: 12,
        backgroundColor: theme.colors.primary + '20',
        alignItems: 'center',
        justifyContent: 'center',
    },
    title: {
        fontSize: 16,
        fontWeight: '700',
        color: theme.colors.foreground,
    },
    subtitle: {
        fontSize: 12,
        color: theme.colors.muted,
    },
    content: {
        flex: 1,
        padding: 16,
    },
    faqItem: {
        backgroundColor: theme.colors.surfaceMuted,
        borderRadius: 12,
        padding: 14,
        marginBottom: 10,
    },
    questionRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
    },
    question: {
        fontSize: 14,
        fontWeight: '600',
        color: theme.colors.foreground,
        flex: 1,
        marginRight: 12,
    },
    answer: {
        fontSize: 13,
        color: theme.colors.muted,
        marginTop: 10,
        lineHeight: 20,
    },
    supportSection: {
        marginTop: 16,
        padding: 16,
        backgroundColor: theme.colors.primary + '10',
        borderRadius: 14,
        alignItems: 'center',
    },
    supportTitle: {
        fontSize: 14,
        fontWeight: '600',
        color: theme.colors.foreground,
        marginBottom: 12,
    },
    supportButton: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        backgroundColor: theme.colors.surface,
        paddingHorizontal: 16,
        paddingVertical: 10,
        borderRadius: 10,
        borderWidth: 1,
        borderColor: theme.colors.primary + '30',
    },
    supportButtonText: {
        fontSize: 14,
        fontWeight: '600',
        color: theme.colors.primary,
    },
});

// src/components/ui/EmptyState.tsx
"use client";

import { type ReactNode } from "react";
import { motion } from "framer-motion";
import {
    Inbox,
    Search,
    UserX,
    Calendar,
    BarChart3,
    Dumbbell,
    MessageSquare,
    type LucideIcon
} from "lucide-react";
import { Button } from "./button";

type EmptyStateVariant =
    | "default"
    | "search"
    | "clients"
    | "tasks"
    | "exercises"
    | "feedback"
    | "analytics";

type EmptyStateProps = {
    /** Preset variant for common empty states */
    variant?: EmptyStateVariant;
    /** Custom icon (overrides variant icon) */
    icon?: LucideIcon;
    /** Main title */
    title?: string;
    /** Description text */
    description?: string;
    /** Primary action button */
    action?: {
        label: string;
        onClick: () => void;
    };
    /** Secondary action */
    secondaryAction?: {
        label: string;
        onClick: () => void;
    };
    /** Additional content below description */
    children?: ReactNode;
    /** Compact mode for inline empty states */
    compact?: boolean;
};

const VARIANTS: Record<EmptyStateVariant, { icon: LucideIcon; title: string; description: string }> = {
    default: {
        icon: Inbox,
        title: "Nada por aqui",
        description: "Ainda não há dados para exibir.",
    },
    search: {
        icon: Search,
        title: "Nenhum resultado",
        description: "Tente ajustar os filtros ou termos de busca.",
    },
    clients: {
        icon: UserX,
        title: "Nenhum cliente",
        description: "Adicione seu primeiro cliente para começar.",
    },
    tasks: {
        icon: Calendar,
        title: "Sem tarefas",
        description: "Crie uma tarefa para seus clientes.",
    },
    exercises: {
        icon: Dumbbell,
        title: "Biblioteca vazia",
        description: "Adicione exercícios à sua biblioteca.",
    },
    feedback: {
        icon: MessageSquare,
        title: "Sem mensagens",
        description: "Nenhuma conversa iniciada ainda.",
    },
    analytics: {
        icon: BarChart3,
        title: "Sem dados",
        description: "Dados aparecerão conforme treinos forem registrados.",
    },
};

export function EmptyState({
    variant = "default",
    icon: CustomIcon,
    title: customTitle,
    description: customDescription,
    action,
    secondaryAction,
    children,
    compact = false,
}: EmptyStateProps) {
    const config = VARIANTS[variant];
    const Icon = CustomIcon || config.icon;
    const title = customTitle || config.title;
    const description = customDescription || config.description;

    if (compact) {
        return (
            <div role="status" aria-live="polite" aria-atomic="true" className="flex flex-col items-center justify-center py-8 px-4 text-center">
                <div className="h-10 w-10 rounded-xl bg-surface-muted flex items-center justify-center mb-3">
                    <Icon className="h-5 w-5 text-muted-foreground" />
                </div>
                <p className="text-sm font-medium text-foreground mb-1">{title}</p>
                <p className="text-xs text-muted-foreground">{description}</p>
                {action && (
                    <Button
                        size="sm"
                        variant="outline"
                        onClick={action.onClick}
                        className="mt-3 min-h-11"
                    >
                        {action.label}
                    </Button>
                )}
            </div>
        );
    }

    return (
        <motion.div
            role="status"
            aria-live="polite"
            aria-atomic="true"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="flex flex-col items-center justify-center py-16 px-6 text-center"
        >
            {/* Animated icon container */}
            <motion.div
                initial={{ scale: 0.8 }}
                animate={{ scale: 1 }}
                transition={{ delay: 0.1, type: "spring", stiffness: 200 }}
                className="relative mb-6"
            >
                {/* Decorative rings */}
                <div className="absolute inset-0 rounded-full bg-primary/5 scale-150" />
                <div className="absolute inset-0 rounded-full bg-primary/10 scale-125" />

                {/* Icon circle */}
                <div className="relative h-16 w-16 rounded-full bg-gradient-to-br from-primary/20 to-primary/5 border border-primary/20 flex items-center justify-center">
                    <Icon className="h-7 w-7 text-primary" />
                </div>
            </motion.div>

            {/* Text content */}
            <motion.h3
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.2 }}
                className="text-xl font-semibold text-foreground mb-2"
            >
                {title}
            </motion.h3>

            <motion.p
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.3 }}
                className="text-sm text-muted-foreground max-w-xs mb-6"
            >
                {description}
            </motion.p>

            {/* Actions */}
            {(action || secondaryAction) && (
                <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ delay: 0.4 }}
                    className="flex flex-wrap gap-3 justify-center"
                >
                    {action && (
                        <Button className="min-h-11" onClick={action.onClick}>
                            {action.label}
                        </Button>
                    )}
                    {secondaryAction && (
                        <Button className="min-h-11" variant="outline" onClick={secondaryAction.onClick}>
                            {secondaryAction.label}
                        </Button>
                    )}
                </motion.div>
            )}

            {/* Custom children */}
            {children && (
                <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ delay: 0.5 }}
                    className="mt-6"
                >
                    {children}
                </motion.div>
            )}
        </motion.div>
    );
}

// src/components/ui/SwipeableListItem.tsx
"use client";

import { type KeyboardEvent as ReactKeyboardEvent, type ReactNode, useCallback, useRef, useState } from "react";
import { motion, type PanInfo } from "framer-motion";
import { Trash2, Edit, Archive, X } from "lucide-react";

type SwipeAction = {
    id: string;
    label: string;
    icon: ReactNode;
    color: "danger" | "primary" | "warning" | "neutral";
    onClick: () => void;
};

type SwipeableListItemProps = {
    /** Main content of the list item */
    children: ReactNode;
    /** Actions revealed on left swipe (typically delete, archive) */
    leftActions?: SwipeAction[];
    /** Actions revealed on right swipe (typically edit, more) */
    rightActions?: SwipeAction[];
    /** Threshold in pixels to trigger action (default: 100) */
    threshold?: number;
    /** Disable swipe (e.g., when editing) */
    disabled?: boolean;
    /** Optional click handler for the main content */
    onClick?: () => void;
    /** Additional classes */
    className?: string;
};

const ACTION_COLORS = {
    danger: "bg-red-400/60 text-white",
    primary: "bg-emerald-400/60 text-white",
    warning: "bg-amber-400/60 text-white",
    neutral: "bg-slate-300/60 text-slate-700",
};

/**
 * Swipeable list item with reveal actions.
 * Swipe left to reveal left actions, swipe right to reveal right actions.
 */
export function SwipeableListItem({
    children,
    leftActions = [],
    rightActions = [],
    threshold = 100,
    disabled = false,
    onClick,
    className = "",
}: SwipeableListItemProps) {
    const [isOpen, setIsOpen] = useState<"left" | "right" | null>(null);
    const rootRef = useRef<HTMLDivElement>(null);
    const triggerRef = useRef<HTMLDivElement>(null);
    const hasActions = leftActions.length > 0 || rightActions.length > 0;

    // Calculate action button width
    const actionWidth = 72;
    const leftWidth = leftActions.length * actionWidth;
    const rightWidth = rightActions.length * actionWidth;

    const handleDragEnd = useCallback(
        (_: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
            const offset = info.offset.x;
            const velocity = info.velocity.x;

            // Fast swipe or past threshold
            if (offset > threshold || velocity > 500) {
                // Swiped right - reveal right actions (if any)
                if (rightActions.length > 0) {
                    setIsOpen("right");
                }
            } else if (offset < -threshold || velocity < -500) {
                // Swiped left - reveal left actions (if any)
                if (leftActions.length > 0) {
                    setIsOpen("left");
                }
            } else {
                setIsOpen(null);
            }
        },
        [threshold, leftActions.length, rightActions.length]
    );

    const handleClose = useCallback(() => {
        setIsOpen(null);
        triggerRef.current?.focus();
    }, []);

    const handleActionClick = useCallback((action: SwipeAction) => {
        action.onClick();
        setIsOpen(null);
    }, []);

    const handleKeyDown = useCallback((event: ReactKeyboardEvent<HTMLDivElement>) => {
        const side = event.key === "ArrowLeft" && leftActions.length > 0
            ? "left"
            : event.key === "ArrowRight" && rightActions.length > 0
                ? "right"
                : null;

        if (side) {
            event.preventDefault();
            setIsOpen(side);
            window.requestAnimationFrame(() => {
                rootRef.current
                    ?.querySelector<HTMLButtonElement>(`[data-swipe-actions="${side}"] button`)
                    ?.focus();
            });
            return;
        }

        if (event.key === "Escape" && isOpen) {
            event.preventDefault();
            setIsOpen(null);
            triggerRef.current?.focus();
        }
    }, [isOpen, leftActions.length, rightActions.length]);

    // Calculate x position based on open state
    const getXPosition = () => {
        if (isOpen === "left") return -leftWidth;
        if (isOpen === "right") return rightWidth;
        return 0;
    };

    return (
        <div ref={rootRef} onKeyDown={handleKeyDown} className={`relative overflow-hidden ${className}`}>
            {/* Left Actions (revealed on left swipe) - always visible, card slides over */}
            {leftActions.length > 0 && (
                <div
                    data-swipe-actions="left"
                    aria-hidden={isOpen !== "left"}
                    className="absolute inset-y-0 right-0 flex items-stretch"
                    style={{ width: leftWidth }}
                >
                    {leftActions.map((action) => (
                        <button
                            key={action.id}
                            type="button"
                            onClick={() => handleActionClick(action)}
                            tabIndex={isOpen === "left" ? 0 : -1}
                            className={`w-[72px] flex flex-col items-center justify-center gap-1 ${ACTION_COLORS[action.color]}`}
                        >
                            {action.icon}
                            <span className="text-[10px] font-medium">{action.label}</span>
                        </button>
                    ))}
                </div>
            )}

            {/* Right Actions (revealed on right swipe) - always visible, card slides over */}
            {rightActions.length > 0 && (
                <div
                    data-swipe-actions="right"
                    aria-hidden={isOpen !== "right"}
                    className="absolute inset-y-0 left-0 flex items-stretch"
                    style={{ width: rightWidth }}
                >
                    {rightActions.map((action) => (
                        <button
                            key={action.id}
                            type="button"
                            onClick={() => handleActionClick(action)}
                            tabIndex={isOpen === "right" ? 0 : -1}
                            className={`w-[72px] flex flex-col items-center justify-center gap-1 ${ACTION_COLORS[action.color]}`}
                        >
                            {action.icon}
                            <span className="text-[10px] font-medium">{action.label}</span>
                        </button>
                    ))}
                </div>
            )}

            {/* Main Content - slides to reveal actions */}
            <motion.div
                drag={disabled ? false : "x"}
                dragConstraints={{ left: -leftWidth, right: rightWidth }}
                dragElastic={0.1}
                onDragEnd={handleDragEnd}
                animate={{ x: getXPosition() }}
                transition={{ type: "spring", damping: 30, stiffness: 300 }}
                ref={triggerRef}
                role={hasActions ? "group" : undefined}
                tabIndex={hasActions ? 0 : undefined}
                aria-label={hasActions ? "Item com ações. Use as setas para exibir opções." : undefined}
                onClick={isOpen ? handleClose : onClick}
                className="relative z-10 cursor-grab bg-surface active:cursor-grabbing focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                style={{ touchAction: "pan-y" }}
            >
                {children}

                {/* Close hint when open */}
                {isOpen && (
                    <motion.button
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        onClick={handleClose}
                        type="button"
                        aria-label="Fechar ações"
                        className="absolute right-2 top-1/2 z-20 inline-flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                    >
                        <X className="h-3 w-3 text-muted-foreground" />
                    </motion.button>
                )}
            </motion.div>
        </div>
    );
}

// Preset actions for common use cases
export const PRESET_ACTIONS = {
    delete: (onClick: () => void): SwipeAction => ({
        id: "delete",
        label: "Excluir",
        icon: <Trash2 className="h-5 w-5" />,
        color: "danger",
        onClick,
    }),
    edit: (onClick: () => void): SwipeAction => ({
        id: "edit",
        label: "Editar",
        icon: <Edit className="h-5 w-5" />,
        color: "primary",
        onClick,
    }),
    archive: (onClick: () => void): SwipeAction => ({
        id: "archive",
        label: "Arquivar",
        icon: <Archive className="h-5 w-5" />,
        color: "warning",
        onClick,
    }),
};

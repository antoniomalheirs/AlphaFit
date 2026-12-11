// src/components/ui/BottomSheet.tsx
"use client";

import { type ReactNode, useEffect, useCallback, useRef, useState } from "react";
import { motion, AnimatePresence, useDragControls, type PanInfo } from "framer-motion";
import { X } from "lucide-react";

type BottomSheetProps = {
    /** Whether the sheet is open */
    open: boolean;
    /** Callback when sheet should close */
    onClose: () => void;
    /** Sheet content */
    children: ReactNode;
    /** Optional title */
    title?: string;
    /** Snap points as percentages of screen height (default: [0.5, 0.9]) */
    snapPoints?: number[];
    /** Initial snap point index (default: 0) */
    initialSnap?: number;
    /** Whether to show drag handle (default: true) */
    showHandle?: boolean;
};

/**
 * Native-feeling bottom sheet with swipe-to-dismiss.
 * Supports multiple snap points and smooth animations.
 */
export function BottomSheet({
    open,
    onClose,
    children,
    title,
    snapPoints = [0.5, 0.9],
    initialSnap = 0,
    showHandle = true,
}: BottomSheetProps) {
    const dragControls = useDragControls();
    const sheetRef = useRef<HTMLDivElement>(null);
    const [currentSnap, setCurrentSnap] = useState(initialSnap);

    // Close on escape
    useEffect(() => {
        const handleEsc = (e: KeyboardEvent) => {
            if (e.key === "Escape" && open) onClose();
        };
        window.addEventListener("keydown", handleEsc);
        return () => window.removeEventListener("keydown", handleEsc);
    }, [open, onClose]);

    // Lock body scroll when open
    useEffect(() => {
        if (open) {
            document.body.style.overflow = "hidden";
        } else {
            document.body.style.overflow = "";
        }
        return () => {
            document.body.style.overflow = "";
        };
    }, [open]);

    const handleDragEnd = useCallback(
        (_: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
            const velocityThreshold = 500;
            const offsetThreshold = 100;

            // Swipe down fast or far enough = close
            if (info.velocity.y > velocityThreshold || info.offset.y > offsetThreshold) {
                onClose();
                return;
            }

            // Swipe up = expand to next snap point
            if (info.velocity.y < -velocityThreshold) {
                if (currentSnap < snapPoints.length - 1) {
                    setCurrentSnap(currentSnap + 1);
                }
                return;
            }

            // Otherwise snap back
            setCurrentSnap(currentSnap);
        },
        [currentSnap, snapPoints.length, onClose]
    );

    const currentHeight = typeof window !== "undefined"
        ? window.innerHeight * snapPoints[currentSnap]
        : 400;

    return (
        <AnimatePresence>
            {open && (
                <>
                    {/* Backdrop */}
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        onClick={onClose}
                        className="fixed inset-0 bg-black/50 z-[100]"
                    />

                    {/* Sheet */}
                    <motion.div
                        ref={sheetRef}
                        initial={{ y: "100%" }}
                        animate={{ y: 0, height: currentHeight }}
                        exit={{ y: "100%" }}
                        transition={{ type: "spring", damping: 30, stiffness: 300 }}
                        drag="y"
                        dragControls={dragControls}
                        dragConstraints={{ top: 0, bottom: 0 }}
                        dragElastic={{ top: 0.1, bottom: 0.8 }}
                        onDragEnd={handleDragEnd}
                        className="fixed bottom-0 left-0 right-0 z-[101] bg-surface rounded-t-3xl shadow-2xl overflow-hidden flex flex-col"
                        style={{ touchAction: "none" }}
                    >
                        {/* Header with drag handle */}
                        <div
                            className="flex flex-col items-center pt-3 pb-2 cursor-grab active:cursor-grabbing"
                            onPointerDown={(e) => dragControls.start(e)}
                        >
                            {showHandle && (
                                <div className="w-12 h-1.5 rounded-full bg-border-subtle mb-2" />
                            )}
                            {title && (
                                <div className="w-full flex items-center justify-between px-4 pb-2 border-b border-border-subtle">
                                    <h2 className="text-lg font-semibold text-foreground">{title}</h2>
                                    <button
                                        onClick={onClose}
                                        className="h-8 w-8 rounded-full bg-surface-muted flex items-center justify-center hover:bg-surface-muted/80 transition"
                                    >
                                        <X className="h-4 w-4 text-muted-foreground" />
                                    </button>
                                </div>
                            )}
                        </div>

                        {/* Content */}
                        <div className="flex-1 overflow-y-auto overscroll-contain px-4 pb-[env(safe-area-inset-bottom,16px)]">
                            {children}
                        </div>
                    </motion.div>
                </>
            )}
        </AnimatePresence>
    );
}

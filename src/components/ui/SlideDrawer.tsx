// src/components/ui/SlideDrawer.tsx
"use client";

import { type ReactNode, useEffect, useCallback, useState } from "react";
import { motion, AnimatePresence, type PanInfo, useDragControls } from "framer-motion";
import { X } from "lucide-react";

type SlideDrawerProps = {
    /** Whether the drawer is open */
    open: boolean;
    /** Called when drawer should close */
    onClose: () => void;
    /** Drawer title */
    title?: string;
    /** Drawer content */
    children: ReactNode;
    /** Width class (default: "max-w-lg") */
    maxWidth?: string;
    /** Z-index class (default: "z-[100]") */
    zIndex?: string;
    /** Show close button (default: true) */
    showCloseButton?: boolean;
    /** Position: right (default) or left */
    position?: "left" | "right";
};

/**
 * Slide-in drawer with swipe-to-close on mobile.
 * Swipe right to close (for right drawer) or left to close (for left drawer).
 */
export function SlideDrawer({
    open,
    onClose,
    title,
    children,
    maxWidth = "max-w-lg",
    zIndex = "z-[100]",
    showCloseButton = true,
    position = "right",
}: SlideDrawerProps) {
    const dragControls = useDragControls();
    const [isMobile, setIsMobile] = useState(false);

    // Detect mobile
    useEffect(() => {
        const check = () => setIsMobile(window.innerWidth < 640);
        check();
        window.addEventListener("resize", check);
        return () => window.removeEventListener("resize", check);
    }, []);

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

    // Close on escape key
    useEffect(() => {
        const handleEscape = (e: KeyboardEvent) => {
            if (e.key === "Escape" && open) {
                onClose();
            }
        };
        window.addEventListener("keydown", handleEscape);
        return () => window.removeEventListener("keydown", handleEscape);
    }, [open, onClose]);

    const handleDragEnd = useCallback(
        (_: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
            const threshold = 100;
            const velocity = 500;

            if (position === "right") {
                // Swipe right to close
                if (info.offset.x > threshold || info.velocity.x > velocity) {
                    onClose();
                }
            } else {
                // Swipe left to close  
                if (info.offset.x < -threshold || info.velocity.x < -velocity) {
                    onClose();
                }
            }
        },
        [onClose, position]
    );

    const isRight = position === "right";
    const initialX = isRight ? "100%" : "-100%";
    const dragConstraints = isRight
        ? { left: 0, right: window.innerWidth || 500 }
        : { left: -(window.innerWidth || 500), right: 0 };

    return (
        <AnimatePresence>
            {open && (
                <>
                    {/* Backdrop */}
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: 0.2 }}
                        onClick={onClose}
                        className={`fixed inset-0 bg-black/40 ${zIndex}`}
                        style={{ zIndex: 99 }}
                    />

                    {/* Drawer */}
                    <motion.div
                        initial={{ x: initialX }}
                        animate={{ x: 0 }}
                        exit={{ x: initialX }}
                        transition={{ type: "spring", damping: 25, stiffness: 300 }}
                        drag={isMobile ? "x" : false}
                        dragControls={dragControls}
                        dragConstraints={dragConstraints}
                        dragElastic={0.1}
                        onDragEnd={handleDragEnd}
                        className={`fixed ${isRight ? "right-0" : "left-0"} top-0 ${zIndex} h-full w-full ${maxWidth} overflow-y-auto bg-surface border-${isRight ? "l" : "r"} border-border-subtle shadow-2xl`}
                        style={{ touchAction: "pan-y" }}
                    >
                        {/* Header with drag handle on mobile */}
                        <div className="sticky top-0 z-10 bg-surface border-b border-border-subtle p-4">
                            <div className="flex items-center justify-between">
                                {/* Mobile: drag handle */}
                                {isMobile && (
                                    <div
                                        className="absolute inset-y-0 left-0 w-4 flex items-center cursor-grab active:cursor-grabbing"
                                        onPointerDown={(e) => dragControls.start(e)}
                                    >
                                        <div className="w-1.5 h-16 rounded-full bg-border-subtle mx-auto" />
                                    </div>
                                )}

                                {title && (
                                    <h2 className="text-lg font-semibold text-foreground pl-4 sm:pl-0">
                                        {title}
                                    </h2>
                                )}

                                {showCloseButton && (
                                    <button
                                        onClick={onClose}
                                        className="rounded-lg p-2 text-muted-foreground hover:bg-surface-muted transition ml-auto"
                                    >
                                        <X className="h-5 w-5" />
                                    </button>
                                )}
                            </div>

                            {/* Swipe hint for mobile */}
                            {isMobile && (
                                <p className="text-[10px] text-muted-foreground/50 text-center mt-2">
                                    {isRight ? "→ Arraste para fechar" : "← Arraste para fechar"}
                                </p>
                            )}
                        </div>

                        {/* Content */}
                        <div className="p-4">
                            {children}
                        </div>
                    </motion.div>
                </>
            )}
        </AnimatePresence>
    );
}

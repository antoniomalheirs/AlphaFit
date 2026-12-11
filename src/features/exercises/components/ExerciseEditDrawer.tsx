"use client";

import { useState, useEffect, useCallback } from "react";
import { motion, AnimatePresence, useDragControls, type PanInfo } from "framer-motion";
import { X } from "lucide-react";
import ExerciseFormPanel from "./ExerciseFormPanel";
import { ExerciseTemplate } from "@/features/exercises/api";

type Props = {
    open: boolean;
    onClose: () => void;
    template: ExerciseTemplate | null;
    isAdmin: boolean;
    onSaved: (saved: ExerciseTemplate) => void;
};

export default function ExerciseEditDrawer({
    open,
    onClose,
    template,
    isAdmin,
    onSaved,
}: Props) {
    const dragControls = useDragControls();
    const [isMobile, setIsMobile] = useState(false);

    useEffect(() => {
        const check = () => setIsMobile(window.innerWidth < 640);
        check();
        window.addEventListener("resize", check);
        return () => window.removeEventListener("resize", check);
    }, []);

    const handleDragEnd = useCallback(
        (_: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
            if (info.offset.x > 100 || info.velocity.x > 500) {
                onClose();
            }
        },
        [onClose]
    );

    return (
        <AnimatePresence>
            {open && template && (
                <>
                    {/* Backdrop */}
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        onClick={onClose}
                        className="fixed inset-0 z-[100] bg-black/60"
                    />

                    {/* Drawer with swipe-to-close */}
                    <motion.div
                        initial={{ x: "100%" }}
                        animate={{ x: 0 }}
                        exit={{ x: "100%" }}
                        transition={{ type: "spring", damping: 25, stiffness: 200 }}
                        drag={isMobile ? "x" : false}
                        dragControls={dragControls}
                        dragConstraints={{ left: 0, right: 500 }}
                        dragElastic={0.1}
                        onDragEnd={handleDragEnd}
                        className="fixed right-0 top-0 z-[110] h-full w-full max-w-lg overflow-y-auto bg-surface border-l border-border-subtle shadow-2xl"
                        style={{ touchAction: "pan-y" }}
                    >
                        {/* Mobile drag handle */}
                        {isMobile && (
                            <div
                                className="absolute left-0 inset-y-0 w-4 flex items-center cursor-grab active:cursor-grabbing z-20"
                                onPointerDown={(e) => dragControls.start(e)}
                            >
                                <div className="w-1.5 h-16 rounded-full bg-border-subtle/50 mx-auto" />
                            </div>
                        )}

                        {/* Header */}
                        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-border-subtle bg-surface px-6 py-4">
                            <div className={isMobile ? "pl-3" : ""}>
                                <h2 className="text-lg font-semibold text-foreground">Editar Exercício</h2>
                                <p className="text-sm text-muted-foreground">
                                    Atualize as informações deste exercício
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={onClose}
                                className="rounded-xl p-2 text-muted-foreground hover:bg-surface-muted hover:text-foreground transition"
                            >
                                <X className="h-5 w-5" />
                            </button>
                        </div>

                        {/* Mobile swipe hint */}
                        {isMobile && (
                            <p className="text-[10px] text-muted-foreground/50 text-center py-2 border-b border-border-subtle/50">
                                → Arraste para fechar
                            </p>
                        )}

                        {/* Content */}
                        <div className="p-6">
                            <ExerciseFormPanel
                                isAdmin={isAdmin}
                                editingTemplate={template}
                                onSaved={(saved) => {
                                    onSaved(saved);
                                    onClose();
                                }}
                                onCancel={onClose}
                            />
                        </div>
                    </motion.div>
                </>
            )}
        </AnimatePresence>
    );
}


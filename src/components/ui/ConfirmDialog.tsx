"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";
import { Button } from "@/components/ui/button";

type Props = {
    open: boolean;
    title: string;
    description: ReactNode;
    confirmLabel: string;
    busyLabel?: string;
    tone?: "danger" | "primary";
    busy?: boolean;
    onConfirm: () => void | Promise<void>;
    onCancel: () => void;
};

export default function ConfirmDialog({
    open,
    title,
    description,
    confirmLabel,
    busyLabel = "Aguarde…",
    tone = "danger",
    busy = false,
    onConfirm,
    onCancel,
}: Props) {
    const dialogRef = useRef<HTMLDialogElement>(null);
    const titleId = useId();
    const descriptionId = useId();

    useEffect(() => {
        const dialog = dialogRef.current;
        if (!dialog) return;

        if (open && !dialog.open) dialog.showModal();
        else if (!open && dialog.open) dialog.close();
    }, [open]);

    return (
        <dialog
            ref={dialogRef}
            aria-labelledby={titleId}
            aria-describedby={descriptionId}
            onCancel={(event) => {
                event.preventDefault();
                if (!busy) onCancel();
            }}
            onClick={(event) => {
                if (event.target === event.currentTarget && !busy) onCancel();
            }}
            className="m-auto w-[calc(100%-2rem)] max-w-md rounded-2xl border border-border-subtle bg-surface p-0 text-foreground shadow-2xl backdrop:bg-black/60 backdrop:backdrop-blur-sm"
        >
            <div className="space-y-5 p-5 sm:p-6">
                <div className="space-y-2">
                    <h2 id={titleId} className="text-lg font-semibold">{title}</h2>
                    <p id={descriptionId} className="text-sm leading-relaxed text-muted-foreground">{description}</p>
                </div>
                <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                    <Button type="button" variant="outline" onClick={onCancel} disabled={busy} autoFocus>
                        Cancelar
                    </Button>
                    <Button
                        type="button"
                        variant={tone}
                        onClick={() => void onConfirm()}
                        disabled={busy}
                        aria-busy={busy}
                    >
                        {busy ? busyLabel : confirmLabel}
                    </Button>
                </div>
            </div>
        </dialog>
    );
}

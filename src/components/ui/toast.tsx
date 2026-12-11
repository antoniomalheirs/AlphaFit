"use client";

import { createContext, useCallback, useContext, useState, useEffect, type ReactNode } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, CheckCircle2, AlertCircle, Info, AlertTriangle } from "lucide-react";
import { cn } from "@/lib/utils";
import { haptic } from "@/hooks/useHapticFeedback";

type ToastVariant = "success" | "error" | "info" | "warning";

type Toast = {
  id: number;
  title?: string;
  description?: string;
  variant: ToastVariant;
  duration: number;
  createdAt: number;
};

type ToastOptions = {
  title?: string;
  description?: string;
  variant?: ToastVariant;
  duration?: number;
};

type ToastContextValue = {
  showToast: (options: ToastOptions) => void;
};

const ToastContext = createContext<ToastContextValue | undefined>(undefined);

const variantStyles = {
  success: {
    container: "border-primary/40 bg-gradient-to-r from-primary/10 via-primary/5 to-transparent",
    icon: "bg-primary/15 text-primary shadow-sm shadow-primary/20",
    progress: "bg-primary",
    IconComponent: CheckCircle2,
  },
  error: {
    container: "border-danger/40 bg-gradient-to-r from-danger/10 via-danger/5 to-transparent",
    icon: "bg-danger/15 text-danger shadow-sm shadow-danger/20",
    progress: "bg-danger",
    IconComponent: AlertCircle,
  },
  warning: {
    container: "border-warning/40 bg-gradient-to-r from-warning/10 via-warning/5 to-transparent",
    icon: "bg-warning/15 text-warning shadow-sm shadow-warning/20",
    progress: "bg-warning",
    IconComponent: AlertTriangle,
  },
  info: {
    container: "border-info/40 bg-gradient-to-r from-info/10 via-info/5 to-transparent",
    icon: "bg-info/15 text-info shadow-sm shadow-info/20",
    progress: "bg-info",
    IconComponent: Info,
  },
};

function ToastItem({ toast, onRemove }: { toast: Toast; onRemove: () => void }) {
  const styles = variantStyles[toast.variant];
  const IconComponent = styles.IconComponent;
  const [progress, setProgress] = useState(100);

  useEffect(() => {
    const startTime = toast.createdAt;
    const duration = toast.duration;

    const interval = setInterval(() => {
      const elapsed = Date.now() - startTime;
      const remaining = Math.max(0, 100 - (elapsed / duration) * 100);
      setProgress(remaining);

      if (remaining <= 0) {
        clearInterval(interval);
      }
    }, 50);

    return () => clearInterval(interval);
  }, [toast.createdAt, toast.duration]);

  return (
    <motion.div
      layout
      initial={{ opacity: 0, x: 100, scale: 0.9 }}
      animate={{ opacity: 1, x: 0, scale: 1 }}
      exit={{ opacity: 0, x: 100, scale: 0.9 }}
      transition={{
        type: "spring",
        damping: 25,
        stiffness: 300,
        opacity: { duration: 0.2 }
      }}
      className={cn(
        "pointer-events-auto relative flex w-full items-start gap-3 overflow-hidden rounded-2xl border p-4 shadow-xl",
        styles.container
      )}
    >
      {/* Progress bar */}
      <div className="absolute bottom-0 left-0 right-0 h-1 bg-black/5">
        <motion.div
          className={cn("h-full rounded-full", styles.progress)}
          style={{ width: `${progress}%` }}
          transition={{ duration: 0.05 }}
        />
      </div>

      {/* Icon */}
      <div className={cn(
        "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl",
        styles.icon
      )}>
        <IconComponent className="h-5 w-5" />
      </div>

      {/* Content */}
      <div className="flex-1 space-y-1 pt-0.5 pr-2">
        {toast.title && (
          <p className="text-sm font-semibold text-foreground leading-snug">
            {toast.title}
          </p>
        )}
        {toast.description && (
          <p className="text-xs text-muted-foreground whitespace-pre-line leading-relaxed">
            {toast.description}
          </p>
        )}
      </div>

      {/* Close button */}
      <button
        type="button"
        onClick={onRemove}
        className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-all hover:bg-surface-muted hover:text-foreground hover:scale-110"
        aria-label="Fechar"
      >
        <X className="h-4 w-4" />
      </button>
    </motion.div>
  );
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);

  const removeToast = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback((options: ToastOptions) => {
    const { title, description, variant = "info", duration = 4000 } = options;
    const id = Date.now() + Math.random();
    const createdAt = Date.now();

    setToasts((prev) => [...prev, { id, title, description, variant, duration, createdAt }]);

    // Trigger haptic feedback based on variant
    switch (variant) {
      case "success": haptic("success"); break;
      case "error": haptic("error"); break;
      case "warning": haptic("warning"); break;
      default: haptic("light"); break;
    }

    // Auto dismiss
    setTimeout(() => {
      removeToast(id);
    }, duration);
  }, [removeToast]);

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      <div className="pointer-events-none fixed inset-0 z-[9999] flex items-end justify-end overflow-hidden p-4 sm:items-start sm:justify-end sm:p-6">
        <div className="flex w-full flex-col items-end gap-3 sm:max-w-sm">
          <AnimatePresence mode="popLayout">
            {toasts.map((toast) => (
              <ToastItem
                key={toast.id}
                toast={toast}
                onRemove={() => removeToast(toast.id)}
              />
            ))}
          </AnimatePresence>
        </div>
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);

  if (!ctx) {
    if (process.env.NODE_ENV !== "production") {
      console.warn("useToast called without ToastProvider. Toast will be ignored.");
    }
    return {
      showToast: () => {},
    } satisfies ToastContextValue;
  }

  return ctx;
}


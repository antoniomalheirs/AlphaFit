"use client";

import { ButtonHTMLAttributes, forwardRef, useState, useCallback, type MouseEvent } from "react";
import { cn } from "@/lib/utils";

export type ButtonVariant =
  | "primary"
  | "secondary"
  | "ghost"
  | "outline"
  | "danger"
  | "success"
  | "warning";

export type ButtonSize = "sm" | "md" | "lg";

const variantClasses: Record<ButtonVariant, string> = {
  primary:
    "bg-primary text-primary-foreground shadow-sm hover:bg-primary/90 hover:shadow-md border border-transparent",
  secondary:
    "bg-surface-muted text-foreground shadow-sm hover:bg-surface border border-border-subtle",
  ghost:
    "bg-transparent text-muted-foreground hover:bg-surface-muted hover:text-foreground border border-transparent",
  outline:
    "bg-transparent text-foreground border border-border-subtle hover:bg-surface-muted/60 hover:border-primary/40",
  danger:
    "bg-danger/10 text-danger border border-danger/30 hover:bg-danger/20 hover:border-danger/50",
  success:
    "bg-primary/10 text-primary border border-primary/30 hover:bg-primary/20 hover:border-primary/50",
  warning:
    "bg-amber-500/10 text-amber-700 border border-amber-500/30 hover:bg-amber-500/20 hover:border-amber-500/50",
};

const sizeClasses: Record<ButtonSize, string> = {
  sm: "min-h-10 px-3 py-2 text-xs gap-1.5 rounded-lg",
  md: "min-h-11 px-4 py-2.5 text-sm gap-2 rounded-xl",
  lg: "h-12 px-6 text-base gap-2.5 rounded-xl",
};

type Ripple = { x: number; y: number; id: number };

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  /** Disable ripple effect (default: false) */
  noRipple?: boolean;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  function Button({ className, variant = "primary", size = "md", noRipple = false, onClick, children, ...props }, ref) {
    const [ripples, setRipples] = useState<Ripple[]>([]);

    const handleClick = useCallback((e: MouseEvent<HTMLButtonElement>) => {
      if (!noRipple) {
        const rect = e.currentTarget.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;
        const id = Date.now();

        setRipples((prev) => [...prev, { x, y, id }]);

        // Clean up ripple after animation
        setTimeout(() => {
          setRipples((prev) => prev.filter((r) => r.id !== id));
        }, 600);
      }

      onClick?.(e);
    }, [noRipple, onClick]);

    return (
      <button
        ref={ref}
        onClick={handleClick}
        className={cn(
          // Base styles
          "relative overflow-hidden inline-flex items-center justify-center font-medium transition-all duration-200",
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2",
          "disabled:pointer-events-none disabled:opacity-50",
          // Active state for touch feedback
          "active:scale-[0.98] active:brightness-95",
          // Variant & size
          variantClasses[variant],
          sizeClasses[size],
          className
        )}
        {...props}
      >
        {/* Ripple effects */}
        {ripples.map((ripple) => (
          <span
            key={ripple.id}
            className="absolute rounded-full bg-white/30 animate-ripple pointer-events-none"
            style={{
              left: ripple.x,
              top: ripple.y,
              transform: "translate(-50%, -50%)",
            }}
          />
        ))}
        {children}
      </button>
    );
  }
);


"use client";

import { forwardRef, InputHTMLAttributes, ReactNode } from "react";
import { cn } from "@/lib/utils";

export type InputSize = "sm" | "md" | "lg";
export type InputState = "default" | "error" | "success";

const sizeClasses: Record<InputSize, string> = {
  sm: "h-8 px-2.5 text-xs rounded-lg",
  md: "h-10 px-3 text-sm rounded-xl",
  lg: "h-12 px-4 text-base rounded-xl",
};

const stateClasses: Record<InputState, string> = {
  default: "border-border-subtle focus:border-primary focus:ring-primary/20",
  error: "border-danger/50 focus:border-danger focus:ring-danger/20 bg-danger/5",
  success: "border-primary/50 focus:border-primary focus:ring-primary/20 bg-primary/5",
};

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  inputSize?: InputSize;
  state?: InputState;
  leftIcon?: ReactNode;
  rightIcon?: ReactNode;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  {
    className,
    type = "text",
    inputSize = "md",
    state = "default",
    leftIcon,
    rightIcon,
    ...props
  },
  ref
) {
  const hasLeftIcon = !!leftIcon;
  const hasRightIcon = !!rightIcon;

  return (
    <div className="relative w-full">
      {/* Left icon */}
      {hasLeftIcon && (
        <div className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">
          {leftIcon}
        </div>
      )}

      <input
        ref={ref}
        type={type}
        className={cn(
          // Base styles
          "w-full border bg-surface text-foreground transition-all duration-200",
          "placeholder:text-muted-foreground/60",
          "focus:outline-none focus:ring-2",
          "disabled:cursor-not-allowed disabled:opacity-50 disabled:bg-surface-muted",
          // Size
          sizeClasses[inputSize],
          // State
          stateClasses[state],
          // Icon padding adjustments
          hasLeftIcon && "pl-10",
          hasRightIcon && "pr-10",
          className
        )}
        {...props}
      />

      {/* Right icon */}
      {hasRightIcon && (
        <div className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground">
          {rightIcon}
        </div>
      )}
    </div>
  );
});

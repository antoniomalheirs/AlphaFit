// src/components/ui/textarea.tsx
"use client";

import { forwardRef, TextareaHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

export type TextareaSize = "sm" | "md" | "lg";
export type TextareaState = "default" | "error" | "success";

const sizeClasses: Record<TextareaSize, string> = {
  sm: "px-2.5 py-1.5 text-xs rounded-lg min-h-[60px]",
  md: "px-3 py-2 text-sm rounded-xl min-h-[80px]",
  lg: "px-4 py-3 text-base rounded-xl min-h-[120px]",
};

const stateClasses: Record<TextareaState, string> = {
  default: "border-border-subtle focus:border-primary focus:ring-primary/20",
  error: "border-danger/50 focus:border-danger focus:ring-danger/20 bg-danger/5",
  success: "border-primary/50 focus:border-primary focus:ring-primary/20 bg-primary/5",
};

export interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  textareaSize?: TextareaSize;
  state?: TextareaState;
}

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(
  function Textarea({ className, textareaSize = "md", state = "default", ...props }, ref) {
    return (
      <textarea
        ref={ref}
        className={cn(
          // Base styles
          "w-full resize-none border bg-surface text-foreground transition-all duration-200",
          "placeholder:text-muted-foreground/60",
          "focus:outline-none focus:ring-2",
          "disabled:cursor-not-allowed disabled:opacity-50 disabled:bg-surface-muted",
          // Size & state
          sizeClasses[textareaSize],
          stateClasses[state],
          className
        )}
        {...props}
      />
    );
  }
);

Textarea.displayName = "Textarea";

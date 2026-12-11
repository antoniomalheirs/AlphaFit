// src/components/PasswordStrengthMeter.tsx
"use client";

import { useMemo } from "react";
import { Check, X } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

type PasswordStrength = "weak" | "medium" | "strong" | "valid";

export interface PasswordPolicy {
    minLength: number;
    requireLetter?: boolean;
    requireUppercase?: boolean;
    requireLowercase?: boolean;
    requireNumber?: boolean;
    requireSpecial?: boolean;
    maxUtf8Bytes?: number;
}

// Keep the client hint aligned with src/lib/passwordPolicy.ts.
export const DEFAULT_PASSWORD_POLICY: PasswordPolicy = {
    minLength: 8,
    requireLetter: true,
    requireNumber: true,
    requireSpecial: true,
    maxUtf8Bytes: 72,
};

export function validatePassword(password: string, policy: PasswordPolicy = DEFAULT_PASSWORD_POLICY) {
    const checks = {
        minLength: password.length >= policy.minLength,
        hasLetter: !policy.requireLetter || /[A-Za-z]/.test(password),
        hasUppercase: !policy.requireUppercase || /[A-Z]/.test(password),
        hasLowercase: !policy.requireLowercase || /[a-z]/.test(password),
        hasNumber: !policy.requireNumber || /[0-9]/.test(password),
        hasSpecial: !policy.requireSpecial || /[!@#$%^&*()_+\-=[\]{};':\\\"|,.<>/?]/.test(password),
        maxUtf8Bytes: !policy.maxUtf8Bytes || new TextEncoder().encode(password).byteLength <= policy.maxUtf8Bytes,
    };

    const isValid = Object.values(checks).every(Boolean);

    return { checks, isValid };
}

export function getPasswordStrength(password: string, policy: PasswordPolicy = DEFAULT_PASSWORD_POLICY): PasswordStrength {
    const { isValid } = validatePassword(password, policy);

    if (isValid) return "valid";

    if (password.length === 0) return "weak";
    if (password.length < 3) return "weak";
    if (password.length < policy.minLength) return "medium";

    return "strong";
}

type Props = {
    password: string;
    policy?: PasswordPolicy;
    showRequirements?: boolean;
    className?: string;
};

export default function PasswordStrengthMeter({
    password,
    policy = DEFAULT_PASSWORD_POLICY,
    showRequirements = true,
    className = "",
}: Props) {
    const { checks, isValid } = useMemo(
        () => validatePassword(password, policy),
        [password, policy]
    );

    const strength = useMemo(
        () => getPasswordStrength(password, policy),
        [password, policy]
    );

    // Bar colors based on strength
    const getBarColor = (index: number) => {
        if (password.length === 0) return "bg-border-subtle";

        if (isValid) return "bg-emerald-500";

        switch (strength) {
            case "weak":
                return index === 0 ? "bg-danger" : "bg-border-subtle";
            case "medium":
                return index <= 1 ? "bg-amber-500" : "bg-border-subtle";
            case "strong":
                return index <= 2 ? "bg-primary" : "bg-border-subtle";
            default:
                return "bg-border-subtle";
        }
    };

    const getStrengthLabel = () => {
        if (password.length === 0) return "";
        if (isValid) return "Senha válida ✓";

        switch (strength) {
            case "weak":
                return "Fraca";
            case "medium":
                return "Média";
            case "strong":
                return "Boa";
            default:
                return "";
        }
    };

    const getStrengthColor = () => {
        if (isValid) return "text-emerald-600";

        switch (strength) {
            case "weak":
                return "text-danger";
            case "medium":
                return "text-amber-600";
            case "strong":
                return "text-primary";
            default:
                return "text-muted-foreground";
        }
    };

    return (
        <div className={`space-y-2 ${className}`}>
            {/* Strength bars */}
            <div className="flex items-center gap-2">
                <div className="flex flex-1 gap-1">
                    {[0, 1, 2, 3].map((index) => (
                        <motion.div
                            key={index}
                            initial={{ scaleX: 0 }}
                            animate={{ scaleX: 1 }}
                            className={`h-1.5 flex-1 rounded-full transition-colors duration-200 ${getBarColor(index)}`}
                        />
                    ))}
                </div>
                <AnimatePresence mode="wait">
                    <motion.span
                        key={strength}
                        initial={{ opacity: 0, y: -5 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: 5 }}
                        className={`text-[10px] font-semibold ${getStrengthColor()}`}
                    >
                        {getStrengthLabel()}
                    </motion.span>
                </AnimatePresence>
            </div>

            {/* Requirements checklist */}
            {showRequirements && (
                <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: "auto" }}
                    className="space-y-1"
                >
                    <RequirementItem
                        met={checks.minLength}
                        label={`Mínimo ${policy.minLength} caracteres`}
                    />
                    {policy.requireLetter && (
                        <RequirementItem met={checks.hasLetter} label="Pelo menos uma letra (a-z)" />
                    )}
                    {policy.requireUppercase && (
                        <RequirementItem
                            met={checks.hasUppercase}
                            label="Uma letra maiúscula"
                        />
                    )}
                    {policy.requireLowercase && (
                        <RequirementItem
                            met={checks.hasLowercase}
                            label="Uma letra minúscula"
                        />
                    )}
                    {policy.requireNumber && (
                        <RequirementItem
                            met={checks.hasNumber}
                            label="Um número"
                        />
                    )}
                    {policy.requireSpecial && (
                        <RequirementItem
                            met={checks.hasSpecial}
                            label="Um caractere especial"
                        />
                    )}
                    {policy.maxUtf8Bytes && (
                        <RequirementItem
                            met={checks.maxUtf8Bytes}
                            label={`No máximo ${policy.maxUtf8Bytes} bytes em UTF-8`}
                        />
                    )}
                </motion.div>
            )}
        </div>
    );
}

function RequirementItem({ met, label }: { met: boolean; label: string }) {
    return (
        <motion.div
            initial={{ opacity: 0, x: -10 }}
            animate={{ opacity: 1, x: 0 }}
            className={`flex items-center gap-2 text-[10px] transition-colors ${met ? "text-emerald-600" : "text-muted-foreground"
                }`}
        >
            {met ? (
                <Check className="h-3 w-3" />
            ) : (
                <X className="h-3 w-3" />
            )}
            <span>{label}</span>
        </motion.div>
    );
}

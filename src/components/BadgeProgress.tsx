// src/components/BadgeProgress.tsx
// Display progress towards unlocking badges

"use client";

import { cn } from "@/lib/utils";
import { motion } from "framer-motion";
import { Target, Flame, Dumbbell, Clock } from "lucide-react";

type BadgeProgressItem = {
    type: string;
    info: { name: string; description: string; icon: string };
    current: number;
    target: number;
    percent: number;
    progressType: "streak" | "workouts" | "muscle" | "time" | "unknown";
};

type BadgeProgressProps = {
    badges: BadgeProgressItem[];
    className?: string;
};

const progressTypeIcons = {
    streak: Flame,
    workouts: Target,
    muscle: Dumbbell,
    time: Clock,
    unknown: Target,
};

const progressTypeColors = {
    streak: "text-orange-500",
    workouts: "text-blue-500",
    muscle: "text-purple-500",
    time: "text-cyan-500",
    unknown: "text-gray-500",
};

export function BadgeProgress({ badges, className }: BadgeProgressProps) {
    if (badges.length === 0) {
        return null;
    }

    return (
        <motion.div
            className={cn("rounded-2xl border border-border-subtle bg-surface p-6", className)}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.4 }}
        >
            <h3 className="font-semibold text-foreground mb-4 flex items-center gap-2">
                🎯 Próximos Badges
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {badges.map((badge, idx) => {
                    const Icon = progressTypeIcons[badge.progressType];
                    const colorClass = progressTypeColors[badge.progressType];

                    return (
                        <motion.div
                            key={badge.type}
                            className={cn(
                                "flex items-center gap-3 p-3 rounded-xl border border-border-subtle",
                                "bg-gradient-to-r from-surface-muted/50 to-transparent",
                                badge.percent >= 80 && "border-primary/30 bg-primary/5"
                            )}
                            initial={{ opacity: 0, x: -10 }}
                            animate={{ opacity: 1, x: 0 }}
                            transition={{ delay: 0.05 * idx }}
                        >
                            {/* Badge icon */}
                            <div
                                className={cn(
                                    "flex items-center justify-center w-10 h-10 rounded-full text-2xl",
                                    "bg-surface-muted grayscale opacity-60"
                                )}
                            >
                                {badge.info.icon}
                            </div>

                            <div className="flex-1 min-w-0">
                                <div className="flex items-center gap-2 mb-1">
                                    <span className="font-medium text-sm text-foreground truncate">
                                        {badge.info.name}
                                    </span>
                                    <Icon className={cn("h-3 w-3 flex-shrink-0", colorClass)} />
                                </div>
                                <p className="mb-2 text-xs leading-snug text-muted-foreground">
                                    {badge.info.description}
                                </p>

                                {/* Progress bar */}
                                <div className="flex items-center gap-2">
                                    <div
                                        className="flex-1 h-1.5 rounded-full bg-surface-muted overflow-hidden"
                                        role="progressbar"
                                        aria-label={`Progresso para desbloquear ${badge.info.name}`}
                                        aria-valuemin={0}
                                        aria-valuemax={100}
                                        aria-valuenow={Math.max(0, Math.min(100, badge.percent))}
                                        aria-valuetext={`${badge.current} de ${badge.target}. Meta: ${badge.info.description}`}
                                    >
                                        <motion.div
                                            className={cn(
                                                "h-full rounded-full",
                                                badge.percent >= 80 ? "bg-primary" : "bg-muted-foreground/30"
                                            )}
                                            initial={{ width: 0 }}
                                            animate={{ width: `${badge.percent}%` }}
                                            transition={{ duration: 0.6, ease: "easeOut" }}
                                        />
                                    </div>
                                    <span className="whitespace-nowrap text-sm text-muted-foreground">
                                        {badge.current}/{badge.target}
                                    </span>
                                </div>
                            </div>
                        </motion.div>
                    );
                })}
            </div>
        </motion.div>
    );
}

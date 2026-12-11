// src/components/HomeHeader.tsx
"use client";

import { useMe } from "@/features/auth/useMe";
import Image from "next/image";
import { usePathname } from "next/navigation";
import LogoutButton from "@/components/LogoutButton";
import { ThemeToggle } from "./ThemeToggle";
import { Sparkles } from "lucide-react";
import { StreakBadgeCompact } from "./StreakBadge";
import { LevelBadgeCompact } from "./GamificationComponents";
import { SyncStatusBadge } from "./OfflineIndicator";

type UserType = {
  name?: string | null;
  email?: string | null;
  image?: string | null;
  currentStreak?: number;
  totalWorkouts?: number;
  level?: number;
  levelColor?: string;
};

function getInitials(name?: string | null, email?: string | null) {
  const base = (name || email || "").trim();
  if (!base) return "?";
  const parts = base.split(" ");
  if (parts.length === 1) {
    return parts[0].slice(0, 2).toUpperCase();
  }
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export default function HomeHeader({ initialUser }: { initialUser: UserType }) {
  const { me } = useMe();
  const pathname = usePathname();
  const isProfilePage = pathname === "/profile";

  const effectiveUser: UserType = {
    name: me?.name ?? initialUser.name,
    email: me?.email ?? initialUser.email,
    image: me?.image ?? initialUser.image,
    currentStreak: me?.currentStreak ?? initialUser.currentStreak ?? 0,
    totalWorkouts: me?.totalWorkouts ?? initialUser.totalWorkouts ?? 0,
    level: me?.level ?? initialUser.level ?? 1,
    levelColor: me?.levelColor ?? initialUser.levelColor ?? "#6b7280",
  };

  const displayName =
    effectiveUser.name || effectiveUser.email || "Usuário";
  const initials = getInitials(effectiveUser.name, effectiveUser.email);
  const hasImage =
    !!effectiveUser.image && effectiveUser.image.trim().length > 0;

  return (
    <header className="relative mb-3 rounded-2xl border border-border-subtle/50 bg-gradient-to-br from-surface via-surface to-primary/5 px-4 py-3 shadow-lg">
      {/* Subtle animated gradient overlay */}
      <div className="absolute inset-0 bg-gradient-to-r from-transparent via-primary/3 to-transparent opacity-50 animate-shimmer pointer-events-none" />

      <div className="relative flex items-center justify-between">
        {/* Left side - User info */}
        <div className="flex min-w-0 flex-1 items-center gap-2 sm:gap-3">
          {/* Avatar with premium ring */}
          <div className="relative group">
            <div className="absolute -inset-0.5 rounded-full bg-gradient-to-r from-primary/40 to-primary/20 opacity-0 group-hover:opacity-100 blur transition-all duration-300" />
            <div className="relative h-11 w-11 overflow-hidden rounded-full border-2 border-primary/40 bg-gradient-to-br from-primary/20 to-primary/5 shadow-md transition-transform duration-200 group-hover:scale-105">
              {hasImage ? (
                <Image
                  src={effectiveUser.image as string}
                alt={`Foto de perfil de ${displayName}`}
                  width={44}
                  height={44}
                  loading="lazy"
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center text-sm font-bold text-primary">
                  {initials}
                </div>
              )}
            </div>
          </div>

          {/* User name and badges */}
          <div className={isProfilePage ? "hidden" : "min-w-0 flex-1"}>
            <div className="flex min-w-0 flex-nowrap items-center gap-1 sm:gap-1.5">
              <p className="min-w-0 max-w-28 translate-y-[5px] truncate text-xs font-semibold leading-6 text-foreground sm:max-w-none sm:text-sm">
                {displayName}
              </p>
              <Sparkles aria-hidden="true" className="h-3.5 w-3.5 text-primary/60" />
              {/* Level badge next to name */}
              {effectiveUser.level && effectiveUser.level > 0 && (
                <LevelBadgeCompact
                  level={effectiveUser.level}
                  color={effectiveUser.levelColor}
                />
              )}
              {/* Streak badge */}
              {effectiveUser.currentStreak && effectiveUser.currentStreak > 0 && (
                <StreakBadgeCompact streak={effectiveUser.currentStreak} />
              )}
            </div>
            {effectiveUser.email && effectiveUser.name && (
              <p className="max-w-full truncate text-[10px] leading-tight text-muted-foreground sm:text-xs">
                {effectiveUser.email}
              </p>
            )}
          </div>
        </div>

        {/* Right side - Actions with premium styling */}
        <div className="flex shrink-0 items-center gap-1 sm:gap-2">
          {/* Sync status badge */}
          <SyncStatusBadge />

          {/* Theme toggle */}
          <ThemeToggle className="group relative flex min-h-10 min-w-10 items-center justify-center overflow-hidden rounded-xl border border-border-subtle bg-surface-muted text-muted-foreground transition-all duration-300 hover:border-primary/50 hover:text-primary hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 sm:min-h-11 sm:min-w-11" />

          {/* Logout button */}
          <LogoutButton className="relative flex min-h-10 min-w-10 items-center justify-center gap-2 overflow-hidden rounded-xl border border-danger/40 bg-gradient-to-r from-danger/10 to-danger/5 px-0 text-xs font-medium text-danger transition-all duration-300 hover:from-danger/20 hover:to-danger/10 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-danger focus-visible:ring-offset-2 [&>span]:hidden sm:min-h-11 sm:min-w-0 sm:px-3 sm:[&>span]:inline-flex" />
        </div>
      </div>
    </header>
  );
}



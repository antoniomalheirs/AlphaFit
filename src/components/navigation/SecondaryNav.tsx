"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, useEffect, useMemo, useRef } from "react";
import { cn } from "@/lib/utils";
import { useSession } from "next-auth/react";
import { useOnlineStatus } from "@/hooks/useOffline";
import { getOfflineUser } from "@/lib/offlineStore";
import { ChevronDown } from "lucide-react";
import type { Role } from "@/features/auth/roles";
import {
  getPendingFeedbackCountLabel,
  usePendingFeedbackCount,
} from "@/features/feedback/usePendingFeedbackCount";
import {
  getDesktopPrimaryNavigation,
  getMoreNavigation,
  isNavigationItemActive,
} from "@/components/navigation/navConfig";

export function SecondaryNav() {
  const pathname = usePathname();
  const moreMenuRef = useRef<HTMLDetailsElement>(null);
  const { data: session, status } = useSession();
  const isOnline = useOnlineStatus();
  const { count: pendingFeedbackCount, error: pendingFeedbackError } = usePendingFeedbackCount();
  const [cachedRole, setCachedRole] = useState<Role | null>(null);

  // When offline and session is not available, load cached role from IndexedDB
  useEffect(() => {
    const sessionRole = (session?.user as { role?: Role } | undefined)?.role;

    if (!sessionRole && (status === "loading" || !isOnline)) {
      getOfflineUser().then(user => {
        if (user?.role) {
          setCachedRole(user.role as Role);
        }
      });
    }
  }, [session, isOnline, status]);

  const sessionRole = (session?.user as { role?: Role } | undefined)?.role;
  const userRole = sessionRole ?? cachedRole ?? "CLIENT";

  // Memoize visible items to prevent re-computation
  const visibleItems = useMemo(() => {
    // Show default items immediately while loading, then show role-specific items
    if (status === "loading" && !cachedRole) {
      return getDesktopPrimaryNavigation("CLIENT");
    }
    return getDesktopPrimaryNavigation(userRole);
  }, [userRole, status, cachedRole]);

  const visibleMoreItems = useMemo(
    () => getMoreNavigation(userRole),
    [userRole]
  );

  useEffect(() => {
    if (moreMenuRef.current) moreMenuRef.current.open = false;
  }, [pathname]);

  const isCurrent = (href: string) => isNavigationItemActive(pathname, href);
  const moreIsCurrent = visibleMoreItems.some((item) => isCurrent(item.href));

  return (
    <nav aria-label="Navegação principal" className="relative hidden rounded-xl border border-border-subtle bg-surface p-2 shadow-sm md:block">
      <div className="flex min-w-0 items-center gap-1">
        <div className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto">
          {visibleItems.map((item) => {
            const isActive = isCurrent(item.href);
            const isMessages = item.href === "/feedback";
            const Icon = item.Icon;

            return (
              <Link
                key={item.href}
                href={item.href}
                prefetch={true}
                aria-current={isActive ? "page" : undefined}
                aria-label={isMessages
                  ? pendingFeedbackError
                    ? "Mensagens. Não foi possível atualizar o contador de respostas pendentes"
                    : pendingFeedbackCount > 0
                      ? `Mensagens. ${getPendingFeedbackCountLabel(pendingFeedbackCount)}`
                      : undefined
                  : undefined}
                className={cn(
                  "group flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2",
                  isActive
                    ? "bg-primary/10 text-primary"
                    : "text-muted-foreground hover:bg-surface-muted hover:text-foreground"
                )}
              >
                <Icon
                  className={cn(
                    "h-4 w-4 shrink-0",
                    isActive
                      ? "text-primary"
                      : "text-muted-foreground group-hover:text-foreground"
                  )}
                />

                <span className="whitespace-nowrap">{item.label}</span>
                {isMessages && (pendingFeedbackCount > 0 || pendingFeedbackError) && (
                  <span
                    aria-hidden="true"
                    className={cn(
                      "inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-[10px] font-bold text-white",
                      pendingFeedbackError ? "bg-amber-500" : "bg-danger"
                    )}
                  >
                    {pendingFeedbackError ? "!" : pendingFeedbackCount > 99 ? "99+" : pendingFeedbackCount}
                  </span>
                )}
              </Link>
            );
          })}
        </div>

        {visibleMoreItems.length > 0 && (
          <details ref={moreMenuRef} className="group relative shrink-0">
            <summary
              className={cn(
                "flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 [&::-webkit-details-marker]:hidden",
                moreIsCurrent
                  ? "bg-primary/10 text-primary"
                  : "text-muted-foreground hover:bg-surface-muted hover:text-foreground"
              )}
            >
              Mais
              <ChevronDown className="h-4 w-4 transition-transform group-open:rotate-180" aria-hidden="true" />
            </summary>
            <div className="absolute right-0 top-full z-50 mt-2 min-w-52 rounded-xl border border-border-subtle bg-surface p-1.5 shadow-lg">
              {visibleMoreItems.map((item) => {
                const Icon = item.Icon;
                const isActive = isCurrent(item.href);
                const isMessages = item.href === "/feedback";

                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    prefetch={true}
                    aria-current={isActive ? "page" : undefined}
                    aria-label={isMessages
                      ? pendingFeedbackError
                        ? "Mensagens. Não foi possível atualizar o contador de respostas pendentes"
                        : pendingFeedbackCount > 0
                          ? `Mensagens. ${getPendingFeedbackCountLabel(pendingFeedbackCount)}`
                          : undefined
                      : undefined}
                    className={cn(
                      "flex min-h-11 items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary",
                      isActive
                        ? "bg-primary/10 font-medium text-primary"
                        : "text-foreground hover:bg-surface-muted"
                    )}
                  >
                    <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                    {item.label}
                    {isMessages && (pendingFeedbackCount > 0 || pendingFeedbackError) && (
                      <span
                        aria-hidden="true"
                        className={cn(
                          "ml-auto inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-[10px] font-bold text-white",
                          pendingFeedbackError ? "bg-amber-500" : "bg-danger"
                        )}
                      >
                        {pendingFeedbackError ? "!" : pendingFeedbackCount > 99 ? "99+" : pendingFeedbackCount}
                      </span>
                    )}
                  </Link>
                );
              })}
            </div>
          </details>
        )}
      </div>
    </nav>
  );
}

"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronUp } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  getPendingFeedbackCountLabel,
  usePendingFeedbackCount,
} from "@/features/feedback/usePendingFeedbackCount";
import { haptic } from "@/hooks/useHapticFeedback";
import type { Role } from "@/features/auth/roles";
import {
  getMobileMoreNavigation,
  getMobilePrimaryNavigation,
  isNavigationItemActive,
} from "@/components/navigation/navConfig";

type Props = {
  role: Role;
};

export default function MobileBottomNav({ role }: Props) {
  const pathname = usePathname();
  const moreMenuRef = useRef<HTMLDetailsElement>(null);
  const { count: pendingFeedbackCount, error: pendingFeedbackError } = usePendingFeedbackCount();
  const primaryItems = getMobilePrimaryNavigation(role);
  const moreItems = getMobileMoreNavigation(role);
  const moreIsCurrent = moreItems.some((item) => isNavigationItemActive(pathname, item.href));

  useEffect(() => {
    if (moreMenuRef.current) moreMenuRef.current.open = false;
  }, [pathname]);

  useEffect(() => {
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || !moreMenuRef.current?.open) return;
      moreMenuRef.current.open = false;
      moreMenuRef.current.querySelector("summary")?.focus();
    };

    const closeOnOutsidePress = (event: PointerEvent) => {
      const menu = moreMenuRef.current;
      if (menu?.open && event.target instanceof Node && !menu.contains(event.target)) {
        menu.open = false;
      }
    };

    document.addEventListener("keydown", closeOnEscape);
    document.addEventListener("pointerdown", closeOnOutsidePress);
    return () => {
      document.removeEventListener("keydown", closeOnEscape);
      document.removeEventListener("pointerdown", closeOnOutsidePress);
    };
  }, []);

  return (
    <nav
      aria-label="Navegação principal"
      className="fixed inset-x-0 bottom-0 z-[70] border-t border-border-subtle/80 bg-surface md:hidden"
      style={{ paddingBottom: "env(safe-area-inset-bottom, 0px)" }}
    >
      <div className="mx-auto flex w-full max-w-xl items-stretch px-1 py-2">
        {primaryItems.map((item) => {
          const Icon = item.Icon;
          const active = isNavigationItemActive(pathname, item.href);
          const isMessages = item.href === "/feedback";
          const showBadge = isMessages && (pendingFeedbackCount > 0 || Boolean(pendingFeedbackError));

          return (
            <Link
              key={item.href}
              href={item.href}
              prefetch={true}
              aria-current={active ? "page" : undefined}
              aria-label={isMessages
                ? pendingFeedbackError
                  ? "Mensagens. Não foi possível atualizar o contador de respostas pendentes"
                  : pendingFeedbackCount > 0
                    ? `Mensagens. ${getPendingFeedbackCountLabel(pendingFeedbackCount)}`
                    : undefined
                : undefined}
              onClick={() => haptic("light")}
              className="group relative flex min-h-11 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-lg py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary"
              style={{ touchAction: "manipulation" }}
            >
              <span className={cn(
                "relative flex h-10 w-10 items-center justify-center rounded-xl transition-colors",
                active ? "bg-primary text-primary-foreground" : "text-muted-foreground group-active:bg-primary/10"
              )}>
                <Icon aria-hidden="true" className="h-5 w-5" />
                {showBadge && (
                  <span
                    aria-hidden="true"
                    className={cn(
                      "absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full px-0.5 text-[9px] font-bold text-white",
                      pendingFeedbackError ? "bg-amber-500" : "bg-danger"
                    )}
                  >
                    {pendingFeedbackError ? "!" : pendingFeedbackCount > 9 ? "9+" : pendingFeedbackCount}
                  </span>
                )}
              </span>
              <span className={cn(
                "max-w-full truncate text-[11px] font-medium",
                active ? "font-semibold text-primary" : "text-muted-foreground"
              )}>
                {item.label}
              </span>
            </Link>
          );
        })}

        {moreItems.length > 0 && (
          <details ref={moreMenuRef} className="group relative flex min-w-0 flex-1">
            <summary
              className={cn(
                "flex min-h-11 w-full cursor-pointer list-none flex-col items-center justify-center gap-0.5 rounded-lg py-1 text-[11px] font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary [&::-webkit-details-marker]:hidden",
                moreIsCurrent ? "text-primary" : "text-muted-foreground"
              )}
            >
              <span className={cn(
                "flex h-10 w-10 items-center justify-center rounded-xl transition-colors group-open:bg-primary/10",
                moreIsCurrent && "bg-primary/10"
              )}>
                <ChevronUp aria-hidden="true" className="h-5 w-5 transition-transform group-open:rotate-180" />
              </span>
              <span>Mais</span>
            </summary>
            <div className="absolute bottom-full right-0 mb-2 max-h-[min(65vh,28rem)] w-56 max-w-[calc(100vw-1rem)] overflow-y-auto rounded-xl border border-border-subtle bg-surface p-1.5 shadow-xl">
              {moreItems.map((item) => {
                const Icon = item.Icon;
                const active = isNavigationItemActive(pathname, item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    prefetch={true}
                    aria-current={active ? "page" : undefined}
                    aria-label={item.href === "/feedback"
                      ? pendingFeedbackError
                        ? "Mensagens. Não foi possível atualizar o contador de respostas pendentes"
                        : pendingFeedbackCount > 0
                          ? `Mensagens. ${getPendingFeedbackCountLabel(pendingFeedbackCount)}`
                          : undefined
                      : undefined}
                    onClick={() => {
                      haptic("light");
                      if (moreMenuRef.current) moreMenuRef.current.open = false;
                    }}
                    className={cn(
                      "flex min-h-11 items-center gap-3 rounded-lg px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary",
                      active ? "bg-primary/10 font-medium text-primary" : "text-foreground hover:bg-surface-muted"
                    )}
                  >
                    <Icon aria-hidden="true" className="h-4 w-4 shrink-0" />
                    {item.label}
                    {item.href === "/feedback" && (pendingFeedbackCount > 0 || pendingFeedbackError) && (
                      <span className={cn(
                        "ml-auto rounded-full px-2 py-0.5 text-[10px] font-semibold text-white",
                        pendingFeedbackError ? "bg-amber-500" : "bg-danger"
                      )}>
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

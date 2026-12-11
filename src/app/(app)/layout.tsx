import type { ReactNode } from "react";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import HomeHeader from "@/components/HomeHeader";
import EmailVerificationBanner from "@/components/EmailVerificationBanner";

import MobileBottomNav from "@/components/navigation/MobileBottomNav";
import { type Role } from "@/features/auth/roles";
import { SecondaryNav } from "@/components/navigation/SecondaryNav";
import { GlobalOfflineBanner } from "@/components/OfflineIndicator";
import { DailyBonusProvider } from "@/components/DailyBonusProvider";

type Props = {
  children: ReactNode;
};

export default async function AppLayout({ children }: Props) {
  const session = await getServerSession(authOptions);

  // Cast explícito pra incluir id/role
  const user =
    (session?.user as
      | {
        id?: string;
        role?: Role;
        name?: string | null;
        email?: string | null;
        image?: string | null;
      }
      | null) ?? null;

  const headerUser = {
    name: user?.name ?? null,
    email: user?.email ?? null,
    image: user?.image ?? null,
  };

  const role: Role = (user?.role ?? "PROVIDER") as Role;
  const userId = user?.id ?? null;

  // Badge agora é buscado em tempo real no cliente via useUnreadBadge

  return (
    <div className="app-shell">
      <a
        href="#main-content"
        className="sr-only z-[100] rounded-lg bg-surface px-4 py-3 font-semibold text-foreground shadow-lg focus:fixed focus:left-4 focus:top-4 focus:not-sr-only focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
      >
        Pular para o conteúdo principal
      </a>

      {/* Global Offline Banner - shows when user is offline */}
      <GlobalOfflineBanner />

      <div className="app-shell-inner">
        <div className="app-shell-panel">
          <div className="bg-transparent">
            <div className="mx-auto max-w-[140rem] px-4 pt-3 sm:px-6 lg:px-10 lg:pt-4">
              <HomeHeader initialUser={headerUser} />
              <SecondaryNav />
            </div>
            <EmailVerificationBanner />
            {/* app-main já tem padding-bottom ajustado no globals.css */}
            <main id="main-content" tabIndex={-1} className="app-main">{children}</main>
          </div>
        </div>
      </div>

      {userId && <MobileBottomNav role={role} />}

      {/* Daily Bonus Modal - shows when user has unclaimed daily bonus */}
      {userId && <DailyBonusProvider />}
    </div>
  );
}


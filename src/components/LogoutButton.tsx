"use client";
import { signOut } from "next-auth/react";
import { cn } from "@/lib/utils";
import { LogOut } from "lucide-react";
import { haptic } from "@/hooks/useHapticFeedback";
import { clearAllOfflineData, clearDexieCrypto } from "@/lib/offlineStore";

type LogoutButtonProps = {
  className?: string;
};

export default function LogoutButton({ className }: LogoutButtonProps) {
  const handleLogout = async () => {
    haptic("medium");

    // 🔐 Remove offline data and keys on logout; image cache may contain private resources.
    const cleanupErrors: unknown[] = [];
    try {
      await clearDexieCrypto();
    } catch (err) {
      cleanupErrors.push(err);
    }
    try {
      await clearAllOfflineData();
    } catch (err) {
      cleanupErrors.push(err);
    }
    try {
      if ("caches" in window) await window.caches.delete("image-cache");
    } catch (err) {
      cleanupErrors.push(err);
    }
    if (cleanupErrors.length > 0) {
      console.warn("[Logout] Offline cleanup did not fully complete:", cleanupErrors);
    } else {
      console.info("[Logout] Offline data, encryption keys, and image cache cleared");
    }

    await signOut({ callbackUrl: "/login" });
  };

  return (
    <button
      onClick={handleLogout}
      className={cn(
        "inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition-all duration-200",
        "border border-danger/30 bg-danger/10 text-danger",
        "hover:bg-danger/20 hover:border-danger/50",
        "focus:outline-none focus:ring-2 focus:ring-danger/30",
        className,
      )}
      aria-label="Sair"
    >
      <LogOut className="h-3.5 w-3.5" />
      <span>Sair</span>
    </button>
  );
}

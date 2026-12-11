"use client";

import MobileBottomNav from "@/components/navigation/MobileBottomNav";

/** @deprecated Use MobileBottomNav from the authenticated app layout. */
export default function ProviderBottomBar() {
  return <MobileBottomNav role="PROVIDER" />;
}

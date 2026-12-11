import type { ReactNode } from "react";
import { ThemeToggle } from "@/components/ThemeToggle";

type Props = {
  children: ReactNode;
};

const THEME_TOGGLE_CLASS = "h-11 w-11 rounded-xl border border-border-subtle bg-surface-muted/50 text-muted-foreground hover:bg-surface hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2";

export function AuthPageShell({ children }: Props) {
  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-background px-4 py-16 text-foreground">
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -left-40 -top-40 h-80 w-80 rounded-full bg-primary/5 blur-3xl" />
        <div className="absolute -bottom-40 -right-40 h-96 w-96 rounded-full bg-primary/5 blur-3xl" />
      </div>

      <div className="relative w-full max-w-md">
        <div className="absolute -top-14 right-0">
          <ThemeToggle className={THEME_TOGGLE_CLASS} />
        </div>
        <div className="rounded-2xl border border-border-subtle bg-surface p-6 shadow-lg sm:p-8">
          {children}
        </div>
      </div>
    </main>
  );
}

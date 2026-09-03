import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";

import { BottomNav } from "@/components/bingo/BottomNav";

interface AppShellProps {
  title: string;
  subtitle?: string;
  children: ReactNode;
  action?: ReactNode;
  hideNav?: boolean;
}

export function AppShell({ title, subtitle, children, action, hideNav }: AppShellProps) {
  return (
    <div className="palha flex min-h-screen flex-col">
      <header className="sticky top-0 z-30 border-b border-border bg-card/90 backdrop-blur">
        <div className="bandeirinhas h-1.5 w-full" aria-hidden />
        <div className="mx-auto flex w-full max-w-lg items-center justify-between gap-3 px-4 py-3">
          <div className="min-w-0">
            <Link to="/" className="text-base font-bold leading-tight text-foreground">
              🌽 Bingo da Família
            </Link>
            <p className="truncate text-xs text-muted-foreground">{subtitle ?? title}</p>
          </div>
          {action}
        </div>
      </header>

      <main className="mx-auto w-full max-w-lg flex-1 px-4 pb-28 pt-4">
        <h1 className="mb-4 text-2xl font-bold tracking-tight text-foreground">{title}</h1>
        {children}
      </main>

      <footer className="mx-auto w-full max-w-lg px-4 pb-24 text-center">
        <p className="text-[11px] leading-relaxed text-muted-foreground">
          Ação beneficente em prol do tratamento de câncer da avó da família.
        </p>
      </footer>

      {hideNav ? null : <BottomNav />}
    </div>
  );
}

import { Link } from "@tanstack/react-router";

const ITEMS = [
  { to: "/", label: "Início", icon: "🏠", exact: true },
  { to: "/vender", label: "Vender", icon: "🎟️", exact: false },
  { to: "/sorteio", label: "Sorteio", icon: "🎱", exact: false },
  { to: "/conferir", label: "Conferir", icon: "🔍", exact: false },
  { to: "/mais", label: "Mais", icon: "☰", exact: false },
] as const;

export function BottomNav() {
  return (
    <nav
      aria-label="Navegação principal"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-card/95 backdrop-blur supports-[backdrop-filter]:bg-card/80"
    >
      <div className="bandeirinhas h-1 w-full" aria-hidden />
      <ul className="mx-auto flex max-w-lg items-stretch justify-between px-1 pb-[env(safe-area-inset-bottom)]">
        {ITEMS.map((item) => (
          <li key={item.to} className="flex-1">
            <Link
              to={item.to}
              activeOptions={{ exact: item.exact }}
              activeProps={{ className: "text-primary font-semibold" }}
              inactiveProps={{ className: "text-muted-foreground" }}
              className="flex flex-col items-center gap-0.5 rounded-xl px-1 py-2 text-[11px] transition-colors hover:text-foreground"
            >
              <span aria-hidden className="text-lg leading-none">
                {item.icon}
              </span>
              <span>{item.label}</span>
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

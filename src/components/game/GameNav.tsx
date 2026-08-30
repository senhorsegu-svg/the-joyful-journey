import { Link } from "@tanstack/react-router";

import { useGame } from "@/lib/game/store";

const LINKS = [
  { to: "/", label: "Clube" },
  { to: "/elenco", label: "Vitrine" },
  { to: "/formacao", label: "Centro de formação" },
  { to: "/partida", label: "Partida" },
  { to: "/match", label: "Simulação ao vivo" },
  { to: "/x1", label: "Modo X1" },
] as const;

export function GameNav() {
  const [save] = useGame();

  return (
    <nav className="mb-8 flex flex-wrap items-center justify-between gap-4 border-b border-border pb-4">
      <div className="flex flex-wrap items-center gap-1">
        {LINKS.map((l) => (
          <Link
            key={l.to}
            to={l.to}
            className="rounded-md px-3 py-1.5 text-sm text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
            activeProps={{ className: "bg-accent text-foreground font-medium" }}
            activeOptions={{ exact: l.to === "/" }}
          >
            {l.label}
          </Link>
        ))}
      </div>
      <div className="rounded-lg border border-border px-3 py-1.5 text-right">
        <p className="text-[10px] uppercase tracking-widest text-muted-foreground">Moedas</p>
        <p className="text-sm font-semibold text-foreground">
          {save ? save.club.coins.toLocaleString("pt-BR") : "—"}
        </p>
      </div>
    </nav>
  );
}

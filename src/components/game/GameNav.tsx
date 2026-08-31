import { Link } from "@tanstack/react-router";

import { ClubBadge } from "@/components/club/ClubBadge";
import { ClubSettingsModal } from "@/components/club/ClubSettingsModal";
import { Button } from "@/components/ui/button";
import { getIdentity } from "@/lib/game/identity";
import { useGame } from "@/lib/game/store";

const LINKS = [
  { to: "/", label: "Clube" },
  { to: "/clube", label: "Identidade" },
  { to: "/taticas", label: "Táticas" },
  { to: "/elenco", label: "Vitrine" },
  { to: "/formacao", label: "Centro de formação" },
  { to: "/partida", label: "Partida" },
  { to: "/match", label: "Simulação ao vivo" },
  { to: "/x1", label: "Modo X1" },
] as const;

export function GameNav() {
  const [save] = useGame();
  const identity = save ? getIdentity(save.club) : null;

  return (
    <nav className="mb-8 flex flex-wrap items-center justify-between gap-4 border-b border-border pb-4">
      <div className="flex flex-wrap items-center gap-3">
        {identity ? (
          <ClubSettingsModal
            identity={identity}
            trigger={
              <Button variant="ghost" className="h-auto gap-2 px-2 py-1">
                <ClubBadge identity={identity} size={28} className="rounded" />
                <span className="max-w-[160px] truncate text-sm font-semibold">{identity.name}</span>
              </Button>
            }
          />
        ) : null}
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

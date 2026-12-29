import { Link } from "@tanstack/react-router";
import { Gamepad2, Play, Shield, Sprout, Swords, Users } from "lucide-react";

import { ClubBadge } from "@/components/club/ClubBadge";
import { ClubSettingsModal } from "@/components/club/ClubSettingsModal";
import { Button } from "@/components/ui/button";
import { getIdentity } from "@/lib/game/identity";
import { useGame } from "@/lib/game/store";

const LINKS = [
  { to: "/", label: "Clube", icon: Shield },
  { to: "/elenco", label: "Elenco", icon: Users },
  { to: "/taticas", label: "Tática", icon: Swords },
  { to: "/formacao", label: "Base", icon: Sprout },
  { to: "/match", label: "Jogar", icon: Play },
  { to: "/simulador", label: "Simulador", icon: Gamepad2 },
] as const;

const FONTS =
  "https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@600;700&family=Inter:wght@400;500;600;700&display=swap";

export function GameNav() {
  const [save] = useGame();
  const identity = save ? getIdentity(save.club) : null;

  return (
    <>
      <link rel="stylesheet" href={FONTS} precedence="default" />
      <header className="mb-6 flex items-center justify-between gap-4 border-b border-border pb-3">
        {identity ? (
          <ClubSettingsModal
            identity={identity}
            trigger={
              <Button variant="ghost" className="h-auto min-w-0 gap-2 px-2 py-1">
                <ClubBadge identity={identity} size={32} className="rounded" />
                <span className="max-w-[180px] truncate font-display text-xl font-bold">
                  {identity.name}
                </span>
              </Button>
            }
          />
        ) : (
          <span />
        )}
        <p className="shrink-0 text-right text-xs text-muted-foreground">
          Moedas
          <span className="block font-display text-xl font-bold tabular-nums text-gold">
            {save ? save.club.coins.toLocaleString("pt-BR") : "—"}
          </span>
        </p>
      </header>

      {/* Barra inferior no celular, barra horizontal no computador */}
      <nav
        aria-label="Menu do jogo"
        className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-6 border-t border-border bg-card pb-[env(safe-area-inset-bottom)] md:static md:mb-6 md:flex md:gap-1 md:border-0 md:bg-transparent md:pb-0"
      >
        {LINKS.map(({ to, label, icon: Icon }) => (
          <Link
            key={to}
            to={to}
            className="flex min-w-0 flex-col items-center gap-1 py-2 text-[11px] text-muted-foreground transition-colors hover:text-foreground md:flex-row md:gap-2 md:rounded-md md:px-3 md:text-sm md:hover:bg-accent"
            activeProps={{ className: "!text-primary font-semibold md:bg-accent" }}
            activeOptions={{ exact: to === "/" }}
          >
            <Icon className="h-5 w-5 md:h-4 md:w-4" aria-hidden />
            {label}
          </Link>
        ))}
      </nav>
    </>
  );
}

import { Link, useRouterState } from "@tanstack/react-router";
import { Gamepad2, Play, Shield, Sprout, Swords, Users, UserRound } from "lucide-react";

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
  { to: "/perfil", label: "Perfil", icon: UserRound },
] as const;

const FONTS =
  "https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@600;700&family=Inter:wght@400;500;600;700&display=swap";

export function GameNav() {
  const [save] = useGame();
  const identity = save ? getIdentity(save.club) : null;
  const inMatch = useRouterState({ select: (s) => s.location.pathname === "/match" });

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
        <div className="flex shrink-0 items-center gap-3">
          <p className="text-right text-xs text-muted-foreground">
            Moedas
            <span className="block font-display text-xl font-bold tabular-nums text-gold">
              {save ? save.club.coins.toLocaleString("pt-BR") : "—"}
            </span>
          </p>
          {!inMatch ? (
            <Button asChild className="font-display text-lg font-bold">
              <Link to="/match" search={{ mode: "official" }}>
                Continuar
              </Link>
            </Button>
          ) : null}
        </div>
      </header>

      {/* Barra inferior no celular, menu lateral no computador */}
      <nav
        data-game-nav
        aria-label="Menu do jogo"
        className="!m-0 fixed inset-x-0 bottom-0 z-40 grid grid-cols-6 border-t border-border bg-card pb-[env(safe-area-inset-bottom)] lg:inset-y-0 lg:right-auto lg:flex lg:w-48 lg:flex-col lg:gap-1 lg:border-r lg:border-t-0 lg:p-3 lg:pt-6"
      >
        {LINKS.map(({ to, label, icon: Icon }) => (
          <Link
            key={to}
            to={to}
            className="flex min-w-0 flex-col items-center gap-1 py-2 text-[11px] text-muted-foreground transition-colors hover:text-foreground lg:flex-row lg:gap-3 lg:rounded-md lg:px-3 lg:text-sm lg:hover:bg-accent"
            activeProps={{ className: "!text-primary font-semibold lg:bg-accent" }}
            activeOptions={{ exact: to === "/" }}
          >
            <Icon className="h-5 w-5 lg:h-4 lg:w-4" aria-hidden />
            {label}
          </Link>
        ))}
        <Link
          to="/simulador"
          className="mt-auto hidden items-center gap-3 rounded-md px-3 py-2 text-xs text-muted-foreground hover:bg-accent lg:flex"
        >
          <Gamepad2 className="h-4 w-4" aria-hidden />
          Simulador
        </Link>
      </nav>
    </>
  );
}

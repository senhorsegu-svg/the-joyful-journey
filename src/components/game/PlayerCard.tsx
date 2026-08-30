import { Link } from "@tanstack/react-router";

import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { getIdentity } from "@/lib/game/identity";
import { useGame } from "@/lib/game/store";
import type { Player } from "@/lib/game/types";

export const TIER_STYLE: Record<Player["tier"], string> = {
  base: "bg-muted text-muted-foreground",
  medio: "bg-secondary text-secondary-foreground",
  craque: "bg-primary text-primary-foreground",
};

const TIER_FRAME: Record<Player["tier"], string> = {
  base: "border-border",
  medio: "border-secondary",
  craque: "border-primary shadow-[0_0_24px_-8px_hsl(var(--primary))]",
};

export function PlayerCard({ player }: { player: Player }) {
  const [save] = useGame();
  const identity = save ? getIdentity(save.club) : null;

  return (
    <Link
      to="/jogador/$id"
      params={{ id: player.id }}
      className={`block rounded-xl border-2 bg-card p-4 transition-transform hover:-translate-y-1 ${TIER_FRAME[player.tier]}`}
    >
      <div
        className="mb-3 h-1.5 w-full rounded-full"
        style={
          identity
            ? { background: `linear-gradient(90deg, ${identity.primary}, ${identity.secondary})` }
            : undefined
        }
      />
      <div className="flex items-start justify-between">
        <div>
          <p className="text-xs uppercase tracking-widest text-muted-foreground">{player.position}</p>
          <p className="text-base font-semibold leading-tight text-foreground">{player.name}</p>
        </div>
        <span className="text-2xl font-bold text-foreground">{player.overall}</span>
      </div>
      <div className="mt-3 flex items-center gap-2">
        <Badge className={TIER_STYLE[player.tier]}>{player.tier}</Badge>
        <span className="text-xs text-muted-foreground">{player.age} anos</span>
        <span className="ml-auto text-xs font-medium text-foreground">
          {player.value.toLocaleString("pt-BR")} moedas
        </span>
      </div>
      <div className="mt-3 space-y-1">
        <Progress value={player.stamina} />
        <p className="text-[10px] text-muted-foreground">
          forma {player.stamina}% · desgaste {player.wear}% · token #{player.id.slice(0, 6)}
        </p>
      </div>
    </Link>
  );
}

import { Link } from "@tanstack/react-router";

import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { getIdentity } from "@/lib/game/identity";
import { useGame } from "@/lib/game/store";
import { potentialLabel, salePrice } from "@/lib/game/youth";
import type { Player } from "@/lib/game/types";

export const TIER_STYLE: Record<Player["tier"], string> = {
  base: "bg-bronze text-background",
  medio: "bg-silver text-background",
  craque: "bg-gold text-gold-foreground",
};

const TIER_FRAME: Record<Player["tier"], string> = {
  base: "border-bronze",
  medio: "border-silver",
  craque: "border-gold shadow-[0_0_28px_-8px_var(--gold)]",
};

export function PlayerCard({ player }: { player: Player }) {
  const [save] = useGame();
  const identity = save ? getIdentity(save.club) : null;

  return (
    <Link
      to="/jogador/$id"
      params={{ id: player.id }}
      className={`block overflow-hidden rounded-xl border-2 bg-card transition-transform hover:-translate-y-1 motion-reduce:transform-none ${TIER_FRAME[player.tier]}`}
    >
      <div
        className="h-2 w-full"
        style={
          identity
            ? {
                background: `linear-gradient(90deg, ${identity.primary} 50%, ${identity.secondary} 50%)`,
              }
            : undefined
        }
      />
      <div className="p-4">
        <div className="flex items-start gap-3">
          <div className="text-center font-display font-bold leading-none">
            <span className="block text-5xl tabular-nums text-foreground">{player.overall}</span>
            <span className="text-lg text-muted-foreground">{player.position}</span>
          </div>
          <div className="min-w-0 flex-1">
            <p className="font-display text-2xl font-bold leading-tight text-foreground">
              {player.name}
            </p>
            <div className="mt-1 flex flex-wrap items-center gap-2">
              <Badge className={TIER_STYLE[player.tier]}>{player.tier}</Badge>
              <span className="text-xs text-muted-foreground">{player.age} anos</span>
              <span className="text-xs font-semibold tabular-nums text-foreground">
                Potencial {potentialLabel(player)}
              </span>
            </div>
          </div>
        </div>
        <Progress value={player.stamina} className="mt-4" />
        <div className="mt-2 flex justify-between text-xs text-muted-foreground">
          <span>Forma {player.stamina}%</span>
          <span>Desgaste {player.wear}%</span>
        </div>
        <p className="mt-3 text-right text-sm font-semibold text-gold">
          Venda: {salePrice(player).toLocaleString("pt-BR")} moedas
        </p>
      </div>
    </Link>
  );
}

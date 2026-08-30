import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { ClubBadge } from "@/components/club/ClubBadge";
import type { ClubIdentity } from "@/lib/game/identity";
import type { MatchSim } from "@/utils/matchEngine";

const SPEEDS = [
  { label: "1×", ms: 1000 },
  { label: "2×", ms: 500 },
  { label: "5×", ms: 200 },
];

interface Props {
  sim: MatchSim;
  running: boolean;
  speed: number;
  onToggle: () => void;
  onSpeed: (ms: number) => void;
  onSkip: () => void;
  onSkipChance?: () => void;
  homeIdentity?: ClubIdentity | null | undefined;
  awayIdentity?: ClubIdentity | null | undefined;
}

export function Scoreboard({
  sim,
  running,
  speed,
  onToggle,
  onSpeed,
  onSkip,
  onSkipChance,
  homeIdentity,
  awayIdentity,
}: Props) {
  return (
    <Card>
      <CardContent className="space-y-4 pt-6">
        <div className="flex items-center justify-between gap-4">
          <TeamSide
            badge={sim.home.badge}
            name={homeIdentity?.name ?? sim.home.name}
            identity={homeIdentity}
            align="right"
          />
          <div className="text-center">
            <p className="text-4xl font-bold tabular-nums text-foreground">
              {sim.score.home} - {sim.score.away}
            </p>
            <Badge variant={sim.finished ? "secondary" : "outline"} className="tabular-nums">
              {sim.finished ? "Encerrado" : `${String(sim.minute).padStart(2, "0")}'`}
            </Badge>
          </div>
          <TeamSide
            badge={sim.away.badge}
            name={awayIdentity?.name ?? sim.away.name}
            identity={awayIdentity}
            align="left"
          />
        </div>

        <Progress value={(sim.minute / 90) * 100} />

        <div className="flex flex-wrap items-center justify-center gap-2">
          <Button onClick={onToggle} disabled={sim.finished}>
            {running ? "Pausar" : sim.minute === 0 ? "Iniciar" : "Continuar"}
          </Button>
          {SPEEDS.map((s) => (
            <Button
              key={s.ms}
              size="sm"
              variant={speed === s.ms ? "default" : "outline"}
              onClick={() => onSpeed(s.ms)}
            >
              {s.label}
            </Button>
          ))}
          {onSkipChance && (
            <Button size="sm" variant="secondary" onClick={onSkipChance} disabled={sim.finished}>
              Próxima chance
            </Button>
          )}
          <Button size="sm" variant="outline" onClick={onSkip} disabled={sim.finished}>
            Pular para o fim
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

function TeamSide({
  badge,
  name,
  identity,
  align,
}: {
  badge: string;
  name: string;
  identity?: ClubIdentity | null | undefined;
  align: "left" | "right";
}) {
  return (
    <div
      className={`flex flex-1 items-center gap-3 ${align === "right" ? "flex-row-reverse text-right" : "text-left"}`}
    >
      {identity ? (
        <ClubBadge identity={identity} size={40} className="rounded-md" />
      ) : (
        <span className="grid size-10 shrink-0 place-items-center rounded-full bg-secondary text-xs font-bold text-secondary-foreground">
          {badge}
        </span>
      )}
      <p className="text-base font-semibold text-foreground md:text-lg">{name}</p>
    </div>
  );
}

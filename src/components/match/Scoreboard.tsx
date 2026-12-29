import type { ReactNode } from "react";

import { Button } from "@/components/ui/button";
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
  homeColor: string;
  awayColor: string;
  /** Campo exibido entre o placar e os controles. */
  children?: ReactNode;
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
  homeColor,
  awayColor,
  children,
}: Props) {
  const homeName = homeIdentity?.name ?? sim.home.name;
  const awayName = awayIdentity?.name ?? sim.away.name;
  const clock = sim.finished ? "FIM" : `${String(sim.minute).padStart(2, "0")}'`;

  return (
    <section aria-label="Transmissão da partida" className="space-y-2">
      <div className="overflow-hidden rounded-xl border border-border bg-card font-display">
        <div className="grid grid-cols-[1fr_auto_1fr] items-stretch">
          <TeamSide
            tag={homeIdentity?.shortTag || sim.home.badge}
            name={homeName}
            color={homeColor}
            identity={homeIdentity}
            align="right"
          />
          <p
            className="flex items-center gap-2 bg-foreground px-3 text-4xl font-bold tabular-nums text-background md:px-5 md:text-5xl"
            aria-label={`${homeName} ${sim.score.home}, ${awayName} ${sim.score.away}`}
          >
            <span>{sim.score.home}</span>
            <span className="text-2xl opacity-40">-</span>
            <span>{sim.score.away}</span>
          </p>
          <TeamSide
            tag={awayIdentity?.shortTag || sim.away.badge}
            name={awayName}
            color={awayColor}
            identity={awayIdentity}
            align="left"
          />
        </div>
        <div className="flex items-center gap-3 px-3 py-1">
          <span className="w-10 text-lg font-bold tabular-nums text-gold">{clock}</span>
          <Progress
            value={(sim.minute / 90) * 100}
            className="h-1 flex-1"
            aria-label="Tempo de jogo"
          />
        </div>
      </div>

      {children}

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
    </section>
  );
}

function TeamSide({
  tag,
  name,
  color,
  identity,
  align,
}: {
  tag: string;
  name: string;
  color: string;
  identity?: ClubIdentity | null | undefined;
  align: "left" | "right";
}) {
  const right = align === "right";
  return (
    <div
      className={`flex min-w-0 items-center gap-2 border-b-4 px-2 py-2 md:gap-3 md:px-4 ${right ? "flex-row-reverse text-right" : "text-left"}`}
      style={{ borderBottomColor: color }}
    >
      {identity ? <ClubBadge identity={identity} size={32} className="shrink-0 rounded" /> : null}
      <p className="min-w-0 truncate text-2xl font-bold md:text-3xl">
        <span className="md:hidden">{tag}</span>
        <span className="hidden md:inline">{name}</span>
      </p>
    </div>
  );
}

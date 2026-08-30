import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { MatchSim } from "@/utils/matchEngine";

const ZONE_LEFT: Record<MatchSim["ballZone"], string> = {
  "home-third": "18%",
  midfield: "50%",
  "away-third": "82%",
};

const ZONE_LABEL: Record<MatchSim["ballZone"], string> = {
  "home-third": "Terço defensivo (casa)",
  midfield: "Meio-campo",
  "away-third": "Área de ataque (visitante)",
};

export function RadarPitch({ sim }: { sim: MatchSim }) {
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-base">Radar 2D</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="relative h-40 overflow-hidden rounded-lg border border-border bg-primary/10">
          {/* linhas do campo */}
          <div className="absolute inset-y-0 left-1/2 w-px bg-border" />
          <div className="absolute left-1/2 top-1/2 size-16 -translate-x-1/2 -translate-y-1/2 rounded-full border border-border" />
          <div className="absolute inset-y-1/4 left-0 w-10 border border-border" />
          <div className="absolute inset-y-1/4 right-0 w-10 border border-border" />
          <div className="absolute inset-x-0 top-1/3 flex justify-between px-2 text-[10px] uppercase tracking-wide text-muted-foreground">
            <span>{sim.home.badge}</span>
            <span>{sim.away.badge}</span>
          </div>
          {/* bola */}
          <div
            className="absolute top-1/2 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-foreground shadow transition-all duration-500"
            style={{ left: ZONE_LEFT[sim.ballZone] }}
          />
        </div>
        <div className="flex items-center justify-between text-xs text-muted-foreground">
          <span>{ZONE_LABEL[sim.ballZone]}</span>
          <span className="tabular-nums">
            Posse {sim.possession.home}% · {sim.possession.away}%
          </span>
        </div>
        <div className="flex justify-between text-xs text-muted-foreground tabular-nums">
          <span>Finalizações: {sim.shots.home}</span>
          <span>{sim.shots.away}</span>
        </div>
      </CardContent>
    </Card>
  );
}

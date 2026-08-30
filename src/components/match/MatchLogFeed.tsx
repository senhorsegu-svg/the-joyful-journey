import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { LiveEvent, MatchEventKind, MatchSim } from "@/utils/matchEngine";

const STYLE: Record<MatchEventKind, { badge: string; row: string; icon: string; label: string }> = {
  gol: {
    badge: "bg-chart-2/20 text-chart-2 border-chart-2/40",
    row: "border-l-chart-2 bg-chart-2/5 font-medium text-foreground",
    icon: "⚽",
    label: "GOL!",
  },
  defesa: {
    badge: "bg-chart-3/20 text-chart-3 border-chart-3/40",
    row: "border-l-chart-3 text-foreground",
    icon: "🧤",
    label: "DEFESAÇA!",
  },
  falta: {
    badge: "bg-chart-4/25 text-chart-4 border-chart-4/40",
    row: "border-l-chart-4 text-muted-foreground",
    icon: "🟨",
    label: "FALTA",
  },
  substituicao: {
    badge: "bg-muted text-muted-foreground border-border",
    row: "border-l-muted-foreground/40 text-muted-foreground",
    icon: "🔁",
    label: "SUBSTITUIÇÃO",
  },
  info: {
    badge: "bg-secondary text-secondary-foreground border-border",
    row: "border-l-border text-muted-foreground",
    icon: "📣",
    label: "JOGO",
  },
};

export function MatchLogFeed({ sim }: { sim: MatchSim }) {
  const events: LiveEvent[] = [...sim.events].reverse();
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-base">Narração ao vivo</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="max-h-[26rem] space-y-2 overflow-y-auto pr-2">
          {events.map((e) => {
            const s = STYLE[e.kind];
            return (
              <div key={e.id} className={`rounded-md border-l-2 px-3 py-2 text-sm ${s.row}`}>
                <div className="mb-1 flex items-center gap-2">
                  <span className="tabular-nums text-xs text-muted-foreground">{e.minute}'</span>
                  <span className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold ${s.badge}`}>
                    {s.icon} {s.label}
                  </span>
                </div>
                {e.text}
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}
